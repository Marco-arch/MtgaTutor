import { scryfallFetch } from './scryfallClient';
import { Capacitor } from '@capacitor/core';
import type { MTGAFormat, Deck, DeckCard, Card } from '../types';

const PAGE_CACHE = new Map<
  string,
  { ts: number; data: { decks: MoxfieldDeckSummary[]; totalResults: number; totalPages: number } }
>();
const CMD_SEARCH_CACHE = new Map<string, MoxfieldCommanderOption[]>();
const SCRYFALL_CMD_CACHE = new Map<string, string[]>();
const FULL_DECK_CACHE = new Map<string, Deck>();
const CACHE_TTL_MS = 5 * 60 * 1000;

// ---------------- limite de requisições (HTTP 429) ----------------
// Um 429 do Moxfield costuma durar ~30 s. Durante esse tempo a varredura de custo em segundo
// plano fica parada, para sobrar cota para a lista principal do Explorar.
const RATE_LIMIT_COOLDOWN_MS = 30_000;
let moxfieldCooldownUntil = 0;
let listRequestsInFlight = 0;

function registerMoxfieldRateLimit(): void {
  moxfieldCooldownUntil = Date.now() + RATE_LIMIT_COOLDOWN_MS;
}

/** Milissegundos restantes da pausa após um 429 (0 = liberado). */
export function moxfieldCooldownRemainingMs(): number {
  return Math.max(0, moxfieldCooldownUntil - Date.now());
}

/** Verdadeiro enquanto a lista principal carrega ou o Moxfield pediu pausa: tarefas de fundo esperam. */
export function shouldBackgroundMoxfieldWait(): boolean {
  return listRequestsInFlight > 0 || moxfieldCooldownRemainingMs() > 0;
}

// Última página boa de cada busca fica guardada no aparelho: se o Moxfield limitar, mostramos ela.
const STALE_STORE_KEY = 'mtgatutor_moxfield_pages_v1';
const STALE_MAX_ENTRIES = 6;
const STALE_MAX_AGE_MS = 7 * 24 * 60 * 60 * 1000;
type PageData = { decks: MoxfieldDeckSummary[]; totalResults: number; totalPages: number };
let staleServed = false;

function readStaleStore(): Record<string, { ts: number; data: PageData }> {
  try {
    return JSON.parse(localStorage.getItem(STALE_STORE_KEY) || '{}') || {};
  } catch {
    return {};
  }
}

function saveStalePage(url: string, data: PageData): void {
  try {
    const store = readStaleStore();
    store[url] = { ts: Date.now(), data };
    const entries = Object.entries(store)
      .sort((a, b) => b[1].ts - a[1].ts)
      .slice(0, STALE_MAX_ENTRIES);
    localStorage.setItem(STALE_STORE_KEY, JSON.stringify(Object.fromEntries(entries)));
  } catch {
    // armazenamento cheio: segue sem cache persistente
  }
}

function loadStalePage(url: string): PageData | null {
  const hit = readStaleStore()[url];
  if (!hit || Date.now() - hit.ts > STALE_MAX_AGE_MS) return null;
  return hit.data;
}

export const MOXFIELD_RATE_LIMIT_MESSAGE =
  'Moxfield limitou temporariamente as buscas (429). Tentando de novo automaticamente.';
export const MOXFIELD_STALE_NOTICE =
  'Moxfield limitou as buscas: mostrando os últimos resultados salvos no aparelho.';

export function getCachedMoxfieldDeck(publicId: string): Deck | undefined {
  return FULL_DECK_CACHE.get(publicId);
}

export interface MoxfieldDeckSummary {
  id: string;
  publicId: string;
  publicUrl: string;
  name: string;
  format: MTGAFormat;
  rawFormat: string;
  mainCardId?: string;
  artCropUrl?: string;
  colors: string[];
  colorIdentity: string[];
  authorName: string;
  likeCount: number;
  viewCount: number;
  mainboardCount: number;
  lastUpdatedAtUtc: string;
  isCompetitive?: boolean;
}

const FORMAT_TO_MOXFIELD: Record<string, string> = {
  brawl: 'historicBrawl',
  standard_brawl: 'brawl',
  timeless: 'timeless',
  standard: 'standard',
  historic: 'historic',
  explorer: 'pioneer',
  alchemy: 'alchemy',
  commander: 'commander',
  modern: 'modern',
  legacy: 'legacy',
  pauper: 'pauper',
};

function mapMoxfieldFormat(fmt: string): MTGAFormat {
  const f = (fmt || '').toLowerCase();
  if (f === 'brawl') return 'standard_brawl';
  if (f.includes('brawl')) return 'brawl';
  if (f === 'commander' || f === 'edh') return 'commander';
  if (f === 'modern') return 'modern';
  if (f === 'legacy') return 'legacy';
  if (f === 'pauper') return 'pauper';
  if (f.includes('timeless')) return 'timeless';
  if (f.includes('standard')) return 'standard';
  if (f.includes('historic')) return 'historic';
  if (f.includes('pioneer') || f.includes('explorer')) return 'explorer';
  if (f.includes('alchemy')) return 'alchemy';
  return 'brawl';
}

export interface MoxfieldCommanderOption {
  id: string; // Moxfield card ID used for commanderCardId
  name: string;
  typeLine: string;
  colorIdentity: string[];
  artCropUrl: string;
  isArenaLegal?: boolean;
}

const ARENA_LEGALITY_FORMATS = [
  'brawl',
  'competitivebrawl',
  'standardbrawl',
  'historic',
  'timeless',
  'gladiator',
  'alchemy',
  'standard',
  'pioneer',
] as const;

