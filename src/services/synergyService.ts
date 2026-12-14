import type { Card, Deck, PlayerCollection } from '../types';
import { detectCardRoles } from './cardSubstitutions';
import { getOwnedCount } from './collectionStorage';
import {
  batchFetchScryfallCards,
  getMaxAllowedCopies,
  isBasicLandCard,
  isCardLegalForFormat,
  normalizeDeckCardKey,
  type LegalCard,
  type RecommenderFormat,
} from './deckLegality';
import { getCachedCardImage, resolveCardImagesBatch } from './scryfallImageCache';
import { getOfflineApiCache, setOfflineApiCache } from './offlineDb';
import { scryfallCdnUrlFromId } from './scryfallImageResolver';

export interface SynergyCardItem {
  id: string;
  name: string;
  slug: string;
  imageUrl: string;
  artCropUrl: string;
  card?: Card;
  inclusionPct?: number;
  synergyPct?: number;
  numDecks?: number;
}

export interface CardSynergySection {
  title: string;
  description?: string;
  cards: SynergyCardItem[];
}

export type DeckSuggestionCategory =
  | 'synergy'
  | 'budget'
  | 'ramp'
  | 'interaction'
  | 'creatures'
  | 'lands';

export interface DeckEdhrecSuggestion {
  card: LegalCard;
  category: DeckSuggestionCategory;
  categoryLabel: string;
  synergyPct?: number;
  inclusionPct?: number;
  ownedCount: number;
  inDeckCount: number;
  isBudgetPick: boolean;
}

const EDHREC_JSON_CACHE = new Map<string, any>();

export function slugifyCardName(name: string): string {
  const front = (name || '').split('//')[0].replace(/^a-/i, '').trim();
  return front
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/['’]/g, '')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');
}

/**
 * Páginas que o EDHREC não tem (ele responde 403/404, ex.: cartas só digitais como Alchemy).
 * Lembradas por 7 dias para não repetir a requisição a cada abertura da carta.
 */
const EDHREC_MISSING_KEY = 'mtgatutor_edhrec_missing_v1';
const EDHREC_MISSING_TTL_MS = 7 * 24 * 60 * 60 * 1000;
let edhrecMissing: Record<string, number> | null = null;

function getEdhrecMissing(): Record<string, number> {
  if (edhrecMissing) return edhrecMissing;
  try {
    edhrecMissing = JSON.parse(localStorage.getItem(EDHREC_MISSING_KEY) || '{}') || {};
  } catch {
    edhrecMissing = {};
  }
  const now = Date.now();
  for (const [k, t] of Object.entries(edhrecMissing!)) {
    if (now - t > EDHREC_MISSING_TTL_MS) delete edhrecMissing![k];
  }
  return edhrecMissing!;
}

function markEdhrecMissing(path: string) {
  const store = getEdhrecMissing();
  store[path] = Date.now();
  try {
    localStorage.setItem(EDHREC_MISSING_KEY, JSON.stringify(store));
  } catch {
    // ignore storage errors
  }
}

/**
 * Cartas que só existem no digital (Alchemy, Jumpstart: Historic Horizons, Alchemy Horizons:
 * Baldur's Gate...) não têm página no EDHREC, que cobre só Commander de papel.
 */
export function isDigitalOnlyCard(card: {
  name?: string;
  set?: string;
  is_alchemy?: boolean;
  legalities?: Record<string, string>;
}): boolean {
  if (card.is_alchemy || /^A-/.test(card.name || '')) return true;
  // Toda carta de papel é legal (ou banida) no Vintage; só as digitais ficam "not_legal".
  const vintage = card.legalities?.vintage;
  if (vintage) return vintage === 'not_legal';
  return /^(y[a-z0-9]{2,4}|j21|hbg)$/i.test(card.set || '');
}

const EDHREC_IN_FLIGHT = new Map<string, Promise<any | null>>();

/**
 * Fetches & caches a raw EDHREC page JSON (e.g. `commanders/delney-streetwise-lookout`, `commanders/delney-streetwise-lookout/budget`).
 */
export async function fetchEdhrecPageJson(pagePath: string): Promise<any | null> {
  const clean = pagePath.replace(/^\/+|\/+$/g, '').replace(/\.json$/i, '');
  if (!clean) return null;
  if (EDHREC_JSON_CACHE.has(clean)) {
    return EDHREC_JSON_CACHE.get(clean);
  }
  if (getEdhrecMissing()[clean]) return null;
  // Chamadas simultâneas para a mesma página compartilham uma única requisição.
  const pending = EDHREC_IN_FLIGHT.get(clean);
  if (pending) return pending;
  const request = loadEdhrecPageJson(clean).finally(() => EDHREC_IN_FLIGHT.delete(clean));
  EDHREC_IN_FLIGHT.set(clean, request);
  return request;
}

