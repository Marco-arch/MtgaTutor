import type { Card, Deck, PlayerCollection } from '../types';
import { analyzeDeck } from './analysisEngine';
import { compareDeckWithCollection } from './collectionStorage';

export interface DeckDiffEntry {
  name: string;
  card: Card;
  countA: number;
  countB: number;
  delta: number;
}

export interface DeckComparisonResult {
  deckAName: string;
  deckBName: string;
  added: DeckDiffEntry[];
  removed: DeckDiffEntry[];
  unchangedCount: number;
  avgCmcDelta: number;
  landDelta: number;
  creatureDelta: number;
  wildcardDelta: {
    common: number;
    uncommon: number;
    rare: number;
    mythic: number;
  } | null;
}

function buildCountMap(deck: Deck): Map<string, { count: number; card: Card }> {
  const map = new Map<string, { count: number; card: Card }>();
  for (const item of deck.cards) {
    if (item.section === 'sideboard') continue;
    const key = item.card.name.toLowerCase();
    const existing = map.get(key);
    if (existing) {
      existing.count += item.count;
    } else {
      map.set(key, { count: item.count, card: item.card });
    }
  }
  return map;
}

/**
 * Compares two decks (Deck A = current, Deck B = target/reference) and computes card diffs + metric deltas.
 */
export function compareDecks(
  deckA: Deck,
  deckB: Deck,
  collection: PlayerCollection | null
): DeckComparisonResult {
  const mapA = buildCountMap(deckA);
  const mapB = buildCountMap(deckB);

  const allKeys = new Set([...mapA.keys(), ...mapB.keys()]);
  const added: DeckDiffEntry[] = [];
  const removed: DeckDiffEntry[] = [];
  let unchangedCount = 0;

  for (const key of allKeys) {
    const a = mapA.get(key);
    const b = mapB.get(key);
    const countA = a?.count ?? 0;
    const countB = b?.count ?? 0;
    const card = (b || a)!.card;

    if (countB > countA) {
      added.push({ name: card.name, card, countA, countB, delta: countB - countA });
      unchangedCount += countA;
    } else if (countA > countB) {
      removed.push({ name: card.name, card, countA, countB, delta: countA - countB });
      unchangedCount += countB;
    } else {
      unchangedCount += countA;
    }
  }

  added.sort((x, y) => y.delta - x.delta || x.name.localeCompare(y.name));
  removed.sort((x, y) => y.delta - x.delta || x.name.localeCompare(y.name));

  const anaA = analyzeDeck(deckA);
  const anaB = analyzeDeck(deckB);

  let wildcardDelta: DeckComparisonResult['wildcardDelta'] = null;
  if (collection) {
    const repA = compareDeckWithCollection(deckA, collection);
    const repB = compareDeckWithCollection(deckB, collection);
    wildcardDelta = {
      common: repB.missingWildcards.common - repA.missingWildcards.common,
      uncommon: repB.missingWildcards.uncommon - repA.missingWildcards.uncommon,
      rare: repB.missingWildcards.rare - repA.missingWildcards.rare,
      mythic: repB.missingWildcards.mythic - repA.missingWildcards.mythic,
    };
  }

  return {
    deckAName: deckA.name,
    deckBName: deckB.name,
    added,
    removed,
    unchangedCount,
    avgCmcDelta: Number((anaB.averageCmc - anaA.averageCmc).toFixed(2)),
    landDelta: anaB.landCount - anaA.landCount,
    creatureDelta: anaB.creatureCount - anaA.creatureCount,
    wildcardDelta,
  };
}
