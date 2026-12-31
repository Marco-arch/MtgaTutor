import type { Card, Deck, DeckCraftingReport, MTGAFormat, PlayerCollection } from '../types';
import { getOwnedCount } from './collectionStorage';
import {
  buildCohesive60Deck,
  buildCohesiveBrawlDeck,
} from './deckBuilderEngine';
import {
  adaptDeckToCollection,
  type DeckSubstitutionDiff,
} from './deckCollectionAdapter';
import {
  batchFetchScryfallCards,
  fetchOwnedCommandersUpTo,
  fetchOwnedFilteredCommanders,
  fetchScryfallCardExact,
  getFormatDeckSpec,
  isBasicLandCard,
  isCardLegalForFormat,
  isWithinColorIdentity,
  normalizeDeckCardKey,
  type LegalCard,
  type PlayStyle,
  type RecommenderFormat,
} from './deckLegality';
import { fetchEdhrecPageJson, slugifyCardName } from './synergyService';
import { getOfflineCardsMatchingFilter } from './offlineDb';
import {
  validateDeckHealth,
  type DeckHealthSummary,
} from './deckValidator';
import {
  fetchFullMoxfieldDeck,
  isValidMoxfieldSizeForFormat,
  searchMoxfieldCardId,
  searchMoxfieldDecks,
  type MoxfieldDeckSummary,
} from './moxfieldSearch';

export type { PlayStyle, RecommenderFormat } from './deckLegality';
export type { DeckHealthSummary } from './deckValidator';
export type { DeckSubstitutionDiff } from './deckCollectionAdapter';

export interface DeckRecommendationItem {
  id: string;
  title: string;
  coverCard: Card;
  format: RecommenderFormat;
  sourceLabel: 'Moxfield Real' | 'EDHREC + Arena' | 'Sinergia Scryfall';
  sourceUrl?: string;
  authorName?: string;
  roleInDeck?: 'commander' | 'mainboard';
  originalDeck: Deck;
  adaptedDeck: Deck;
  originalReport: DeckCraftingReport;
  adaptedReport: DeckCraftingReport;
  substitutions: DeckSubstitutionDiff[];
  wildcardsSaved: { common: number; uncommon: number; rare: number; mythic: number };
  health: DeckHealthSummary;
  highlights: { name: string; owned: boolean }[];
  score: number;
}

export interface CollectionRecommendationOptions {
  format: RecommenderFormat;
  selectedColors?: string[];
  mechanic?: string;
  cmc?: string;
  query?: string;
  partnerFilter?: string;
  playStyle?: PlayStyle;
  arenaOnly?: boolean;
  page?: number;
}

export interface CardSearchContext {
  card: LegalCard | null;
  isLegalInFormat: boolean;
  legalFormats: RecommenderFormat[];
  canBeCommander: boolean;
}

const ARENA_FORMATS: RecommenderFormat[] = [
  'brawl',
  'standard_brawl',
  'standard',
  'historic',
  'explorer',
  'timeless',
  'alchemy',
];

export function formatDeckToMtgaText(deck: Deck): string {
  const fmtName = (rawName: string) => (rawName || '').split(' // ')[0].trim();
  const lines: string[] = ['About', `Name ${deck.name}`, ''];
  const commanders = deck.cards.filter((c) => c.section === 'commander');
  const companions = deck.cards.filter((c) => c.section === 'companion');
  const main = deck.cards.filter((c) => c.section === 'main');
  const side = deck.cards.filter((c) => c.section === 'sideboard');

  if (commanders.length > 0) {
    lines.push('Commander', ...commanders.map((c) => `${c.count} ${fmtName(c.card.name)}`), '');
  }
  if (companions.length > 0) {
    lines.push('Companion', ...companions.map((c) => `${c.count} ${fmtName(c.card.name)}`), '');
  }
  lines.push('Deck', ...main.map((c) => `${c.count} ${fmtName(c.card.name)}`));
  if (side.length > 0) {
    lines.push('', 'Sideboard', ...side.map((c) => `${c.count} ${fmtName(c.card.name)}`));
  }
  return lines.join('\n');
}

