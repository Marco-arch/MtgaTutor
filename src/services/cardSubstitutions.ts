import type { Card, Deck, PlayerCollection } from '../types';
import { getOwnedCount } from './collectionStorage';
import { scryfallFetch } from './scryfallClient';
import { classifyCard, type MechanicId } from './cardMechanics';
import { getTagIndexVersion, tagLookup } from './mechanicTagIndex';

export interface CardSubstitutionSuggestion {
  card: Card;
  ownedCount: number;
  reason: string;
  score: number;
}

export interface DetectedRole {
  id: string;
  label: string;
  scryfallClause: string;
}

/** Funções centrais detectadas pelo classificador de mecânicas (`cardMechanics.ts`). */
const CORE_ROLE_DEFS: { id: string; mechanic: MechanicId; label: string; scryfallClause: string }[] = [
  {
    id: 'board_wipe',
    mechanic: 'board_wipe',
    label: 'Remoção Global (Board Wipe)',
    scryfallClause: 'otag:sweeper',
  },
  {
    id: 'counterspell',
    mechanic: 'counterspell',
    label: 'Anulação (Counterspell)',
    scryfallClause: 'otag:counterspell',
  },
  {
    id: 'removal',
    mechanic: 'removal',
    label: 'Remoção Pontual',
    scryfallClause: '(otag:removal -otag:sweeper)',
  },
  {
    id: 'ramp',
    mechanic: 'ramp',
    label: 'Ramp / Aceleração de Mana',
    scryfallClause: 'otag:ramp',
  },
  {
    id: 'card_draw',
    mechanic: 'card_draw',
    label: 'Compra de Cartas (Card Advantage)',
    scryfallClause: '(otag:draw OR otag:impulse-draw)',
  },
  {
    id: 'tutor',
    mechanic: 'tutor',
    label: 'Tutor',
    scryfallClause: 'otag:tutor',
  },
];

export function detectCardRoles(card: Card): DetectedRole[] {
  const text = (card.oracle_text || '').toLowerCase();
  const type = (card.type_line || '').toLowerCase();
  const roles: DetectedRole[] = [];

  if (type.includes('land')) {
    if (text.includes('search your library') || text.includes('add one mana of any color')) {
      roles.push({
        id: 'land_fixing',
        label: 'Terreno / Correção de Mana',
        scryfallClause: 't:land (o:"any color" OR o:"search your library")',
      });
    } else {
      roles.push({
        id: 'land',
        label: 'Terreno Similar',
        scryfallClause: 't:land -t:basic',
      });
    }
    return roles;
  }

  const mechanicIds = new Set(classifyCard(card, tagLookup, getTagIndexVersion()).map((m) => m.id));
  for (const def of CORE_ROLE_DEFS) {
    if (mechanicIds.has(def.mechanic)) {
      roles.push({ id: def.id, label: def.label, scryfallClause: def.scryfallClause });
    }
  }

  if (text.includes('from your graveyard') || text.includes('graveyard')) {
    roles.push({
      id: 'graveyard',
      label: 'Interação com Cemitério',
      scryfallClause: 'o:"graveyard"',
    });
  }

  if (text.includes('discard') || text.includes('reveals their hand')) {
    roles.push({
      id: 'discard',
      label: 'Descarte / Disrupção',
      scryfallClause: '(o:"discards" OR o:"reveals their hand")',
    });
  }

  if (text.includes('create ') && text.includes('token')) {
    roles.push({
      id: 'tokens',
      label: 'Gerador de Fichas',
      scryfallClause: 'o:"create" o:"token"',
    });
  }

  return roles;
}

function getPrimaryType(typeLine?: string): string | null {
  const tl = (typeLine || '').split('//')[0].toLowerCase();
  if (tl.includes('land')) return 'land';
  if (tl.includes('creature')) return 'creature';
  if (tl.includes('planeswalker')) return 'planeswalker';
  if (tl.includes('instant')) return 'instant';
  if (tl.includes('sorcery')) return 'sorcery';
  if (tl.includes('artifact')) return 'artifact';
  if (tl.includes('enchantment')) return 'enchantment';
  return null;
}

function getDeckColorConstraint(deck: Deck, targetCard: Card): string {
  const colors = new Set<string>();
  if (deck.commander?.color_identity?.length) {
    deck.commander.color_identity.forEach(c => colors.add(c.toLowerCase()));
  } else {
    for (const c of targetCard.color_identity || targetCard.colors || []) {
      colors.add(c.toLowerCase());
    }
  }
  if (colors.size === 0) return 'id:c';
  return `id<=${Array.from(colors).join('')}`;
}

