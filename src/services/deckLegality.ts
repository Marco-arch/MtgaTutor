import type { Card, CardFace, MTGARarity, PlayerCollection } from '../types';
import { getOwnedCount } from './collectionStorage';
import {
  getOfflineCardByName,
  getOfflineCardsBatch,
  getOfflineCardsMatchingFilter,
} from './offlineDb';
import { scryfallFetch } from './scryfallClient';
import { isNonGameCardObject } from './scryfallImageCache';

export type RecommenderFormat =
  | 'brawl'
  | 'standard_brawl'
  | 'standard'
  | 'historic'
  | 'explorer'
  | 'timeless'
  | 'alchemy'
  | 'commander'
  | 'modern';

export type PlayStyle = 'all' | 'aggro' | 'midrange' | 'control' | 'combo';

export interface FormatDeckSpec {
  format: RecommenderFormat;
  scryfallKey: string;
  isSingleton: boolean;
  hasCommander: boolean;
  totalCards: number;
  mainboardTarget: number;
  targetLands: number;
  maxCopies: number;
}

export type LegalCard = Card & { games?: string[]; keywords?: string[] };

const SCRYFALL_BASE = 'https://api.scryfall.com';

const BASIC_LAND_SET = new Set([
  'plains',
  'island',
  'swamp',
  'mountain',
  'forest',
  'wastes',
  'snow-covered plains',
  'snow-covered island',
  'snow-covered swamp',
  'snow-covered mountain',
  'snow-covered forest',
]);

const UNLIMITED_COPIES_NAMES = new Set([
  'hare apparent',
  'slime against humanity',
  'rat colony',
  'relentless rats',
  'shadowborn apostle',
  'persistent petitioners',
  "dragon's approach",
  'tempest hawk',
  'cid, timeless artificer',
]);

const scryfallCardCache = new Map<string, LegalCard>();
const rolePoolCache = new Map<string, { lands: LegalCard[]; staples: LegalCard[] }>();
const rolePoolInFlight = new Map<string, Promise<{ lands: LegalCard[]; staples: LegalCard[] }>>();
const cmdQueryCache = new Map<string, { cards: LegalCard[]; hasMore: boolean }>();

/** Mantido por compatibilidade: a fila e o limite agora ficam no scryfallClient. */
function throttledScryfallFetch(url: string, init?: RequestInit): Promise<Response> {
  return scryfallFetch(url, init);
}

export function getFormatDeckSpec(format: RecommenderFormat): FormatDeckSpec {
  switch (format) {
    case 'brawl':
      return {
        format,
        scryfallKey: 'competitivebrawl',
        isSingleton: true,
        hasCommander: true,
        totalCards: 100,
        mainboardTarget: 99,
        targetLands: 37,
        maxCopies: 1,
      };
    case 'standard_brawl':
      return {
        format,
        scryfallKey: 'standardbrawl',
        isSingleton: true,
        hasCommander: true,
        totalCards: 60,
        mainboardTarget: 59,
        targetLands: 24,
        maxCopies: 1,
      };
    case 'commander':
      return {
        format,
        scryfallKey: 'commander',
        isSingleton: true,
        hasCommander: true,
        totalCards: 100,
        mainboardTarget: 99,
        targetLands: 37,
        maxCopies: 1,
      };
    case 'explorer':
      return {
        format,
        scryfallKey: 'pioneer',
        isSingleton: false,
        hasCommander: false,
        totalCards: 60,
        mainboardTarget: 60,
        targetLands: 24,
        maxCopies: 4,
      };
    default:
      return {
        format,
        scryfallKey: format,
        isSingleton: false,
        hasCommander: false,
        totalCards: 60,
        mainboardTarget: 60,
        targetLands: 24,
        maxCopies: 4,
      };
  }
}

export function normalizeDeckCardKey(name: string): string {
  return (name || '')
    .split(' // ')[0]
    .replace(/^a-/i, '')
    .trim()
    .toLowerCase();
}

export function isBasicLandCard(card: Pick<Card, 'name' | 'type_line'>): boolean {
  const n = (card.name || '').trim().toLowerCase();
  const tl = (card.type_line || '').toLowerCase();
  return BASIC_LAND_SET.has(n) || (tl.includes('basic') && tl.includes('land'));
}