export function computeReportMetrics(report: DeckCraftingReport) {
  const ownedPct =
    report.totalDeckCards > 0
      ? Math.round((report.ownedDeckCards / report.totalDeckCards) * 100)
      : 0;
  const m = report.missingByRarity;
  const wcWeight = m.mythic * 10 + m.rare * 4 + m.uncommon * 1.5 + m.common * 0.5;
  const totalMissingWc = m.common + m.uncommon + m.rare + m.mythic;
  return { ownedPct, wcWeight, totalMissingWc };
}

function computeRecommendationScore(
  adaptedReport: DeckCraftingReport,
  health: DeckHealthSummary,
  popularityBoost = 0
): number {
  const { ownedPct, wcWeight } = computeReportMetrics(adaptedReport);
  const craftBonus = adaptedReport.canCraft ? 10 : 0;
  const wcPenalty = Math.min(25, Math.round(wcWeight * 0.35));
  const raw =
    ownedPct * 0.48 +
    health.cohesionScore * 0.36 +
    craftBonus +
    popularityBoost -
    wcPenalty;
  return Math.max(10, Math.min(99, Math.round(raw)));
}

function pickKeyHighlights(
  deck: Deck,
  collection: PlayerCollection,
  preferredNames: string[] = []
): { name: string; owned: boolean }[] {
  const mainNonLands = deck.cards
    .filter((c) => c.section === 'main' && !(c.card.type_line || '').toLowerCase().includes('land'))
    .map((c) => c.card);

  const chosen: { name: string; owned: boolean }[] = [];
  const seen = new Set<string>();
  const cmdKey = deck.commander ? normalizeDeckCardKey(deck.commander.name) : '';

  const pushIfValid = (card: Card) => {
    const nk = normalizeDeckCardKey(card.name);
    if (!nk || nk === cmdKey || seen.has(nk) || isBasicLandCard(card)) return;
    seen.add(nk);
    chosen.push({
      name: card.name,
      owned: getOwnedCount(card, collection) > 0,
    });
  };

  for (const name of preferredNames) {
    const found = mainNonLands.find((c) => normalizeDeckCardKey(c.name) === normalizeDeckCardKey(name));
    if (found) pushIfValid(found);
    if (chosen.length >= 5) return chosen;
  }

  const sorted = [...mainNonLands].sort((a, b) => {
    const rScore = (r: string) => (r === 'mythic' ? 4 : r === 'rare' ? 3 : r === 'uncommon' ? 2 : 1);
    return rScore(b.rarity) - rScore(a.rarity);
  });
  for (const card of sorted) {
    pushIfValid(card);
    if (chosen.length >= 5) break;
  }
  return chosen;
}

function formatAdaptationDescription(baseDesc: string | undefined, subs: DeckSubstitutionDiff[]): string {
  if (subs.length === 0) return baseDesc || '';
  const summary = subs
    .slice(0, 8)
    .map((s) => `${s.count}× ${s.originalName} → ${s.replacementName}`)
    .join('; ');
  const extra = subs.length > 8 ? ` (+${subs.length - 8} outras)` : '';
  return `${baseDesc ? `${baseDesc}\n\n` : ''}Adaptado à sua coleção (${subs.length} trocas): ${summary}${extra}`;
}