export async function searchMoxfieldCommanders(
  query: string,
  arenaOnly = true
): Promise<MoxfieldCommanderOption[]> {
  const clean = (query || '').trim();
  if (clean.length < 2) return [];

  const nameLower = clean.toLowerCase();
  const cacheKey = `${nameLower}|${arenaOnly ? 'arena' : 'all'}`;
  const cached = CMD_SEARCH_CACHE.get(cacheKey);
  if (cached) return cached;

  const targetUrl = `https://api2.moxfield.com/v2/cards/search?q=${encodeURIComponent(clean)}&page=1`;
  const endpoints = getMoxfieldEndpoints(targetUrl);

  let json: any = null;
  for (const ep of endpoints) {
    try {
      const res = await fetch(ep, { headers: { Accept: 'application/json' } });
      if (res.ok) {
        json = await res.json();
        break;
      }
    } catch {
      // try next
    }
  }

  if (!json || !Array.isArray(json.data)) return [];

  // Prioritize Legendary Creatures & Planeswalkers whose NAME actually matches the query
  const nameAndTypeMatches = json.data.filter((c: any) => {
    const name = (c.name || '').toLowerCase();
    if (!name.includes(nameLower)) return false;
    const tl = (c.type_line || '').toLowerCase();
    return (
      tl.includes('legendary') &&
      (tl.includes('creature') || tl.includes('planeswalker') || tl.includes('vehicle'))
    );
  });

  const isInArena = (c: any) => {
    const leg = c.legalities || {};
    return (
      Boolean(c.arena_id) ||
      ARENA_LEGALITY_FORMATS.some(fmt => leg[fmt] === 'legal' || leg[fmt] === 'restricted')
    );
  };

  // Never hide paper-only commanders (e.g. Grand Arbiter Augustin IV, Spock): selecting one switches
  // the search to Commander (EDH). In Arena mode, Arena commanders are just listed first.
  const results = nameAndTypeMatches
    .sort((a: any, b: any) => {
      if (arenaOnly) {
        const aArena = isInArena(a) ? 0 : 1;
        const bArena = isInArena(b) ? 0 : 1;
        if (aArena !== bArena) return aArena - bArena;
      }
      const aStarts = (a.name || '').toLowerCase().startsWith(nameLower) ? 0 : 1;
      const bStarts = (b.name || '').toLowerCase().startsWith(nameLower) ? 0 : 1;
      if (aStarts !== bStarts) return aStarts - bStarts;
      return (a.name || '').localeCompare(b.name || '');
    })
    .slice(0, 10)
    .map((c: any): MoxfieldCommanderOption => {
      const faceId = c.card_faces?.[0]?.id;
      const isTwoSided =
        ['modal_dfc', 'transform', 'reversible_card', 'double_faced_token', 'art_series', 'meld'].includes(
          (c.layout || '').toLowerCase()
        ) || (faceId && faceId !== c.id);
      const imgId = isTwoSided && faceId ? faceId : c.id;
      return {
        id: c.id,
        name: c.name,
        typeLine: c.type_line || '',
        colorIdentity: c.color_identity || [],
        artCropUrl: `https://assets.moxfield.net/cards/card-${imgId}-art_crop.webp`,
        isArenaLegal: isInArena(c),
      };
    });

  if (results.length > 0) {
    CMD_SEARCH_CACHE.set(cacheKey, results);
  }
  return results;
}

const PARTNER_COMPANION_CACHE = new Map<string, MoxfieldCommanderOption[]>();

export async function searchPartnerOrCompanionCards(
  query: string,
  arenaOnly = true
): Promise<MoxfieldCommanderOption[]> {
  const clean = (query || '').trim();
  if (clean.length < 2) return [];

  const nameLower = clean.toLowerCase();
  const cacheKey = `pc|${nameLower}|${arenaOnly ? 'arena' : 'all'}`;
  const cached = PARTNER_COMPANION_CACHE.get(cacheKey);
  if (cached) return cached;

  const targetUrl = `https://api2.moxfield.com/v2/cards/search?q=${encodeURIComponent(clean)}&page=1`;
  const endpoints = getMoxfieldEndpoints(targetUrl);

  let json: any = null;
  for (const ep of endpoints) {
    try {
      const res = await fetch(ep, { headers: { Accept: 'application/json' } });
      if (res.ok) {
        json = await res.json();
        break;
      }
    } catch {
      // try next
    }
  }

  if (!json || !Array.isArray(json.data)) return [];

  const results = json.data
    .filter((c: any) => {
      const name = (c.name || '').toLowerCase();
      if (!name.includes(nameLower)) return false;
      const oracle = (c.oracle_text || '').toLowerCase();
      const isPartnerOrCompanion =
        oracle.includes('companion —') ||
        oracle.includes('companion—') ||
        /\bpartner\b/.test(oracle) ||
        oracle.includes('friends forever') ||
        oracle.includes('choose a background') ||
        oracle.includes("doctor's companion");
      if (!isPartnerOrCompanion) return false;

      if (arenaOnly) {
        const leg = c.legalities || {};
        const inArena =
          Boolean(c.arena_id) ||
          ARENA_LEGALITY_FORMATS.some(fmt => leg[fmt] === 'legal' || leg[fmt] === 'restricted');
        if (!inArena) return false;
      }
      return true;
    })
    .sort((a: any, b: any) => {
      const aStarts = (a.name || '').toLowerCase().startsWith(nameLower) ? 0 : 1;
      const bStarts = (b.name || '').toLowerCase().startsWith(nameLower) ? 0 : 1;
      if (aStarts !== bStarts) return aStarts - bStarts;
      return (a.name || '').localeCompare(b.name || '');
    })
    .slice(0, 10)
    .map((c: any): MoxfieldCommanderOption => {
      const faceId = c.card_faces?.[0]?.id;
      const isTwoSided =
        ['modal_dfc', 'transform', 'reversible_card', 'double_faced_token', 'art_series', 'meld'].includes(
          (c.layout || '').toLowerCase()
        ) || (faceId && faceId !== c.id);
      const imgId = isTwoSided && faceId ? faceId : c.id;
      return {
        id: c.id,
        name: c.name,
        typeLine: c.type_line || '',
        colorIdentity: c.color_identity || [],
        artCropUrl: `https://assets.moxfield.net/cards/card-${imgId}-art_crop.webp`,
      };
    });

  if (results.length > 0) {
    PARTNER_COMPANION_CACHE.set(cacheKey, results);
  }
  return results;
}