async function loadEdhrecPageJson(clean: string): Promise<any | null> {
  const offlineKey = `edhrec:${clean}`;
  if (typeof navigator !== 'undefined' && navigator.onLine === false) {
    const cachedOffline = await getOfflineApiCache(offlineKey);
    if (cachedOffline) {
      EDHREC_JSON_CACHE.set(clean, cachedOffline);
      return cachedOffline;
    }
    return null;
  }
  try {
    const res = await fetch(`https://json.edhrec.com/pages/${clean}.json`, {
      headers: { Accept: 'application/json' },
    });
    if (!res.ok) {
      if (res.status === 403 || res.status === 404) markEdhrecMissing(clean);
      const fallback = await getOfflineApiCache(offlineKey);
      if (fallback) {
        EDHREC_JSON_CACHE.set(clean, fallback);
        return fallback;
      }
      EDHREC_JSON_CACHE.set(clean, null);
      return null;
    }
    const json = await res.json();
    EDHREC_JSON_CACHE.set(clean, json);
    setOfflineApiCache(offlineKey, json).catch(() => {});
    return json;
  } catch {
    const fallback = await getOfflineApiCache(offlineKey);
    if (fallback) {
      EDHREC_JSON_CACHE.set(clean, fallback);
      return fallback;
    }
    EDHREC_JSON_CACHE.set(clean, null);
    return null;
  }
}

function mapCardView(cv: any, verified?: LegalCard): SynergyCardItem {
  const scryfallId = verified?.id || cv.id || '';
  const inclusionPct =
    typeof cv.num_decks === 'number' && typeof cv.potential_decks === 'number' && cv.potential_decks > 0
      ? Math.round((cv.num_decks / cv.potential_decks) * 100)
      : typeof cv.inclusion === 'number'
        ? Math.round(cv.inclusion * 100)
        : undefined;

  const rawPct =
    typeof cv.synergy === 'number'
      ? Math.round(Math.abs(cv.synergy) <= 1 ? cv.synergy * 100 : cv.synergy)
      : typeof cv.lift === 'number' && cv.lift > 1
        ? Math.round((cv.lift - 1) * 50)
        : undefined;
  const synergyPct = rawPct !== undefined ? Math.min(99, Math.max(-100, rawPct)) : undefined;

  const frontName = (verified?.name || cv.name || '').split(' // ')[0].trim();
  const cachedImg = verified?.image_uris?.normal || getCachedCardImage(frontName, undefined, 'normal');
  const cachedArt = verified?.image_uris?.art_crop || getCachedCardImage(frontName, undefined, 'art_crop');

  return {
    id: scryfallId || cv.slug || cv.name,
    name: verified?.name || cv.name,
    slug: cv.slug || cv.sanitized || slugifyCardName(cv.name),
    card: verified,
    imageUrl:
      cachedImg ||
      scryfallCdnUrlFromId(scryfallId, 'normal') ||
      `https://api.scryfall.com/cards/named?exact=${encodeURIComponent(frontName)}&format=image&version=normal`,
    artCropUrl:
      cachedArt ||
      scryfallCdnUrlFromId(scryfallId, 'art_crop') ||
      `https://api.scryfall.com/cards/named?exact=${encodeURIComponent(frontName)}&format=image&version=art_crop`,
    inclusionPct,
    synergyPct,
    numDecks: cv.num_decks,
  };
}

function sortByHighestSynergy(cards: SynergyCardItem[]): SynergyCardItem[] {
  return [...cards].sort((a, b) => {
    const synDiff = (b.synergyPct ?? -Infinity) - (a.synergyPct ?? -Infinity);
    if (synDiff !== 0) return synDiff;
    const incDiff = (b.inclusionPct ?? -1) - (a.inclusionPct ?? -1);
    if (incDiff !== 0) return incDiff;
    return (b.numDecks ?? 0) - (a.numDecks ?? 0);
  });
}

