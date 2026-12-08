import { scryfallFetch } from './scryfallClient';
import { getArenaPrintingSet } from './scryfallImageCache';
import type { LocalCardEntry } from './scryfallCardFilter';

/**
 * Completude de set no estilo do MTGA: conta cartas únicas do set (sem terrenos básicos e sem
 * variantes de arte), e uma carta conta como "tenho" quando há ao menos 1 cópia daquela impressão
 * do set na coleção. O roster vem da Scryfall (game:arena) e fica salvo no aparelho.
 */

export type Rarity = 'common' | 'uncommon' | 'rare' | 'mythic';
export type ColorKey = 'W' | 'U' | 'B' | 'R' | 'G' | 'C';

export const RARITIES: Rarity[] = ['common', 'uncommon', 'rare', 'mythic'];
export const COLOR_KEYS: ColorKey[] = ['W', 'U', 'B', 'R', 'G', 'C'];

/** Uma carta do set: nome, arena_ids de todas as impressões do set, raridade e cores. */
interface RosterCard {
  n: string;
  ids: number[];
  r: Rarity;
  c: string;
}

interface StoredRoster {
  ts: number;
  cards: RosterCard[];
}

export interface Tally {
  owned: number;
  total: number;
}

export interface SetCompletion {
  code: string;
  owned: number;
  total: number;
  /** Cartas com as 4 cópias (playset). */
  playsets: number;
  pct: number;
  rarity: Record<Rarity, Tally>;
  color: Record<ColorKey, Tally>;
}

const ROSTER_KEY_PREFIX = 'mtgatutor_set_roster_v1_';
const RECENT_TTL_MS = 3 * 24 * 60 * 60 * 1000;
const RECENT_SET_MS = 90 * 24 * 60 * 60 * 1000;
const memRosters = new Map<string, RosterCard[]>();
/** Quando cada roster em memória foi gerado (para saber se um set recente precisa ser atualizado). */
const memTs = new Map<string, number>();
const inFlight = new Map<string, Promise<RosterCard[] | null>>();
/** Sets que o Scryfall disse não ter cartas no Arena (404): não perguntar de novo na sessão. */
const emptySets = new Set<string>();

// Índice embutido no app (scripts/build-set-rosters.mjs): todos os sets do Arena até o build.
type BundledCard = [string, number[], string, string];
const RARITY_BY_CHAR: Record<string, Rarity> = { c: 'common', u: 'uncommon', r: 'rare', m: 'mythic' };
type BundledMeta = [string, string, string, number, string];
let bundled: { ts: number; sets: Record<string, BundledCard[]>; meta: Record<string, BundledMeta> } | null = null;
let bundledPromise: Promise<boolean> | null = null;
const arenaIdToSet = new Map<number, string>();

/** Carrega (uma vez, em chunk separado) o índice embutido de sets. */
export function ensureBundledRosters(): Promise<boolean> {
  if (bundled) return Promise.resolve(true);
  if (!bundledPromise) {
    bundledPromise = import('../data/setRosters.json')
      .then((mod) => {
        const data = (mod.default ?? mod) as unknown as {
          generatedAt: string;
          sets: Record<string, BundledCard[]>;
          meta?: Record<string, BundledMeta>;
        };
        bundled = { ts: Date.parse(data.generatedAt) || 0, sets: data.sets, meta: data.meta || {} };
        for (const [code, cards] of Object.entries(data.sets)) {
          for (const card of cards) for (const id of card[1]) arenaIdToSet.set(id, code);
        }
        return true;
      })
      .catch(() => false);
  }
  return bundledPromise;
}

export interface BundledSetInfo {
  name: string;
  releasedAt: string;
  setType: string;
  digital: boolean;
  iconUrl: string;
}

/** Nome, lançamento, tipo e ícone do set vindos do índice embutido (não depende da rede). */
export function getBundledSetInfo(code: string): BundledSetInfo | null {
  const m = bundled?.meta[code.toUpperCase()];
  if (!m) return null;
  return { name: m[0], releasedAt: m[1], setType: m[2], digital: m[3] === 1, iconUrl: m[4] };
}

function fromBundle(code: string): RosterCard[] | null {
  const cards = bundled?.sets[code];
  if (!cards || cards.length === 0) return null;
  return cards.map(([n, ids, r, c]) => ({ n, ids, r: RARITY_BY_CHAR[r] || 'common', c }));
}

