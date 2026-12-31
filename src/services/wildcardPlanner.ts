import type { Card, Deck, MTGARarity, PlayerCollection } from '../types';
import { detectCardRoles } from './cardSubstitutions';
import { compareDeckWithCollection, getOwnedCount } from './collectionStorage';
import { isBasicLandCard, normalizeDeckCardKey } from './deckLegality';
import { loadFavoriteCards } from './favoritesStorage';
import { META_DECKS_CATALOG } from './metaDecksCatalog';

export type WildcardCategory = 'mana_fixing' | 'staple_role' | 'synergy_core';

export interface WildcardDeckUsage {
  deckId: string;
  deckName: string;
  format: string;
  copiesNeeded: number;
  isMetaCatalog: boolean;
  deckCompletenessPct: number;
  unlocksDeckImmediately: boolean;
}

export interface WildcardRoiItem {
  card: Card;
  rarity: MTGARarity;
  ownedCount: number;
  minCopiesToStart: number;
  maxCopiesAcrossDecks: number;
  canCraftOneNow: boolean;
  isFavorite: boolean;
  category: WildcardCategory;
  categoryLabel: string;
  roleLabels: string[];
  userDecksCount: number;
  metaDecksCount: number;
  unlocksDecksCount: number;
  usages: WildcardDeckUsage[];
  roiScore: number;
}

export type UpgradePriorityTier = 'immediate' | 'high_impact' | 'mana_base';

export interface DeckUpgradeStep {
  card: Card;
  section: 'commander' | 'companion' | 'main' | 'sideboard';
  missingCount: number;
  ownedCount: number;
  rarity: MTGARarity;
  canCraftNow: boolean;
  tier: UpgradePriorityTier;
  tierLabel: string;
  reason: string;
  priorityScore: number;
  sharedAcrossUserDecksCount: number;
}

function getAvailableWildcardsForRarity(
  collection: PlayerCollection | null,
  rarity: MTGARarity
): number {
  if (!collection) return 0;
  if (rarity === 'mythic') return collection.inventory.wcMythic || 0;
  if (rarity === 'rare') return collection.inventory.wcRare || 0;
  if (rarity === 'uncommon') return collection.inventory.wcUncommon || 0;
  return collection.inventory.wcCommon || 0;
}

function classifyCardWildcardCategory(
  card: Card,
  isCommanderInAnyDeck: boolean
): { category: WildcardCategory; categoryLabel: string; roleLabels: string[] } {
  const frontTl = (card.type_line || '').split('//')[0].toLowerCase();
  const roles = detectCardRoles(card);
  const roleLabels = roles.map((r) => r.label);

  if (frontTl.includes('land')) {
    return {
      category: 'mana_fixing',
      categoryLabel: 'Terreno Dual & Base de Mana',
      roleLabels: roleLabels.length > 0 ? roleLabels : ['Base de Mana'],
    };
  }

  if (isCommanderInAnyDeck) {
    return {
      category: 'synergy_core',
      categoryLabel: 'Comandante & Peça Central',
      roleLabels: roleLabels.length > 0 ? roleLabels : ['Comandante'],
    };
  }

  if (roles.length > 0) {
    return {
      category: 'staple_role',
      categoryLabel: `Staple: ${roles[0].label}`,
      roleLabels,
    };
  }

  return {
    category: 'synergy_core',
    categoryLabel: 'Sinergia & Ameaça do Arquétipo',
    roleLabels: ['Sinergia'],
  };
}

/**
 * Ranks all missing cards across the user's saved decks, favorite cards, and Tier-1 Meta Decks
 * by Return on Investment (ROI) per wildcard spent.
 */
