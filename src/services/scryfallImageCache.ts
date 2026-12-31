import type { Card, CardFace, MTGARarity } from '../types';
import { scryfallFetch } from './scryfallClient';

const NON_GAME_LAYOUTS = new Set(['art_series', 'token', 'double_faced_token', 'emblem', 'vanguard', 'planar', 'scheme']);

/**
 * Objetos do Scryfall que não são cartas jogáveis (Art Series, fichas, emblemas...).
 * Art Series tem o mesmo nome da carta ("X // X") e tipo "Card // Card": sem este filtro
 * a arte assinada toma o lugar da carta em caches por nome.
 */
export function isNonGameCardObject(raw: { layout?: string; type_line?: string } | null | undefined): boolean {
  if (!raw) return false;
  if (raw.layout && NON_GAME_LAYOUTS.has(String(raw.layout).toLowerCase())) return true;
  return /^card(?: \/\/ card)?$/i.test(String(raw.type_line || '').trim());
}

const SPECIAL_FRAME_EFFECTS = new Set(['showcase', 'extendedart', 'inverted', 'etched', 'shatteredglass', 'fullart']);

/**
 * Impressão com tratamento especial (borderless, showcase, arte estendida, invertida, etched,
 * full art, "booster fun"). Nunca deve ser a imagem padrão de uma carta: só serve de último
 * recurso quando não existe impressão de moldura normal.
 */
export function isSpecialPrinting(
  raw:
    | { border_color?: string; full_art?: boolean; textless?: boolean; frame_effects?: string[]; promo_types?: string[] }
    | null
    | undefined
): boolean {
  if (!raw) return false;
  if (raw.border_color === 'borderless' || raw.full_art === true || raw.textless === true) return true;
  if (Array.isArray(raw.frame_effects) && raw.frame_effects.some((f) => SPECIAL_FRAME_EFFECTS.has(f))) return true;
  return Array.isArray(raw.promo_types) && raw.promo_types.includes('boosterfun');
}

export interface CachedImageUris {
  small?: string;
  normal?: string;
  large?: string;
  art_crop?: string;
}

export interface CachedCardMeta {
  name: string;
  layout?: string;
  type_line?: string;
  oracle_text?: string;
  mana_cost?: string;
  cmc?: number;
  colors?: string[];
  color_identity?: string[];
  rarity?: MTGARarity;
  set?: string;
  collector_number?: string;
  arena_id?: number;
  keywords?: string[];
  power?: string;
  toughness?: string;
  legalities?: Record<string, string>;
  image_uris?: CachedImageUris;
  card_faces?: CardFace[];
  /** Impressão especial (ver isSpecialPrinting): o texto serve, a imagem não. */
  special?: boolean;
}

// Cache de imagens/metadados no IndexedDB (api_cache). As chaves de localStorage abaixo
// são só de migração: versões anteriores gravavam lá e enchiam a cota de ~5 MB.
const IDB_IMG_KEY = 'scryfall_img_cache_v4';
const IDB_META_KEY = 'scryfall_meta_v5';
const LEGACY_IMG_KEY = 'mtgatutor_scryfall_img_cache_v4';
const LEGACY_META_KEY_V5 = 'mtgatutor_scryfall_meta_v5';
/** meta v4 podia trazer imagens de impressões especiais: migrado sem as imagens. */
const LEGACY_META_KEY_V4 = 'mtgatutor_scryfall_meta_v4';
const ARENA_PRINTINGS_KEY = 'mtgatutor_arena_printings_v1';
const MAX_STORED_ENTRIES = 12000;
const MAX_META_ENTRIES = 8000;

const memCache = new Map<string, CachedImageUris>();
const metaCache = new Map<string, CachedCardMeta>();
const printingHints = new Map<string, { set: string; cn: string }>();
const inFlightKeys = new Set<string>();
let cacheLoaded = false;
let persistTimer: ReturnType<typeof setTimeout> | null = null;

function ingestImages(parsed: Record<string, CachedImageUris> | null | undefined, overwrite: boolean) {
  if (!parsed || typeof parsed !== 'object') return;
  for (const [k, v] of Object.entries(parsed)) {
    if (v && (v.normal || v.small || v.art_crop) && (overwrite || !memCache.has(k))) memCache.set(k, v);
  }
}