export interface MoxfieldSearchResponse {
  decks: MoxfieldDeckSummary[];
  totalResults: number;
  hasMore: boolean;
  fallbackNotice?: string;
  /** Resultado salvo no aparelho, mostrado porque o Moxfield limitou as buscas. */
  stale?: boolean;
}

function matchesExactColorIdentity(deckColors: string[], selectedColors: string[]): boolean {
  const upper = selectedColors.map(c => c.toUpperCase());
  const isColorlessOnly = upper.length === 1 && upper[0] === 'C';
  const deckSet = new Set((deckColors || []).map(c => c.toUpperCase()).filter(c => c !== 'C'));

  if (isColorlessOnly) {
    return deckSet.size === 0;
  }

  if (upper.includes('M')) {
    if (deckSet.size < 2) return false;
    const required = upper.filter(c => c !== 'M' && c !== 'C');
    return required.every(c => deckSet.has(c));
  }

  const targetSet = new Set(upper.filter(c => c !== 'C'));
  if (deckSet.size !== targetSet.size) return false;
  for (const c of deckSet) {
    if (!targetSet.has(c)) return false;
  }
  return true;
}

let preferredWebEndpointIdx = 0;

const MOXFIELD_PROXY_BASE = String(
  import.meta.env.VITE_SUPPORT_METRICS_URL || 'https://donation-metrics.marcoalmeida1223.workers.dev'
).replace(/\/+$/, '');

function getMoxfieldEndpoints(targetUrl: string): string[] {
  if (Capacitor.isNativePlatform()) {
    return [targetUrl];
  }
  const isLocalDev =
    typeof window !== 'undefined' &&
    (window.location.hostname === 'localhost' || window.location.hostname === '127.0.0.1');
  const list: string[] = [];
  if (isLocalDev && targetUrl.startsWith('https://api2.moxfield.com')) {
    list.push(targetUrl.replace('https://api2.moxfield.com', '/moxfield-api'));
  }
  if (MOXFIELD_PROXY_BASE && targetUrl.startsWith('https://api2.moxfield.com')) {
    list.push(targetUrl.replace('https://api2.moxfield.com', `${MOXFIELD_PROXY_BASE}/proxy/moxfield`));
  }
  list.push(
    `https://corsproxy.io/?${encodeURIComponent(targetUrl)}`,
    `https://api.allorigins.win/raw?url=${encodeURIComponent(targetUrl)}`,
    `https://api.codetabs.com/v1/proxy?quest=${encodeURIComponent(targetUrl)}`,
    targetUrl
  );
  if (preferredWebEndpointIdx > 0 && preferredWebEndpointIdx < list.length) {
    const [fav] = list.splice(preferredWebEndpointIdx, 1);
    list.unshift(fav);
  }
  return list;
}

async function fetchMoxfieldPage(
  params: URLSearchParams,
  pageNum: number
): Promise<{ decks: MoxfieldDeckSummary[]; totalResults: number; totalPages: number }> {
  const pageParams = new URLSearchParams(params);
  pageParams.set('pageNumber', String(pageNum));

  const targetUrl = `https://api2.moxfield.com/v2/decks/search-sfw?${pageParams.toString()}`;
  const cached = PAGE_CACHE.get(targetUrl);
  if (cached && Date.now() - cached.ts < CACHE_TTL_MS) {
    return cached.data;
  }

  const endpoints = getMoxfieldEndpoints(targetUrl);

  let json: any = null;
  let rateLimited = false;
  listRequestsInFlight++;
  try {
    for (let i = 0; i < endpoints.length; i++) {
      const ep = endpoints[i];
      try {
        const controller = new AbortController();
        const timer = setTimeout(() => controller.abort(), 4500);
        const res = await fetch(ep, {
          headers: { Accept: 'application/json' },
          signal: controller.signal,
        }).finally(() => clearTimeout(timer));

        // Cada proxy sai por outro IP: um 429 em um deles não impede os demais.
        if (res.status === 429) {
          rateLimited = true;
          continue;
        }
        if (res.ok) {
          json = await res.json();
          preferredWebEndpointIdx = i;
          break;
        }
      } catch {
        // try next fallback
      }
    }
  } finally {
    listRequestsInFlight--;
  }

  if (!json || !Array.isArray(json.data)) {
    if (rateLimited) registerMoxfieldRateLimit();
    const stale = loadStalePage(targetUrl);
    if (stale) {
      staleServed = true;
      return stale;
    }
    if (rateLimited) {
      const err: any = new Error(MOXFIELD_RATE_LIMIT_MESSAGE);
      err.status = 429;
      throw err;
    }
    throw new Error('Não foi possível conectar ao Moxfield no momento.');
  }

  const decks = json.data.map((d: any): MoxfieldDeckSummary => ({
    id: `mox-${d.publicId}`,
    publicId: d.publicId,
    publicUrl: d.publicUrl || `https://moxfield.com/decks/${d.publicId}`,
    name: d.name || 'Deck sem título',
    format: mapMoxfieldFormat(d.format),
    rawFormat: d.format || 'historicBrawl',
    mainCardId: d.mainCardId,
    artCropUrl: d.mainCardId
      ? `https://assets.moxfield.net/cards/card-${d.mainCardId}-art_crop.webp`
      : undefined,
    colors: d.colors || [],
    colorIdentity:
      d.colorIdentity && d.colorIdentity.length > 0 ? d.colorIdentity : d.colors || [],
    authorName: d.createdByUser?.displayName || d.createdByUser?.userName || 'Moxfield',
    likeCount: d.likeCount || 0,
    viewCount: d.viewCount || 0,
    mainboardCount: d.mainboardCount || 100,
    lastUpdatedAtUtc: d.lastUpdatedAtUtc || new Date().toISOString(),
    isCompetitive:
      pageParams.get('hubName') === 'Competitive' ||
      (pageParams.get('filter') || '').toLowerCase().includes('cbrawl') ||
      /\b(cbrawl|competitive)\b/i.test(d.name || '') ||
      (Array.isArray(d.hubs) &&
        d.hubs.some((h: any) => /^(competitive|cedh)$/i.test(h?.name || ''))),
  }));

  const pageSize = Number(pageParams.get('pageSize') || 48);
  const totalResults = typeof json.totalResults === 'number' ? json.totalResults : decks.length;
  const totalPages = typeof json.totalPages === 'number' ? json.totalPages : Math.ceil(totalResults / pageSize);

  const result = { decks, totalResults, totalPages };
  PAGE_CACHE.set(targetUrl, { ts: Date.now(), data: result });
  if (pageNum === 1) saveStalePage(targetUrl, result);
  return result;
}