export function computeWildcardRoiRanking(
  collection: PlayerCollection | null,
  userDecks: Deck[],
  options: {
    includeMetaCatalog?: boolean;
    /** Lista vazia ou 'all' = todas. */
    rarityFilter?: MTGARarity | 'all' | MTGARarity[];
    categoryFilter?: WildcardCategory | 'all' | WildcardCategory[];
    onlyCraftableNow?: boolean;
    onlyUnlocksDeck?: boolean;
  } = {}
): WildcardRoiItem[] {
  if (!collection) return [];

  const {
    includeMetaCatalog = true,
    rarityFilter = 'all',
    categoryFilter = 'all',
    onlyCraftableNow = false,
    onlyUnlocksDeck = false,
  } = options;
  const rarityList: MTGARarity[] =
    rarityFilter === 'all' ? [] : Array.isArray(rarityFilter) ? rarityFilter : [rarityFilter];
  const categoryList: WildcardCategory[] =
    categoryFilter === 'all' ? [] : Array.isArray(categoryFilter) ? categoryFilter : [categoryFilter];

  const favoriteSet = new Set(
    loadFavoriteCards().map((c) => normalizeDeckCardKey(c.name))
  );

  const deckReports = new Map<string, ReturnType<typeof compareDeckWithCollection>>();
  const allDecks: { deck: Deck; isMeta: boolean }[] = [
    ...userDecks.map((d) => ({ deck: d, isMeta: false })),
    ...(includeMetaCatalog ? META_DECKS_CATALOG.map((d) => ({ deck: d, isMeta: true })) : []),
  ];

  for (const { deck } of allDecks) {
    deckReports.set(deck.id, compareDeckWithCollection(deck, collection));
  }

  const accMap = new Map<
    string,
    {
      card: Card;
      isCommanderInAny: boolean;
      usages: Map<string, WildcardDeckUsage>;
    }
  >();

  // Also include favorited cards that the user doesn't own yet
  for (const favCard of loadFavoriteCards()) {
    if (isBasicLandCard(favCard)) continue;
    const owned = getOwnedCount(favCard, collection);
    if (owned > 0) continue;
    const nk = normalizeDeckCardKey(favCard.name);
    if (!nk) continue;
    accMap.set(nk, {
      card: favCard,
      isCommanderInAny: false,
      usages: new Map(),
    });
  }

  for (const { deck, isMeta } of allDecks) {
    const rep = deckReports.get(deck.id)!;
    const completenessPct =
      rep.totalDeckCards > 0
        ? Math.round((rep.ownedDeckCards / rep.totalDeckCards) * 100)
        : 0;

    for (const item of deck.cards) {
      if (isBasicLandCard(item.card)) continue;
      const owned = getOwnedCount(item.card, collection);
      const missing = Math.max(0, item.count - owned);
      if (missing <= 0) continue;

      const nk = normalizeDeckCardKey(item.card.name);
      if (!nk) continue;

      let entry = accMap.get(nk);
      if (!entry) {
        entry = {
          card: item.card,
          isCommanderInAny: item.section === 'commander',
          usages: new Map(),
        };
        accMap.set(nk, entry);
      } else {
        if (item.section === 'commander') entry.isCommanderInAny = true;
        // Prefer richer card metadata (with image_uris / set / oracle_text)
        if (!entry.card.image_uris && item.card.image_uris) {
          entry.card = item.card;
        }
      }

      const prevUsage = entry.usages.get(deck.id);
      const totalMissingInThisDeck = (prevUsage?.copiesNeeded || 0) + missing;
      const rar = item.card.rarity || 'common';
      const wcAvail = getAvailableWildcardsForRarity(collection, rar);

      // A card unlocks this deck immediately if the deck's ONLY remaining uncraftable/missing barrier is covered or if missingDeckCards <= totalMissingInThisDeck + available wildcards
      const unlocksImmediately =
        !isMeta &&
        wcAvail >= totalMissingInThisDeck &&
        rep.missingDeckCards <= totalMissingInThisDeck + 2;

      entry.usages.set(deck.id, {
        deckId: deck.id,
        deckName: deck.name,
        format: deck.format,
        copiesNeeded: totalMissingInThisDeck,
        isMetaCatalog: isMeta,
        deckCompletenessPct: completenessPct,
        unlocksDeckImmediately: unlocksImmediately,
      });
    }
  }

  const results: WildcardRoiItem[] = [];

  for (const [nk, entry] of accMap.entries()) {
    const card = entry.card;
    const rarity: MTGARarity = card.rarity || 'common';
    if (rarityList.length && !rarityList.includes(rarity)) continue;

    const { category, categoryLabel, roleLabels } = classifyCardWildcardCategory(
      card,
      entry.isCommanderInAny
    );
    if (categoryList.length && !categoryList.includes(category)) continue;

    const ownedCount = getOwnedCount(card, collection);
    const wcAvail = getAvailableWildcardsForRarity(collection, rarity);
    const canCraftOneNow = wcAvail >= 1;

    const usageList = Array.from(entry.usages.values()).sort((a, b) => {
      if (a.isMetaCatalog !== b.isMetaCatalog) return a.isMetaCatalog ? 1 : -1;
      return b.deckCompletenessPct - a.deckCompletenessPct;
    });

    const userUsages = usageList.filter((u) => !u.isMetaCatalog);
    const metaUsages = usageList.filter((u) => u.isMetaCatalog);
    const unlocksDecksCount = userUsages.filter((u) => u.unlocksDeckImmediately).length;

    if (onlyUnlocksDeck && unlocksDecksCount === 0) continue;

    const isFavorite = favoriteSet.has(nk);
    if (usageList.length === 0 && !isFavorite) continue;

    const maxCopiesAcrossDecks =
      usageList.length > 0 ? Math.max(...usageList.map((u) => u.copiesNeeded)) : 1;

    // Compute strategic ROI score
    let roiScore = 0;
    roiScore += userUsages.length * 35;
    roiScore += metaUsages.length * 14;
    if (isFavorite) roiScore += 28;
    if (category === 'mana_fixing') roiScore += 18;
    if (category === 'staple_role') roiScore += 14;
    if (entry.isCommanderInAny) roiScore += 22;
    if (canCraftOneNow) roiScore += 10;
    roiScore += unlocksDecksCount * 25;

    // Bonus for user decks that are already >= 80% complete (high immediate playability)
    for (const u of userUsages) {
      if (u.deckCompletenessPct >= 90) roiScore += 16;
      else if (u.deckCompletenessPct >= 80) roiScore += 9;
    }

    results.push({
      card,
      rarity,
      ownedCount,
      minCopiesToStart: 1,
      maxCopiesAcrossDecks,
      canCraftOneNow,
      isFavorite,
      category,
      categoryLabel,
      roleLabels,
      userDecksCount: userUsages.length,
      metaDecksCount: metaUsages.length,
      unlocksDecksCount,
      usages: usageList,
      roiScore,
    });
  }

  results.sort((a, b) => b.roiScore - a.roiScore);
  if (!onlyCraftableNow) return results;

  // Gasta o saldo na ordem do ranking: só fica o que dá para craftar junto hoje.
  const left: Partial<Record<MTGARarity, number>> = {};
  return results.filter((it) => {
    const have = left[it.rarity] ?? getAvailableWildcardsForRarity(collection, it.rarity);
    if (have < it.minCopiesToStart) return false;
    left[it.rarity] = have - it.minCopiesToStart;
    return true;
  });
}

