import type { Deck, DeckCard } from '../types';

export interface BrawlTrimResult {
  trimmedCards: DeckCard[];
  removedCards: { name: string; removedQty: number; reason: string }[];
  totalBefore: number;
  totalAfter: number;
}

const BASIC_LAND_NAMES = new Set([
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

function isBasicLand(card: DeckCard): boolean {
  const name = card.card.name.toLowerCase();
  const type = (card.card.type_line || '').toLowerCase();
  return BASIC_LAND_NAMES.has(name) || type.includes('basic land');
}

function isLand(card: DeckCard): boolean {
  return (card.card.type_line || '').toLowerCase().includes('land');
}

/**
 * Trims a Brawl / Competitive Brawl deck (> 100 cards) down to exactly 100 cards
 * while preserving the commander, enforcing singleton (1x) on non-basic cards,
 * and keeping a consistent land count (~37 lands) and mana curve.
 */
export function optimizeBrawlTo100(deck: Deck): BrawlTrimResult {
  const commanders = deck.cards.filter((c) => c.section === 'commander');
  const sideboards = deck.cards.filter((c) => c.section === 'sideboard');
  const mainboard = deck.cards
    .filter((c) => c.section === 'main')
    .map((c) => ({ ...c }));

  const commanderCount = commanders.reduce((s, c) => s + c.count, 0);
  const targetMainboard = Math.max(1, 100 - commanderCount);
  const totalBefore =
    commanderCount + mainboard.reduce((s, c) => s + c.count, 0);

  const removedMap = new Map<string, { name: string; removedQty: number; reason: string }>();
  const recordRemoval = (name: string, qty: number, reason: string) => {
    if (qty <= 0) return;
    const prev = removedMap.get(name);
    if (prev) {
      prev.removedQty += qty;
    } else {
      removedMap.set(name, { name, removedQty: qty, reason });
    }
  };

  // Step 1: Enforce singleton (1x) on all non-basic cards in mainboard
  for (const c of mainboard) {
    if (!isBasicLand(c) && c.count > 1) {
      const excess = c.count - 1;
      recordRemoval(c.card.name, excess, 'Regra Singleton (máx. 1 cópia no Brawl)');
      c.count = 1;
    }
  }

  const currentMainCount = () => mainboard.reduce((s, c) => s + c.count, 0);

  // Step 2: If still over targetMainboard, trim excess lands above 37 (basics first)
  if (currentMainCount() > targetMainboard) {
    const targetLands = 37;
    let landCount = mainboard
      .filter((c) => isLand(c))
      .reduce((s, c) => s + c.count, 0);

    if (landCount > targetLands) {
      // Trim basic lands first, then highest-count/non-utility lands
      const landCandidates = mainboard
        .filter((c) => isLand(c) && c.count > 0)
        .sort((a, b) => (isBasicLand(b) ? 1 : 0) - (isBasicLand(a) ? 1 : 0));

      for (const land of landCandidates) {
        if (currentMainCount() <= targetMainboard || landCount <= targetLands) break;
        const canRemove = Math.min(
          land.count - (isBasicLand(land) ? 1 : 0),
          currentMainCount() - targetMainboard,
          landCount - targetLands
        );
        if (canRemove > 0) {
          land.count -= canRemove;
          landCount -= canRemove;
          recordRemoval(land.card.name, canRemove, 'Ajuste de base de mana (~37 terrenos)');
        }
      }
    }
  }

  // Step 3: If still over targetMainboard, trim highest-CMC non-land cards first
  if (currentMainCount() > targetMainboard) {
    const nonLands = mainboard
      .filter((c) => !isLand(c) && c.count > 0)
      .sort((a, b) => (b.card.cmc ?? 0) - (a.card.cmc ?? 0));

    for (const card of nonLands) {
      if (currentMainCount() <= targetMainboard) break;
      const canRemove = Math.min(card.count, currentMainCount() - targetMainboard);
      if (canRemove > 0) {
        card.count -= canRemove;
        recordRemoval(
          card.card.name,
          canRemove,
          `Ajuste de curva de mana (CMC ${card.card.cmc ?? 0})`
        );
      }
    }
  }

  // Step 4: If still over (e.g., all remaining are lands), trim any remaining lands
  if (currentMainCount() > targetMainboard) {
    for (const c of mainboard) {
      if (currentMainCount() <= targetMainboard) break;
      if (c.count > 0) {
        const canRemove = Math.min(c.count, currentMainCount() - targetMainboard);
        c.count -= canRemove;
        recordRemoval(c.card.name, canRemove, 'Limite de 100 cartas');
      }
    }
  }

  const finalMainboard = mainboard.filter((c) => c.count > 0);
  const trimmedCards = [...commanders, ...finalMainboard, ...sideboards];
  const totalAfter =
    commanderCount + finalMainboard.reduce((s, c) => s + c.count, 0);

  return {
    trimmedCards,
    removedCards: Array.from(removedMap.values()),
    totalBefore,
    totalAfter,
  };
}