async function fetchTopArenaCommandersForColors(colors: string[]): Promise<string[]> {
  try {
    const isColorless = colors.length === 1 && colors[0].toUpperCase() === 'C';
    const idQuery = isColorless
      ? 'c'
      : colors
          .map(c => c.toLowerCase())
          .filter(c => ['w', 'u', 'b', 'r', 'g'].includes(c))
          .sort()
          .join('');
    if (!idQuery) return [];

    const cached = SCRYFALL_CMD_CACHE.get(idQuery);
    if (cached) return cached;

    const url = `https://api.scryfall.com/cards/search?q=${encodeURIComponent(
      `is:commander f:historicbrawl id=${idQuery}`
    )}&order=edhrec`;
    const res = await scryfallFetch(url);
    if (!res.ok) return [];
    const json = await res.json();
    if (!Array.isArray(json.data)) return [];
    const names = json.data.slice(0, 3).map((c: any) => c.name).filter(Boolean);
    if (names.length > 0) {
      SCRYFALL_CMD_CACHE.set(idQuery, names);
    }
    return names;
  } catch {
    return [];
  }
}

async function fetchTopCommanderDecksForColor(
  colors: string[],
  sortType: 'likes' | 'views' | 'updated',
  pageNumber: number,
  competitiveOnly = false
): Promise<MoxfieldDeckSummary[]> {
  const topNames = await fetchTopArenaCommandersForColors(colors);
  if (topNames.length === 0) return [];

  const collected: MoxfieldDeckSummary[] = [];
  for (const fullName of topNames.slice(0, 2)) {
    const shortName = fullName.split(',')[0].trim();
    const cmdOptions = await searchMoxfieldCommanders(shortName);
    const exactMatch =
      cmdOptions.find(c => c.name.toLowerCase() === fullName.toLowerCase()) || cmdOptions[0];
    if (!exactMatch) continue;

    const cmdParams = new URLSearchParams({
      sortType,
      sortDirection: 'Descending',
      pageSize: '100',
      fmt: 'historicBrawl',
      commanderCardId: exactMatch.id,
    });
    if (competitiveOnly) {
      cmdParams.set('hubName', 'Competitive');
    }

    try {
      const res = await fetchMoxfieldPage(cmdParams, pageNumber);
      collected.push(...res.decks);
    } catch {
      // continue to next commander
    }
  }

  return collected;
}

function deduplicateAndSort(
  decks: MoxfieldDeckSummary[],
  sortType: 'likes' | 'views' | 'updated'
): MoxfieldDeckSummary[] {
  const seen = new Set<string>();
  const unique: MoxfieldDeckSummary[] = [];
  for (const d of decks) {
    if (!seen.has(d.publicId)) {
      seen.add(d.publicId);
      unique.push(d);
    }
  }
  return unique.sort((a, b) => {
    if (sortType === 'views') return b.viewCount - a.viewCount;
    if (sortType === 'updated') {
      return new Date(b.lastUpdatedAtUtc).getTime() - new Date(a.lastUpdatedAtUtc).getTime();
    }
    return b.likeCount - a.likeCount;
  });
}

const MECHANIC_TO_MOXFIELD_KEYWORD: Record<string, string> = {
  'create a': 'token',
  'add {': 'ramp',
  'counter target': 'control',
  'search your library': 'tutor',
  '+1/+1 counter': 'counters',
  '-1/-1 counter': 'counters',
  exile: 'blink',
  graveyard: 'graveyard',
  sacrifice: 'sacrifice',
  gain: 'lifegain',
  destroy: 'removal',
  damage: 'burn',
  discard: 'discard',
  copy: 'spellslinger',
  draw: 'draw',
  'extra turn': 'turns',
  'extra combat': 'combat',
  heist: 'heist',
};

const MOX_CARD_ID_CACHE = new Map<string, string | null>();