const MONO_COLOR_POINTLESS_LANDS = new Set<string>([
  'command tower',
  'exotic orchard',
  'path of ancestry',
  'reflecting pool',
  'mana confluence',
  'city of brass',
  'thran portal',
  'fabled passage',
  'evolving wilds',
  'terramorphic expanse',
  'shire terrace',
  'escape tunnel',
  'promising vein',
  'prismatic vista',
  'myriad landscape',
  'gateway plaza',
  'rupture spire',
  'transguild promenade',
  'grand coliseum',
  'cascading cataracts',
  'pillar of the paruns',
]);

/**
 * Extracts the mana colors a land can produce (or fetch) for deck mana-base validation.
 */
export function getLandProducedColors(card: Pick<Card, 'name' | 'type_line' | 'oracle_text' | 'color_identity'>, fallbackColors: string[] = []): string[] {
  const text = `${card.oracle_text || ''} ${card.type_line || ''}`.toLowerCase();
  if (/any color|mana of any type/i.test(text)) {
    return fallbackColors.length > 0 ? fallbackColors : ['W', 'U', 'B', 'R', 'G'];
  }
  // Só conta o que o terreno PRODUZ: símbolos depois de "Add" e tipos básicos do terreno.
  // A identidade de cor não serve (ex.: Skemfar Elderhall é B/G pela habilidade, mas só gera G).
  const cols = new Set<string>();
  const oracle = (card.oracle_text || '').toLowerCase();
  for (const m of oracle.matchAll(/\badd\b([^.\n]*)/g)) {
    for (const s of m[1].matchAll(/\{([wubrg])\}/g)) cols.add(s[1].toUpperCase());
  }
  const types = (card.type_line || '').toLowerCase();
  const byType: [string, string][] = [['plains', 'W'], ['island', 'U'], ['swamp', 'B'], ['mountain', 'R'], ['forest', 'G']];
  for (const [word, c] of byType) {
    if (types.includes(word) || (oracle.includes('search your library') && oracle.includes(word))) cols.add(c);
  }
  return cols.size > 0 ? Array.from(cols) : fallbackColors;
}

/**
 * Returns true if a non-basic land has no real reason to be in a mono-color deck
 * (e.g. Command Tower, Exotic Orchard, Evolving Wilds, Fabled Passage).
 */
export function isPointlessMonoColorLand(card: Pick<Card, 'name' | 'oracle_text'>, deckColors: string[]): boolean {
  if (deckColors.length !== 1) return false;
  const nk = normalizeDeckCardKey(card.name);
  if (MONO_COLOR_POINTLESS_LANDS.has(nk)) return true;
  const oracle = (card.oracle_text || '').toLowerCase();
  if (
    oracle.includes("commander's color identity") ||
    oracle.includes('for a basic') ||
    (oracle.includes('search your library for a') &&
      (oracle.includes('plains') || oracle.includes('island') || oracle.includes('swamp') || oracle.includes('mountain') || oracle.includes('forest'))) ||
    (oracle.includes('add one mana of any color') && !oracle.includes('draw') && !oracle.includes('scry') && !oracle.includes('surveil'))
  ) {
    return true;
  }
  return false;
}

/**
 * Returns true if a land produces no colored mana matching the deck's colors (purely colorless utility).
 */
export function isColorlessOnlyLand(card: Pick<Card, 'name' | 'type_line' | 'oracle_text' | 'color_identity'>, deckColors: string[]): boolean {
  if (deckColors.length === 0) return false;
  const produced = getLandProducedColors(card, []);
  return !deckColors.some((c) => produced.includes(c.toUpperCase()));
}

export function getMaxAllowedCopies(
  card: Pick<Card, 'name' | 'type_line' | 'oracle_text' | 'legalities'>,
  format: RecommenderFormat
): number {
  if (isBasicLandCard(card)) return 99;
  const nk = normalizeDeckCardKey(card.name);
  const oracle = (card.oracle_text || '').toLowerCase();
  if (UNLIMITED_COPIES_NAMES.has(nk) || oracle.includes('a deck can have any number of cards named')) {
    return 99;
  }
  if (nk === 'seven dwarves') return 7;

  const spec = getFormatDeckSpec(format);
  if (card.legalities?.[spec.scryfallKey] === 'restricted') {
    return 1;
  }
  return spec.maxCopies;
}

