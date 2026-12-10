/**
 * Pool de cartas da coleção do jogador com dados completos (texto, tipo, legalidade),
 * para filtrar por mecânica na Forja de Deck.
 *
 * Ordem de resolução de cada arenaId:
 *   1. cache persistente da Forja (IndexedDB api_cache)
 *   2. base offline do Scryfall (índice by_arena_id), se baixada
 *   3. nome conhecido (mapa arenaId→nome ou collection.cardNames) → /cards/collection em lotes de 75
 *   4. /cards/arena/:id, um a um (último recurso; resultado fica em cache)
 */
import type { PlayerCollection } from '../types';
import {
  batchFetchScryfallCards,
  isBasicLandCard,
  isCardLegalForFormat,
  normalizeScryfallRaw,
  type LegalCard,
} from './deckLegality';
import { getArenaIdNameMap, rememberArenaIdNames } from './collectionStorage';
import {
  getOfflineApiCache,
  getOfflineCardsBatch,
  getOfflineCardsByArenaIds,
  setOfflineApiCache,
} from './offlineDb';
import { scryfallFetch } from './scryfallClient';
import { isNonGameCardObject } from './scryfallImageCache';
import { MECHANICS_BY_ID, type MechanicId } from './cardMechanics';

// v2: descarta pools com Art Series e IDs marcados como inexistentes para sempre.
const CACHE_KEY = 'forge_pool_cards_v2';
/** Sets novos entram no Scryfall dias depois do Arena: um 404 vale só por este tempo. */
const DEAD_ID_TTL_MS = 2 * 24 * 60 * 60 * 1000;
/** Limite de consultas individuais /cards/arena/:id por carga (10/s → ~1 min). */
const MAX_ARENA_LOOKUPS = 600;

export interface PoolEntry {
  key: string;
  card: LegalCard;
  owned: number;
  legal: boolean;
}

export interface PoolProgress {
  phase: 'cache' | 'offline' | 'names' | 'arena' | 'done';
  done: number;
  total: number;
}

export interface PoolResult {
  entries: PoolEntry[];
  /** arenaIds que não viraram carta (cosméticos, cartas removidas, sem rede...). */
  unresolved: number;
}

interface PoolCache {
  byKey: Record<string, LegalCard>;
  idToKey: Record<string, string>;
  /** arenaId → quando o Scryfall respondeu 404; tenta de novo após DEAD_ID_TTL_MS. */
  deadIds: Record<string, number>;
}

export function poolKey(name: string): string {
  return (name || '').split(' // ')[0].trim().toLowerCase();
}

function slim(card: LegalCard): LegalCard {
  return {
    id: card.id,
    arena_id: card.arena_id,
    name: card.name,
    mana_cost: card.mana_cost,
    cmc: card.cmc,
    type_line: card.type_line,
    oracle_text: card.oracle_text,
    colors: card.colors,
    color_identity: card.color_identity,
    rarity: card.rarity,
    set: card.set,
    collector_number: card.collector_number,
    image_uris: card.image_uris,
    card_faces: card.card_faces,
    legalities: card.legalities,
    games: card.games,
    keywords: card.keywords,
    edhrec_rank: card.edhrec_rank,
    is_alchemy: card.is_alchemy,
    power: card.power,
    toughness: card.toughness,
    loyalty: card.loyalty,
  };
}

let memo: { signature: string; result: PoolResult } | null = null;
let inFlight: { signature: string; promise: Promise<PoolResult> } | null = null;

function signatureOf(collection: PlayerCollection): string {
  return `${collection.lastUpdated}|${collection.totalUniqueCards}|${Object.keys(collection.cards || {}).length}|${Object.keys(collection.cardNames || {}).length}`;
}

export function invalidateCollectionPool(): void {
  memo = null;
}

export function loadCollectionPool(
  collection: PlayerCollection,
  onProgress?: (p: PoolProgress) => void
): Promise<PoolResult> {
  const signature = signatureOf(collection);
  if (memo?.signature === signature) return Promise.resolve(memo.result);
  if (inFlight?.signature === signature) return inFlight.promise;
  const promise = buildPool(collection, onProgress)
    .then((result) => {
      memo = { signature, result };
      return result;
    })
    .finally(() => {
      if (inFlight?.promise === promise) inFlight = null;
    });
  inFlight = { signature, promise };
  return promise;
}