async function parseCardListsWithArenaFilter(
  json: any,
  arenaOnly: boolean,
  format: RecommenderFormat
): Promise<CardSynergySection[]> {
  const cardlists = json?.container?.json_dict?.cardlists;
  if (!Array.isArray(cardlists)) return [];

  const allCandidateNames: string[] = [];
  for (const list of cardlists) {
    const rawHeader = list.header || '';
    if (['High Synergy Cards', 'High Lift Cards', 'Top Cards', 'Top Commanders'].includes(rawHeader)) {
      for (const cv of list.cardviews || []) {
        if (cv?.name) allCandidateNames.push(cv.name);
      }
    }
  }

  const scryfallMap =
    allCandidateNames.length > 0 ? await batchFetchScryfallCards(allCandidateNames) : new Map<string, LegalCard>();

  const filterCard = (cv: any): SynergyCardItem | null => {
    const verified = scryfallMap.get(normalizeDeckCardKey(cv.name));
    if (arenaOnly && verified && !isCardLegalForFormat(verified, format, true)) {
      return null;
    }
    return mapCardView(cv, verified);
  };

  const synergyCards: SynergyCardItem[] = [];
  const synergySeen = new Set<string>();
  const topCards: SynergyCardItem[] = [];
  const topCommanders: SynergyCardItem[] = [];

  for (const list of cardlists) {
    const rawHeader = list.header || '';
    const rawCards = Array.isArray(list.cardviews) ? list.cardviews : [];

    if (rawHeader === 'High Synergy Cards' || rawHeader === 'High Lift Cards') {
      for (const cv of rawCards) {
        const key = (cv.name || '').toLowerCase();
        if (!key || synergySeen.has(key)) continue;
        synergySeen.add(key);
        const mapped = filterCard(cv);
        if (mapped) synergyCards.push(mapped);
      }
    } else if (rawHeader === 'Top Cards' && topCards.length === 0) {
      for (const cv of rawCards) {
        const mapped = filterCard(cv);
        if (mapped) topCards.push(mapped);
      }
    } else if (rawHeader === 'Top Commanders' && topCommanders.length === 0) {
      for (const cv of rawCards) {
        const mapped = filterCard(cv);
        if (mapped) topCommanders.push(mapped);
      }
    }
  }

  const sections: CardSynergySection[] = [];
  if (synergyCards.length > 0) {
    sections.push({
      title: 'Alta Sinergia',
      description: arenaOnly
        ? 'Cartas válidas no MTG Arena ordenadas da maior para a menor sinergia.'
        : 'Cartas ordenadas da maior para a menor sinergia com esta carta.',
      cards: sortByHighestSynergy(synergyCards).slice(0, 12),
    });
  }
  if (topCards.length > 0) {
    sections.push({
      title: 'Mais Usadas Juntas',
      description: arenaOnly
        ? 'Cartas disponíveis no Arena usadas em mais decks junto com esta carta.'
        : 'Cartas presentes em mais decks junto com esta carta (ordenadas por sinergia).',
      cards: sortByHighestSynergy(topCards).slice(0, 12),
    });
  }
  if (topCommanders.length > 0) {
    sections.push({
      title: 'Comandantes',
      description: 'Comandantes que mais usam esta carta (ordenados por sinergia).',
      cards: sortByHighestSynergy(topCommanders).slice(0, 12),
    });
  }

  return sections;
}

export async function fetchCardSynergies(
  cardName: string,
  isLegendaryCreature = false,
  options: { arenaOnly?: boolean; format?: RecommenderFormat } = {}
): Promise<CardSynergySection[]> {
  const { arenaOnly = true, format = 'brawl' } = options;
  const slug = slugifyCardName(cardName);
  const cacheKey = `synergy_v4_${arenaOnly ? 'mtga' : 'all'}_${format}_${isLegendaryCreature ? 'cmd' : 'card'}_${slug}`;

  try {
    const cached = sessionStorage.getItem(cacheKey);
    if (cached) {
      return JSON.parse(cached);
    }
  } catch {
    // ignore storage errors
  }

  const paths = isLegendaryCreature
    ? [`commanders/${slug}`, `cards/${slug}`]
    : [`cards/${slug}`];

  for (const p of paths) {
    const json = await fetchEdhrecPageJson(p);
    if (!json) continue;
    const sections = await parseCardListsWithArenaFilter(json, arenaOnly, format);
    if (sections.length > 0) {
      const allCards = sections.flatMap((s) => s.cards.map((c) => ({ name: c.name })));
      await resolveCardImagesBatch(allCards).catch(() => false);
      for (const sec of sections) {
        for (const c of sec.cards) {
          const cdnNorm = getCachedCardImage(c.name, undefined, 'normal');
          const cdnArt = getCachedCardImage(c.name, undefined, 'art_crop');
          if (cdnNorm) c.imageUrl = cdnNorm;
          if (cdnArt) c.artCropUrl = cdnArt;
        }
      }
      try {
        sessionStorage.setItem(cacheKey, JSON.stringify(sections));
      } catch {
        // ignore storage quota errors
      }
      return sections;
    }
  }

  return [];
}