function ingestMeta(parsed: Record<string, CachedCardMeta> | null | undefined, stripImages: boolean, overwrite: boolean) {
  if (!parsed || typeof parsed !== 'object') return;
  for (const [k, v0] of Object.entries(parsed)) {
    const v = stripImages && v0 ? { ...v0, image_uris: undefined } : v0;
    if (!v || !v.name || isNonGameCardObject(v) || (!overwrite && metaCache.has(k))) continue;
    metaCache.set(k, v);
    if (v.image_uris && (overwrite || !memCache.has(k))) memCache.set(k, v.image_uris);
  }
}

/** Lê o cache gravado no IndexedDB (sem bloquear a renderização). */
async function hydrateFromIdb() {
  try {
    const { getOfflineApiCache } = await import('./offlineDb');
    const [img, meta] = await Promise.all([
      getOfflineApiCache<Record<string, CachedImageUris>>(IDB_IMG_KEY),
      getOfflineApiCache<Record<string, CachedCardMeta>>(IDB_META_KEY),
    ]);
    // O que já está na memória é mais novo: não sobrescreve.
    ingestImages(img, false);
    ingestMeta(meta, false, false);
  } catch {
    // sem IndexedDB: segue só com a memória
  }
}

let idbHydration: Promise<void> = Promise.resolve();

/** Resolve quando o cache gravado no aparelho já está na memória (evita rebaixar tudo na abertura). */
export function whenCardCacheReady(): Promise<void> {
  ensureLoaded();
  return idbHydration;
}

function ensureLoaded() {
  if (cacheLoaded) return;
  cacheLoaded = true;
  // Migração: versões anteriores guardavam este cache no localStorage (limite de ~5 MB
  // dividido com coleção e decks). Lê uma vez, passa para o IndexedDB e libera o espaço.
  let migrated = false;
  try {
    const raw = localStorage.getItem(LEGACY_IMG_KEY);
    if (raw) {
      ingestImages(JSON.parse(raw), true);
      migrated = true;
    }
  } catch {
    // ignore storage errors
  }
  try {
    const rawMeta = localStorage.getItem(LEGACY_META_KEY_V5);
    if (rawMeta) {
      ingestMeta(JSON.parse(rawMeta), false, true);
      migrated = true;
    } else {
      const old = localStorage.getItem(LEGACY_META_KEY_V4);
      // v4 podia trazer imagens de impressões especiais: migra só o texto.
      if (old) ingestMeta(JSON.parse(old), true, true);
    }
  } catch {
    // ignore storage errors
  }
  try {
    for (const k of [LEGACY_IMG_KEY, LEGACY_META_KEY_V5, LEGACY_META_KEY_V4]) localStorage.removeItem(k);
  } catch {
    // ignore
  }
  if (migrated) schedulePersist();
  idbHydration = hydrateFromIdb();

  try {
    const rawPrintings = localStorage.getItem(ARENA_PRINTINGS_KEY);
    if (rawPrintings) {
      const parsed = JSON.parse(rawPrintings) as Record<string, string>;
      if (parsed && typeof parsed === 'object') {
        for (const [gid, val] of Object.entries(parsed)) {
          if (typeof val !== 'string') continue;
          const [set, cn] = val.split('|');
          if (set && set !== 'MTGA') {
            printingHints.set(gid, { set, cn: cn || '' });
          }
        }
      }
    }
  } catch {
    // ignore storage errors
  }
}

function schedulePersist() {
  if (persistTimer) return;
  persistTimer = setTimeout(() => {
    persistTimer = null;
    const img: Record<string, CachedImageUris> = {};
    for (const [k, v] of Array.from(memCache.entries()).slice(-MAX_STORED_ENTRIES)) img[k] = v;
    const meta: Record<string, CachedCardMeta> = {};
    for (const [k, v] of Array.from(metaCache.entries()).slice(-MAX_META_ENTRIES)) meta[k] = v;
    void import('./offlineDb')
      .then(({ setOfflineApiCache }) => Promise.all([setOfflineApiCache(IDB_IMG_KEY, img), setOfflineApiCache(IDB_META_KEY, meta)]))
      .catch(() => undefined);
  }, 1500);
}