export async function searchMoxfieldCardId(cardName: string): Promise<string | null> {
  const clean = (cardName || '').split(' // ')[0].trim();
  if (!clean) return null;

  const candidates = /^a-/i.test(clean)
    ? [clean, clean.replace(/^a-/i, '').trim()]
    : [clean];

  for (const queryName of candidates) {
    if (!queryName) continue;
    const cacheKey = queryName.toLowerCase();
    if (MOX_CARD_ID_CACHE.has(cacheKey)) {
      const hit = MOX_CARD_ID_CACHE.get(cacheKey) || null;
      if (hit) return hit;
      continue;
    }

    const targetUrl = `https://api2.moxfield.com/v2/cards/search?q=${encodeURIComponent(queryName)}&page=1`;
    const endpoints = getMoxfieldEndpoints(targetUrl);

    for (const ep of endpoints) {
      try {
        const res = await fetch(ep, { headers: { Accept: 'application/json' } });
        if (!res.ok) continue;
        const json = await res.json();
        const list = Array.isArray(json?.data) ? json.data : [];
        const exact =
          list.find((c: any) => (c.name || '').toLowerCase() === queryName.toLowerCase()) ||
          list.find((c: any) => (c.name || '').split(' // ')[0].trim().toLowerCase() === queryName.toLowerCase()) ||
          list[0];
        if (exact?.id) {
          MOX_CARD_ID_CACHE.set(cacheKey, exact.id);
          return exact.id;
        }
      } catch {
        // try next endpoint
      }
    }
    MOX_CARD_ID_CACHE.set(cacheKey, null);
  }
  return null;
}

/**
 * Checks whether a Moxfield deck summary has a realistic mainboard size for the requested format
 * (filtering out 687-card cube dumps or incomplete brews before calling fetchFullMoxfieldDeck).
 */
export function isValidMoxfieldSizeForFormat(mainboardCount: number, format: MTGAFormat): boolean {
  if (!Number.isFinite(mainboardCount) || mainboardCount <= 0) return true;
  if (format === 'brawl' || format === 'commander') {
    return mainboardCount >= 98 && mainboardCount <= 100;
  }
  if (format === 'standard_brawl') {
    return mainboardCount >= 59 && mainboardCount <= 60;
  }
  return mainboardCount === 60;
}

/**
 * Busca decks no Moxfield. Se o Moxfield limitar (429) e houver resultado salvo no aparelho,
 * devolve esse resultado com `stale: true` (a tela mostra MOXFIELD_STALE_NOTICE), em vez de deixar a tela vazia.
 */
export async function searchMoxfieldDecks(
  options: Parameters<typeof searchMoxfieldDecksLive>[0]
): Promise<MoxfieldSearchResponse> {
  staleServed = false;
  const res = await searchMoxfieldDecksLive(options);
  if (!staleServed) return res;
  return { ...res, stale: true };
}