export function isWithinColorIdentity(
  cardColorIdentity: string[] | undefined,
  commanderColorIdentity: string[] | undefined
): boolean {
  const cmdSet = new Set((commanderColorIdentity || []).map((c) => c.toUpperCase()));
  return (cardColorIdentity || []).every((c) => cmdSet.has(c.toUpperCase()));
}

/**
 * Checks strict format legality, MTGA digital availability (when arenaOnly=true),
 * and Brawl/Commander color identity subset constraint.
 */
export function isCardLegalForFormat(
  card: LegalCard,
  format: RecommenderFormat,
  arenaOnly: boolean,
  commanderColorIdentity?: string[]
): boolean {
  const spec = getFormatDeckSpec(format);

  if (spec.hasCommander && commanderColorIdentity) {
    if (!isWithinColorIdentity(card.color_identity, commanderColorIdentity)) {
      return false;
    }
  }

  if (isBasicLandCard(card)) return true;

  const leg = card.legalities;
  if (leg && Object.keys(leg).length > 0) {
    const status =
      format === 'brawl' ? leg.competitivebrawl ?? leg.brawl : leg[spec.scryfallKey];
    if (status && status !== 'legal' && status !== 'restricted') {
      return false;
    }
  }

  if (arenaOnly) {
    if (Array.isArray(card.games) && card.games.length > 0) {
      const hasArena =
        card.games.includes('arena') ||
        Boolean(card.arena_id) ||
        /^a-/i.test(card.name || '') ||
        /^Y\d\d$/i.test(card.set || '');
      if (!hasArena) return false;
    } else if (leg && Object.keys(leg).length > 0) {
      // Scryfall/Moxfield arena format legalities reliably prove Arena availability
      const inArenaFmt = ['competitivebrawl', 'brawl', 'standardbrawl', 'historic', 'timeless', 'pioneer', 'alchemy', 'standard'].some(
        (k) => leg[k] === 'legal' || leg[k] === 'restricted'
      );
      if (!inArenaFmt && !card.arena_id && !/^a-/i.test(card.name || '')) {
        return false;
      }
    }
  }

  return true;
}

export function normalizeScryfallRaw(raw: any): LegalCard {
  const faces: any[] = Array.isArray(raw.card_faces) ? raw.card_faces : [];
  const front = faces[0];
  const cardFaces: CardFace[] | undefined =
    faces.length > 0
      ? faces.map((f) => ({
          name: f.name || '',
          mana_cost: f.mana_cost || '',
          type_line: f.type_line || '',
          oracle_text: f.oracle_text || '',
          colors: f.colors || [],
          image_uris: f.image_uris,
        }))
      : undefined;

  const img = raw.image_uris || front?.image_uris;

  return {
    id: raw.id || raw.name,
    arena_id: raw.arena_id,
    name: raw.name || '',
    mana_cost: raw.mana_cost || front?.mana_cost || '',
    cmc: raw.cmc ?? 0,
    type_line: raw.type_line || front?.type_line || '',
    oracle_text:
      raw.oracle_text ||
      faces.map((f) => f.oracle_text).filter(Boolean).join('\n//\n') ||
      '',
    colors: raw.colors || front?.colors || [],
    color_identity: raw.color_identity || [],
    rarity: (raw.rarity as MTGARarity) || 'common',
    set: (raw.set || '').toUpperCase(),
    collector_number: raw.collector_number || '',
    image_uris: img
      ? {
          small: img.small,
          normal: img.normal,
          large: img.large,
          art_crop: img.art_crop,
        }
      : undefined,
    card_faces: cardFaces,
    legalities: raw.legalities,
    games: Array.isArray(raw.games) ? raw.games : undefined,
    is_alchemy: Boolean(raw.name?.startsWith('A-')) || raw.security_stamp === 'arena',
    power: raw.power ?? front?.power,
    toughness: raw.toughness ?? front?.toughness,
    loyalty: raw.loyalty ?? front?.loyalty,
    edhrec_rank: typeof raw.edhrec_rank === 'number' ? raw.edhrec_rank : undefined,
    keywords: Array.isArray(raw.keywords) ? raw.keywords : undefined,
  };
}

