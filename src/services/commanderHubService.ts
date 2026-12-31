import type { Card, Deck, PlayerCollection } from '../types';
import { getOwnedCount } from './collectionStorage';
import {
  batchFetchScryfallCards,
  fetchOwnedCommandersUpTo,
  isCardLegalForFormat,
  normalizeDeckCardKey,
  type LegalCard,
} from './deckLegality';
import { getCachedCardImage } from './scryfallImageCache';
import { fetchEdhrecPageJson, slugifyCardName } from './synergyService';
import { scryfallFetch } from './scryfallClient';
import { matchesColorIdentity } from './scryfallQueryEngine';
import { scryfallCdnUrlFromId } from './scryfallImageResolver';

export interface CommanderThemeTag {
  slug: string;
  label: string;
  count: number;
}

export interface CommanderAverageDistribution {
  creature: number;
  instant: number;
  sorcery: number;
  artifact: number;
  enchantment: number;
  planeswalker: number;
  battle: number;
  land: number;
  basic: number;
  nonbasic: number;
}

export interface CommanderManaCurveBin {
  cmc: string;
  count: number;
}

export interface SimilarCommanderItem {
  name: string;
  slug: string;
  imageUrl: string;
  artCropUrl: string;
  colorIdentity: string[];
  typeLine?: string;
  ownedCount: number;
  card?: Card;
}

export interface CommanderComboItem {
  title: string;
  cards: string[];
  href?: string;
}

export interface CommanderShowcaseCard {
  name: string;
  slug: string;
  imageUrl: string;
  artCropUrl: string;
  colorIdentity: string[];
  typeLine?: string;
  numDecks: number;
  ownedCount: number;
  decksUsingCount: number;
  arenaLegal: boolean;
  card?: Card;
}

export type HubSectionKey =
  | 'high_synergy'
  | 'top_cards'
  | 'new_cards'
  | 'creatures'
  | 'instants'
  | 'sorceries'
  | 'artifacts'
  | 'enchantments'
  | 'planeswalkers'
  | 'lands';

export interface HubCardItem {
  id: string;
  name: string;
  slug: string;
  sectionKey: HubSectionKey;
  sectionLabel: string;
  imageUrl: string;
  artCropUrl: string;
  card?: LegalCard;
  synergyPct?: number;
  inclusionPct?: number;
  numDecks?: number;
  salt?: number;
  ownedCount: number;
  arenaLegal: boolean;
  rarity: 'mythic' | 'rare' | 'uncommon' | 'common' | 'unknown';
  cmc: number;
}

export interface HubSectionGroup {
  key: HubSectionKey;
  label: string;
  cards: HubCardItem[];
}

export interface CommanderCollectionReadiness {
  ownedCount: number;
  totalCount: number;
  pct: number;
  missingByRarity: {
    mythic: number;
    rare: number;
    uncommon: number;
    common: number;
  };
}

export interface CommanderDossier {
  commanderName: string;
  commanderSlug: string;
  commanderCard?: LegalCard;
  imageUrl: string;
  artCropUrl: string;
  colorIdentity: string[];
  numDecks: number;
  rank?: number;
  salt?: number;
  description?: string;
  activeTheme?: string;
  budgetOnly: boolean;
  hiddenByArenaCount: number;
  themes: CommanderThemeTag[];
  averages: CommanderAverageDistribution;
  manaCurve: CommanderManaCurveBin[];
  combosCount: number;
  combos: CommanderComboItem[];
  similarCommanders: SimilarCommanderItem[];
  sections: HubSectionGroup[];
  readiness: CommanderCollectionReadiness;
  commanderOwnedCount: number;
}

const TOP_COMMANDERS_CACHE = new Map<string, CommanderShowcaseCard[]>();
const DOSSIER_CACHE = new Map<string, CommanderDossier>();

const EDHREC_COLOR_SLUGS: Record<string, string> = {
  C: 'colorless',
  W: 'mono-white',
  U: 'mono-blue',
  B: 'mono-black',
  R: 'mono-red',
  G: 'mono-green',
  WU: 'azorius',
  UB: 'dimir',
  BR: 'rakdos',
  RG: 'gruul',
  WG: 'selesnya',
  WB: 'orzhov',
  UR: 'izzet',
  BG: 'golgari',
  WR: 'boros',
  UG: 'simic',
  WUB: 'esper',
  UBR: 'grixis',
  BRG: 'jund',
  WRG: 'naya',
  WUG: 'bant',
  WBG: 'abzan',
  WUR: 'jeskai',
  UBG: 'sultai',
  WBR: 'mardu',
  URG: 'temur',
  WUBR: 'yore-tiller',
  UBRG: 'glint-eye',
  WBRG: 'dune-brood',
  WURG: 'ink-treader',
  WUBG: 'witch-maw',
  WUBRG: 'five-color',
};

