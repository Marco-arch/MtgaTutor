import type { Card, Deck, DeckCard, DeckCraftingReport, MTGARarity, PlayerCollection } from '../types';
import { detectCardRoles } from './cardSubstitutions';
import { compareDeckWithCollection, getOwnedCount } from './collectionStorage';
import {
  batchFetchScryfallCards,
  fetchScryfallRolePool,
  getFormatDeckSpec,
  getLandProducedColors,
  getMaxAllowedCopies,
  isBasicLandCard,
  isCardLegalForFormat,
  isPointlessMonoColorLand,
  normalizeDeckCardKey,
  type LegalCard,
  type RecommenderFormat,
} from './deckLegality';
import { createBasicLandCard } from './deckValidator';
import { fetchEdhrecPageJson, slugifyCardName } from './synergyService';

export interface DeckSubstitutionDiff {
  count: number;
  originalName: string;
  originalRarity: MTGARarity;
  replacementName: string;
  replacementRarity: MTGARarity;
  reason: string;
}

export interface DeckAdaptationResult {
  adaptedDeck: Deck;
  originalReport: DeckCraftingReport;
  adaptedReport: DeckCraftingReport;
  substitutions: DeckSubstitutionDiff[];
  wildcardsSaved: {
    common: number;
    uncommon: number;
    rare: number;
    mythic: number;
  };
}

function isLikelyUntappedLand(card: Card): number {
  const oracle = (card.oracle_text || '').toLowerCase();
  if (!oracle.includes('enters tapped') && !oracle.includes('enters the battlefield tapped')) return 3;
  if (oracle.includes('pay 2 life') || oracle.includes('unless you control') || oracle.includes('you may reveal')) {
    return 2;
  }
  return 1;
}

function addOrIncrementCard(list: DeckCard[], card: Card, addCount: number): void {
  const nk = normalizeDeckCardKey(card.name);
  const existing = list.find((c) => c.section === 'main' && normalizeDeckCardKey(c.card.name) === nk);
  if (existing) {
    existing.count += addCount;
  } else {
    list.push({ count: addCount, section: 'main', card });
  }
}

const commanderBudgetCache = new Map<string, LegalCard[]>();

async function getCommanderBudgetCards(
  commanderName: string,
  format: RecommenderFormat,
  arenaOnly: boolean,
  commanderIdentity?: string[]
): Promise<LegalCard[]> {
  const key = `${slugifyCardName(commanderName)}|${format}|${arenaOnly}`;
  const cached = commanderBudgetCache.get(key);
  if (cached) return cached;

  const budgetJson = await fetchEdhrecPageJson(
    `commanders/${slugifyCardName(commanderName)}/budget`
  ).catch(() => null);
  const lists = budgetJson?.container?.json_dict?.cardlists;
  if (!Array.isArray(lists)) {
    commanderBudgetCache.set(key, []);
    return [];
  }

  const budgetNames: string[] = [];
  for (const l of lists) {
    for (const cv of (l.cardviews || []).slice(0, 20)) {
      if (cv?.name) budgetNames.push(cv.name);
    }
  }
  if (budgetNames.length === 0) {
    commanderBudgetCache.set(key, []);
    return [];
  }

  const verifiedMap = await batchFetchScryfallCards(budgetNames.slice(0, 75));
  const cards = Array.from(verifiedMap.values()).filter(
    (c) =>
      !isBasicLandCard(c) &&
      !(c.type_line || '').toLowerCase().includes('land') &&
      isCardLegalForFormat(c, format, arenaOnly, commanderIdentity)
  );
  commanderBudgetCache.set(key, cards);
  return cards;
}

/**
 * Adapts an existing validated deck to the player's collection by replacing missing (or illegal)
 * dual lands and flexible role slots (removal, wipes, counters, ramp, draw) with owned,
 * format-legal functional equivalents while keeping core build-around cards intact.
 */