export async function fetchScryfallCardExact(name: string): Promise<LegalCard | null> {
  const clean = (name || '').split(' // ')[0].trim();
  if (!clean) return null;
  const key = clean.toLowerCase();
  const cached = scryfallCardCache.get(key);
  if (cached) return cached;

  const tryOffline = async (): Promise<LegalCard | null> => {
    const off = await getOfflineCardByName(clean).catch(() => null);
    if (!off) return null;
    const card = off as LegalCard;
    scryfallCardCache.set(key, card);
    scryfallCardCache.set(card.name.toLowerCase(), card);
    scryfallCardCache.set(normalizeDeckCardKey(card.name), card);
    return card;
  };

  if (typeof navigator !== 'undefined' && navigator.onLine === false) {
    return tryOffline();
  }

  const attempts = /^a-/i.test(clean) ? [clean, clean.replace(/^a-/i, '').trim()] : [clean];
  for (const q of attempts) {
    if (!q) continue;
    try {
      const res = await throttledScryfallFetch(
        `${SCRYFALL_BASE}/cards/named?fuzzy=${encodeURIComponent(q)}`,
        { headers: { Accept: 'application/json' } }
      );
      if (!res.ok) continue;
      const raw = await res.json();
      const card = normalizeScryfallRaw(raw);
      scryfallCardCache.set(key, card);
      scryfallCardCache.set(card.name.toLowerCase(), card);
      scryfallCardCache.set(normalizeDeckCardKey(card.name), card);
      return card;
    } catch {
      // try next
    }
  }
  return tryOffline();
}

/**
 * Batch-fetches full Scryfall card records (including legalities, games, oracle_text, images)
 * in slices of 75 using POST /cards/collection.
 */
export async function batchFetchScryfallCards(names: string[]): Promise<Map<string, LegalCard>> {
  const result = new Map<string, LegalCard>();
  const toFetch: string[] = [];
  const seen = new Set<string>();

  for (const rawName of names) {
    const front = (rawName || '').split(' // ')[0].trim();
    if (!front) continue;
    const norm = normalizeDeckCardKey(front);
    const cached = scryfallCardCache.get(front.toLowerCase()) || scryfallCardCache.get(norm);
    if (cached) {
      result.set(norm, cached);
      result.set(front.toLowerCase(), cached);
      continue;
    }
    if (!seen.has(norm)) {
      seen.add(norm);
      toFetch.push(front);
    }
  }

  const fillFromOfflineDb = async () => {
    const missingNames = toFetch.filter(
      (n) => !result.has(normalizeDeckCardKey(n)) && !result.has(n.toLowerCase())
    );
    if (missingNames.length === 0) return;
    const offlineMap = await getOfflineCardsBatch(missingNames).catch(() => new Map<string, Card>());
    for (const [k, offCard] of offlineMap.entries()) {
      const card = offCard as LegalCard;
      const norm = normalizeDeckCardKey(card.name);
      scryfallCardCache.set(card.name.toLowerCase(), card);
      scryfallCardCache.set(norm, card);
      result.set(k, card);
      result.set(norm, card);
      result.set(card.name.toLowerCase(), card);
    }
  };

  // Banco offline primeiro: instantâneo e não gasta a cota da Scryfall (um 429 trava a API por 60 s).
  await fillFromOfflineDb();
  // Cartas do banco offline não têm legalities: essas ainda vão à rede.
  const needsNetwork = toFetch.filter((n) => {
    const c = result.get(normalizeDeckCardKey(n)) || result.get(n.toLowerCase());
    return !c || !c.legalities;
  });
  toFetch.length = 0;
  toFetch.push(...needsNetwork);

  const isOffline = typeof navigator !== 'undefined' && navigator.onLine === false;

  if (!isOffline) {
    for (let i = 0; i < toFetch.length; i += 75) {
      const chunk = toFetch.slice(i, i + 75);
      const identifiers: { name: string }[] = [];
      const seenId = new Set<string>();
      for (const n of chunk) {
        const nKey = normalizeDeckCardKey(n);
        const cachedNow = scryfallCardCache.get(n.toLowerCase()) || scryfallCardCache.get(nKey);
        if (cachedNow) {
          result.set(nKey, cachedNow);
          result.set(n.toLowerCase(), cachedNow);
          continue;
        }
        const candidates = /^a-/i.test(n) ? [n.replace(/^a-/i, '').trim(), n] : [n];
        for (const c of candidates) {
          if (c && !seenId.has(c.toLowerCase())) {
            seenId.add(c.toLowerCase());
            identifiers.push({ name: c });
          }
        }
      }

      for (let j = 0; j < identifiers.length; j += 75) {
        const slice = identifiers.slice(j, j + 75);
        try {
          const res = await throttledScryfallFetch(`${SCRYFALL_BASE}/cards/collection`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
            body: JSON.stringify({ identifiers: slice }),
          });
          if (!res.ok) continue;
          const json = await res.json();
          for (const raw of json.data || []) {
            if (isNonGameCardObject(raw)) continue;
            const card = normalizeScryfallRaw(raw);
            const norm = normalizeDeckCardKey(card.name);
            scryfallCardCache.set(card.name.toLowerCase(), card);
            scryfallCardCache.set(norm, card);
            result.set(norm, card);
            result.set(card.name.toLowerCase(), card);
          }
        } catch {
          // continue gracefully
        }
      }
    }
  }

  await fillFromOfflineDb();

  return result;
}