const SECTION_MAP: Record<string, { key: HubSectionKey; label: string }> = {
  'High Synergy Cards': { key: 'high_synergy', label: 'Alta Sinergia' },
  'High Lift Cards': { key: 'high_synergy', label: 'Alta Sinergia' },
  'Top Cards': { key: 'top_cards', label: 'Top Cartas' },
  'Game Changers': { key: 'top_cards', label: 'Top Cartas' },
  'New Cards': { key: 'new_cards', label: 'Novas Cartas' },
  Creatures: { key: 'creatures', label: 'Criaturas' },
  Instants: { key: 'instants', label: 'Instantâneas' },
  Sorceries: { key: 'sorceries', label: 'Feitiços' },
  'Mana Artifacts': { key: 'artifacts', label: 'Artefatos' },
  'Utility Artifacts': { key: 'artifacts', label: 'Artefatos' },
  Artifacts: { key: 'artifacts', label: 'Artefatos' },
  Enchantments: { key: 'enchantments', label: 'Encantamentos' },
  Battles: { key: 'enchantments', label: 'Encantamentos' },
  Planeswalkers: { key: 'planeswalkers', label: 'Planeswalkers' },
  'Utility Lands': { key: 'lands', label: 'Terrenos' },
  Lands: { key: 'lands', label: 'Terrenos' },
};

function getColorSlug(colors: string[]): string | null {
  if (colors.length === 0) return null;
  if (colors.includes('C') && colors.length === 1) return 'colorless';
  const order = ['W', 'U', 'B', 'R', 'G'];
  const key = order.filter((c) => colors.includes(c)).join('');
  return EDHREC_COLOR_SLUGS[key] || null;
}

function computeSynergyPct(cv: any): number | undefined {
  if (typeof cv.synergy === 'number') {
    const raw = Math.round(Math.abs(cv.synergy) <= 1 ? cv.synergy * 100 : cv.synergy);
    return Math.min(99, Math.max(-100, raw));
  }
  if (typeof cv.lift === 'number' && cv.lift > 1) {
    return Math.min(99, Math.round((cv.lift - 1) * 50));
  }
  return undefined;
}

function computeInclusionPct(cv: any): number | undefined {
  if (typeof cv.num_decks === 'number' && typeof cv.potential_decks === 'number' && cv.potential_decks > 0) {
    return Math.round((cv.num_decks / cv.potential_decks) * 100);
  }
  if (typeof cv.inclusion === 'number') {
    return Math.round(cv.inclusion <= 1 ? cv.inclusion * 100 : cv.inclusion);
  }
  return undefined;
}

function resolveCardImages(name: string, verified?: Card, fallbackId?: string) {
  const frontName = (verified?.name || name || '').split(' // ')[0].trim();
  const id = verified?.id || fallbackId || '';
  const cachedNormal =
    verified?.image_uris?.normal ||
    verified?.card_faces?.[0]?.image_uris?.normal ||
    getCachedCardImage(frontName, undefined, 'normal');
  const cachedArt =
    verified?.image_uris?.art_crop ||
    verified?.card_faces?.[0]?.image_uris?.art_crop ||
    getCachedCardImage(frontName, undefined, 'art_crop');

  return {
    imageUrl:
      cachedNormal ||
      scryfallCdnUrlFromId(id, 'normal') ||
      `https://api.scryfall.com/cards/named?exact=${encodeURIComponent(frontName)}&format=image&version=normal`,
    artCropUrl:
      cachedArt ||
      scryfallCdnUrlFromId(id, 'art_crop') ||
      `https://api.scryfall.com/cards/named?exact=${encodeURIComponent(frontName)}&format=image&version=art_crop`,
  };
}

function buildDeckUsageMap(decks: Deck[]): Map<string, number> {
  const map = new Map<string, number>();
  for (const d of decks) {
    const cmd = d.commander || d.cards.find((c) => c.section === 'commander')?.card;
    if (!cmd?.name) continue;
    const key = normalizeDeckCardKey(cmd.name);
    map.set(key, (map.get(key) || 0) + 1);
  }
  return map;
}

/**
 * Fetches real top commanders directly from EDHREC rankings (month / year / color identity),
 * supporting EDHREC `more` pagination, Arena legality filtering, and collection ownership.
 */