export function normalizeCardImageKey(name: string): string {
  return name.split(' // ')[0].trim().toLowerCase();
}

export function getCachedCardImage(
  name?: string,
  grpId?: string | number,
  version: 'small' | 'normal' | 'large' | 'art_crop' = 'normal',
  exactPrinting = false
): string | undefined {
  ensureLoaded();

  if (grpId) {
    const byId = memCache.get(`arena:${grpId}`);
    if (byId) {
      return byId[version] || byId.normal || byId.small || byId.large;
    }
    if (exactPrinting) {
      return undefined;
    }
  }

  if (name) {
    const key = normalizeCardImageKey(name);
    const byName = memCache.get(key);
    if (byName) {
      return byName[version] || byName.normal || byName.small || byName.large;
    }
    if (/^a-/i.test(key)) {
      const stripped = key.replace(/^a-/i, '').trim();
      const byStripped = memCache.get(stripped);
      if (byStripped) {
        return byStripped[version] || byStripped.normal || byStripped.small || byStripped.large;
      }
    }
  }

  return undefined;
}

export function seedArenaMetaBatch(
  arenaMeta: Record<
    string,
    {
      n: string;
      s: string;
      r: string;
      t: string;
      m?: string;
      c?: number;
      cl?: string[];
      ci?: string[];
      cn?: string;
    }
  >
): void {
  ensureLoaded();
  for (const [grpId, info] of Object.entries(arenaMeta)) {
    if (!info || !info.n) continue;
    const setUpper = (info.s || 'MTGA').toUpperCase();
    const cnStr = info.cn || '';
    if (setUpper && setUpper !== 'MTGA') {
      printingHints.set(grpId, { set: setUpper, cn: cnStr });
    }
    let fixedTypeLine = info.t || '';
    if (/^battle$/i.test(fixedTypeLine) && !/^invasion of /i.test(info.n)) {
      fixedTypeLine = 'Sorcery';
    } else if (/^legendary tribal$/i.test(fixedTypeLine)) {
      fixedTypeLine = 'Legendary Planeswalker';
    }
    const meta: CachedCardMeta = {
      name: info.n,
      set: setUpper,
      rarity: (['common', 'uncommon', 'rare', 'mythic'].includes(info.r)
        ? info.r
        : 'common') as MTGARarity,
      type_line: fixedTypeLine,
      mana_cost: info.m || '',
      cmc: info.c ?? 0,
      colors: info.cl || [],
      color_identity: info.ci || [],
      collector_number: cnStr,
      arena_id: Number(grpId) || undefined,
    };
    const existing = metaCache.get(`arena:${grpId}`);
    if (existing?.image_uris) {
      meta.image_uris = existing.image_uris;
    }
    metaCache.set(`arena:${grpId}`, meta);
    const key = normalizeCardImageKey(info.n);
    if (key && !metaCache.has(key)) {
      metaCache.set(key, meta);
    }
  }
  try {
    const compact: Record<string, string> = {};
    for (const [gid, hint] of printingHints.entries()) {
      compact[gid] = `${hint.set}|${hint.cn}`;
    }
    localStorage.setItem(ARENA_PRINTINGS_KEY, JSON.stringify(compact));
  } catch {
    // ignore quota errors
  }
}

/** Set da impressão segundo o banco de cartas do próprio MTGA (enviado pelo sync do PC). */
export function getArenaPrintingSet(grpId: string | number): string | undefined {
  ensureLoaded();
  return printingHints.get(String(grpId))?.set;
}

export function getCachedCardMeta(
  name?: string,
  grpId?: string | number,
  exactPrinting = false
): CachedCardMeta | undefined {
  ensureLoaded();
  if (grpId) {
    const byId = metaCache.get(`arena:${grpId}`);
    if (byId) return byId;
    if (exactPrinting) return undefined;
  }
  if (name) {
    const key = normalizeCardImageKey(name);
    const byName = metaCache.get(key);
    if (byName) return byName;
    if (/^a-/i.test(key)) {
      const stripped = key.replace(/^a-/i, '').trim();
      const byStripped = metaCache.get(stripped);
      if (byStripped) return byStripped;
    }
  }
  return undefined;
}