/**
 * Fetches & caches legal dual/utility lands and top format staples/interaction/ramp/draw
 * for a given format + color identity from Scryfall (2 fast cached calls total).
 */
export async function fetchScryfallRolePool(
  format: RecommenderFormat,
  colorIdentity: string[],
  arenaOnly: boolean
): Promise<{ lands: LegalCard[]; staples: LegalCard[] }> {
  const spec = getFormatDeckSpec(format);
  const colorsSorted = colorIdentity
    .map((c) => c.toLowerCase())
    .filter((c) => ['w', 'u', 'b', 'r', 'g'].includes(c))
    .sort()
    .join('');
  const idFilter = colorsSorted ? `id<=${colorsSorted}` : 'id:c';
  const base = `${arenaOnly ? 'game:arena ' : ''}legal:${spec.scryfallKey} ${idFilter}`;
  const cacheKey = `${base}|rolepool`;

  const cached = rolePoolCache.get(cacheKey);
  if (cached) return cached;

  const inFlight = rolePoolInFlight.get(cacheKey);
  if (inFlight) return inFlight;

  const landQuery = `${base} t:land -t:basic order:edhrec`;
  const stapleQuery = `${base} -t:land order:edhrec`;

  const fetchList = async (q: string): Promise<LegalCard[]> => {
    try {
      const res = await throttledScryfallFetch(
        `${SCRYFALL_BASE}/cards/search?q=${encodeURIComponent(q)}&order=edhrec`,
        { headers: { Accept: 'application/json' } }
      );
      if (!res.ok) return [];
      const json = await res.json();
      const cards = (json.data || []).map(normalizeScryfallRaw) as LegalCard[];
      for (const c of cards) {
        scryfallCardCache.set(c.name.toLowerCase(), c);
        scryfallCardCache.set(normalizeDeckCardKey(c.name), c);
      }
      return cards.filter((c) => isCardLegalForFormat(c, format, arenaOnly, colorIdentity));
    } catch {
      return [];
    }
  };

  const promise = (async () => {
    const isOffline = typeof navigator !== 'undefined' && navigator.onLine === false;
    let lands = isOffline ? [] : await fetchList(landQuery);
    let staples = isOffline ? [] : await fetchList(stapleQuery);

    if (lands.length === 0 && staples.length === 0) {
      const offlineMatches = await getOfflineCardsMatchingFilter(
        (c) =>
          !isBasicLandCard(c) &&
          isCardLegalForFormat(c as LegalCard, format, arenaOnly, colorIdentity),
        220
      ).catch(() => []);
      for (const raw of offlineMatches) {
        const c = raw as LegalCard;
        scryfallCardCache.set(c.name.toLowerCase(), c);
        scryfallCardCache.set(normalizeDeckCardKey(c.name), c);
        if ((c.type_line || '').toLowerCase().includes('land')) {
          if (lands.length < 80) lands.push(c);
        } else if (staples.length < 140) {
          staples.push(c);
        }
      }
    }

    const entry = { lands, staples };
    rolePoolCache.set(cacheKey, entry);
    return entry;
  })().finally(() => {
    rolePoolInFlight.delete(cacheKey);
  });

  rolePoolInFlight.set(cacheKey, promise);
  return promise;
}

function buildColorScryfallClause(selectedColors?: string[]): string {
  if (!selectedColors || selectedColors.length === 0) return '';
  if (selectedColors.includes('C')) return 'id:c';
  if (selectedColors.includes('M')) {
    const specific = selectedColors
      .filter((c) => c !== 'M' && ['W', 'U', 'B', 'R', 'G'].includes(c.toUpperCase()))
      .map((c) => c.toLowerCase())
      .join('');
    return specific ? `c>=2 id>=${specific}` : 'c>=2';
  }
  const exact = selectedColors
    .map((c) => c.toLowerCase())
    .filter((c) => ['w', 'u', 'b', 'r', 'g'].includes(c))
    .sort()
    .join('');
  return exact ? `id=${exact}` : '';
}