export async function adaptDeckToCollection(
  baseDeck: Deck,
  collection: PlayerCollection,
  format: RecommenderFormat,
  arenaOnly: boolean,
  protectedNames: string[] = []
): Promise<DeckAdaptationResult> {
  const originalReport = compareDeckWithCollection(baseDeck, collection);
  const spec = getFormatDeckSpec(format);

  const deckColorSet = new Set<string>();
  if (baseDeck.commander?.color_identity?.length) {
    baseDeck.commander.color_identity.forEach((c) => deckColorSet.add(c.toUpperCase()));
  } else {
    for (const item of baseDeck.cards) {
      (item.card.color_identity || item.card.colors || []).forEach((c) =>
        deckColorSet.add(c.toUpperCase())
      );
    }
  }
  const deckColors = Array.from(deckColorSet).filter((c) => ['W', 'U', 'B', 'R', 'G'].includes(c));
  const commanderIdentity = spec.hasCommander ? deckColors : undefined;

  const protectedSet = new Set<string>(protectedNames.map(normalizeDeckCardKey));
  if (baseDeck.commander) protectedSet.add(normalizeDeckCardKey(baseDeck.commander.name));
  if (baseDeck.companion) protectedSet.add(normalizeDeckCardKey(baseDeck.companion.name));

  // Track used copies of every card already in deck so swaps never violate copy caps or owned copies
  const usedCounts = new Map<string, number>();
  for (const item of baseDeck.cards) {
    if (item.section !== 'main' && item.section !== 'commander') continue;
    const nk = normalizeDeckCardKey(item.card.name);
    usedCounts.set(nk, (usedCounts.get(nk) || 0) + item.count);
  }

  // Quick check: does anything even need swapping?
  const hasMissingOrIllegal = baseDeck.cards.some((item) => {
    if (item.section !== 'main') return false;
    if (!isCardLegalForFormat(item.card as LegalCard, format, arenaOnly, commanderIdentity)) return true;
    return !isBasicLandCard(item.card) && getOwnedCount(item.card, collection) < item.count;
  });

  if (!hasMissingOrIllegal) {
    return {
      adaptedDeck: baseDeck,
      originalReport,
      adaptedReport: originalReport,
      substitutions: [],
      wildcardsSaved: { common: 0, uncommon: 0, rare: 0, mythic: 0 },
    };
  }

  const pool = await fetchScryfallRolePool(format, deckColors, arenaOnly);

  // Merge commander-specific EDHREC budget synergies ahead of generic staples when adapting Brawl decks
  let effectiveStaples = pool.staples;
  if (baseDeck.commander) {
    const budgetCards = await getCommanderBudgetCards(
      baseDeck.commander.name,
      format,
      arenaOnly,
      commanderIdentity
    );
    if (budgetCards.length > 0) {
      const seen = new Set(budgetCards.map((c) => normalizeDeckCardKey(c.name)));
      effectiveStaples = [
        ...budgetCards,
        ...pool.staples.filter((s) => !seen.has(normalizeDeckCardKey(s.name))),
      ];
    }
  }

  const canUseCandidate = (cand: LegalCard, needCount: number): number => {
    if (!isCardLegalForFormat(cand, format, arenaOnly, commanderIdentity)) return 0;
    const nk = normalizeDeckCardKey(cand.name);
    const owned = getOwnedCount(cand, collection);
    const alreadyInDeck = usedCounts.get(nk) || 0;
    const maxAllowed = getMaxAllowedCopies(cand, format);
    const maxUsable = Math.min(owned, maxAllowed) - alreadyInDeck;
    return Math.max(0, Math.min(needCount, maxUsable));
  };

  const mainOutput: DeckCard[] = [];
  const otherSections = baseDeck.cards.filter((c) => c.section !== 'main').map((c) => ({ ...c }));
  const substitutions: DeckSubstitutionDiff[] = [];

  for (const item of baseDeck.cards) {
    if (item.section !== 'main') continue;

    const card = item.card as LegalCard;
    const nk = normalizeDeckCardKey(card.name);
    const legalHere = isCardLegalForFormat(card, format, arenaOnly, commanderIdentity);
    const isBasic = isBasicLandCard(card);
    const ownedQty = isBasic ? item.count : Math.min(item.count, getOwnedCount(card, collection));

    const isLand = (card.type_line || '').split('//')[0].toLowerCase().includes('land');
    const pointlessMono = isLand && isPointlessMonoColorLand(card, deckColors);

    // Keep owned legal copies (except pointless mono-color lands like Command Tower/fetches in a 1-color Moxfield list)
    const keepCount = legalHere && !pointlessMono ? ownedQty : 0;
    let toReplace = item.count - keepCount;

    if (keepCount > 0) {
      addOrIncrementCard(mainOutput, card, keepCount);
    }

    if (toReplace <= 0) continue;

    // Never replace protected core/synergy cards unless illegal in the format or pointless mono-color land
    if (legalHere && !pointlessMono && protectedSet.has(nk)) {
      addOrIncrementCard(mainOutput, card, toReplace);
      continue;
    }

    // Unlimited-copy build-arounds (e.g. Slime Against Humanity, Hare Apparent, Rat Colony) must NEVER be replaced by generic role staples
    if (legalHere && !isLand && getMaxAllowedCopies(card, format) > 4) {
      addOrIncrementCard(mainOutput, card, toReplace);
      continue;
    }

    if (isLand) {
      const targetColors = getLandProducedColors(card, deckColors);
      const rankedOwnedLands = pool.lands
        .filter((cand) => canUseCandidate(cand, 1) > 0 && !isPointlessMonoColorLand(cand, deckColors))
        .map((cand) => {
          const candColors = getLandProducedColors(cand, []);
          const overlap = targetColors.filter((c) => candColors.includes(c)).length;
          // Never replace a colored land with a colorless-only utility land
          if (targetColors.length > 0 && overlap === 0) return null;
          const exactMatchBonus = overlap === targetColors.length && targetColors.length > 0 ? 10 : 0;
          return {
            cand,
            score: overlap * 4 + exactMatchBonus + isLikelyUntappedLand(cand) * 2,
          };
        })
        .filter((x): x is { cand: LegalCard; score: number } => Boolean(x && x.score > 0))
        .sort((a, b) => b.score - a.score);

      for (const { cand } of rankedOwnedLands) {
        if (toReplace <= 0) break;
        const addQty = canUseCandidate(cand, toReplace);
        if (addQty <= 0) continue;
        const cnk = normalizeDeckCardKey(cand.name);
        usedCounts.set(cnk, (usedCounts.get(cnk) || 0) + addQty);
        addOrIncrementCard(mainOutput, cand, addQty);
        substitutions.push({
          count: addQty,
          originalName: card.name,
          originalRarity: card.rarity,
          replacementName: cand.name,
          replacementRarity: cand.rarity,
          reason: legalHere ? 'Terreno substituído por dual/utilitário da coleção' : 'Substituição de terreno ilegal',
        });
        toReplace -= addQty;
      }

      // If no owned non-basic land remains, use a matching Basic Land so mana ratio holds
      if (toReplace > 0) {
        const primaryColor = targetColors[0] || deckColors[0] || 'C';
        const basic = createBasicLandCard(primaryColor);
        addOrIncrementCard(mainOutput, basic, toReplace);
        substitutions.push({
          count: toReplace,
          originalName: card.name,
          originalRarity: card.rarity,
          replacementName: basic.name,
          replacementRarity: 'common',
          reason: legalHere ? 'Terreno substituído por básico compatível' : 'Terreno ilegal substituído',
        });
        toReplace = 0;
      }
      continue;
    }

    // Non-land: only swap flex role slots (or illegal cards) so build-around synergy stays authentic
    const origRoles = detectCardRoles(card);
    if (legalHere && origRoles.length === 0) {
      addOrIncrementCard(mainOutput, card, toReplace);
      continue;
    }

    const origRoleIds = new Set(origRoles.map((r) => r.id));
    const origCmc = card.cmc ?? 2;

    const rankedSubstitutes = effectiveStaples
      .filter((cand) => canUseCandidate(cand, 1) > 0)
      .map((cand) => {
        const candRoles = detectCardRoles(cand);
        const matchedRole = candRoles.find((r) => origRoleIds.has(r.id));
        if (legalHere && !matchedRole) return null;

        const cmcDiff = Math.abs((cand.cmc ?? 0) - origCmc);
        if (cmcDiff > 2 && legalHere) return null;

        let score = matchedRole ? 40 : 10;
        if ((cand.cmc ?? 0) <= origCmc) score += 12;
        score -= cmcDiff * 6;
        if ((cand.type_line || '').split('—')[0].trim() === (card.type_line || '').split('—')[0].trim()) {
          score += 6;
        }
        return {
          cand,
          roleLabel: matchedRole?.label || 'Carta equivalente no formato',
          score,
        };
      })
      .filter((x): x is { cand: LegalCard; roleLabel: string; score: number } => Boolean(x))
      .sort((a, b) => b.score - a.score);

    for (const sub of rankedSubstitutes) {
      if (toReplace <= 0) break;
      const addQty = canUseCandidate(sub.cand, toReplace);
      if (addQty <= 0) continue;
      const cnk = normalizeDeckCardKey(sub.cand.name);
      usedCounts.set(cnk, (usedCounts.get(cnk) || 0) + addQty);
      addOrIncrementCard(mainOutput, sub.cand, addQty);
      substitutions.push({
        count: addQty,
        originalName: card.name,
        originalRarity: card.rarity,
        replacementName: sub.cand.name,
        replacementRarity: sub.cand.rarity,
        reason: legalHere ? sub.roleLabel : `Carta ilegal trocada (${sub.roleLabel})`,
      });
      toReplace -= addQty;
    }

    // Any remaining unreplaced copies stay in the deck as craft targets
    if (toReplace > 0) {
      addOrIncrementCard(mainOutput, card, toReplace);
    }
  }

  const adaptedDeck: Deck = {
    ...baseDeck,
    id: `${baseDeck.id}-adapted`,
    cards: [...otherSections, ...mainOutput],
    updatedAt: Date.now(),
  };

  const adaptedReport = compareDeckWithCollection(adaptedDeck, collection);

  const wildcardsSaved = {
    common: Math.max(0, originalReport.missingByRarity.common - adaptedReport.missingByRarity.common),
    uncommon: Math.max(0, originalReport.missingByRarity.uncommon - adaptedReport.missingByRarity.uncommon),
    rare: Math.max(0, originalReport.missingByRarity.rare - adaptedReport.missingByRarity.rare),
    mythic: Math.max(0, originalReport.missingByRarity.mythic - adaptedReport.missingByRarity.mythic),
  };

  return {
    adaptedDeck,
    originalReport,
    adaptedReport,
    substitutions,
    wildcardsSaved,
  };
}