function readStored(code: string): StoredRoster | null {
  try {
    const raw = localStorage.getItem(ROSTER_KEY_PREFIX + code);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as StoredRoster;
    return Array.isArray(parsed.cards) && parsed.cards.length > 0 ? parsed : null;
  } catch {
    return null;
  }
}

/** Melhor roster disponível sem rede (memória, aparelho ou índice embutido), mesmo que antigo. */
export function getCachedRoster(code: string): RosterCard[] | null {
  const upper = code.toUpperCase();
  const mem = memRosters.get(upper);
  if (mem) return mem;
  const stored = readStored(upper);
  const bundleTs = bundled?.sets[upper] ? bundled.ts : -1;
  if (stored && stored.ts >= bundleTs) {
    memRosters.set(upper, stored.cards);
    memTs.set(upper, stored.ts);
    return stored.cards;
  }
  const fromIdx = fromBundle(upper);
  if (fromIdx) {
    memRosters.set(upper, fromIdx);
    memTs.set(upper, bundleTs);
    return fromIdx;
  }
  return null;
}

/** Sets recentes ainda ganham cartas na Scryfall; sets antigos não mudam mais. */
export function isRosterStale(code: string, releasedAt?: string): boolean {
  const upper = code.toUpperCase();
  if (!getCachedRoster(upper)) return true;
  const isRecent = !releasedAt || Date.now() - Date.parse(releasedAt) < RECENT_SET_MS;
  return isRecent && Date.now() - (memTs.get(upper) || 0) > RECENT_TTL_MS;
}

function cardColors(c: any): string[] {
  if (Array.isArray(c.colors)) return c.colors;
  if (Array.isArray(c.card_faces) && Array.isArray(c.card_faces[0]?.colors)) return c.card_faces[0].colors;
  return [];
}

function isMainSetNumber(cn: string, printedSize?: number): boolean {
  if (!printedSize) return true;
  if (!/^\d+$/.test(cn)) return false;
  return Number(cn) <= printedSize;
}

async function downloadRoster(code: string, printedSize?: number): Promise<RosterCard[] | null> {
  const byName = new Map<string, RosterCard & { main: boolean; cn: number }>();
  let url: string | null =
    `https://api.scryfall.com/cards/search?q=${encodeURIComponent(`set:${code.toLowerCase()} game:arena -t:basic`)}&unique=prints&order=set`;
  let pages = 0;
  while (url && pages < 12) {
    pages++;
    const res: Response = await scryfallFetch(url);
    if (!res.ok) {
      if (res.status === 404) return []; // set sem cartas no Arena
      return null;
    }
    const json: any = await res.json();
    for (const c of Array.isArray(json.data) ? json.data : []) {
      const name: string = c.name || '';
      if (!name) continue;
      const key = name.toLowerCase();
      const cnStr = String(c.collector_number || '');
      const main = isMainSetNumber(cnStr, printedSize);
      const cnNum = parseInt(cnStr, 10) || 99999;
      const arenaId = typeof c.arena_id === 'number' ? c.arena_id : undefined;
      const prev = byName.get(key);
      if (!prev) {
        byName.set(key, {
          n: name,
          ids: arenaId ? [arenaId] : [],
          r: (RARITIES.includes(c.rarity) ? c.rarity : 'common') as Rarity,
          c: cardColors(c).join(''),
          main,
          cn: cnNum,
        });
      } else {
        if (arenaId && !prev.ids.includes(arenaId)) prev.ids.push(arenaId);
        prev.main = prev.main || main;
        // Raridade e cores da impressão principal (menor número de colecionador).
        if (cnNum < prev.cn) {
          prev.cn = cnNum;
          prev.r = (RARITIES.includes(c.rarity) ? c.rarity : prev.r) as Rarity;
          prev.c = cardColors(c).join('');
        }
      }
    }
    url = json.has_more && json.next_page ? json.next_page : null;
  }

  // Cartas que só existem fora da numeração principal (promos de bundle etc.) não entram no MTGA.
  return Array.from(byName.values())
    .filter((c) => c.main)
    .map(({ n, ids, r, c }) => ({ n, ids, r, c }));
}