function buildMechanicScryfallClause(mechanic?: string): string {
  const m = (mechanic || '').trim().toLowerCase();
  if (!m) return '';
  if (m === 'no_heist') return '-o:heist -o:conjure -o:spellbook';
  if (m === 'heist') return '(o:heist or o:conjure or o:spellbook)';
  if (m.includes(' ')) return `o:"${m.replace(/"/g, '')}"`;
  return `(o:${m} or kw:${m})`;
}

/**
 * Queries Scryfall for format-legal commanders ALREADY matching active color/CMC/mechanic filters,
 * then intersects with the user's collection (fetching up to 2 pages when needed so filters don't return empty).
 */
export async function fetchOwnedFilteredCommanders(
  collection: PlayerCollection,
  format: RecommenderFormat,
  options: {
    selectedColors?: string[];
    mechanic?: string;
    cmc?: string;
    query?: string;
    arenaOnly?: boolean;
    page?: number;
  }
): Promise<{ commanders: LegalCard[]; hasMore: boolean; nextPage: number }> {
  const spec = getFormatDeckSpec(format);
  if (!spec.hasCommander) return { commanders: [], hasMore: false, nextPage: 1 };

  const arenaOnly = options.arenaOnly ?? true;
  const parts = [
    arenaOnly ? 'game:arena' : '',
    `legal:${spec.scryfallKey}`,
    'is:commander',
    buildColorScryfallClause(options.selectedColors),
    buildMechanicScryfallClause(options.mechanic),
  ];

  if (options.cmc) {
    if (options.cmc === 'X') parts.push('m:{X}');
    else if (options.cmc === '7+') parts.push('mv>=7');
    else if (!isNaN(Number(options.cmc))) parts.push(`mv=${Number(options.cmc)}`);
  }

  if (options.query?.trim()) {
    const qClean = options.query.trim().replace(/"/g, '');
    parts.push(`(name:"${qClean}" or o:"${qClean}" or t:"${qClean}")`);
  }

  const scryfallQuery = parts.filter(Boolean).join(' ');
  const ownedMap = collection.cardNames || {};
  const ownedCommanders: LegalCard[] = [];
  const seenIds = new Set<string>();

  const startPage = options.page || 1;
  // Scan up to 2 consecutive pages when no page offset was specified so filtered queries find owned hits quickly
  const maxScan = startPage === 1 ? 2 : 1;
  let lastHasMore = false;

  let scannedLastPage = startPage;
  const isOffline = typeof navigator !== 'undefined' && navigator.onLine === false;

  if (!isOffline) {
    for (let p = startPage; p < startPage + maxScan; p++) {
      scannedLastPage = p;
      const cacheKey = `${scryfallQuery}|p${p}`;
      let pageData = cmdQueryCache.get(cacheKey);
      if (!pageData) {
        try {
          const res = await scryfallFetch(
            `${SCRYFALL_BASE}/cards/search?q=${encodeURIComponent(scryfallQuery)}&order=edhrec&page=${p}`
          );
          if (!res.ok) {
            pageData = { cards: [], hasMore: false };
            // 429/5xx são passageiros: guardar o vazio faria a busca falhar até reabrir o app.
            if (res.status === 404) cmdQueryCache.set(cacheKey, pageData);
          } else {
            const json = await res.json();
            const cards = (json.data || []).map(normalizeScryfallRaw) as LegalCard[];
            for (const c of cards) {
              scryfallCardCache.set(c.name.toLowerCase(), c);
              scryfallCardCache.set(normalizeDeckCardKey(c.name), c);
            }
            pageData = { cards, hasMore: Boolean(json.has_more) };
            cmdQueryCache.set(cacheKey, pageData);
          }
        } catch {
          pageData = { cards: [], hasMore: false };
        }
      }

      lastHasMore = pageData.hasMore;
      for (const c of pageData.cards) {
        if (seenIds.has(c.id)) continue;
        const isOwned =
          getOwnedCount(c, collection) > 0 ||
          (ownedMap[c.name.toLowerCase()] || 0) > 0 ||
          (ownedMap[normalizeDeckCardKey(c.name)] || 0) > 0;
        if (isOwned) {
          seenIds.add(c.id);
          ownedCommanders.push(c);
        }
      }

      if (!lastHasMore || ownedCommanders.length >= 18) break;
    }
  }

  if (isOffline || (ownedCommanders.length === 0 && !lastHasMore && startPage === 1)) {
    const selColors = options.selectedColors || [];
    const mech = (options.mechanic || '').trim().toLowerCase();
    const qClean = (options.query || '').trim().toLowerCase();

    const offlineCommanders = await getOfflineCardsMatchingFilter((c) => {
      if (!isCardLegalForFormat(c as LegalCard, format, arenaOnly)) return false;
      const tl = (c.type_line || '').toLowerCase();
      const oracle = (c.oracle_text || '').toLowerCase();
      const isCmd =
        (tl.includes('legendary') &&
          (tl.includes('creature') || tl.includes('planeswalker') || tl.includes('vehicle'))) ||
        oracle.includes('can be your commander');
      if (!isCmd) return false;

      const isOwned =
        getOwnedCount(c, collection) > 0 ||
        (ownedMap[c.name.toLowerCase()] || 0) > 0 ||
        (ownedMap[normalizeDeckCardKey(c.name)] || 0) > 0;
      if (!isOwned) return false;

      if (selColors.length > 0) {
        const cid = (c.color_identity || []).map((x) => x.toUpperCase());
        if (selColors.includes('C')) {
          if (cid.length > 0) return false;
        } else if (selColors.includes('M')) {
          if (cid.length < 2) return false;
          const specific = selColors.filter((x) => x !== 'M').map((x) => x.toUpperCase());
          if (specific.some((x) => !cid.includes(x))) return false;
        } else {
          const wanted = selColors.map((x) => x.toUpperCase());
          if (cid.length !== wanted.length || wanted.some((x) => !cid.includes(x))) return false;
        }
      }

      if (options.cmc) {
        if (options.cmc === 'X' && !(c.mana_cost || '').includes('{X}')) return false;
        else if (options.cmc === '7+' && (c.cmc || 0) < 7) return false;
        else if (!isNaN(Number(options.cmc)) && (c.cmc || 0) !== Number(options.cmc)) return false;
      }

      if (mech) {
        const kws = (c.keywords || []).map((k) => k.toLowerCase());
        if (mech === 'no_heist') {
          if (oracle.includes('heist') || oracle.includes('conjure') || oracle.includes('spellbook')) return false;
        } else if (mech === 'heist') {
          if (!oracle.includes('heist') && !oracle.includes('conjure') && !oracle.includes('spellbook')) return false;
        } else if (!oracle.includes(mech) && !kws.some((k) => k.includes(mech))) {
          return false;
        }
      }

      if (qClean) {
        if (
          !c.name.toLowerCase().includes(qClean) &&
          !oracle.includes(qClean) &&
          !tl.includes(qClean)
        ) {
          return false;
        }
      }

      return true;
    }, 36).catch(() => []);

    for (const raw of offlineCommanders) {
      const c = raw as LegalCard;
      if (!seenIds.has(c.id)) {
        seenIds.add(c.id);
        ownedCommanders.push(c);
      }
    }
  }

  return { commanders: ownedCommanders, hasMore: lastHasMore, nextPage: scannedLastPage + 1 };
}

/** Percorre as páginas do Scryfall até juntar `minCount` comandantes possuídos (ou acabar a lista). */
export async function fetchOwnedCommandersUpTo(
  collection: PlayerCollection,
  format: RecommenderFormat,
  options: Omit<Parameters<typeof fetchOwnedFilteredCommanders>[2], 'page'>,
  minCount: number
): Promise<{ commanders: LegalCard[]; hasMore: boolean }> {
  const commanders: LegalCard[] = [];
  const seen = new Set<string>();
  let page = 1;
  let hasMore = true;
  while (hasMore && commanders.length < minCount && page <= 25) {
    const res = await fetchOwnedFilteredCommanders(collection, format, { ...options, page });
    for (const c of res.commanders) {
      if (seen.has(c.id)) continue;
      seen.add(c.id);
      commanders.push(c);
    }
    hasMore = res.hasMore;
    page = res.nextPage;
  }
  return { commanders, hasMore };
}