export function cachedMetaToCard(meta: CachedCardMeta, fallbackName: string): Card {
  return {
    id: meta.name || fallbackName,
    arena_id: meta.arena_id,
    name: meta.name || fallbackName,
    mana_cost: meta.mana_cost || '',
    cmc: meta.cmc ?? 0,
    type_line: meta.type_line || '',
    oracle_text: meta.oracle_text || '',
    colors: meta.colors || [],
    color_identity: meta.color_identity || [],
    rarity: meta.rarity || 'common',
    set: (meta.set || '').toUpperCase(),
    collector_number: meta.collector_number || '',
    image_uris: meta.image_uris as any,
    card_faces: meta.card_faces,
    legalities: meta.legalities,
  };
}

export function setCachedCardImage(
  name: string | undefined,
  grpId: string | number | undefined,
  uris: CachedImageUris
) {
  ensureLoaded();
  if (!uris.normal && !uris.small && !uris.art_crop && !uris.large) return;

  if (grpId) {
    memCache.set(`arena:${grpId}`, uris);
  }
  if (name) {
    const key = normalizeCardImageKey(name);
    if (key) {
      if (!grpId || !memCache.has(key)) {
        memCache.set(key, uris);
      }
      if (/^a-/i.test(key)) {
        const stripped = key.replace(/^a-/i, '').trim();
        if (stripped && !memCache.has(stripped)) {
          memCache.set(stripped, uris);
        }
      }
    }
  }
  schedulePersist();
}

function extractUris(raw: any): CachedImageUris | undefined {
  const src = raw?.image_uris || raw?.card_faces?.[0]?.image_uris;
  if (!src) return undefined;
  return {
    small: src.small,
    normal: src.normal,
    large: src.large,
    art_crop: src.art_crop,
  };
}

function extractMeta(raw: any): CachedCardMeta {
  return {
    name: raw.name,
    layout: raw.layout,
    type_line: raw.type_line || '',
    oracle_text:
      raw.oracle_text ||
      raw.card_faces?.map((f: any) => f.oracle_text).filter(Boolean).join('\n//\n') ||
      '',
    mana_cost: raw.mana_cost || raw.card_faces?.[0]?.mana_cost || '',
    cmc: raw.cmc ?? 0,
    colors: raw.colors || raw.card_faces?.[0]?.colors || [],
    color_identity: raw.color_identity || [],
    rarity: (raw.rarity as MTGARarity) || 'common',
    set: (raw.set || '').toUpperCase(),
    collector_number: raw.collector_number || '',
    arena_id: raw.arena_id,
    keywords: Array.isArray(raw.keywords) ? raw.keywords : [],
    power: raw.power,
    toughness: raw.toughness,
    legalities: raw.legalities,
    image_uris: extractUris(raw),
    card_faces: raw.card_faces,
    special: isSpecialPrinting(raw),
  };
}

function storeMeta(
  aliasName: string | undefined,
  grpId: string | number | undefined,
  meta: CachedCardMeta,
  allowSpecial = true
) {
  if (isNonGameCardObject(meta)) return;
  ensureLoaded();
  if (meta.special && !allowSpecial) {
    // Impressão especial: guarda só o texto. A imagem fica para a impressão normal
    // (etapas seguintes, por nome); se nenhuma existir, a etapa final aceita esta.
    const key = grpId ? `arena:${grpId}` : '';
    if (key && !metaCache.get(key)?.image_uris) metaCache.set(key, { ...meta, image_uris: undefined });
    schedulePersist();
    return;
  }
  if (grpId) {
    const existingArena = metaCache.get(`arena:${grpId}`);
    metaCache.set(
      `arena:${grpId}`,
      existingArena && existingArena.set && existingArena.set !== 'MTGA'
        ? {
            ...meta,
            name: existingArena.name || meta.name,
            set: existingArena.set,
            collector_number: existingArena.collector_number || meta.collector_number,
            rarity: existingArena.rarity || meta.rarity,
          }
        : meta
    );
  }
  if (meta.arena_id) {
    metaCache.set(`arena:${meta.arena_id}`, meta);
  }
  const names = [meta.name, aliasName].filter(Boolean) as string[];
  for (const n of names) {
    const key = normalizeCardImageKey(n);
    if (key) {
      metaCache.set(key, meta);
      if (/^a-/i.test(key)) {
        const stripped = key.replace(/^a-/i, '').trim();
        if (stripped && !metaCache.has(stripped)) {
          metaCache.set(stripped, meta);
        }
      }
    }
  }
  if (meta.image_uris) {
    setCachedCardImage(aliasName || meta.name, grpId || meta.arena_id, meta.image_uris);
  }
  schedulePersist();
}