function classifyDeckSuggestionCategory(
  card: LegalCard,
  headerLower: string,
  isBudget: boolean
): { category: DeckSuggestionCategory; label: string } {
  if (isBudget && (card.rarity === 'common' || card.rarity === 'uncommon')) {
    return { category: 'budget', label: 'Budget / Econômica' };
  }
  if ((card.type_line || '').toLowerCase().includes('land') || headerLower.includes('land')) {
    return { category: 'lands', label: 'Terrenos & Fixers' };
  }
  const roleIds = new Set(detectCardRoles(card).map((r) => r.id));
  if (roleIds.has('ramp') || headerLower.includes('mana artifact')) {
    return { category: 'ramp', label: 'Ramp & Mana' };
  }
  if (
    roleIds.has('removal') ||
    roleIds.has('board_wipe') ||
    roleIds.has('counterspell') ||
    roleIds.has('card_draw')
  ) {
    return { category: 'interaction', label: 'Interação & Compra' };
  }
  if ((card.type_line || '').toLowerCase().includes('creature') && headerLower.includes('creature')) {
    return { category: 'creatures', label: 'Criaturas & Ameaças' };
  }
  return { category: 'synergy', label: 'Alta Sinergia' };
}

/**
 * Queries EDHREC for cards that synergize with a Deck (Commander + Budget page for Brawl/Commander,
 * or top signature non-land cards for 60-card Constructed), strictly filtered for MTG Arena & format legality,
 * excluding maxed-out cards and flagging cards already in the player's collection.
 */
export interface EdhCardStat {
  /** % dos decks do comandante que jogam a carta. */
  inclusionPct?: number;
  /** Sinergia com o comandante (quanto acima da média geral), em pontos percentuais. */
  synergyPct?: number;
}

/** Estatísticas por carta na página do comandante no EDHREC (chave: normalizeDeckCardKey). */
export async function fetchCommanderCardStats(commanderName: string): Promise<Map<string, EdhCardStat>> {
  const stats = new Map<string, EdhCardStat>();
  const json = await fetchEdhrecPageJson(`commanders/${slugifyCardName(commanderName)}`).catch(() => null);
  const lists = json?.container?.json_dict?.cardlists;
  if (!Array.isArray(lists)) return stats;
  for (const list of lists) {
    for (const cv of list.cardviews || []) {
      if (!cv?.name) continue;
      const key = normalizeDeckCardKey(cv.name);
      if (!key || stats.has(key)) continue;
      const inclusionPct =
        typeof cv.num_decks === 'number' && typeof cv.potential_decks === 'number' && cv.potential_decks > 0
          ? Math.round((cv.num_decks / cv.potential_decks) * 100)
          : typeof cv.inclusion === 'number'
            ? Math.round(cv.inclusion * 100)
            : undefined;
      const synergyPct =
        typeof cv.synergy === 'number'
          ? Math.round(Math.abs(cv.synergy) <= 1 ? cv.synergy * 100 : cv.synergy)
          : undefined;
      stats.set(key, { inclusionPct, synergyPct });
    }
  }
  return stats;
}

