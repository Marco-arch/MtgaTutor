import type { Card, Deck, DeckCard } from '../types';
import { analyzeDeck } from './analysisEngine';
import { detectCardRoles } from './cardSubstitutions';
import {
  getFormatDeckSpec,
  getMaxAllowedCopies,
  isBasicLandCard,
  isCardLegalForFormat,
  normalizeDeckCardKey,
  type LegalCard,
  type PlayStyle,
  type RecommenderFormat,
} from './deckLegality';

export interface DeckValidationIssue {
  severity: 'error' | 'warn';
  message: string;
}

export interface DeckHealthSummary {
  totalCards: number;
  mainCount: number;
  commanderCount: number;
  lands: number;
  nonLands: number;
  creatures: number;
  ramp: number;
  draw: number;
  removal: number;
  wipes: number;
  counters: number;
  avgCmc: number;
  archetypeLabel: string;
  playStyle: Exclude<PlayStyle, 'all'>;
  manaBalanceOk: boolean;
  cohesionScore: number;
  isValid: boolean;
  issues: DeckValidationIssue[];
}

export const BASIC_LAND_BY_COLOR: Record<string, { name: string; type: string }> = {
  W: { name: 'Plains', type: 'Basic Land — Plains' },
  U: { name: 'Island', type: 'Basic Land — Island' },
  B: { name: 'Swamp', type: 'Basic Land — Swamp' },
  R: { name: 'Mountain', type: 'Basic Land — Mountain' },
  G: { name: 'Forest', type: 'Basic Land — Forest' },
  C: { name: 'Wastes', type: 'Basic Land' },
};

export function createBasicLandCard(color: string): Card {
  const c = BASIC_LAND_BY_COLOR[color] ? color : 'C';
  const def = BASIC_LAND_BY_COLOR[c];
  return {
    id: `basic-${def.name.toLowerCase()}`,
    name: def.name,
    mana_cost: '',
    cmc: 0,
    type_line: def.type,
    oracle_text: c === 'C' ? '{T}: Add {C}.' : `{T}: Add {${c}}.`,
    colors: [],
    color_identity: c === 'C' ? [] : [c],
    rarity: 'common',
    set: 'FDN',
    collector_number: '',
  };
}

/**
 * Classifies deck archetype & play style from both commander identity and real mainboard composition.
 */