/**
 * Computes an ordered, step-by-step Upgrade Path for a specific deck, grouping missing cards
 * into:
 * 1) Immediate crafts (covered by the player's current wildcards)
 * 2) High-impact synergy, commander & low-CMC functional staples
 * 3) Mana-base refinement (dual lands / fetchlands)
 */
export function computeDeckUpgradePath(
  deck: Deck,
  collection: PlayerCollection | null,
  allUserDecks: Deck[] = []
): DeckUpgradeStep[] {
  if (!collection) return [];

  // Pre-count how many user decks share each card
  const sharedCountMap = new Map<string, number>();
  for (const d of allUserDecks) {
    const seenInDeck = new Set<string>();
    for (const item of d.cards) {
      const nk = normalizeDeckCardKey(item.card.name);
      if (nk && !seenInDeck.has(nk)) {
        seenInDeck.add(nk);
        sharedCountMap.set(nk, (sharedCountMap.get(nk) || 0) + 1);
      }
    }
  }

  const steps: DeckUpgradeStep[] = [];

  for (const item of deck.cards) {
    if (isBasicLandCard(item.card)) continue;
    const ownedCount = getOwnedCount(item.card, collection);
    const missingCount = Math.max(0, item.count - ownedCount);
    if (missingCount <= 0) continue;

    const card = item.card;
    const rarity: MTGARarity = card.rarity || 'common';
    const wcAvail = getAvailableWildcardsForRarity(collection, rarity);
    const canCraftNow = wcAvail >= missingCount || wcAvail >= 1;
    const frontTl = (card.type_line || '').split('//')[0].toLowerCase();
    const isLand = frontTl.includes('land');
    const isCommander = item.section === 'commander';
    const roles = detectCardRoles(card);
    const nk = normalizeDeckCardKey(card.name);
    const sharedCount = sharedCountMap.get(nk) || 1;

    let tier: UpgradePriorityTier = 'high_impact';
    let tierLabel = 'Passo 2 • Sinergia & Staples';
    let reason = 'Peça importante do plano de jogo do deck';
    let priorityScore = 50;

    if (isCommander) {
      tier = canCraftNow ? 'immediate' : 'high_impact';
      tierLabel = canCraftNow ? 'Passo 1 • Craftar Agora' : 'Passo 1 • Comandante';
      reason = 'Comandante do deck — prioridade máxima para jogar';
      priorityScore = 100;
    } else if (isLand) {
      tier = canCraftNow && (rarity === 'common' || rarity === 'uncommon') ? 'immediate' : 'mana_base';
      tierLabel =
        tier === 'immediate'
          ? 'Passo 1 • Craftar Agora'
          : 'Passo 3 • Refinamento de Base de Mana';
      reason =
        sharedCount > 1
          ? `Terreno dual usado em ${sharedCount} decks seus (melhora consistência das cores)`
          : 'Terreno dual/utilitário (pode usar básico enquanto prioriza as mágicas)';
      priorityScore = 35 + Math.min(20, sharedCount * 5);
    } else if (roles.length > 0) {
      const roleNames = roles.map((r) => r.label).join(' / ');
      priorityScore = 65 + (card.cmc <= 2 ? 12 : 0) + Math.min(20, sharedCount * 5);
      reason =
        sharedCount > 1
          ? `Staple de ${roleNames} compartilhada com ${sharedCount} decks seus`
          : `Eficiência em ${roleNames} (CMC ${card.cmc ?? 0})`;
      if (canCraftNow) {
        tier = 'immediate';
        tierLabel = 'Passo 1 • Craftar Agora (Curinga Disponível)';
        priorityScore += 18;
      }
    } else {
      priorityScore = 72 + (item.count >= 3 ? 10 : 0) + Math.min(15, sharedCount * 4);
      reason =
        item.count >= 3
          ? `Peça central do arquétipo (${item.count}x cópias na lista)`
          : 'Carta de sinergia direta com o comandante/tema';
      if (canCraftNow) {
        tier = 'immediate';
        tierLabel = 'Passo 1 • Craftar Agora (Curinga Disponível)';
        priorityScore += 18;
      }
    }

    steps.push({
      card,
      section: item.section,
      missingCount,
      ownedCount,
      rarity,
      canCraftNow,
      tier,
      tierLabel,
      reason,
      priorityScore,
      sharedAcrossUserDecksCount: sharedCount,
    });
  }

  return steps.sort((a, b) => b.priorityScore - a.priorityScore);
}