async function buildPool(
  collection: PlayerCollection,
  onProgress?: (p: PoolProgress) => void
): Promise<PoolResult> {
  const cache: PoolCache = (await getOfflineApiCache<PoolCache>(CACHE_KEY).catch(() => null)) || {
    byKey: {},
    idToKey: {},
    deadIds: {},
  };
  const now = Date.now();
  const dead = new Set(
    Object.entries(cache.deadIds || {})
      .filter(([, at]) => now - at < DEAD_ID_TTL_MS)
      .map(([id]) => Number(id))
  );
  let cacheDirty = false;
  const remember = (card: LegalCard, arenaId?: number) => {
    if (isNonGameCardObject(card)) return '';
    const k = poolKey(card.name);
    if (!k) return k;
    if (!cache.byKey[k]) {
      cache.byKey[k] = slim(arenaId && !card.arena_id ? { ...card, arena_id: arenaId } : card);
      cacheDirty = true;
    }
    if (arenaId && cache.idToKey[arenaId] !== k) {
      cache.idToKey[arenaId] = k;
      cacheDirty = true;
    }
    return k;
  };

  const ownedByKey = new Map<string, number>();
  const addOwned = (k: string, qty: number) => {
    if (!k || qty <= 0) return;
    ownedByKey.set(k, Math.min(4, (ownedByKey.get(k) || 0) + qty));
  };

  const ids = Object.entries(collection.cards || {})
    .map(([id, qty]) => [Number(id), Number(qty)] as const)
    .filter(([id, qty]) => id > 0 && qty > 0);
  const total = ids.length;

  // 1. cache da Forja
  onProgress?.({ phase: 'cache', done: 0, total });
  let pending: (readonly [number, number])[] = [];
  for (const entry of ids) {
    const k = cache.idToKey[entry[0]];
    if (k && cache.byKey[k]) addOwned(k, entry[1]);
    else if (!dead.has(entry[0])) pending.push(entry);
  }

  // 2. base offline por arenaId
  if (pending.length) {
    onProgress?.({ phase: 'offline', done: total - pending.length, total });
    const offline = await getOfflineCardsByArenaIds(pending.map(([id]) => id)).catch(() => new Map());
    const rest: typeof pending = [];
    for (const entry of pending) {
      const card = offline.get(entry[0]) as LegalCard | undefined;
      if (card) addOwned(remember(card, entry[0]), entry[1]);
      else rest.push(entry);
    }
    pending = rest;
  }

  // 3. por nome (mapa arenaId→nome; e cardNames quando a coleção só tem nomes)
  const nameMap = getArenaIdNameMap();
  const byName = new Map<string, { qty: number; ids: number[] }>();
  const stillPending: typeof pending = [];
  for (const entry of pending) {
    const name = nameMap[String(entry[0])];
    if (!name) {
      stillPending.push(entry);
      continue;
    }
    const k = poolKey(name);
    const cur = byName.get(k) || { qty: 0, ids: [] };
    cur.qty += entry[1];
    cur.ids.push(entry[0]);
    byName.set(k, cur);
  }
  pending = stillPending;
  if (ids.length === 0 && collection.cardNames) {
    for (const [name, qty] of Object.entries(collection.cardNames)) {
      if (name.includes(' // ')) continue; // a chave da face da frente também existe
      const k = poolKey(name);
      if (cache.byKey[k]) addOwned(k, qty);
      else byName.set(k, { qty, ids: [] });
    }
  }
  if (byName.size) {
    onProgress?.({ phase: 'names', done: total - pending.length - byName.size, total });
    const names = Array.from(byName.keys());
    const offline = await getOfflineCardsBatch(names).catch(() => new Map());
    const needNet: string[] = [];
    for (const k of names) {
      const card = (offline.get(k) as LegalCard | undefined) || undefined;
      if (card) {
        const info = byName.get(k)!;
        const rk = remember(card, info.ids[0]);
        info.ids.slice(1).forEach((id) => (cache.idToKey[id] = rk));
        addOwned(rk, info.qty);
      } else needNet.push(k);
    }
    if (needNet.length && navigator.onLine !== false) {
      // Em blocos para mostrar progresso (5 mil cartas levam ~1 min na primeira vez).
      const fetched = new Map<string, LegalCard>();
      const base = total - pending.length - needNet.length;
      for (let i = 0; i < needNet.length; i += 300) {
        onProgress?.({ phase: 'names', done: base + i, total });
        const part = await batchFetchScryfallCards(needNet.slice(i, i + 300)).catch(() => new Map<string, LegalCard>());
        for (const [k, v] of part) fetched.set(k, v);
      }
      for (const k of needNet) {
        const card = fetched.get(k) || fetched.get(k.replace(/^a-/, ''));
        const info = byName.get(k)!;
        if (!card) {
          info.ids.forEach((id) => pending.push([id, 0]));
          continue;
        }
        const rk = remember(card, info.ids[0]);
        info.ids.slice(1).forEach((id) => (cache.idToKey[id] = rk));
        addOwned(rk, info.qty);
      }
      // ids cujo nome falhou: tentar por /cards/arena com a quantidade original
      pending = pending.map(([id]) => [id, collection.cards[id] || 0] as const).filter(([, q]) => q > 0);
    } else {
      for (const k of needNet) byName.get(k)!.ids.forEach((id) => pending.push([id, collection.cards[id] || 0]));
    }
  }

  // 4. /cards/arena/:id
  let unresolved = 0;
  if (pending.length && navigator.onLine !== false) {
    const batch = pending.slice(0, MAX_ARENA_LOOKUPS);
    unresolved += pending.length - batch.length;
    const learned: Record<string, string> = {};
    let done = total - pending.length;
    for (const [id, qty] of batch) {
      try {
        const res = await scryfallFetch(`https://api.scryfall.com/cards/arena/${id}`);
        if (res.status === 404) {
          dead.add(id);
          cacheDirty = true;
          unresolved++;
        } else if (res.ok) {
          const card = normalizeScryfallRaw(await res.json());
          learned[String(id)] = card.name;
          addOwned(remember(card, id), qty);
        } else unresolved++;
      } catch {
        unresolved++;
      }
      done++;
      if (done % 20 === 0) onProgress?.({ phase: 'arena', done, total });
    }
    rememberArenaIdNames(learned);
  } else unresolved += pending.length;

  if (cacheDirty) {
    const prev = cache.deadIds || {};
    cache.deadIds = Object.fromEntries(Array.from(dead, (id) => [String(id), prev[id] && now - prev[id] < DEAD_ID_TTL_MS ? prev[id] : now]));
    await setOfflineApiCache(CACHE_KEY, cache);
  }

  const entries: PoolEntry[] = [];
  for (const [k, owned] of ownedByKey) {
    const card = cache.byKey[k];
    if (!card || isBasicLandCard(card)) continue;
    // Possuir a carta no Arena já prova que ela existe lá: só a legalidade do formato importa
    // (a impressão resolvida por nome pode ser a de papel, sem "arena" em games).
    entries.push({ key: k, card, owned, legal: isCardLegalForFormat(card, 'brawl', false) });
  }
  onProgress?.({ phase: 'done', done: total, total });
  return { entries, unresolved };
}