export async function fetchDeckEdhrecSuggestions(params: {
  deck: Deck;
  collection: PlayerCollection | null;
  format?: RecommenderFormat;
  arenaOnly?: boolean;
  /** Quantas candidatas validar na Scryfall (cada 75 = uma consulta em lote). */
  maxCandidates?: number;
}): Promise<DeckEdhrecSuggestion[]> {
  const { deck, collection, arenaOnly = true, maxCandidates = 140 } = params;
  const format = (params.format || deck.format || 'brawl') as RecommenderFormat;
  const commander = deck.commander || deck.cards.find((c) => c.section === 'commander')?.card;
  const cmdColors = commander?.color_identity;

  const deckCounts = new Map<string, number>();
  for (const item of deck.cards) {
    if (item.section !== 'main' && item.section !== 'commander') continue;
    const nk = normalizeDeckCardKey(item.card.name);
    deckCounts.set(nk, (deckCounts.get(nk) || 0) + item.count);
  }

  const rawPages: { json: any; isBudget: boolean }[] = [];
  if (commander) {
    const slug = slugifyCardName(commander.name);
    const [mainJson, budgetJson] = await Promise.all([
      fetchEdhrecPageJson(`commanders/${slug}`),
      fetchEdhrecPageJson(`commanders/${slug}/budget`),
    ]);
    if (mainJson) rawPages.push({ json: mainJson, isBudget: false });
    if (budgetJson) rawPages.push({ json: budgetJson, isBudget: true });
  } else {
    // 60-card deck without commander: query EDHREC card pages for top 3 signature non-land cards
    const sigCards = deck.cards
      .filter((c) => c.section === 'main' && !(c.card.type_line || '').toLowerCase().includes('land'))
      .sort((a, b) => b.count - a.count)
      .slice(0, 3);
    const pages = await Promise.all(
      sigCards.map((c) => fetchEdhrecPageJson(`cards/${slugifyCardName(c.card.name)}`))
    );
    for (const p of pages) {
      if (p) rawPages.push({ json: p, isBudget: false });
    }
  }

  if (rawPages.length === 0) return [];

  // Aggregate unique candidate cardviews with best synergy/inclusion metrics
  const rawByKey = new Map<
    string,
    {
      name: string;
      synergyPct?: number;
      inclusionPct?: number;
      header: string;
      isBudget: boolean;
      score: number;
    }
  >();

  for (const { json, isBudget } of rawPages) {
    const lists = json?.container?.json_dict?.cardlists;
    if (!Array.isArray(lists)) continue;
    for (const list of lists) {
      const header = String(list.header || '');
      const headerLower = header.toLowerCase();
      if (headerLower.includes('new card')) continue;
      for (const cv of (list.cardviews || []).slice(0, 35)) {
        if (!cv?.name) continue;
        const nk = normalizeDeckCardKey(cv.name);
        if (!nk) continue;
        const synPct =
          typeof cv.synergy === 'number'
            ? Math.round(Math.abs(cv.synergy) <= 1 ? cv.synergy * 100 : cv.synergy)
            : typeof cv.lift === 'number' && cv.lift > 1
              ? Math.round((cv.lift - 1) * 50)
              : undefined;
        const incPct =
          typeof cv.num_decks === 'number' && typeof cv.potential_decks === 'number' && cv.potential_decks > 0
            ? Math.round((cv.num_decks / cv.potential_decks) * 100)
            : typeof cv.inclusion === 'number'
              ? Math.round(cv.inclusion * 100)
              : undefined;
        const score = (synPct ?? 0) * 1.5 + (incPct ?? 0);
        const prev = rawByKey.get(nk);
        if (!prev || score > prev.score) {
          rawByKey.set(nk, {
            name: cv.name,
            synergyPct: synPct !== undefined ? Math.min(99, Math.max(0, synPct)) : undefined,
            inclusionPct: incPct,
            header: prev?.header || header,
            isBudget: prev ? prev.isBudget || isBudget : isBudget,
            score,
          });
        }
      }
    }
  }

  // Batch-verify top candidates via Scryfall for Arena/format legality & metadata
  const topNames = Array.from(rawByKey.values())
    .sort((a, b) => b.score - a.score)
    .slice(0, maxCandidates)
    .map((x) => x.name);

  const scryfallMap = await batchFetchScryfallCards(topNames);
  const deckColorSet = new Set<string>(
    (cmdColors && cmdColors.length > 0
      ? cmdColors
      : deck.cards.flatMap((c) => c.card.color_identity || [])
    ).map((c) => c.toUpperCase())
  );
  const effectiveColors = Array.from(deckColorSet);

  const suggestions: DeckEdhrecSuggestion[] = [];
  for (const entry of rawByKey.values()) {
    const nk = normalizeDeckCardKey(entry.name);
    const verified = scryfallMap.get(nk);
    if (!verified) continue;
    if (isBasicLandCard(verified)) continue;
    if (!isCardLegalForFormat(verified, format, arenaOnly, effectiveColors)) continue;

    const inDeckCount = deckCounts.get(nk) || 0;
    const maxAllowed = getMaxAllowedCopies(verified, format);
    if (inDeckCount >= maxAllowed) continue;

    const ownedCount = collection ? getOwnedCount(verified, collection) : 0;
    const { category, label } = classifyDeckSuggestionCategory(
      verified,
      entry.header.toLowerCase(),
      entry.isBudget
    );

    suggestions.push({
      card: verified,
      category,
      categoryLabel: label,
      synergyPct: entry.synergyPct,
      inclusionPct: entry.inclusionPct,
      ownedCount,
      inDeckCount,
      isBudgetPick: entry.isBudget,
    });
  }

  return suggestions.sort((a, b) => {
    const sa = (a.synergyPct ?? 0) * 1.4 + (a.inclusionPct ?? 0) + (a.ownedCount > 0 ? 15 : 0);
    const sb = (b.synergyPct ?? 0) * 1.4 + (b.inclusionPct ?? 0) + (b.ownedCount > 0 ? 15 : 0);
    return sb - sa;
  });
}