async function finalizeRecommendationItem(params: {
  id: string;
  title: string;
  coverCard: Card;
  format: RecommenderFormat;
  sourceLabel: 'Moxfield Real' | 'EDHREC + Arena' | 'Sinergia Scryfall';
  sourceUrl?: string;
  authorName?: string;
  roleInDeck?: 'commander' | 'mainboard';
  baseDeck: Deck;
  collection: PlayerCollection;
  arenaOnly: boolean;
  protectedNames?: string[];
  popularityBoost?: number;
}): Promise<DeckRecommendationItem> {
  const {
    id,
    title,
    coverCard,
    format,
    sourceLabel,
    sourceUrl,
    authorName,
    roleInDeck,
    baseDeck,
    collection,
    arenaOnly,
    protectedNames = [],
    popularityBoost = 0,
  } = params;

  const normalizedBase: Deck = {
    ...baseDeck,
    format: format as MTGAFormat,
  };

  const adaptation = await adaptDeckToCollection(
    normalizedBase,
    collection,
    format,
    arenaOnly,
    protectedNames
  );

  const adaptedWithDesc: Deck = {
    ...adaptation.adaptedDeck,
    name: adaptation.substitutions.length > 0 ? `${normalizedBase.name} (Adaptado)` : normalizedBase.name,
    description: formatAdaptationDescription(normalizedBase.description, adaptation.substitutions),
  };

  const health = validateDeckHealth(adaptedWithDesc, format, arenaOnly);
  const score = computeRecommendationScore(adaptation.adaptedReport, health, popularityBoost);
  const highlights = pickKeyHighlights(adaptedWithDesc, collection, protectedNames);

  return {
    id,
    title,
    coverCard,
    format,
    sourceLabel,
    sourceUrl,
    authorName,
    roleInDeck,
    originalDeck: normalizedBase,
    adaptedDeck: adaptedWithDesc,
    originalReport: adaptation.originalReport,
    adaptedReport: adaptation.adaptedReport,
    substitutions: adaptation.substitutions,
    wildcardsSaved: adaptation.wildcardsSaved,
    health,
    highlights,
    score,
  };
}

async function tryFetchBestMoxfieldListForCommander(
  commander: Card,
  format: RecommenderFormat,
  arenaOnly: boolean
): Promise<{ deck: Deck; summary: MoxfieldDeckSummary } | null> {
  const cmdId = await searchMoxfieldCardId(commander.name).catch(() => null);
  if (!cmdId) return null;

  const res = await searchMoxfieldDecks({
    format: format as MTGAFormat,
    commanderCardId: cmdId,
    arenaOnly,
    sortType: 'likes',
    pageSize: 10,
    pageNumber: 1,
  }).catch(() => null);

  if (!res || res.decks.length === 0) return null;

  const validSummary = res.decks.find((d) => isValidMoxfieldSizeForFormat(d.mainboardCount, format));
  if (!validSummary) return null;

  const fullDeck = await fetchFullMoxfieldDeck(validSummary.publicId).catch(() => null);
  if (!fullDeck) return null;

  const spec = getFormatDeckSpec(format);
  const mainCount = fullDeck.cards.filter((c) => c.section === 'main').reduce((s, c) => s + c.count, 0);
  if (Math.abs(mainCount - spec.mainboardTarget) > 5) return null;

  return { deck: fullDeck, summary: validSummary };
}

const COMMANDERS_PER_PAGE = 9;

/**
 * Mode 1: Recommends cohesive, format-legal decks matched to the player's collection.
 * Supports both Brawl/Commander (100/60 singleton) and Constructed 60-card formats cleanly.
 */