const MECHANIC_QUERY_FALLBACK: Partial<Record<MechanicId, string>> = {
  tokens: '(o:create o:token)',
  lifegain: '(o:"gain" o:"life" OR kw:lifelink)',
  lands: '(t:land -t:basic)',
};

const craftableCache = new Map<string, { cards: LegalCard[]; hasMore: boolean }>();

/**
 * Cartas do Arena legais em Brawl com a mecânica, dentro da identidade de cor,
 * ordenadas por popularidade no EDHREC. Usada para mostrar o que vale craftar.
 */
export async function searchCraftableByMechanic(
  mechanic: MechanicId | null,
  colors: string[],
  page = 1,
  text = '',
  asCommander = false,
  rarities: string[] = []
): Promise<{ cards: LegalCard[]; hasMore: boolean }> {
  const parts: string[] = [];
  if (mechanic) {
    const def = MECHANICS_BY_ID[mechanic];
    const tags = def.otags;
    const clause = tags.length
      ? `(${tags.map((t) => `otag:${t}`).join(' OR ')})`
      : MECHANIC_QUERY_FALLBACK[mechanic] || '';
    if (clause) parts.push(clause);
  }
  // Texto livre vira busca por nome/texto; aspas e parênteses saem para não quebrar a consulta.
  const free = text.replace(/["()]/g, ' ').trim();
  if (free) parts.push(free.split(/\s+/).map((w) => (/^[a-z]+[:<>=]/i.test(w) ? `"${w}"` : w)).join(' '));
  parts.push('legal:brawl', 'game:arena');
  if (rarities.length) parts.push(`(${rarities.map((r) => `r:${r}`).join(' OR ')})`);
  if (asCommander) parts.push('is:commander');
  // Comandante: as cores marcadas são as que ele precisa ter (id>=); no deck, a identidade do comandante limita (id<=).
  if (asCommander) {
    if (colors.length) parts.push(`id>=${colors.join('').toLowerCase()}`);
  } else parts.push(`id<=${colors.length ? colors.join('').toLowerCase() : 'c'}`);
  if (mechanic === 'removal') parts.push('-otag:sweeper');
  const q = parts.join(' ');
  const cacheKey = `${q}|${page}`;
  const hit = craftableCache.get(cacheKey);
  if (hit) return hit;
  const res = await scryfallFetch(
    `https://api.scryfall.com/cards/search?q=${encodeURIComponent(q)}&order=edhrec&page=${page}`
  );
  if (res.status === 404) return { cards: [], hasMore: false };
  if (!res.ok) throw new Error(`Scryfall respondeu ${res.status}`);
  const json = await res.json();
  const out = {
    cards: (json.data || []).map(normalizeScryfallRaw).map(slim) as LegalCard[],
    hasMore: Boolean(json.has_more),
  };
  craftableCache.set(cacheKey, out);
  return out;
}

/** Comandantes possíveis no Brawl entre as cartas possuídas. */
export function isBrawlCommanderCandidate(card: LegalCard): boolean {
  // "restricted" no Brawl = pode ir no deck, mas não como comandante (ex.: Nadu, Winged Wisdom).
  const leg = (card.legalities || {}) as Record<string, string | undefined>;
  if ((leg.competitivebrawl ?? leg.brawl) === 'restricted') return false;
  const type = (card.card_faces?.[0]?.type_line || card.type_line || '').toLowerCase();
  const text = (card.oracle_text || '').toLowerCase();
  if (text.includes('can be your commander')) return true;
  if (!type.includes('legendary')) return false;
  return type.includes('creature') || type.includes('planeswalker');
}