export async function fetchTopEdhrecCommandersPage(options: {
  timeframe: 'month' | 'year';
  colors: string[];
  arenaOnly: boolean;
  collection: PlayerCollection | null;
  decks: Deck[];
  morePath?: string | null;
}): Promise<{ commanders: CommanderShowcaseCard[]; morePath: string | null }> {
  const { timeframe, colors, arenaOnly, collection, decks, morePath } = options;
  const colorSlug = getColorSlug(colors);
  const pagePath = morePath
    ? morePath.replace(/^\//, '').replace(/\.json$/i, '')
    : colorSlug
      ? // O ranking geral por cor é a própria página da cor; só o do mês tem página à parte.
        `commanders/${colorSlug}${timeframe === 'month' ? '/month' : ''}`
      : `commanders/${timeframe}`;
  const colSig = collection ? `${Object.keys(collection.cards || {}).length}` : '0';
  const cacheKey = `${pagePath}|${colors.slice().sort().join(',')}|${arenaOnly}|${colSig}|${decks.length}`;
  const cached = TOP_COMMANDERS_CACHE.get(cacheKey);
  if (cached && !morePath) {
    // Fallback compatibility when cached array exists without morePath metadata
    return { commanders: cached, morePath: null };
  }

  const json = await fetchEdhrecPageJson(pagePath);
  const rawViews: any[] = [];
  let nextMore: string | null = null;

  if (morePath && Array.isArray(json?.cardviews)) {
    for (const cv of json.cardviews) {
      if (cv?.name) rawViews.push(cv);
    }
    nextMore = typeof json?.more === 'string' && json.more ? json.more : null;
  } else {
    const cardlists: any[] = Array.isArray(json?.container?.json_dict?.cardlists)
      ? json.container.json_dict.cardlists
      : [];
    for (const list of cardlists) {
      if (!nextMore && typeof list?.more === 'string' && list.more) {
        nextMore = list.more;
      }
      for (const cv of list.cardviews || []) {
        if (cv?.name) rawViews.push(cv);
      }
    }
  }

  if (rawViews.length === 0) return { commanders: [], morePath: null };

  const scryfallMap = await batchFetchScryfallCards(rawViews.map((cv) => cv.name));
  const deckUsage = buildDeckUsageMap(decks);
  const seen = new Set<string>();
  const results: CommanderShowcaseCard[] = [];

  for (const cv of rawViews) {
    const norm = normalizeDeckCardKey(cv.name);
    if (seen.has(norm)) continue;
    seen.add(norm);

    const verified = scryfallMap.get(norm);
    const arenaLegal = verified ? isCardLegalForFormat(verified, 'brawl', true) : false;
    if (arenaOnly && (!verified || !arenaLegal)) continue;

    if (colors.length > 0 && !colorSlug && verified) {
      const id = verified.color_identity || [];
      if (colors.includes('C') && id.length !== 0) continue;
      if (!colors.includes('C') && !colors.every((c) => id.includes(c))) continue;
    }

    const imgs = resolveCardImages(cv.name, verified, cv.id);
    const ownedCount = verified ? getOwnedCount(verified, collection) : 0;

    results.push({
      name: verified?.name || cv.name,
      slug: cv.slug || cv.sanitized || slugifyCardName(cv.name),
      imageUrl: imgs.imageUrl,
      artCropUrl: imgs.artCropUrl,
      colorIdentity: verified?.color_identity || cv.color_identity || [],
      typeLine: verified?.type_line,
      numDecks: Number(cv.num_decks) || 0,
      ownedCount,
      decksUsingCount: deckUsage.get(norm) || 0,
      arenaLegal,
      card: verified,
    });
  }

  return { commanders: results, morePath: nextMore };
}

export async function fetchTopEdhrecCommanders(options: {
  timeframe: 'month' | 'year';
  colors: string[];
  arenaOnly: boolean;
  collection: PlayerCollection | null;
  decks: Deck[];
}): Promise<CommanderShowcaseCard[]> {
  const res = await fetchTopEdhrecCommandersPage(options);
  return res.commanders;
}

/**
 * Extracts commanders from the user's saved decks.
 */
export function getDecksCommanders(
  decks: Deck[],
  collection: PlayerCollection | null,
  colors: string[] = []
): CommanderShowcaseCard[] {
  const grouped = new Map<string, { card: Card; count: number }>();

  for (const d of decks) {
    const cmd = d.commander || d.cards.find((c) => c.section === 'commander')?.card;
    if (!cmd?.name) continue;
    const key = normalizeDeckCardKey(cmd.name);
    const existing = grouped.get(key);
    if (existing) {
      existing.count += 1;
    } else {
      grouped.set(key, { card: cmd, count: 1 });
    }
  }

  const list: CommanderShowcaseCard[] = [];
  for (const { card, count } of grouped.values()) {
    if (colors.length > 0) {
      const id = card.color_identity || [];
      if (!matchesColorIdentity(id, colors, '=')) continue;
    }
    const imgs = resolveCardImages(card.name, card);
    list.push({
      name: card.name,
      slug: slugifyCardName(card.name),
      imageUrl: imgs.imageUrl,
      artCropUrl: imgs.artCropUrl,
      colorIdentity: card.color_identity || [],
      typeLine: card.type_line,
      numDecks: 0,
      ownedCount: getOwnedCount(card, collection),
      decksUsingCount: count,
      arenaLegal: true,
      card,
    });
  }

  return list.sort((a, b) => b.decksUsingCount - a.decksUsingCount);
}

/**
 * Searches Scryfall for commander-eligible cards (used only for the search autocomplete dropdown).
 */
export async function searchScryfallCommanders(
  query: string,
  colors: string[] = [],
  arenaOnly = true
): Promise<Card[]> {
  const trimmed = query.trim();
  if (trimmed.length < 2) return [];

  const safeName = trimmed.replace(/"/g, '');
  const parts: string[] = ['is:commander', `name:"${safeName}"`];
  if (arenaOnly) parts.push('game:arena');
  if (colors.length > 0) {
    const hasC = colors.includes('C');
    const regular = colors.filter((c) => ['W', 'U', 'B', 'R', 'G'].includes(c));
    if (hasC && regular.length === 0) {
      parts.push('id=c');
    } else if (regular.length > 0) {
      parts.push(`id<=${regular.join('').toLowerCase()}`);
    }
  }

  const q = encodeURIComponent(parts.join(' '));
  const lower = safeName.toLowerCase();
  try {
    const res = await scryfallFetch(`https://api.scryfall.com/cards/search?q=${q}&order=edhrec&dir=asc`, {
      headers: { Accept: 'application/json' },
    });
    if (!res.ok) return [];
    const data = await res.json();
    const list: Card[] = Array.isArray(data?.data) ? data.data : [];
    return list
      .filter((c) => (c.name || '').toLowerCase().includes(lower))
      .sort((a, b) => {
        const aName = (a.name || '').toLowerCase();
        const bName = (b.name || '').toLowerCase();
        const aStarts = aName.startsWith(lower) ? 0 : 1;
        const bStarts = bName.startsWith(lower) ? 0 : 1;
        if (aStarts !== bStarts) return aStarts - bStarts;
        return aName.localeCompare(bName);
      })
      .slice(0, 12);
  } catch {
    return [];
  }
}

/**
 * Returns commander-eligible cards from the user's synced collection as visual showcase cards.
 */
export async function getOwnedCommandersForHub(
  collection: PlayerCollection | null,
  arenaOnly = true,
  decks: Deck[] = [],
  colors: string[] = []
): Promise<CommanderShowcaseCard[]> {
  if (!collection) return [];
  try {
    const res = await fetchOwnedCommandersUpTo(
      collection,
      'brawl',
      { arenaOnly, selectedColors: colors.length > 0 ? colors : undefined },
      Infinity
    );
    const deckUsage = buildDeckUsageMap(decks);
    return (res.commanders || []).map((cmd) => {
      const imgs = resolveCardImages(cmd.name, cmd);
      return {
        name: cmd.name,
        slug: slugifyCardName(cmd.name),
        imageUrl: imgs.imageUrl,
        artCropUrl: imgs.artCropUrl,
        colorIdentity: cmd.color_identity || [],
        typeLine: cmd.type_line,
        numDecks: 0,
        ownedCount: getOwnedCount(cmd, collection),
        decksUsingCount: deckUsage.get(normalizeDeckCardKey(cmd.name)) || 0,
        arenaLegal: true,
        card: cmd,
      };
    });
  } catch {
    return [];
  }
}

/**
 * Loads a complete EDHREC commander dossier and crosses cards with Scryfall + user collection.
 */
export async function fetchCommanderDossier(
  commanderName: string,
  options: {
    themeSlug?: string;
    budgetOnly?: boolean;
    arenaOnly?: boolean;
    collection: PlayerCollection | null;
  }
): Promise<CommanderDossier | null> {
  const slug = slugifyCardName(commanderName);
  if (!slug) return null;

  const { themeSlug, budgetOnly = false, arenaOnly = true, collection } = options;
  const colSig = collection ? `${Object.keys(collection.cards || {}).length}` : '0';
  const dossierCacheKey = `${slug}|${themeSlug || ''}|${budgetOnly}|${arenaOnly}|${colSig}`;
  const cachedDossier = DOSSIER_CACHE.get(dossierCacheKey);
  if (cachedDossier) return cachedDossier;

  let pagePath = `commanders/${slug}`;
  if (themeSlug) {
    pagePath = `commanders/${slug}/${themeSlug}`;
  } else if (budgetOnly) {
    pagePath = `commanders/${slug}/budget`;
  }

  let json = await fetchEdhrecPageJson(pagePath);
  if (!json && (themeSlug || budgetOnly)) {
    json = await fetchEdhrecPageJson(`commanders/${slug}`);
  }
  if (!json) return null;

  const cardlists: any[] = Array.isArray(json?.container?.json_dict?.cardlists)
    ? json.container.json_dict.cardlists
    : [];

  const candidateNames = new Set<string>([commanderName]);
  for (const list of cardlists) {
    if (!SECTION_MAP[list.header]) continue;
    for (const cv of list.cardviews || []) {
      if (cv?.name) candidateNames.add(cv.name);
    }
  }
  const similarRaw: any[] = Array.isArray(json?.similar) ? json.similar : [];
  for (const sim of similarRaw.slice(0, 12)) {
    const simName = typeof sim === 'string' ? sim : sim?.name;
    if (simName) candidateNames.add(simName);
  }

  const scryfallMap = await batchFetchScryfallCards([...candidateNames]);
  const cmdVerified = scryfallMap.get(normalizeDeckCardKey(commanderName));
  const edhrecCmdCard = json?.container?.json_dict?.card || {};
  const cmdImgs = resolveCardImages(commanderName, cmdVerified, edhrecCmdCard.id);

  const sectionBuckets = new Map<HubSectionKey, { label: string; cards: HubCardItem[]; seen: Set<string> }>();
  const hiddenArenaKeys = new Set<string>();

  for (const list of cardlists) {
    const mappedSection = SECTION_MAP[list.header];
    if (!mappedSection) continue;

    let bucket = sectionBuckets.get(mappedSection.key);
    if (!bucket) {
      bucket = { label: mappedSection.label, cards: [], seen: new Set() };
      sectionBuckets.set(mappedSection.key, bucket);
    }

    for (const cv of list.cardviews || []) {
      const name = cv?.name;
      if (!name) continue;
      const key = normalizeDeckCardKey(name);
      if (bucket.seen.has(key)) continue;
      bucket.seen.add(key);

      const verified = scryfallMap.get(key);
      const arenaLegal = verified ? isCardLegalForFormat(verified, 'brawl', true) : true;
      if (arenaOnly && verified && !arenaLegal) {
        hiddenArenaKeys.add(key);
        continue;
      }

      const imgs = resolveCardImages(name, verified, cv.id);
      const ownedCount = verified ? getOwnedCount(verified, collection) : 0;
      const rawRarity = (verified?.rarity || '').toLowerCase();
      const rarity: HubCardItem['rarity'] =
        rawRarity === 'mythic' || rawRarity === 'rare' || rawRarity === 'uncommon' || rawRarity === 'common'
          ? rawRarity
          : 'unknown';

      bucket.cards.push({
        id: verified?.id || cv.id || cv.slug || name,
        name: verified?.name || name,
        slug: cv.slug || cv.sanitized || slugifyCardName(name),
        sectionKey: mappedSection.key,
        sectionLabel: mappedSection.label,
        imageUrl: imgs.imageUrl,
        artCropUrl: imgs.artCropUrl,
        card: verified,
        synergyPct: computeSynergyPct(cv),
        inclusionPct: computeInclusionPct(cv),
        numDecks: typeof cv.num_decks === 'number' ? cv.num_decks : undefined,
        salt: typeof cv.salt === 'number' ? Number(cv.salt.toFixed(2)) : undefined,
        ownedCount,
        arenaLegal,
        rarity,
        cmc: typeof verified?.cmc === 'number' ? verified.cmc : 99,
      });
    }
  }

  const orderedKeys: HubSectionKey[] = [
    'high_synergy',
    'top_cards',
    'new_cards',
    'creatures',
    'instants',
    'sorceries',
    'artifacts',
    'enchantments',
    'planeswalkers',
    'lands',
  ];

  const sections: HubSectionGroup[] = [];
  const uniqueReadinessMap = new Map<string, HubCardItem>();

  for (const key of orderedKeys) {
    const bucket = sectionBuckets.get(key);
    if (!bucket || bucket.cards.length === 0) continue;
    sections.push({
      key,
      label: bucket.label,
      cards: bucket.cards,
    });
    for (const item of bucket.cards) {
      const norm = normalizeDeckCardKey(item.name);
      if (!uniqueReadinessMap.has(norm)) {
        uniqueReadinessMap.set(norm, item);
      }
    }
  }

  let ownedCount = 0;
  const missingByRarity = { mythic: 0, rare: 0, uncommon: 0, common: 0 };
  for (const item of uniqueReadinessMap.values()) {
    if (item.ownedCount > 0) {
      ownedCount += 1;
    } else if (item.rarity !== 'unknown') {
      missingByRarity[item.rarity] += 1;
    }
  }
  const totalCount = uniqueReadinessMap.size;

  const themes: CommanderThemeTag[] = Array.isArray(json?.panels?.taglinks)
    ? json.panels.taglinks
        .filter((t: any) => t?.slug && t?.value)
        .slice(0, 12)
        .map((t: any) => ({
          slug: String(t.slug),
          label: String(t.value),
          count: Number(t.count) || 0,
        }))
    : [];

  const rawCurve = json?.panels?.mana_curve || {};
  const manaCurve: CommanderManaCurveBin[] = ['0', '1', '2', '3', '4', '5', '6', '7+']
    .map((cmc) => {
      if (cmc === '7+') {
        const sum7 = Object.entries(rawCurve).reduce((acc, [k, v]) => {
          const n = Number(k);
          return !Number.isNaN(n) && n >= 7 ? acc + (Number(v) || 0) : acc;
        }, 0);
        return { cmc, count: sum7 };
      }
      return { cmc, count: Number(rawCurve[cmc]) || 0 };
    })
    .filter((b) => b.count > 0 || ['1', '2', '3', '4', '5', '6'].includes(b.cmc));

  const similarCommanders: SimilarCommanderItem[] = similarRaw
    .slice(0, 8)
    .map((sim: any): SimilarCommanderItem | null => {
      const simName = typeof sim === 'string' ? sim : sim?.name;
      if (!simName) return null;
      const verified = scryfallMap.get(normalizeDeckCardKey(simName));
      if (arenaOnly && verified && !isCardLegalForFormat(verified, 'brawl', true)) {
        return null;
      }
      const imgs = resolveCardImages(simName, verified, typeof sim === 'object' ? sim?.id : undefined);
      return {
        name: verified?.name || simName,
        slug: (typeof sim === 'object' && sim?.slug) || slugifyCardName(simName),
        imageUrl: imgs.imageUrl,
        artCropUrl: imgs.artCropUrl,
        colorIdentity: verified?.color_identity || (typeof sim === 'object' && sim?.color_identity) || [],
        typeLine: verified?.type_line,
        ownedCount: verified ? getOwnedCount(verified, collection) : 0,
        card: verified,
      };
    })
    .filter((x): x is SimilarCommanderItem => x !== null);

  const combosRaw = Array.isArray(json?.panels?.combocounts) ? json.panels.combocounts : [];
  const combos: CommanderComboItem[] = combosRaw
    .filter((c: any) => c?.value && !String(c.value).toLowerCase().includes('see more'))
    .slice(0, 20)
    .map((c: any) => {
      const title = String(c.value);
      return {
        title,
        cards: title.split(/\s+\+\s+/).map((s) => s.trim()).filter(Boolean),
        href: c.href ? `https://edhrec.com${c.href}` : undefined,
      };
    });

  const dossierResult: CommanderDossier = {
    commanderName: cmdVerified?.name || edhrecCmdCard.name || commanderName,
    commanderSlug: slug,
    commanderCard: cmdVerified,
    imageUrl: cmdImgs.imageUrl,
    artCropUrl: cmdImgs.artCropUrl,
    colorIdentity: cmdVerified?.color_identity || edhrecCmdCard.color_identity || [],
    numDecks: Number(edhrecCmdCard.num_decks) || 0,
    rank: typeof edhrecCmdCard.rank === 'number' ? edhrecCmdCard.rank : undefined,
    salt: typeof edhrecCmdCard.salt === 'number' ? Number(edhrecCmdCard.salt.toFixed(2)) : undefined,
    description: json?.container?.description || json?.description || undefined,
    activeTheme: themeSlug,
    budgetOnly,
    hiddenByArenaCount: hiddenArenaKeys.size,
    themes,
    averages: {
      creature: Number(json?.creature) || 0,
      instant: Number(json?.instant) || 0,
      sorcery: Number(json?.sorcery) || 0,
      artifact: Number(json?.artifact) || 0,
      enchantment: Number(json?.enchantment) || 0,
      planeswalker: Number(json?.planeswalker) || 0,
      battle: Number(json?.battle) || 0,
      land: Number(json?.land) || 0,
      basic: Number(json?.basic) || 0,
      nonbasic: Number(json?.nonbasic) || 0,
    },
    manaCurve,
    combosCount: combos.length > 0 ? combos.length : Number(json?.panels?.combocounts?.total) || 0,
    combos,
    similarCommanders,
    sections,
    readiness: {
      ownedCount,
      totalCount,
      pct: totalCount > 0 ? Math.round((ownedCount / totalCount) * 100) : 0,
      missingByRarity,
    },
    commanderOwnedCount: cmdVerified ? getOwnedCount(cmdVerified, collection) : 0,
  };

  DOSSIER_CACHE.set(dossierCacheKey, dossierResult);
  return dossierResult;
}

/**
 * Paginated Scryfall exploration of ALL commander-eligible cards ordered by EDHREC popularity.
 */
export async function exploreScryfallCommanders(options: {
  colors?: string[];
  arenaOnly?: boolean;
  page?: number;
  collection: PlayerCollection | null;
  decks: Deck[];
}): Promise<{ commanders: CommanderShowcaseCard[]; hasMore: boolean; totalCards: number }> {
  const { colors = [], arenaOnly = false, page = 1, collection, decks } = options;
  const parts: string[] = ['is:commander'];
  if (arenaOnly) parts.push('game:arena');
  if (colors.length > 0) {
    const hasC = colors.includes('C');
    const regular = colors.filter((c) => ['W', 'U', 'B', 'R', 'G'].includes(c));
    if (hasC && regular.length === 0) {
      parts.push('id=c');
    } else if (regular.length > 0) {
      parts.push(`id=${regular.join('').toLowerCase()}`);
    }
  }

  const q = encodeURIComponent(parts.join(' '));
  try {
    const res = await scryfallFetch(
      `https://api.scryfall.com/cards/search?q=${q}&order=edhrec&dir=asc&page=${page}`,
      { headers: { Accept: 'application/json' } }
    );
    if (!res.ok) return { commanders: [], hasMore: false, totalCards: 0 };
    const data = await res.json();
    const list: Card[] = Array.isArray(data?.data) ? data.data : [];
    const deckUsage = buildDeckUsageMap(decks);

    const commanders: CommanderShowcaseCard[] = list.map((cmd) => {
      const imgs = resolveCardImages(cmd.name, cmd);
      return {
        name: cmd.name,
        slug: slugifyCardName(cmd.name),
        imageUrl: imgs.imageUrl,
        artCropUrl: imgs.artCropUrl,
        colorIdentity: cmd.color_identity || [],
        typeLine: cmd.type_line,
        numDecks: 0,
        ownedCount: getOwnedCount(cmd, collection),
        decksUsingCount: deckUsage.get(normalizeDeckCardKey(cmd.name)) || 0,
        arenaLegal: isCardLegalForFormat(cmd, 'brawl', true),
        card: cmd,
      };
    });

    return {
      commanders,
      hasMore: Boolean(data?.has_more),
      totalCards: Number(data?.total_cards) || commanders.length,
    };
  } catch {
    return { commanders: [], hasMore: false, totalCards: 0 };
  }
}

/**
 * Descoberta de comandantes "fora do óbvio": Arena/Brawl-legais, que o jogador NÃO possui
 * (precisa craftar), que não estão em decks dele e que não estão entre os mais populares.
 * Popularidade = edhrec_rank global do Scryfall (quanto maior, menos jogado).
 * Cartas digitais (Alchemy etc.) costumam não ter rank: entram sempre e são intercaladas
 * desde a primeira página, para não ficarem escondidas no fim da lista.
 */
export type HiddenGemLevel = 'less_played' | 'rare_sight' | 'obscure';

export const HIDDEN_GEM_LEVELS: { id: HiddenGemLevel; label: string; minRank: number }[] = [
  { id: 'less_played', label: 'Pouco jogados', minRank: 2500 },
  { id: 'rare_sight', label: 'Raros de ver', minRank: 5000 },
  { id: 'obscure', label: 'Obscuros', minRank: 10000 },
];

const GEM_PAGE_CACHE = new Map<string, { data: Card[]; hasMore: boolean } | null>();

async function fetchGemSearchPage(
  query: string,
  page: number,
  dir: 'asc' | 'desc'
): Promise<{ data: Card[]; hasMore: boolean } | null> {
  const key = `${query}|${page}|${dir}`;
  if (GEM_PAGE_CACHE.has(key)) return GEM_PAGE_CACHE.get(key) ?? null;
  try {
    const res = await scryfallFetch(
      `https://api.scryfall.com/cards/search?q=${encodeURIComponent(query)}&order=edhrec&dir=${dir}&page=${page}`,
      { headers: { Accept: 'application/json' } }
    );
    if (res.status === 404) {
      const empty = { data: [], hasMore: false };
      GEM_PAGE_CACHE.set(key, empty);
      return empty;
    }
    if (!res.ok) return null;
    const json = await res.json();
    const result = { data: Array.isArray(json?.data) ? (json.data as Card[]) : [], hasMore: Boolean(json?.has_more) };
    GEM_PAGE_CACHE.set(key, result);
    return result;
  } catch {
    return null;
  }
}

function colorIdentityClause(colors: string[]): string | null {
  if (colors.length === 0) return null;
  const hasC = colors.includes('C');
  const regular = colors.filter((c) => ['W', 'U', 'B', 'R', 'G'].includes(c));
  if (hasC && regular.length === 0) return 'id=c';
  if (regular.length > 0) return `id=${regular.join('').toLowerCase()}`;
  return null;
}

/**
 * A busca de papel vem ordenada do mais para o menos jogado, então as primeiras páginas são
 * descartadas inteiras. Para não pagar ~500ms por página descartada, guardamos (por consulta e
 * nível) a página onde o nível começa. Sem memória, sem filtro de cor, usa uma estimativa
 * conservadora (cerca de 2100 comandantes de papel no Arena, 175 por página).
 */
const GEM_START_KEY = 'mtgatutor_gem_start_page_v1';
const GEM_START_TTL_MS = 30 * 24 * 60 * 60 * 1000;
const GEM_START_GUESS: Record<HiddenGemLevel, number> = { less_played: 2, rare_sight: 3, obscure: 6 };

function readGemStart(key: string): number | null {
  try {
    const store = JSON.parse(localStorage.getItem(GEM_START_KEY) || '{}');
    const hit = store[key];
    if (hit && Date.now() - hit.t < GEM_START_TTL_MS && hit.page >= 1) return hit.page;
  } catch {
    // ignore storage errors
  }
  return null;
}

function writeGemStart(key: string, page: number) {
  try {
    const store = JSON.parse(localStorage.getItem(GEM_START_KEY) || '{}');
    store[key] = { page, t: Date.now() };
    localStorage.setItem(GEM_START_KEY, JSON.stringify(store));
  } catch {
    // ignore storage errors
  }
}

export interface HiddenGemCursor {
  mainPage: number;
  mainHasMore: boolean;
  digitalPage: number;
  digitalHasMore: boolean;
  /** Digitais já buscados que ainda não foram mostrados. */
  digitalBuffer: CommanderShowcaseCard[];
}

export const HIDDEN_GEM_START: HiddenGemCursor = {
  mainPage: 1,
  mainHasMore: true,
  digitalPage: 1,
  digitalHasMore: true,
  digitalBuffer: [],
};

export async function discoverHiddenGemCommanders(options: {
  colors?: string[];
  level?: HiddenGemLevel;
  cursor?: HiddenGemCursor;
  collection: PlayerCollection | null;
  decks: Deck[];
}): Promise<{ commanders: CommanderShowcaseCard[]; hasMore: boolean; cursor: HiddenGemCursor }> {
  const { colors = [], level = 'rare_sight', collection, decks } = options;
  const start = options.cursor ?? HIDDEN_GEM_START;
  const cursor: HiddenGemCursor = { ...start, digitalBuffer: [...start.digitalBuffer] };
  const minRank = HIDDEN_GEM_LEVELS.find((l) => l.id === level)?.minRank ?? 5000;
  const idClause = colorIdentityClause(colors);
  const baseParts = ['is:commander', 'game:arena', 'legal:brawl', ...(idClause ? [idClause] : [])];
  // Papel em ordem de popularidade; só-digitais (Alchemy etc.) do menos para o mais jogado,
  // o que traz primeiro as que nem têm rank no EDHREC.
  const mainQuery = [...baseParts, 'game:paper'].join(' ');
  const digitalQuery = [...baseParts, '-game:paper'].join(' ');
  const deckUsage = buildDeckUsageMap(decks);
  const seen = new Set<string>();

  const accept = (cmd: Card): CommanderShowcaseCard | null => {
    if (typeof cmd.edhrec_rank === 'number' && cmd.edhrec_rank < minRank) return null;
    const key = normalizeDeckCardKey(cmd.name);
    if (seen.has(key) || deckUsage.has(key)) return null;
    if (getOwnedCount(cmd, collection) > 0) return null;
    seen.add(key);
    const imgs = resolveCardImages(cmd.name, cmd);
    return {
      name: cmd.name,
      slug: slugifyCardName(cmd.name),
      imageUrl: imgs.imageUrl,
      artCropUrl: imgs.artCropUrl,
      colorIdentity: cmd.color_identity || [],
      typeLine: cmd.type_line,
      numDecks: 0,
      ownedCount: 0,
      decksUsingCount: 0,
      arenaLegal: true,
      card: cmd,
    };
  };

  const main: CommanderShowcaseCard[] = [];
  for (const item of cursor.digitalBuffer) seen.add(normalizeDeckCardKey(item.name));

  const startKey = `${mainQuery}|${minRank}`;
  const isFirstCall = !options.cursor;
  let firstAcceptedPage: number | null = null;
  if (isFirstCall) {
    const remembered = readGemStart(startKey);
    cursor.mainPage = remembered ?? (idClause ? 1 : GEM_START_GUESS[level]);
    // Se a página inicial já começa acima do corte, o limite pode estar numa página anterior.
    for (let back = 0; back < 3 && cursor.mainPage > 1; back++) {
      const probe = await fetchGemSearchPage(mainQuery, cursor.mainPage, 'asc');
      const firstRank = probe?.data[0]?.edhrec_rank;
      if (typeof firstRank === 'number' && firstRank >= minRank) cursor.mainPage -= 1;
      else break;
    }
  }

  // Papel/rankeadas: as primeiras páginas (ordenadas por popularidade) caem quase todas no
  // corte, então varre até juntar resultados, no máximo 8 páginas por chamada (com cache).
  for (let n = 0; n < 8 && cursor.mainHasMore && main.length < 30; n++) {
    const page = await fetchGemSearchPage(mainQuery, cursor.mainPage, 'asc');
    if (!page) {
      cursor.mainHasMore = false;
      break;
    }
    const pageNumber = cursor.mainPage;
    cursor.mainPage += 1;
    cursor.mainHasMore = page.hasMore;
    // Garantia: se a página inicial já tem cartas abaixo do corte, o início está certo ou antes.
    for (const cmd of page.data) {
      const item = accept(cmd);
      if (item) {
        main.push(item);
        if (firstAcceptedPage === null) firstAcceptedPage = pageNumber;
      }
    }
  }

  if (isFirstCall && firstAcceptedPage !== null) writeGemStart(startKey, firstAcceptedPage);

  // Digitais: 1 para cada 2 de papel (mínimo 10); busca outra página só quando o buffer acaba.
  const wantDigital = cursor.mainHasMore ? Math.max(10, Math.ceil(main.length / 2)) : Infinity;
  if (cursor.digitalHasMore && cursor.digitalBuffer.length < wantDigital) {
    const page = await fetchGemSearchPage(digitalQuery, cursor.digitalPage, 'desc');
    if (!page) {
      cursor.digitalHasMore = false;
    } else {
      cursor.digitalPage += 1;
      cursor.digitalHasMore = page.hasMore;
      for (const cmd of page.data) {
        const item = accept(cmd);
        if (item) cursor.digitalBuffer.push(item);
      }
    }
  }

  const digital = cursor.digitalBuffer.splice(0, wantDigital);

  // Intercala: 2 de papel, 1 digital, até acabar um dos lados; o resto vai no fim.
  const commanders: CommanderShowcaseCard[] = [];
  let i = 0;
  let j = 0;
  while (i < main.length || j < digital.length) {
    for (let k = 0; k < 2 && i < main.length; k++) commanders.push(main[i++]);
    if (j < digital.length) commanders.push(digital[j++]);
  }

  return {
    commanders,
    hasMore: cursor.mainHasMore || cursor.digitalHasMore || cursor.digitalBuffer.length > 0,
    cursor,
  };
}

export interface SaltCardItem {
  id: string;
  name: string;
  salt: number;
  imageUrl: string;
  artCropUrl: string;
  ownedCount: number;
  arenaLegal: boolean;
  card?: Card;
  numDecks?: number;
}

/**
 * Fetches EDHREC's official Top Saltiest Cards ("Salt Score") ranking with `more` pagination.
 */
export async function fetchEdhrecSaltPage(options: {
  arenaOnly?: boolean;
  collection: PlayerCollection | null;
  morePath?: string | null;
}): Promise<{ cards: SaltCardItem[]; morePath: string | null }> {
  const { arenaOnly = false, collection, morePath } = options;
  const pagePath = morePath ? morePath.replace(/^\//, '').replace(/\.json$/i, '') : 'top/salt';
  const json = await fetchEdhrecPageJson(pagePath);
  const rawViews: any[] = [];
  let nextMore: string | null = null;

  if (morePath && Array.isArray(json?.cardviews)) {
    for (const cv of json.cardviews) {
      if (cv?.name) rawViews.push(cv);
    }
    nextMore = typeof json?.more === 'string' && json.more ? json.more : null;
  } else {
    const cardlists: any[] = Array.isArray(json?.container?.json_dict?.cardlists)
      ? json.container.json_dict.cardlists
      : [];
    for (const list of cardlists) {
      if (!nextMore && typeof list?.more === 'string' && list.more) {
        nextMore = list.more;
      }
      for (const cv of list.cardviews || []) {
        if (cv?.name) rawViews.push(cv);
      }
    }
  }

  if (rawViews.length === 0) return { cards: [], morePath: null };
  const scryfallMap = await batchFetchScryfallCards(rawViews.map((cv) => cv.name));
  const seen = new Set<string>();
  const results: SaltCardItem[] = [];

  for (const cv of rawViews) {
    const key = normalizeDeckCardKey(cv.name);
    if (seen.has(key)) continue;
    seen.add(key);

    const verified = scryfallMap.get(key);
    const arenaLegal = verified ? isCardLegalForFormat(verified, 'brawl', true) : false;
    if (arenaOnly && (!verified || !arenaLegal)) continue;

    const rawSalt =
      typeof cv.salt === 'number'
        ? cv.salt
        : typeof cv.label === 'string'
        ? parseFloat(cv.label.replace(/[^0-9.]/g, ''))
        : 0;
    const salt = Number.isFinite(rawSalt) ? Number(rawSalt.toFixed(2)) : 0;
    const imgs = resolveCardImages(cv.name, verified, cv.id);

    results.push({
      id: verified?.id || cv.id || cv.name,
      name: verified?.name || cv.name,
      salt,
      imageUrl: imgs.imageUrl,
      artCropUrl: imgs.artCropUrl,
      ownedCount: verified ? getOwnedCount(verified, collection) : 0,
      arenaLegal,
      card: verified,
      numDecks: typeof cv.num_decks === 'number' ? cv.num_decks : undefined,
    });
  }

  return { cards: results, morePath: nextMore };
}

export async function fetchEdhrecSaltList(options: {
  arenaOnly?: boolean;
  collection: PlayerCollection | null;
}): Promise<SaltCardItem[]> {
  const res = await fetchEdhrecSaltPage(options);
  return res.cards;
}