export async function loadRoster(
  code: string,
  opts: { printedSize?: number; releasedAt?: string } = {}
): Promise<RosterCard[] | null> {
  const upper = code.toUpperCase();
  if (!isRosterStale(upper, opts.releasedAt)) return getCachedRoster(upper);
  if (emptySets.has(upper)) return getCachedRoster(upper) || [];
  const pending = inFlight.get(upper);
  if (pending) return pending;

  const p = downloadRoster(upper, opts.printedSize)
    .then((cards) => {
      if (cards && cards.length === 0) emptySets.add(upper);
      if (cards && cards.length > 0) {
        memRosters.set(upper, cards);
        memTs.set(upper, Date.now());
        try {
          localStorage.setItem(ROSTER_KEY_PREFIX + upper, JSON.stringify({ ts: Date.now(), cards } satisfies StoredRoster));
        } catch {
          // sem espaço: fica só em memória nesta sessão
        }
      }
      // Sem rede: continua com o que já tinha (índice embutido ou cópia antiga).
      return cards && cards.length > 0 ? cards : getCachedRoster(upper) || cards;
    })
    .catch(() => getCachedRoster(upper))
    .finally(() => inFlight.delete(upper));
  inFlight.set(upper, p);
  return p;
}

/** Índices da coleção para cruzar com o roster: por arena_id e, como reserva, por nome dentro do set. */
export interface OwnershipIndex {
  byArenaId: Map<number, number>;
  bySetName: Map<string, number>;
}

const frontName = (lowerName: string) => lowerName.split(' // ')[0].trim();

/**
 * Set da impressão que o jogador tem. Com grpId, só vale o metadado daquela impressão exata;
 * enquanto ele não chega, o fallback por nome aponta para outra edição e é ignorado.
 */
export function setOfEntry(e: LocalCardEntry): string {
  const byIndex = e.grpId ? arenaIdToSet.get(Number(e.grpId)) : undefined;
  if (byIndex) return byIndex;
  // Sets recém-lançados ainda sem arena_id na Scryfall: vale o set que o próprio MTGA informou.
  const byArena = e.grpId ? getArenaPrintingSet(e.grpId) : undefined;
  if (byArena && byArena !== 'MTGA') return byArena;
  if (!e.meta?.set) return '';
  if (e.grpId && Number(e.meta.arena_id) !== Number(e.grpId)) return '';
  return e.meta.set.toUpperCase();
}

export function buildOwnershipIndex(entries: LocalCardEntry[]): OwnershipIndex {
  const byArenaId = new Map<number, number>();
  const bySetName = new Map<string, number>();
  for (const e of entries) {
    if (e.qty <= 0) continue;
    const id = Number(e.grpId || e.meta?.arena_id);
    if (id) byArenaId.set(id, Math.max(byArenaId.get(id) || 0, e.qty));
    const set = setOfEntry(e);
    if (set) {
      // Nome completo e só a frente (o MTGA às vezes manda só a frente de cartas de duas faces).
      const full = e.name.toLowerCase().trim();
      for (const n of new Set([full, frontName(full)])) {
        const k = `${set}|${n}`;
        bySetName.set(k, Math.max(bySetName.get(k) || 0, e.qty));
      }
    }
  }
  return { byArenaId, bySetName };
}

export function computeSetCompletion(code: string, roster: RosterCard[], index: OwnershipIndex): SetCompletion {
  const upper = code.toUpperCase();
  const rarity = Object.fromEntries(RARITIES.map((r) => [r, { owned: 0, total: 0 }])) as Record<Rarity, Tally>;
  const color = Object.fromEntries(COLOR_KEYS.map((k) => [k, { owned: 0, total: 0 }])) as Record<ColorKey, Tally>;
  let owned = 0;
  let playsets = 0;

  for (const card of roster) {
    let qty = 0;
    for (const id of card.ids) qty += index.byArenaId.get(id) || 0;
    if (qty === 0) {
      const full = card.n.toLowerCase();
      qty = index.bySetName.get(`${upper}|${full}`) || index.bySetName.get(`${upper}|${frontName(full)}`) || 0;
    }
    const has = qty > 0;
    if (has) owned++;
    if (qty >= 4) playsets++;

    rarity[card.r].total++;
    if (has) rarity[card.r].owned++;

    // Como no MTGA: carta multicolorida conta em cada uma das suas cores.
    const cols = card.c ? (card.c.split('') as ColorKey[]) : (['C'] as ColorKey[]);
    for (const k of cols) {
      if (!color[k]) continue;
      color[k].total++;
      if (has) color[k].owned++;
    }
  }

  const total = roster.length;
  return {
    code: upper,
    owned,
    total,
    playsets,
    pct: total > 0 ? Math.round((owned / total) * 1000) / 10 : 0,
    rarity,
    color,
  };
}