type ScryfallCollectionIdentifier =
  | { name: string }
  | { arena_id: number }
  | { set: string; collector_number: string }
  | { name: string; set: string };

async function fetchScryfallCollectionChunk(
  identifiers: ScryfallCollectionIdentifier[]
): Promise<any[]> {
  if (identifiers.length === 0) return [];
  const cleanIdentifiers = identifiers.filter((id) => {
    // Scryfall /cards/collection does not support arena_id identifiers (returns HTTP 400)
    if ('arena_id' in id) return false;
    if ('set' in id && 'collector_number' in id) {
      return Boolean(id.set && id.set.length >= 3 && id.set !== 'mtga' && id.collector_number);
    }
    if ('name' in id && 'set' in id) {
      return Boolean(id.name && id.name.trim() && id.set && id.set.length >= 3 && id.set !== 'mtga');
    }
    if ('name' in id) return Boolean(id.name && id.name.trim());
    return false;
  });
  if (cleanIdentifiers.length === 0) return [];
  const allResults: any[] = [];
  for (let i = 0; i < cleanIdentifiers.length; i += 75) {
    const slice = cleanIdentifiers.slice(i, i + 75);
    let hitRateLimit = false;
    for (let attempt = 0; attempt < 2; attempt++) {
      try {
        const res = await scryfallFetch('https://api.scryfall.com/cards/collection', {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            'Accept': 'application/json',
          },
          body: JSON.stringify({ identifiers: slice }),
        });
        if (res.status === 429) {
          hitRateLimit = true;
          break;
        }
        if (!res.ok) break;
        const json = await res.json();
        if (Array.isArray(json.data)) {
          allResults.push(...json.data);
        }
        break;
      } catch {
        // Network error or CORS-blocked 429 from Scryfall: stop hammering immediately
        hitRateLimit = true;
        break;
      }
    }
    if (hitRateLimit) break;
  }
  return allResults;
}

function normalizeCollectorNumber(cn?: string): string {
  return String(cn || '').trim().replace(/^0+(?=\d)/, '').toLowerCase();
}

function getPrintingHint(
  frontName: string,
  grpId?: string | number
): { setCode: string; normCn: string } | null {
  const localMeta = getCachedCardMeta(frontName, grpId, Boolean(grpId));
  const hint = grpId ? printingHints.get(String(grpId)) : undefined;
  const setCode = (localMeta?.set || hint?.set || '').trim().toLowerCase();
  if (!setCode || setCode === 'mtga') return null;
  const normCn = normalizeCollectorNumber(localMeta?.collector_number || hint?.cn);
  return { setCode, normCn };
}

/**
 * Batch-resolves card metadata & CDN image URIs from Scryfall (/cards/collection) in chunks of 75.
 * Calls onBatchUpdate after each chunk so UI updates progressively with zero rate-limit cascade.
 */