export async function recommendDecksFromCollection(
  collection: PlayerCollection,
  options: CollectionRecommendationOptions
): Promise<{
  items: DeckRecommendationItem[];
  hasMore: boolean;
  nextPage: number;
}> {
  const {
    format,
    selectedColors = [],
    mechanic = '',
    cmc = '',
    query = '',
    partnerFilter = '',
    playStyle = 'all',
    arenaOnly = true,
    page = 1,
  } = options;

  const spec = getFormatDeckSpec(format);

  if (spec.hasCommander) {
    // `page` conta blocos de 9 comandantes possuídos (não páginas do Scryfall), para nenhum ser pulado.
    const pf = partnerFilter.trim().toLowerCase();
    const owned = await fetchOwnedCommandersUpTo(
      collection,
      format,
      { selectedColors, mechanic, cmc, query, arenaOnly },
      pf ? Infinity : page * COMMANDERS_PER_PAGE + 1
    );
    const candidates = pf
      ? owned.commanders.filter((c) => `${c.name} ${c.oracle_text || ''}`.toLowerCase().includes(pf))
      : owned.commanders;

    const slice = candidates.slice((page - 1) * COMMANDERS_PER_PAGE, page * COMMANDERS_PER_PAGE);
    const hasMore = owned.hasMore || candidates.length > page * COMMANDERS_PER_PAGE;
    const items: DeckRecommendationItem[] = [];

    for (let i = 0; i < slice.length; i += 2) {
      const pair = slice.slice(i, i + 2);
      const built = await Promise.all(
        pair.map(async (cmd) => {
          const moxHit = await tryFetchBestMoxfieldListForCommander(cmd, format, arenaOnly);
          if (moxHit) {
            const popBoost = Math.min(8, Math.round(Math.log10(Math.max(1, moxHit.summary.likeCount + 1)) * 4));
            return finalizeRecommendationItem({
              id: `rec-mox-${moxHit.summary.publicId}`,
              title: moxHit.deck.name || cmd.name,
              coverCard: cmd,
              format,
              sourceLabel: 'Moxfield Real',
              sourceUrl: moxHit.summary.publicUrl,
              authorName: moxHit.summary.authorName,
              roleInDeck: 'commander',
              baseDeck: moxHit.deck,
              collection,
              arenaOnly,
              popularityBoost: popBoost,
            });
          }

          const mechThemeMap: Record<string, string> = {
            exile: 'blink',
            'create a': 'tokens',
            '+1/+1 counter': 'counters',
            sacrifice: 'aristocrats',
            graveyard: 'graveyard',
            gain: 'lifegain',
            enchantment: 'enchantments',
            artifact: 'artifacts',
            landfall: 'landfall',
            copy: 'spellslinger',
          };
          const themeSlug = mechThemeMap[mechanic] || undefined;
          const gen = await buildCohesiveBrawlDeck(cmd, collection, format, arenaOnly, undefined, themeSlug);
          return finalizeRecommendationItem({
            id: gen.deck.id,
            title: cmd.name,
            coverCard: cmd,
            format,
            sourceLabel: gen.sourceLabel,
            roleInDeck: 'commander',
            baseDeck: gen.deck,
            collection,
            arenaOnly,
            protectedNames: gen.coreHighlightNames.slice(0, 8),
            popularityBoost: 3,
          });
        })
      );
      items.push(...built);
    }

    const filteredByStyle =
      playStyle === 'all' ? items : items.filter((it) => it.health.playStyle === playStyle);

    // Nenhum deste bloco tem o plano pedido: segue para o próximo (até 3 blocos por vez).
    if (filteredByStyle.length === 0 && hasMore && page % 3 !== 0) {
      return recommendDecksFromCollection(collection, { ...options, page: page + 1 });
    }

    return {
      items: filteredByStyle.sort((a, b) => b.score - a.score),
      hasMore,
      nextPage: page + 1,
    };
  }

  // 60-card Constructed Formats
  const moxRes = await searchMoxfieldDecks({
    format: format as MTGAFormat,
    colors: selectedColors.length > 0 ? selectedColors : undefined,
    query: query.trim(),
    mechanic: mechanic || undefined,
    arenaOnly,
    sortType: 'likes',
    pageSize: 36,
    pageNumber: page,
  });

  const validSummaries = moxRes.decks.filter((d) =>
    isValidMoxfieldSizeForFormat(d.mainboardCount, format)
  );

  const diverse: MoxfieldDeckSummary[] = [];
  const seenTitles = new Set<string>();
  for (const s of validSummaries) {
    const tNorm = s.name.toLowerCase().replace(/[^a-z0-9]/g, '').slice(0, 18);
    if (seenTitles.has(tNorm)) continue;
    seenTitles.add(tNorm);
    diverse.push(s);
    if (diverse.length >= 9) break;
  }

  const items: DeckRecommendationItem[] = [];
  for (let i = 0; i < diverse.length; i += 3) {
    const batch = diverse.slice(i, i + 3);
    const loaded = await Promise.all(
      batch.map(async (summary) => {
        const fullDeck = await fetchFullMoxfieldDeck(summary.publicId).catch(() => null);
        if (!fullDeck) return null;

        const cover =
          fullDeck.cards
            .filter((c) => c.section === 'main' && !(c.card.type_line || '').toLowerCase().includes('land'))
            .sort((a, b) => b.count - a.count)[0]?.card || fullDeck.cards[0]?.card;
        if (!cover) return null;

        const popBoost = Math.min(8, Math.round(Math.log10(Math.max(1, summary.likeCount + 1)) * 4));
        return finalizeRecommendationItem({
          id: `rec-60-${summary.publicId}`,
          title: fullDeck.name,
          coverCard: cover,
          format,
          sourceLabel: 'Moxfield Real',
          sourceUrl: summary.publicUrl,
          authorName: summary.authorName,
          roleInDeck: 'mainboard',
          baseDeck: fullDeck,
          collection,
          arenaOnly,
          popularityBoost: popBoost,
        });
      })
    );
    for (const item of loaded) {
      if (item && item.health.totalCards >= 58) {
        items.push(item);
      }
    }
  }

  // Offline / Moxfield-unavailable fallback for 60-card Constructed formats
  if (items.length === 0 && page === 1) {
    const qClean = query.trim().toLowerCase();
    const mech = (mechanic || '').trim().toLowerCase();
    const offlineSeeds = await getOfflineCardsMatchingFilter((c) => {
      const tl = (c.type_line || '').toLowerCase();
      if (tl.includes('land') || isBasicLandCard(c)) return false;
      if (c.rarity !== 'rare' && c.rarity !== 'mythic') return false;
      if (!isCardLegalForFormat(c as LegalCard, format, arenaOnly)) return false;
      if (getOwnedCount(c, collection) <= 0) return false;

      if (selectedColors.length > 0) {
        const cid = (c.color_identity || []).map((x) => x.toUpperCase());
        if (selectedColors.includes('C')) {
          if (cid.length > 0) return false;
        } else if (selectedColors.includes('M')) {
          if (cid.length < 2) return false;
        } else {
          const wanted = selectedColors.map((x) => x.toUpperCase());
          if (cid.length === 0 || cid.some((x) => !wanted.includes(x))) return false;
        }
      }

      const oracle = (c.oracle_text || '').toLowerCase();
      if (mech && !oracle.includes(mech) && !(c.keywords || []).some((k) => k.toLowerCase().includes(mech))) {
        return false;
      }
      if (qClean && !c.name.toLowerCase().includes(qClean) && !oracle.includes(qClean) && !tl.includes(qClean)) {
        return false;
      }
      return true;
    }, 6).catch(() => []);

    for (const seed of offlineSeeds) {
      const built = await buildCohesive60Deck(seed, collection, format, arenaOnly, playStyle).catch(() => null);
      if (!built) continue;
      const item = await finalizeRecommendationItem({
        id: `rec-60-off-${seed.id || slugifyCardName(seed.name)}`,
        title: built.deck.name,
        coverCard: seed,
        format,
        sourceLabel: 'Sinergia Scryfall',
        roleInDeck: 'mainboard',
        baseDeck: built.deck,
        collection,
        arenaOnly,
      });
      if (item && item.health.totalCards >= 58) {
        items.push(item);
      }
    }
  }

  const filteredByStyle =
    playStyle === 'all' ? items : items.filter((it) => it.health.playStyle === playStyle);

  return {
    items: filteredByStyle.sort((a, b) => b.score - a.score),
    hasMore: moxRes.hasMore,
    nextPage: page + 1,
  };
}