export function inferDeckArchetype(deck: Deck, avgCmc: number, creatures: number, instantsSorceries: number, wipes: number, counters: number): {
  label: string;
  playStyle: Exclude<PlayStyle, 'all'>;
} {
  const cmdText = `${deck.commander?.name || ''} ${deck.commander?.type_line || ''} ${deck.commander?.oracle_text || ''}`.toLowerCase();
  const mainCards = deck.cards.filter((c) => c.section === 'main');
  const combinedText = `${cmdText} ${mainCards.slice(0, 25).map((c) => c.card.oracle_text || '').join(' ')}`.toLowerCase();

  let playStyle: Exclude<PlayStyle, 'all'> = 'midrange';
  if (avgCmc <= 2.35 && creatures >= (mainCards.reduce((s, c) => s + c.count, 0) > 70 ? 22 : 16)) {
    playStyle = 'aggro';
  } else if (counters >= 4 || wipes >= 2 || (instantsSorceries > creatures && avgCmc >= 2.3)) {
    playStyle = 'control';
  } else if (/\b(show and tell|omniscience|infinite|untap.*mana|storm|thassa's oracle|doomsday|splice|combo)\b/i.test(combinedText)) {
    playStyle = 'combo';
  }

  if (cmdText) {
    if (cmdText.includes('planeswalker') && cmdText.includes('loyalty')) return { label: 'Superfriends', playStyle };
    if (/\b(exile.*return|flicker|blink)\b/.test(cmdText)) return { label: 'Flicker / Blink', playStyle };
    if (/\blandfall\b/.test(cmdText) || (cmdText.includes('search your library') && cmdText.includes('land'))) {
      return { label: 'Ramp / Landfall', playStyle };
    }
    if (/\b(sacrifice|dies)\b/.test(cmdText)) return { label: 'Aristocratas', playStyle };
    if (cmdText.includes('gain') && cmdText.includes('life')) return { label: 'Lifegain', playStyle };
    if (/\b(equipment|equipped|aura)\b/.test(cmdText)) return { label: 'Voltron / Equipamentos', playStyle };
    if (cmdText.includes('enchantment') || cmdText.includes('constellation')) return { label: 'Encantamentos', playStyle };
    if (cmdText.includes('artifact')) return { label: 'Artefatos', playStyle };
    if (cmdText.includes('mill') || cmdText.includes('into their graveyard')) return { label: 'Mill', playStyle };
    if (/\b(token|create a)\b/.test(cmdText)) return { label: 'Tokens / Fichas', playStyle };
    if (cmdText.includes('instant') || cmdText.includes('sorcery') || cmdText.includes('noncreature')) {
      return { label: 'Spellslinger', playStyle };
    }
    if (cmdText.includes('graveyard')) return { label: 'Cemitério / Reanimator', playStyle };
    if (/\b(creature type|other .* get \+)\b/.test(cmdText)) return { label: 'Tribal / Kindred', playStyle };
  }

  if (playStyle === 'aggro') return { label: 'Aggro', playStyle: 'aggro' };
  if (playStyle === 'control') return { label: 'Control', playStyle: 'control' };
  if (playStyle === 'combo') return { label: 'Combo / Sinergia', playStyle: 'combo' };
  return { label: 'Midrange', playStyle: 'midrange' };
}

/**
 * Validates deck legality, copy caps, color identity, land ratio, role coverage, and mana balance.
 */
export function validateDeckHealth(
  deck: Deck,
  format: RecommenderFormat,
  arenaOnly: boolean
): DeckHealthSummary {
  const spec = getFormatDeckSpec(format);
  const analysis = analyzeDeck(deck);
  const issues: DeckValidationIssue[] = [];

  const commanders = deck.cards.filter((c) => c.section === 'commander');
  const mainCards = deck.cards.filter((c) => c.section === 'main');
  const commanderCount = commanders.reduce((s, c) => s + c.count, 0);
  const mainCount = mainCards.reduce((s, c) => s + c.count, 0);
  const totalCards = commanderCount + mainCount;

  if (spec.hasCommander && commanderCount === 0) {
    issues.push({ severity: 'error', message: 'Deck sem comandante definido.' });
  }

  const expectedTotal = spec.totalCards;
  // Standard Brawl on Moxfield may still occasionally hold 100-card or 60-card historical lists, allow strict target for standard check
  if (spec.hasCommander) {
    if (Math.abs(totalCards - expectedTotal) > 1) {
      issues.push({
        severity: 'error',
        message: `Contagem inválida: ${totalCards} cartas (esperado ${expectedTotal}).`,
      });
    }
  } else if (mainCount < 60) {
    issues.push({
      severity: 'error',
      message: `Contagem insuficiente: ${mainCount} cartas (mínimo 60).`,
    });
  } else if (mainCount > 66) {
    issues.push({
      severity: 'warn',
      message: `Deck inchado (${mainCount} cartas; ideal 60).`,
    });
  }

  const commanderIdentity = deck.commander?.color_identity;
  const countsByName = new Map<string, { card: Card; total: number }>();

  let ramp = 0;
  let draw = 0;
  let removal = 0;
  let wipes = 0;
  let counters = 0;
  let instantsSorceries = 0;
  let illegalCount = 0;
  let offColorCount = 0;

  for (const item of [...commanders, ...mainCards]) {
    const key = normalizeDeckCardKey(item.card.name);
    const prev = countsByName.get(key);
    countsByName.set(key, {
      card: item.card,
      total: (prev?.total || 0) + item.count,
    });

    if (!isCardLegalForFormat(item.card as LegalCard, format, arenaOnly, commanderIdentity)) {
      if (
        spec.hasCommander &&
        commanderIdentity &&
        !(item.card.color_identity || []).every((c) =>
          commanderIdentity.map((x) => x.toUpperCase()).includes(c.toUpperCase())
        )
      ) {
        offColorCount++;
      } else {
        illegalCount++;
      }
    }

    if (item.section === 'main' && !(item.card.type_line || '').toLowerCase().includes('land')) {
      const tl = (item.card.type_line || '').toLowerCase();
      if (tl.includes('instant') || tl.includes('sorcery')) {
        instantsSorceries += item.count;
      }
      const roles = detectCardRoles(item.card);
      const roleIds = new Set(roles.map((r) => r.id));
      if (roleIds.has('ramp')) ramp += item.count;
      if (roleIds.has('card_draw')) draw += item.count;
      if (roleIds.has('removal')) removal += item.count;
      if (roleIds.has('board_wipe')) wipes += item.count;
      if (roleIds.has('counterspell')) counters += item.count;
    }
  }

  for (const { card, total } of countsByName.values()) {
    const allowed = getMaxAllowedCopies(card, format);
    if (total > allowed) {
      issues.push({
        severity: 'error',
        message: `${card.name}: ${total} cópias (máximo ${allowed} neste formato).`,
      });
    }
  }

  if (offColorCount > 0) {
    issues.push({
      severity: 'error',
      message: `${offColorCount} carta(s) fora da identidade de cor do comandante.`,
    });
  }
  if (illegalCount > 0) {
    issues.push({
      severity: 'error',
      message: `${illegalCount} carta(s) banida(s) ou indisponível(is) no formato.`,
    });
  }

  // Land ratio sanity check
  const minLands = spec.totalCards === 100 ? 33 : 18;
  const maxLands = spec.totalCards === 100 ? 43 : 29;
  if (analysis.landCount < minLands || analysis.landCount > maxLands) {
    issues.push({
      severity: 'warn',
      message: `Proporção de terrenos atípica (${analysis.landCount} de ${totalCards}).`,
    });
  }

  // Check colored mana sources vs colored pips
  let manaBalanceOk = true;
  for (const color of ['W', 'U', 'B', 'R', 'G']) {
    const pips = analysis.colorPips[color] || 0;
    const sources = analysis.manaSources[color] || 0;
    if (pips >= 6 && sources < 4) {
      manaBalanceOk = false;
      issues.push({
        severity: 'warn',
        message: `Poucas fontes de mana ${color} (${sources} fontes para ${pips} símbolos).`,
      });
    }
  }

  const { label: archetypeLabel, playStyle } = inferDeckArchetype(
    deck,
    analysis.averageCmcWithoutLands,
    analysis.creatureCount,
    instantsSorceries,
    wipes,
    counters
  );

  // Structural cohesion score (0..100)
  const scale = spec.totalCards === 100 ? 1 : 0.6;
  const idealLands = Math.round((playStyle === 'aggro' ? 35 : playStyle === 'control' ? 39 : 37) * scale);
  const landDelta = Math.abs(analysis.landCount - idealLands);
  const landPts = Math.max(0, 28 - landDelta * 3.5);
  const rampPts = Math.min(18, Math.round((ramp / Math.max(1, 7 * scale)) * 18));
  const drawPts = Math.min(18, Math.round((draw / Math.max(1, 7 * scale)) * 18));
  const interPts = Math.min(20, Math.round(((removal + counters + wipes) / Math.max(1, 9 * scale)) * 20));
  const manaPts = manaBalanceOk ? 16 : 6;
  const penalty = issues.filter((i) => i.severity === 'error').length * 25;

  const cohesionScore = Math.max(5, Math.min(100, Math.round(landPts + rampPts + drawPts + interPts + manaPts - penalty)));
  const isValid = issues.every((i) => i.severity !== 'error');

  return {
    totalCards,
    mainCount,
    commanderCount,
    lands: analysis.landCount,
    nonLands: totalCards - analysis.landCount - commanderCount,
    creatures: analysis.creatureCount,
    ramp,
    draw,
    removal,
    wipes,
    counters,
    avgCmc: analysis.averageCmcWithoutLands,
    archetypeLabel,
    playStyle,
    manaBalanceOk,
    cohesionScore,
    isValid,
    issues,
  };
}

/**
 * Rebalances basic lands in a DeckCard[] list to match the actual colored pip demand
 * of its non-land spells minus colored sources already covered by non-basic lands.
 */
export function distributeBasicLandsByPips(
  nonBasicAndSpells: DeckCard[],
  basicLandSlotsNeeded: number,
  colorIdentity: string[]
): DeckCard[] {
  if (basicLandSlotsNeeded <= 0) return [];

  const activeColors = colorIdentity
    .map((c) => c.toUpperCase())
    .filter((c) => ['W', 'U', 'B', 'R', 'G'].includes(c));

  if (activeColors.length === 0) {
    return [{ count: basicLandSlotsNeeded, section: 'main', card: createBasicLandCard('C') }];
  }

  const tempDeck: Deck = {
    id: 'tmp-pips',
    name: 'tmp',
    format: 'brawl',
    cards: nonBasicAndSpells.filter((c) => !isBasicLandCard(c.card)),
    createdAt: 0,
    updatedAt: 0,
  };
  const analysis = analyzeDeck(tempDeck);

  // Weight each active color by spell pips, gently discounting colors already covered by non-basics
  const weights: Record<string, number> = {};
  let totalWeight = 0;
  for (const col of activeColors) {
    const pips = Math.max(1, analysis.colorPips[col] || 0);
    const nonBasicSources = analysis.manaSources[col] || 0;
    const w = Math.max(0.5, pips - nonBasicSources * 0.35);
    weights[col] = w;
    totalWeight += w;
  }

  const allocation: Record<string, number> = {};
  let assigned = 0;
  for (const col of activeColors) {
    const qty = Math.floor((weights[col] / Math.max(0.1, totalWeight)) * basicLandSlotsNeeded);
    allocation[col] = qty;
    assigned += qty;
  }

  // Distribute remainder to colors with highest fractional deficit
  const sortedRemain = [...activeColors].sort(
    (a, b) =>
      (weights[b] / totalWeight) * basicLandSlotsNeeded -
      allocation[b] -
      ((weights[a] / totalWeight) * basicLandSlotsNeeded - allocation[a])
  );
  let idx = 0;
  while (assigned < basicLandSlotsNeeded) {
    const col = sortedRemain[idx % sortedRemain.length];
    allocation[col] = (allocation[col] || 0) + 1;
    assigned++;
    idx++;
  }

  const out: DeckCard[] = [];
  for (const col of activeColors) {
    const qty = allocation[col] || 0;
    if (qty > 0) {
      out.push({ count: qty, section: 'main', card: createBasicLandCard(col) });
    }
  }
  return out;
}