export async function resolveCardImagesBatch(
  items: { name: string; grpId?: string | number }[],
  onBatchUpdate?: () => void
): Promise<boolean> {
  ensureLoaded();

  const pending: { name: string; frontName: string; grpId?: string | number; trackKey: string }[] = [];
  const seenKeys = new Set<string>();

  for (const item of items) {
    const frontName = (item.name || '').split(' // ')[0].trim();
    if (!frontName || frontName.toLowerCase() === 'unknown card') continue;

    const exact = Boolean(item.grpId);
    if (getCachedCardMeta(frontName, item.grpId, exact) && getCachedCardImage(frontName, item.grpId, 'normal', exact)) {
      continue;
    }

    const trackKey = item.grpId ? `arena:${item.grpId}` : normalizeCardImageKey(frontName);
    if (inFlightKeys.has(trackKey) || seenKeys.has(trackKey)) continue;

    seenKeys.add(trackKey);
    pending.push({ name: item.name, frontName, grpId: item.grpId, trackKey });
  }

  if (pending.length === 0) return false;

  let updatedAny = false;
  // Falta imagem OU dados: só a imagem deixava cartas sem tipo/raridade/cor para sempre.
  const isUnresolved = (p: { frontName: string; grpId?: string | number }) =>
    !getCachedCardImage(p.frontName, p.grpId, 'normal', Boolean(p.grpId)) ||
    !getCachedCardMeta(p.frontName, p.grpId, Boolean(p.grpId));

  for (let i = 0; i < pending.length; i += 75) {
    const rawChunk = pending.slice(i, i + 75);
    const activeChunk = rawChunk.filter((p) => {
      if (inFlightKeys.has(p.trackKey)) return false;
      const exact = Boolean(p.grpId);
      return !(
        getCachedCardMeta(p.frontName, p.grpId, exact) &&
        getCachedCardImage(p.frontName, p.grpId, 'normal', exact)
      );
    });
    if (activeChunk.length === 0) continue;

    for (const p of activeChunk) {
      inFlightKeys.add(p.trackKey);
    }

    let chunkUpdated = false;
    try {
      // Stage 1: Exact arena_id lookup (or name when no grpId)
      const identifiers: ScryfallCollectionIdentifier[] = activeChunk.map((p) => {
        const numId = p.grpId ? Number(p.grpId) : NaN;
        return Number.isFinite(numId) && numId > 0 ? { arena_id: numId } : { name: p.frontName };
      });
      const data = await fetchScryfallCollectionChunk(identifiers);

      for (const raw of data) {
        const meta = extractMeta(raw);
        storeMeta(raw.name, raw.arena_id, meta);
        chunkUpdated = true;
        updatedAny = true;
      }

      // Stage 2A: Exact set + collector_number lookup from MTGA SQLite metadata (for printings missing arena_id in Scryfall)
      const unresolvedAfterArenaId = activeChunk.filter(isUnresolved);
      if (unresolvedAfterArenaId.length > 0) {
        const setCnIdentifiers: { set: string; collector_number: string }[] = [];
        const seenSetCn = new Set<string>();
        for (const p of unresolvedAfterArenaId) {
          const hint = getPrintingHint(p.frontName, p.grpId);
          if (hint && hint.normCn) {
            const k = `${hint.setCode}#${hint.normCn}`;
            if (!seenSetCn.has(k)) {
              seenSetCn.add(k);
              setCnIdentifiers.push({ set: hint.setCode, collector_number: hint.normCn });
            }
          }
        }
        if (setCnIdentifiers.length > 0) {
          const setCnData = await fetchScryfallCollectionChunk(setCnIdentifiers);
          const bySetCn = new Map<string, CachedCardMeta>();
          for (const raw of setCnData) {
            const meta = extractMeta(raw);
            storeMeta(raw.name, raw.arena_id, meta, false);
            const k = `${(raw.set || '').toLowerCase()}#${normalizeCollectorNumber(raw.collector_number)}`;
            bySetCn.set(k, meta);
          }
          for (const p of unresolvedAfterArenaId) {
            const hint = getPrintingHint(p.frontName, p.grpId);
            if (!hint || !hint.normCn) continue;
            const matched = bySetCn.get(`${hint.setCode}#${hint.normCn}`);
            if (matched) {
              storeMeta(p.frontName, p.grpId, matched, false);
              chunkUpdated = true;
              updatedAny = true;
            }
          }
        }
      }

      // Stage 2B: Name + set lookup for any remaining printing where collector_number differed
      const unresolvedAfterSetCn = activeChunk.filter(isUnresolved);
      if (unresolvedAfterSetCn.length > 0) {
        const nameSetIdentifiers: { name: string; set: string }[] = [];
        const seenNameSet = new Set<string>();
        for (const p of unresolvedAfterSetCn) {
          const hint = getPrintingHint(p.frontName, p.grpId);
          if (!hint) continue;
          const stripped = p.frontName.replace(/^a-/i, '').trim();
          if (stripped) {
            const k = `${normalizeCardImageKey(stripped)}#${hint.setCode}`;
            if (!seenNameSet.has(k)) {
              seenNameSet.add(k);
              nameSetIdentifiers.push({ name: stripped, set: hint.setCode });
            }
          }
        }
        if (nameSetIdentifiers.length > 0) {
          const nameSetData = await fetchScryfallCollectionChunk(nameSetIdentifiers);
          const byNameSet = new Map<string, CachedCardMeta>();
          for (const raw of nameSetData) {
            const meta = extractMeta(raw);
            storeMeta(raw.name, raw.arena_id, meta, false);
            byNameSet.set(`${normalizeCardImageKey(raw.name)}#${(raw.set || '').toLowerCase()}`, meta);
          }
          for (const p of unresolvedAfterSetCn) {
            const hint = getPrintingHint(p.frontName, p.grpId);
            if (!hint) continue;
            const strippedKey = normalizeCardImageKey(p.frontName.replace(/^a-/i, '').trim());
            const matched =
              byNameSet.get(`${strippedKey}#${hint.setCode}`) ||
              byNameSet.get(`${normalizeCardImageKey(p.frontName)}#${hint.setCode}`);
            if (matched) {
              storeMeta(p.frontName, p.grpId, matched, false);
              chunkUpdated = true;
              updatedAny = true;
            }
          }
        }
      }

      // Stage 3: Final name fallback for A- Alchemy cards or Arena-exclusive set codes unindexed by Scryfall
      const unresolvedFinal = activeChunk.filter(isUnresolved);
      if (unresolvedFinal.length > 0) {
        const fallbackIdentifiers: { name: string }[] = [];
        const seenFallbackNames = new Set<string>();
        for (const p of unresolvedFinal) {
          const stripped = p.frontName.replace(/^a-/i, '').trim();
          if (stripped && !seenFallbackNames.has(stripped.toLowerCase())) {
            seenFallbackNames.add(stripped.toLowerCase());
            fallbackIdentifiers.push({ name: stripped });
          }
          if (/^a-/i.test(p.frontName)) {
            const aSpace = p.frontName.replace(/^a-/i, 'A ').trim();
            if (aSpace && !seenFallbackNames.has(aSpace.toLowerCase())) {
              seenFallbackNames.add(aSpace.toLowerCase());
              fallbackIdentifiers.push({ name: aSpace });
            }
          }
        }
        const fallbackData = await fetchScryfallCollectionChunk(fallbackIdentifiers);
        const byName = new Map<string, CachedCardMeta>();
        for (const raw of fallbackData) {
          const meta = extractMeta(raw);
          storeMeta(raw.name, raw.arena_id, meta);
          byName.set(normalizeCardImageKey(raw.name), meta);
        }
        for (const p of unresolvedFinal) {
          const lookupKey = normalizeCardImageKey(p.frontName.replace(/^a-/i, '').trim());
          const aSpaceKey = /^a-/i.test(p.frontName)
            ? normalizeCardImageKey(p.frontName.replace(/^a-/i, 'A ').trim())
            : '';
          const matched =
            byName.get(lookupKey) ||
            (aSpaceKey ? byName.get(aSpaceKey) : undefined) ||
            byName.get(normalizeCardImageKey(p.frontName));
          if (matched) {
            storeMeta(p.frontName, p.grpId, matched);
            chunkUpdated = true;
            updatedAny = true;
          }
        }
      }

      if (chunkUpdated) {
        onBatchUpdate?.();
      }
    } finally {
      for (const p of activeChunk) {
        inFlightKeys.delete(p.trackKey);
      }
    }

    if (i + 75 < pending.length) {
      await new Promise((r) => setTimeout(r, 120));
    }
  }

  return updatedAny;
}
