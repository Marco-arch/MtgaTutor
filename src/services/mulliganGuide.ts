import type { Deck } from '../types';
import { simulateOpeningHand } from './analysisEngine';
import { detectCardRoles } from './cardSubstitutions';

export interface MulliganSimulationStats {
  bo1PlayablePct: number;
  bo1ScrewPct: number;
  bo1FloodPct: number;
  bo1Turn2PlayPct: number;
  bo3PlayablePct: number;
  bo3ScrewPct: number;
  bo3FloodPct: number;
  keepChecklist: string[];
  mulliganRules: string[];
}

function isEarlyPlay(cmc: number, typeLine: string): boolean {
  if (typeLine.toLowerCase().includes('land')) return false;
  return cmc <= 2;
}

function runBatch(deck: Deck, isBo1: boolean, iterations: number) {
  let playable = 0;
  let screw = 0;
  let flood = 0;
  let turn2Play = 0;

  for (let i = 0; i < iterations; i++) {
    const res = simulateOpeningHand(deck, isBo1);
    const lands = res.lands;
    const hasEarly = res.hand.some((c) => isEarlyPlay(c.cmc || 0, c.type_line || ''));
    const hasTurn3 = res.hand.some(
      (c) => !(c.type_line || '').toLowerCase().includes('land') && (c.cmc || 0) <= 3
    );

    if (lands <= 1) screw++;
    else if (lands >= 6) flood++;
    else if (lands >= 2 && lands <= 5 && hasTurn3) playable++;

    if (lands >= 2 && hasEarly) turn2Play++;
  }

  return {
    playablePct: Math.round((playable / iterations) * 100),
    screwPct: Math.round((screw / iterations) * 100),
    floodPct: Math.round((flood / iterations) * 100),
    turn2PlayPct: Math.round((turn2Play / iterations) * 100),
  };
}

/**
 * Runs a fast Monte Carlo opening hand simulation (Bo1 vs Bo3) and produces a deck-specific Keep/Mulligan guide.
 */
export function runMulliganAnalysis(deck: Deck, iterations = 350): MulliganSimulationStats {
  const bo1 = runBatch(deck, true, iterations);
  const bo3 = runBatch(deck, false, iterations);

  const main = deck.cards.filter((c) => c.section === 'main');
  let lowDrops = 0;
  let rampCount = 0;
  let interactionCount = 0;

  for (const item of main) {
    const tl = (item.card.type_line || '').toLowerCase();
    if (tl.includes('land')) continue;
    if ((item.card.cmc || 0) <= 2) lowDrops += item.count;
    const roleIds = detectCardRoles(item.card).map((r) => r.id);
    if (roleIds.includes('ramp')) rampCount += item.count;
    if (roleIds.includes('removal') || roleIds.includes('counterspell')) {
      interactionCount += item.count;
    }
  }

  const keepChecklist: string[] = [
    '2 a 4 terrenos com as cores principais do deck.',
    lowDrops >= 10
      ? 'Pelo menos 1 jogada de Turno 1 ou Turno 2 para pressionar cedo.'
      : 'Pelo menos 1 jogada até o Turno 3 para não perder tempo de mesa.',
  ];

  if (rampCount >= 6) {
    keepChecklist.push('Mão com 2 terrenos + 1 peça de Ramp (acelera o comandante/curva).');
  }
  if (interactionCount >= 6) {
    keepChecklist.push('1 remoção barata ou anulação se estiver na desvantagem (On the Draw).');
  }

  const mulliganRules: string[] = [
    '0–1 terreno (mesmo com mágicas baratas, o risco de travar é alto).',
    '5+ terrenos sem fonte de compra de cartas ou comandante barato.',
    'Terrenos que não produzem nenhuma das cores das cartas na mão.',
  ];

  if (deck.commander && (deck.commander.cmc || 0) >= 5 && rampCount > 0) {
    mulliganRules.push(
      `Sem ramp nem ação nos turnos 1–3 (seu comandante ${deck.commander.name} custa ${deck.commander.cmc}).`
    );
  }

  return {
    bo1PlayablePct: bo1.playablePct,
    bo1ScrewPct: bo1.screwPct,
    bo1FloodPct: bo1.floodPct,
    bo1Turn2PlayPct: bo1.turn2PlayPct,
    bo3PlayablePct: bo3.playablePct,
    bo3ScrewPct: bo3.screwPct,
    bo3FloodPct: bo3.floodPct,
    keepChecklist,
    mulliganRules,
  };
}