function getFormatConstraint(deck: Deck): string {
  switch (deck.format) {
    case 'brawl':
      return 'f:brawl';
    case 'standard':
      return 'f:standard';
    case 'timeless':
      return 'f:timeless';
    case 'historic':
      return 'f:historic';
    case 'explorer':
      return 'f:pioneer';
    case 'alchemy':
      return 'f:alchemy';
    default:
      return 'game:arena';
  }
}

function mapScryfallCard(raw: any): Card {
  const faceImg = raw.card_faces?.[0]?.image_uris;
  return {
    id: raw.id,
    name: raw.name,
    mana_cost: raw.mana_cost || raw.card_faces?.[0]?.mana_cost || '',
    cmc: raw.cmc ?? 0,
    type_line: raw.type_line || '',
    oracle_text: raw.oracle_text || raw.card_faces?.[0]?.oracle_text || '',
    colors: raw.colors || [],
    color_identity: raw.color_identity || [],
    set: (raw.set || '').toUpperCase(),
    collector_number: raw.collector_number || '',
    rarity: raw.rarity || 'common',
    image_uris: raw.image_uris || faceImg,
  };
}

export async function findSimilarCardSubstitutions(
  targetCard: Card,
  deck: Deck,
  collection: PlayerCollection | null
): Promise<CardSubstitutionSuggestion[]> {
  const roles = detectCardRoles(targetCard);
  const primaryType = getPrimaryType(targetCard.type_line);
  const colorConstraint = getDeckColorConstraint(deck, targetCard);
  const formatConstraint = getFormatConstraint(deck);
  const cmc = Math.round(targetCard.cmc || 0);

  const existingNames = new Set<string>();
  existingNames.add(targetCard.name.toLowerCase());
  if (deck.commander) existingNames.add(deck.commander.name.toLowerCase());
  for (const item of deck.cards) {
    existingNames.add(item.card.name.toLowerCase());
  }

  const queries: string[] = [];

  if (roles.length > 0) {
    const mainRole = roles[0];
    const cmcClause = primaryType === 'land' ? '' : `cmc<=${cmc + 1}`;
    queries.push(
      `game:arena ${formatConstraint} ${colorConstraint} ${mainRole.scryfallClause} ${cmcClause}`.trim()
    );
  }

  if (primaryType) {
    const cmcClause =
      primaryType === 'land'
        ? ''
        : `cmc>=${Math.max(0, cmc - 1)} cmc<=${cmc + 1}`;
    queries.push(
      `game:arena ${formatConstraint} ${colorConstraint} t:${primaryType} ${cmcClause}`.trim()
    );
  }

  const candidateMap = new Map<string, Card>();

  for (const q of queries) {
    if (candidateMap.size >= 30) break;
    try {
      const url = `https://api.scryfall.com/cards/search?q=${encodeURIComponent(q)}&order=edhrec`;
      const res = await scryfallFetch(url);
      if (!res.ok) continue;
      const json = await res.json();
      if (!Array.isArray(json.data)) continue;

      for (const raw of json.data.slice(0, 30)) {
        const nameLower = (raw.name || '').toLowerCase();
        if (!nameLower || existingNames.has(nameLower) || candidateMap.has(nameLower)) {
          continue;
        }
        candidateMap.set(nameLower, mapScryfallCard(raw));
      }
    } catch {
      // try next fallback query
    }
  }

  const suggestions: CardSubstitutionSuggestion[] = [];

  for (const cand of candidateMap.values()) {
    const ownedCount = collection ? getOwnedCount(cand, collection) : 0;
    const candRoles = detectCardRoles(cand);
    const candType = getPrimaryType(cand.type_line);

    let score = 0;
    const reasons: string[] = [];

    if (ownedCount > 0) {
      score += 60;
      reasons.push(`Você já tem ${ownedCount}×`);
    }

    const sharedRole = roles.find(r => candRoles.some(cr => cr.id === r.id));
    if (sharedRole) {
      score += 35;
      reasons.unshift(sharedRole.label);
    } else if (candType && candType === primaryType) {
      score += 20;
      reasons.unshift('Mesmo tipo');
    }

    if (candType && candType === primaryType) {
      score += 10;
    }

    const cmcDiff = Math.abs((cand.cmc || 0) - cmc);
    if (cmcDiff === 0) {
      score += 15;
    } else if (cmcDiff === 1) {
      score += 8;
    }

    if (cand.rarity === 'common' || cand.rarity === 'uncommon') {
      score += 12;
      if (ownedCount === 0) {
        reasons.push(cand.rarity === 'common' ? 'Comum (barata)' : 'Incomum');
      }
    }

    if (reasons.length === 0) {
      reasons.push(`Custo ${cand.cmc}`);
    }

    suggestions.push({
      card: cand,
      ownedCount,
      reason: reasons.slice(0, 2).join(' • '),
      score,
    });
  }

  return suggestions
    .sort((a, b) => b.score - a.score)
    .slice(0, 6);
}