async function searchMoxfieldDecksLive(options: {
  format?: MTGAFormat | 'all';
  competitiveOnly?: boolean;
  commanderCardId?: string;
  cardId?: string;
  colors?: string[];
  query?: string;
  mechanic?: string;
  arenaOnly?: boolean;
  sortType?: 'likes' | 'views' | 'updated';
  pageSize?: number;
  pageNumber?: number;
}): Promise<MoxfieldSearchResponse> {
  const {
    format = 'brawl',
    competitiveOnly = false,
    commanderCardId,
    cardId,
    colors,
    query = '',
    mechanic,
    arenaOnly = true,
    sortType = 'updated',
    pageSize = 100,
    pageNumber = 1,
  } = options;

  const hasColorFilter = Boolean(colors && colors.length > 0);
  const mechKeyword =
    mechanic && mechanic !== 'no_heist'
      ? MECHANIC_TO_MOXFIELD_KEYWORD[mechanic] || mechanic
      : '';
  const trimmedQuery = [query.trim(), mechKeyword].filter(Boolean).join(' ').trim();
  const isCompetitiveBrawl = competitiveOnly && (format === 'brawl' || format === 'all');

  // When format is 'all' (and not competitiveOnly), query main formats in parallel
  if ((!format || format === 'all') && !competitiveOnly) {
    const formatsToFetch = arenaOnly
      ? ['historicBrawl', 'standard']
      : ['commander', 'modern', 'historicBrawl', 'standard'];
    const perFmtSize = hasColorFilter ? 100 : Math.ceil(pageSize / formatsToFetch.length);
    const pages = await Promise.all(
      formatsToFetch.map(fmt => {
        const p = new URLSearchParams({
          sortType,
          sortDirection: 'Descending',
          pageSize: String(perFmtSize),
          fmt,
        });
        if (commanderCardId) p.set('commanderCardId', commanderCardId);
        if (cardId) p.set('cardId', cardId);
        if (trimmedQuery) p.set('filter', trimmedQuery);
        return fetchMoxfieldPage(p, pageNumber).catch(() => null);
      })
    );

    const validPages = pages.filter(
      (r): r is { decks: MoxfieldDeckSummary[]; totalResults: number; totalPages: number } =>
        Boolean(r)
    );
    if (validPages.length === 0) {
      throw new Error('Não foi possível conectar ao Moxfield no momento.');
    }

    const combined = validPages.flatMap(r => r.decks);
    let filtered = hasColorFilter
      ? combined.filter(d => matchesExactColorIdentity(d.colorIdentity, colors!))
      : combined;
    if (mechanic === 'no_heist') {
      filtered = filtered.filter(d => !/\bheist\b/i.test(d.name));
    }
    let sorted = deduplicateAndSort(filtered, sortType);
    const totalResults = validPages.reduce((acc, r) => acc + r.totalResults, 0);
    let hasMore = validPages.some(r => pageNumber < r.totalPages);
    let fallbackNotice: string | undefined;

    // If searching a specific commander/query in "all" formats with arenaOnly=true yields 0 decks,
    // automatically query Paper Commander (EDH) so non-Arena commanders like Spock return their decks.
    if (sorted.length === 0 && pageNumber === 1 && (commanderCardId || trimmedQuery) && arenaOnly) {
      const cmdParams = new URLSearchParams({
        sortType,
        sortDirection: 'Descending',
        pageSize: String(hasColorFilter ? 100 : pageSize),
        fmt: 'commander',
      });
      if (commanderCardId) cmdParams.set('commanderCardId', commanderCardId);
      if (cardId) cmdParams.set('cardId', cardId);
      if (trimmedQuery) cmdParams.set('filter', trimmedQuery);

      const cmdPage = await fetchMoxfieldPage(cmdParams, 1).catch(() => null);
      if (cmdPage && cmdPage.decks.length > 0) {
        let cmdFiltered = hasColorFilter
          ? cmdPage.decks.filter(d => matchesExactColorIdentity(d.colorIdentity, colors!))
          : cmdPage.decks;
        if (mechanic === 'no_heist') {
          cmdFiltered = cmdFiltered.filter(d => !/\bheist\b/i.test(d.name));
        }
        sorted = deduplicateAndSort(cmdFiltered, sortType);
        hasMore = 1 < cmdPage.totalPages;
        fallbackNotice = 'Sem listas nos formatos do Arena — exibindo decks de Commander (EDH) do Moxfield.';
        return {
          decks: sorted,
          totalResults: hasColorFilter ? sorted.length : Math.max(cmdPage.totalResults, sorted.length),
          hasMore,
          fallbackNotice,
        };
      }
    }

    return {
      decks: sorted,
      totalResults: hasColorFilter ? sorted.length : totalResults,
      hasMore,
      fallbackNotice,
    };
  }

  const effectivePageSize = hasColorFilter ? 100 : pageSize;

  const params = new URLSearchParams({
    sortType,
    sortDirection: 'Descending',
    pageSize: String(effectivePageSize),
  });

  if (format && format !== 'all' && FORMAT_TO_MOXFIELD[format]) {
    params.set('fmt', FORMAT_TO_MOXFIELD[format]);
  } else {
    params.set('fmt', arenaOnly ? 'historicBrawl' : 'commander');
  }

  if (commanderCardId) {
    params.set('commanderCardId', commanderCardId);
  }
  if (cardId) {
    params.set('cardId', cardId);
  }

  // Moxfield /v2/decks/search-sfw uses 'hubName' and 'filter' (NOT 'q'!)
  if (isCompetitiveBrawl) {
    params.set('hubName', 'Competitive');
  }
  if (trimmedQuery) {
    params.set('filter', trimmedQuery);
  }

  // Build parallel cBrawl query for Competitive Brawl (combines hubName=Competitive + filter=cBrawl)
  const buildCbrawlParams = () => {
    const p = new URLSearchParams({
      sortType,
      sortDirection: 'Descending',
      pageSize: '100',
      fmt: 'historicBrawl',
      filter: trimmedQuery ? `${trimmedQuery} cBrawl` : 'cBrawl',
    });
    if (commanderCardId) p.set('commanderCardId', commanderCardId);
    if (cardId) p.set('cardId', cardId);
    return p;
  };

  if (!hasColorFilter) {
    let firstPage: { decks: MoxfieldDeckSummary[]; totalResults: number; totalPages: number } | null = null;
    let cbrawlPage: { decks: MoxfieldDeckSummary[]; totalResults: number; totalPages: number } | null = null;

    if (isCompetitiveBrawl && pageNumber === 1) {
      [firstPage, cbrawlPage] = await Promise.all([
        fetchMoxfieldPage(params, 1),
        fetchMoxfieldPage(buildCbrawlParams(), 1).catch(() => null),
      ]);
    } else {
      firstPage = await fetchMoxfieldPage(params, pageNumber);
    }

    let decks = cbrawlPage
      ? deduplicateAndSort([...firstPage.decks, ...cbrawlPage.decks], sortType)
      : firstPage.decks;

    // For casual Brawl, filter out explicit cBrawl lists so Brawl and Competitive Brawl show distinct pools
    if (format === 'brawl' && !competitiveOnly && !trimmedQuery) {
      const nonCompetitive = decks.filter(
        d => !/\bcbrawl\b/i.test(d.name) && !/\[competitive\]/i.test(d.name)
      );
      if (nonCompetitive.length >= 20) {
        decks = nonCompetitive;
      }
    }

    // Automatic fallback when searching a specific commander/query in Brawl yields 0 decks
    // (e.g. Commander-only / Universes Beyond commanders like Spock, Science Officer)
    if (decks.length === 0 && pageNumber === 1 && (commanderCardId || trimmedQuery) && format === 'brawl') {
      if (competitiveOnly) {
        const casualParams = new URLSearchParams(params);
        casualParams.delete('hubName');
        const casualRes = await fetchMoxfieldPage(casualParams, 1).catch(() => null);
        if (casualRes && casualRes.decks.length > 0) {
          return {
            decks: casualRes.decks,
            totalResults: casualRes.totalResults,
            hasMore: 1 < casualRes.totalPages,
            fallbackNotice: 'Sem listas em Brawl Competitivo — exibindo decks de Brawl Casual.',
          };
        }
      }
      const cmdParams = new URLSearchParams(params);
      cmdParams.delete('hubName');
      cmdParams.set('fmt', 'commander');
      const cmdRes = await fetchMoxfieldPage(cmdParams, 1).catch(() => null);
      if (cmdRes && cmdRes.decks.length > 0) {
        return {
          decks: cmdRes.decks,
          totalResults: cmdRes.totalResults,
          hasMore: 1 < cmdRes.totalPages,
          fallbackNotice: 'Comandante sem listas no Brawl — exibindo decks de Commander (EDH) do Moxfield.',
        };
      }
    }

    return {
      decks,
      totalResults: Math.max(firstPage.totalResults, decks.length),
      hasMore: pageNumber < firstPage.totalPages,
    };
  }

  // Color filter active
  if (isCompetitiveBrawl) {
    // Combine hubName=Competitive (100) + filter=cBrawl (100) on page 1 for maximum Competitive coverage
    const [hubPage, cbrawlPage] =
      pageNumber === 1
        ? await Promise.all([
            fetchMoxfieldPage(params, 1).catch(() => null),
            fetchMoxfieldPage(buildCbrawlParams(), 1).catch(() => null),
          ])
        : [await fetchMoxfieldPage(params, pageNumber).catch(() => null), null];

    if (!hubPage && !cbrawlPage) {
      throw new Error('Não foi possível conectar ao Moxfield no momento.');
    }

    const combined = [...(hubPage?.decks || []), ...(cbrawlPage?.decks || [])];
    let filtered = deduplicateAndSort(
      combined.filter(d => matchesExactColorIdentity(d.colorIdentity, colors!)),
      sortType
    );

    // If < 12 competitive decks matched this color, supplement with top Brawl commander in hubName=Competitive
    if (filtered.length < 12 && !commanderCardId && !trimmedQuery) {
      const topCmdDecks = await fetchTopCommanderDecksForColor(colors!, sortType, pageNumber, true);
      if (topCmdDecks.length > 0) {
        combined.push(...topCmdDecks);
        filtered = deduplicateAndSort(
          combined.filter(d => matchesExactColorIdentity(d.colorIdentity, colors!)),
          sortType
        );
      }
    }

    return {
      decks: filtered,
      totalResults: filtered.length,
      hasMore: hubPage ? pageNumber < hubPage.totalPages : false,
    };
  }

  // Regular Brawl / Standard / Historic / Timeless + Color filter
  const isBrawlMode = format === 'brawl' || format === 'standard_brawl';
  const shouldFetchTopCmd = format === 'brawl' && !commanderCardId && !trimmedQuery;

  const [firstPage, topCmdDecks] = await Promise.all([
    fetchMoxfieldPage(params, pageNumber).catch(() => null),
    shouldFetchTopCmd
      ? fetchTopCommanderDecksForColor(colors!, sortType, pageNumber, false)
      : Promise.resolve([]),
  ]);

  if (!firstPage && topCmdDecks.length === 0) {
    throw new Error('Não foi possível conectar ao Moxfield no momento.');
  }

  const combined = [...(firstPage?.decks || []), ...topCmdDecks];
  let filtered = deduplicateAndSort(
    combined.filter(d => matchesExactColorIdentity(d.colorIdentity, colors!)),
    sortType
  );

  // For casual Brawl + color, filter out explicit cBrawl lists if plenty of regular Brawl lists exist
  if (format === 'brawl' && !competitiveOnly && !trimmedQuery) {
    const nonComp = filtered.filter(
      d => !/\bcbrawl\b/i.test(d.name) && !/\[competitive\]/i.test(d.name)
    );
    if (nonComp.length >= 15) {
      filtered = nonComp;
    }
  }

  // For non-Brawl formats, scan one more 100-deck page if < 24 matched
  if (!isBrawlMode && filtered.length < 24 && firstPage && pageNumber < firstPage.totalPages) {
    const nextPage = await fetchMoxfieldPage(params, pageNumber + 1).catch(() => null);
    if (nextPage) {
      combined.push(...nextPage.decks);
      filtered = deduplicateAndSort(
        combined.filter(d => matchesExactColorIdentity(d.colorIdentity, colors!)),
        sortType
      );
    }
  }

  return {
    decks: filtered,
    totalResults: filtered.length,
    hasMore: firstPage ? pageNumber < firstPage.totalPages : topCmdDecks.length >= 24,
  };
}

