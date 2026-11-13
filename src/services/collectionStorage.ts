import type { PlayerCollection, Card, Deck, DeckCraftingReport } from '../types';

const STORAGE_KEY = 'mtgatutor_player_collection_v1';

export function savePlayerCollection(collection: PlayerCollection): void {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(collection));
    window.dispatchEvent(new CustomEvent('mtga_collection_updated', { detail: collection }));
  } catch (err) {
    console.error('Falha ao salvar acervo no localStorage:', err);
  }
}

export function getPlayerCollection(): PlayerCollection | null {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return null;
    return JSON.parse(raw);
  } catch (err) {
    console.error('Falha ao ler acervo do localStorage:', err);
    return null;
  }
}

export function clearPlayerCollection(): void {
  try {
    localStorage.removeItem(STORAGE_KEY);
    window.dispatchEvent(new CustomEvent('mtga_collection_updated', { detail: null }));
  } catch (err) {
    console.error('Falha ao limpar acervo:', err);
  }
}

/**
 * Returns how many copies of this card the player owns in MTGA
 */
export function getOwnedCount(card: Card, collection: PlayerCollection | null): number {
  if (!collection) return 0;

  // Basic lands are unlimited/free in MTGA
  if (card.type_line.toLowerCase().includes('basic')) {
    return 4;
  }

  if (card.arena_id && collection.cards[card.arena_id] !== undefined) {
    return collection.cards[card.arena_id];
  }

  return 0;
}

/**
 * Compares an entire Deck against the player's real MTGA collection
 */
export function compareDeckWithCollection(deck: Deck, collection: PlayerCollection | null): DeckCraftingReport {
  let totalDeckCards = 0;
  let ownedDeckCards = 0;
  let missingDeckCards = 0;

  const missingByRarity = {
    common: 0,
    uncommon: 0,
    rare: 0,
    mythic: 0,
    basicLands: 0,
  };

  const inventoryAvailable = {
    common: collection?.inventory.wcCommon ?? 0,
    uncommon: collection?.inventory.wcUncommon ?? 0,
    rare: collection?.inventory.wcRare ?? 0,
    mythic: collection?.inventory.wcMythic ?? 0,
  };

  for (const item of deck.cards) {
    const count = item.count;
    totalDeckCards += count;

    const isBasicLand = item.card.type_line.toLowerCase().includes('basic');
    if (isBasicLand) {
      ownedDeckCards += count;
      continue;
    }

    const owned = collection ? getOwnedCount(item.card, collection) : 0;
    const applicableOwned = Math.min(owned, count);
    const missing = Math.max(0, count - applicableOwned);

    ownedDeckCards += applicableOwned;
    missingDeckCards += missing;

    if (missing > 0) {
      const rarity = item.card.rarity || 'common';
      if (rarity === 'mythic') missingByRarity.mythic += missing;
      else if (rarity === 'rare') missingByRarity.rare += missing;
      else if (rarity === 'uncommon') missingByRarity.uncommon += missing;
      else missingByRarity.common += missing;
    }
  }

  const missingWildcards = {
    mythic: Math.max(0, missingByRarity.mythic - inventoryAvailable.mythic),
    rare: Math.max(0, missingByRarity.rare - inventoryAvailable.rare),
    uncommon: Math.max(0, missingByRarity.uncommon - inventoryAvailable.uncommon),
    common: Math.max(0, missingByRarity.common - inventoryAvailable.common),
  };

  const canCraft =
    missingWildcards.mythic === 0 &&
    missingWildcards.rare === 0 &&
    missingWildcards.uncommon === 0 &&
    missingWildcards.common === 0;

  return {
    totalDeckCards,
    ownedDeckCards,
    missingDeckCards,
    missingByRarity,
    inventoryAvailable,
    canCraft,
    missingWildcards,
  };
}