/**
 * Inspects a card in Scryfall to determine format legality, valid Arena formats, and commander eligibility.
 */
export async function analyzeSearchedCardForFormat(
  cardName: string,
  format: RecommenderFormat,
  arenaOnly = true
): Promise<CardSearchContext> {
  const card = await fetchScryfallCardExact(cardName);
  if (!card) {
    return {
      card: null,
      isLegalInFormat: true,
      legalFormats: [],
      canBeCommander: false,
    };
  }

  const tl = (card.type_line || '').toLowerCase();
  const oracle = (card.oracle_text || '').toLowerCase();
  const canBeCommander =
    (tl.includes('legendary') &&
      (tl.includes('creature') || tl.includes('planeswalker') || (tl.includes('vehicle') && Boolean(card.power)))) ||
    oracle.includes('can be your commander');

  const isLegalInFormat = isCardLegalForFormat(card, format, arenaOnly);
  const legalFormats = ARENA_FORMATS.filter((fmt) => isCardLegalForFormat(card, fmt, arenaOnly));

  return {
    card,
    isLegalInFormat,
    legalFormats,
    canBeCommander,
  };
}

async function pickBestCommanderForCard(
  seedCard: Card,
  collection: PlayerCollection,
  format: RecommenderFormat,
  arenaOnly: boolean
): Promise<Card | null> {
  const cardSlug = slugifyCardName(seedCard.name);
  const edhCardJson = cardSlug
    ? await fetchEdhrecPageJson(`cards/${cardSlug}`).catch(() => null)
    : null;
  const lists = edhCardJson?.container?.json_dict?.cardlists;
  if (Array.isArray(lists)) {
    const cmdNames: string[] = [];
    for (const l of lists) {
      const header = String(l.header || '').toLowerCase();
      if (!header.includes('commander')) continue;
      for (const cv of (l.cardviews || []).slice(0, 20)) {
        if (cv?.name) cmdNames.push(cv.name);
      }
    }
    if (cmdNames.length > 0) {
      const verified = await batchFetchScryfallCards(cmdNames.slice(0, 25));
      const legalCmds: LegalCard[] = [];
      for (const name of cmdNames) {
        const c = verified.get(normalizeDeckCardKey(name));
        if (
          c &&
          isCardLegalForFormat(c, format, arenaOnly) &&
          isWithinColorIdentity(seedCard.color_identity, c.color_identity)
        ) {
          legalCmds.push(c);
        }
      }
      const ownedEdhCmd = legalCmds.find((c) => getOwnedCount(c, collection) > 0);
      if (ownedEdhCmd) return ownedEdhCmd;
      if (legalCmds.length > 0) return legalCmds[0];
    }
  }

  const ownedCmds = await fetchOwnedFilteredCommanders(collection, format, {
    selectedColors: seedCard.color_identity?.length ? seedCard.color_identity : undefined,
    arenaOnly,
    page: 1,
  });
  return (
    ownedCmds.commanders.find((c) =>
      isWithinColorIdentity(seedCard.color_identity, c.color_identity)
    ) ||
    ownedCmds.commanders[0] ||
    null
  );
}