const SCRYFALL_UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

function buildMoxfieldImageUrl(
  moxId: string | undefined,
  scryfallId: string | undefined,
  cardName: string | undefined,
  version: 'normal' | 'art_crop',
  faceIdx: 0 | 1 = 0
): string {
  if (scryfallId && SCRYFALL_UUID_RE.test(scryfallId)) {
    const faceSeg = faceIdx === 1 ? 'back' : 'front';
    return `https://cards.scryfall.io/${version}/${faceSeg}/${scryfallId[0]}/${scryfallId[1]}/${scryfallId}.jpg`;
  }
  if (moxId) {
    return `https://assets.moxfield.net/cards/card-${moxId}-${version}.webp`;
  }
  const frontName = (cardName || '').split(' // ')[0].trim();
  return `https://api.scryfall.com/cards/named?fuzzy=${encodeURIComponent(frontName)}&format=image&version=${version}`;
}

function moxCardToAppCard(raw: any): Card {
  const moxId = raw.id;
  const scryfallId = raw.scryfall_id;
  const rawFaces = Array.isArray(raw.card_faces) ? raw.card_faces : [];
  const frontFace = rawFaces.length > 0 ? rawFaces[0] : null;
  const isTwoSidedLayout =
    ['modal_dfc', 'transform', 'reversible_card', 'double_faced_token', 'art_series', 'meld'].includes(
      (raw.layout || '').toLowerCase()
    ) || Boolean(frontFace?.id && frontFace.id !== moxId);

  // Moxfield stores MDFC/DFC images under each face's id (card_faces[0].id), NOT the parent card id
  const primaryMoxId = isTwoSidedLayout && frontFace?.id ? frontFace.id : moxId;

  const artCrop = buildMoxfieldImageUrl(primaryMoxId, scryfallId, raw.name, 'art_crop', 0);
  const normalImg = buildMoxfieldImageUrl(primaryMoxId, scryfallId, raw.name, 'normal', 0);

  const cardFaces =
    rawFaces.length > 0
      ? rawFaces.map((f: any, idx: number) => {
          const faceMoxId = f.id || primaryMoxId;
          const fIdx: 0 | 1 = idx === 1 && isTwoSidedLayout ? 1 : 0;
          return {
            name: f.name || '',
            mana_cost: f.mana_cost || '',
            type_line: f.type_line || '',
            oracle_text: f.oracle_text || '',
            colors: f.colors || [],
            image_uris: {
              small: buildMoxfieldImageUrl(faceMoxId, scryfallId, f.name, 'normal', fIdx),
              normal: buildMoxfieldImageUrl(faceMoxId, scryfallId, f.name, 'normal', fIdx),
              large: buildMoxfieldImageUrl(faceMoxId, scryfallId, f.name, 'normal', fIdx),
              art_crop: buildMoxfieldImageUrl(faceMoxId, scryfallId, f.name, 'art_crop', fIdx),
            },
          };
        })
      : undefined;

  return {
    id: scryfallId || moxId || raw.name,
    arena_id: raw.arena_id,
    name: raw.name || 'Unknown Card',
    mana_cost: raw.mana_cost || frontFace?.mana_cost || '',
    cmc: raw.cmc ?? 0,
    type_line: raw.type_line || frontFace?.type_line || '',
    oracle_text: raw.oracle_text || frontFace?.oracle_text || '',
    colors: raw.colors && raw.colors.length > 0 ? raw.colors : frontFace?.colors || [],
    color_identity: raw.color_identity || [],
    rarity: raw.rarity || 'common',
    set: (raw.set || '').toUpperCase(),
    collector_number: raw.cn || '',
    image_uris: {
      small: normalImg,
      normal: normalImg,
      large: normalImg,
      art_crop: artCrop,
    },
    card_faces: cardFaces,
    power: raw.power ?? frontFace?.power,
    toughness: raw.toughness ?? frontFace?.toughness,
    loyalty: raw.loyalty ?? frontFace?.loyalty,
  };
}

/**
 * Fetches full 100-card or 60-card deck directly from Moxfield JSON without slow per-card Scryfall fetches!
 */
export async function fetchFullMoxfieldDeck(publicId: string): Promise<Deck> {
  const cached = FULL_DECK_CACHE.get(publicId);
  if (cached) {
    return cached;
  }

  const targetUrl = `https://api2.moxfield.com/v2/decks/all/${publicId}`;
  const endpoints = getMoxfieldEndpoints(targetUrl);

  let data: any = null;
  let rateLimited = false;
  for (let i = 0; i < endpoints.length; i++) {
    const ep = endpoints[i];
    try {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), 5000);
      const res = await fetch(ep, {
        headers: { Accept: 'application/json' },
        signal: controller.signal,
      }).finally(() => clearTimeout(timer));
      if (res.status === 429) {
        rateLimited = true;
        continue;
      }
      if (res.ok) {
        data = await res.json();
        preferredWebEndpointIdx = i;
        break;
      }
    } catch {
      // try next
    }
  }

  if (!data && rateLimited) {
    registerMoxfieldRateLimit();
    const err: any = new Error('Limite de requisições do Moxfield atingido (429).');
    err.status = 429;
    throw err;
  }

  if (!data) {
    throw new Error('Falha ao carregar lista completa do deck no Moxfield.');
  }

  const cards: DeckCard[] = [];
  let commander: Card | undefined;
  let companion: Card | undefined;

  if (data.commanders) {
    for (const [, item] of Object.entries<any>(data.commanders)) {
      const card = moxCardToAppCard(item.card);
      if (!commander) commander = card;
      cards.push({ count: item.quantity || 1, section: 'commander', card });
    }
  }

  if (data.companions) {
    for (const [, item] of Object.entries<any>(data.companions)) {
      const card = moxCardToAppCard(item.card);
      if (!companion) companion = card;
      cards.push({ count: item.quantity || 1, section: 'companion', card });
    }
  }

  if (data.mainboard) {
    for (const [, item] of Object.entries<any>(data.mainboard)) {
      const card = moxCardToAppCard(item.card);
      cards.push({ count: item.quantity || 1, section: 'main', card });
    }
  }

  if (data.sideboard) {
    for (const [, item] of Object.entries<any>(data.sideboard)) {
      const card = moxCardToAppCard(item.card);
      cards.push({ count: item.quantity || 1, section: 'sideboard', card });
    }
  }

  const deck: Deck = {
    id: `mox-${data.publicId}`,
    name: data.name || 'Deck do Moxfield',
    format: mapMoxfieldFormat(data.format),
    commander,
    companion,
    cards,
    description: data.description || `Autor: ${data.createdByUser?.displayName || data.createdByUser?.userName || 'Moxfield'}`,
    sourceUrl: data.publicUrl || `https://moxfield.com/decks/${data.publicId}`,
    createdAt: data.createdAtUtc ? new Date(data.createdAtUtc).getTime() : Date.now(),
    updatedAt: data.lastUpdatedAtUtc ? new Date(data.lastUpdatedAtUtc).getTime() : Date.now(),
  };

  FULL_DECK_CACHE.set(publicId, deck);
  return deck;
}