/**
 * Mode 2: Finds real Moxfield decks built around (or featuring) a card in the selected match format,
 * evaluates & adapts each against the player's collection, and falls back to cohesive synergistic
 * deck generation if Moxfield lacks lists.
 */
export async function recommendDecksForCard(
  cardName: string,
  format: RecommenderFormat,
  collection: PlayerCollection,
  options: {
    arenaOnly?: boolean;
    roleFilter?: 'all' | 'commander' | 'mainboard';
    playStyle?: PlayStyle;
    forceGenerateFallback?: boolean;
  } = {}
): Promise<{
  context: CardSearchContext;
  items: DeckRecommendationItem[];
}> {
  const { arenaOnly = true, roleFilter = 'all', playStyle = 'all', forceGenerateFallback = false } = options;
  const cleanName = (cardName || '').split(' // ')[0].trim();
  if (!cleanName) {
    return {
      context: { card: null, isLegalInFormat: false, legalFormats: [], canBeCommander: false },
      items: [],
    };
  }

  const spec = getFormatDeckSpec(format);
  const [context, moxCardId] = await Promise.all([
    analyzeSearchedCardForFormat(cleanName, format, arenaOnly),
    searchMoxfieldCardId(cleanName),
  ]);

  const targetName = context.card?.name || cleanName;
  const searchCandidates: { summary: MoxfieldDeckSummary; role: 'commander' | 'mainboard' }[] = [];

  if (moxCardId && !forceGenerateFallback) {
    const queries: Promise<{ decks: MoxfieldDeckSummary[]; role: 'commander' | 'mainboard' }>[] = [];

    if (spec.hasCommander && context.canBeCommander && (roleFilter === 'all' || roleFilter === 'commander')) {
      queries.push(
        searchMoxfieldDecks({
          format: format as MTGAFormat,
          commanderCardId: moxCardId,
          arenaOnly,
          sortType: 'likes',
          pageSize: 24,
          pageNumber: 1,
        })
          .then((r) => ({ decks: r.decks, role: 'commander' as const }))
          .catch(() => ({ decks: [], role: 'commander' as const }))
      );
    }

    if (!spec.hasCommander || roleFilter === 'all' || roleFilter === 'mainboard') {
      queries.push(
        searchMoxfieldDecks({
          format: format as MTGAFormat,
          cardId: moxCardId,
          arenaOnly,
          sortType: 'likes',
          pageSize: 24,
          pageNumber: 1,
        })
          .then((r) => ({ decks: r.decks, role: 'mainboard' as const }))
          .catch(() => ({ decks: [], role: 'mainboard' as const }))
      );
    }

    const queryResults = await Promise.all(queries);
    const seenIds = new Set<string>();
    for (const qRes of queryResults) {
      for (const s of qRes.decks) {
        if (seenIds.has(s.publicId)) continue;
        if (!isValidMoxfieldSizeForFormat(s.mainboardCount, format)) continue;
        seenIds.add(s.publicId);
        searchCandidates.push({ summary: s, role: qRes.role });
      }
    }
  }

  const items: DeckRecommendationItem[] = [];
  const toLoad = searchCandidates.slice(0, 12);

  for (let i = 0; i < toLoad.length; i += 3) {
    const batch = toLoad.slice(i, i + 3);
    const loaded = await Promise.all(
      batch.map(async ({ summary, role }) => {
        const fullDeck = await fetchFullMoxfieldDeck(summary.publicId).catch(() => null);
        if (!fullDeck) return null;

        const targetNorm = normalizeDeckCardKey(targetName);
        const isCmdMatch = Boolean(
          fullDeck.commander && normalizeDeckCardKey(fullDeck.commander.name) === targetNorm
        );
        const inMain = fullDeck.cards.some(
          (c) => normalizeDeckCardKey(c.card.name) === targetNorm
        );
        if (!isCmdMatch && !inMain) return null;

        const actualRole: 'commander' | 'mainboard' = isCmdMatch ? 'commander' : role;
        const cover =
          fullDeck.commander ||
          context.card ||
          fullDeck.cards[0]?.card;
        if (!cover) return null;

        const popBoost = Math.min(8, Math.round(Math.log10(Math.max(1, summary.likeCount + 1)) * 4));
        return finalizeRecommendationItem({
          id: `card-mox-${summary.publicId}`,
          title: fullDeck.name,
          coverCard: cover,
          format,
          sourceLabel: 'Moxfield Real',
          sourceUrl: summary.publicUrl,
          authorName: summary.authorName,
          roleInDeck: actualRole,
          baseDeck: fullDeck,
          collection,
          arenaOnly,
          protectedNames: [targetName],
          popularityBoost: popBoost,
        });
      })
    );
    for (const item of loaded) {
      if (item) items.push(item);
    }
  }

  if ((items.length === 0 || forceGenerateFallback) && context.card && context.isLegalInFormat) {
    if (spec.hasCommander) {
      let cmdForDeck: Card | null = context.canBeCommander ? context.card : null;
      if (!cmdForDeck) {
        cmdForDeck = await pickBestCommanderForCard(context.card, collection, format, arenaOnly);
      }
      if (cmdForDeck) {
        const gen = await buildCohesiveBrawlDeck(
          cmdForDeck,
          collection,
          format,
          arenaOnly,
          context.canBeCommander ? undefined : context.card
        );
        const rec = await finalizeRecommendationItem({
          id: `${gen.deck.id}-card`,
          title: gen.deck.name,
          coverCard: cmdForDeck,
          format,
          sourceLabel: gen.sourceLabel,
          roleInDeck: context.canBeCommander ? 'commander' : 'mainboard',
          baseDeck: gen.deck,
          collection,
          arenaOnly,
          protectedNames: [context.card.name, ...gen.coreHighlightNames.slice(0, 6)],
        });
        items.push(rec);
      }
    } else {
      const gen60 = await buildCohesive60Deck(
        context.card,
        collection,
        format,
        arenaOnly,
        playStyle
      );
      const rec = await finalizeRecommendationItem({
        id: gen60.deck.id,
        title: gen60.deck.name,
        coverCard: context.card,
        format,
        sourceLabel: gen60.sourceLabel,
        roleInDeck: 'mainboard',
        baseDeck: gen60.deck,
        collection,
        arenaOnly,
        protectedNames: [context.card.name, ...gen60.coreHighlightNames],
      });
      items.push(rec);
    }
  }

  const filtered =
    playStyle === 'all' ? items : items.filter((it) => it.health.playStyle === playStyle);

  return {
    context,
    items: filtered.sort((a, b) => b.score - a.score),
  };
}
