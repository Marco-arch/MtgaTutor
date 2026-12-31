import type { Card, Deck, PlayerCollection } from '../types';
import { getOwnedCount } from './collectionStorage';
import { getLandProducedColors, isBasicLandCard, isCardLegalForFormat, type LegalCard, type RecommenderFormat } from './deckLegality';
import { getOfflineCardsMatchingFilter } from './offlineDb';

export type ManaColor = 'W' | 'U' | 'B' | 'R' | 'G';

export interface ColorManaReport {
  color: ManaColor;
  sources: number;
  pips: number;
  strictestRequirement: {
    cardName: string;
    cmc: number;
    pipsNeeded: number;
    turnTarget: number;
    probabilityPct: number;
  } | null;
  recommendedSources: number;
  status: 'ok' | 'warn' | 'critical';
}

export interface ManaOptimizationReport {
  totalCards: number;
  totalLands: number;
  tappedLands: number;
  tappedRatioPct: number;
  averageCmc: number;
  recommendedLandRange: [number, number];
  colors: ColorManaReport[];
  alerts: string[];
  ownedLandUpgrades: Card[];
}

function logFactorial(n: number): number {
  let sum = 0;
  for (let i = 2; i <= n; i++) sum += Math.log(i);
  return sum;
}

function comb(n: number, k: number): number {
  if (k < 0 || k > n) return 0;
  if (k === 0 || k === n) return 1;
  return Math.exp(logFactorial(n) - logFactorial(k) - logFactorial(n - k));
}

/**
 * Exact hypergeometric probability P(X >= k) when drawing `n` cards from a deck of `N` with `K` successes.
 */
export function hypergeomAtLeast(N: number, K: number, n: number, k: number): number {
  if (k <= 0) return 1;
  if (K < k || n < k || N <= 0) return 0;
  const maxK = Math.min(K, n);
  const denom = comb(N, n);
  if (denom === 0) return 0;
  let prob = 0;
  for (let i = k; i <= maxK; i++) {
    prob += (comb(K, i) * comb(N - K, n - i)) / denom;
  }
  return Math.min(1, Math.max(0, prob));
}

/**
 * Chance de ter `pips` fontes da cor no turno `turn`, no critério de Frank Karsten: supõe que os
 * terrenos já vieram (ao menos um por turno) e mede só se as CORES estão certas. A falta de
 * terrenos é avaliada à parte, pela quantidade total recomendada.
 */
export function castOnCurveProbability(
  totalCards: number,
  totalLands: number,
  colorSources: number,
  turn: number,
  pips: number
): number {
  if (pips <= 0) return 1;
  const seen = 6 + turn; // no play: 7 da mão + 1 por turno a partir do 2º
  const k = Math.min(Math.floor(colorSources), totalLands);
  const maxLands = Math.min(seen, totalLands);
  const minLands = Math.max(turn, pips);
  const denom = comb(totalCards, seen);
  if (denom === 0 || maxLands < minLands) return 0;
  let enoughLands = 0;
  let castable = 0;
  for (let lands = minLands; lands <= maxLands; lands++) {
    const p = (comb(totalLands, lands) * comb(totalCards - totalLands, seen - lands)) / denom;
    enoughLands += p;
    castable += p * hypergeomAtLeast(totalLands, k, lands, pips);
  }
  return enoughLands > 0 ? Math.min(1, castable / enoughLands) : 0;
}

function isAlwaysOrMostlyTappedLand(card: Card): boolean {
  const txt = `${card.oracle_text || ''} ${(card.card_faces || []).map((f) => f.oracle_text || '').join(' ')}`.toLowerCase();
  if (!txt.includes('enters') || !txt.includes('tapped')) return false;
  // Shock / check / fast / slow lands have "unless" or "you may pay 2 life"
  if (txt.includes('you may pay 2 life') || txt.includes('unless you control')) return false;
  return true;
}

function countPipsInManaCost(manaCost: string): Record<ManaColor, number> {
  const counts: Record<ManaColor, number> = { W: 0, U: 0, B: 0, R: 0, G: 0 };
  const tokens = manaCost.match(/\{([^}]+)\}/g) || [];
  for (const raw of tokens) {
    const sym = raw.replace(/[{}]/g, '').toUpperCase();
    for (const c of ['W', 'U', 'B', 'R', 'G'] as ManaColor[]) {
      if (sym.includes(c)) counts[c] += 1;
    }
  }
  return counts;
}

/**
 * Símbolos que exigem mesmo a cor. Híbrido (W/B) só exige quando o deck faz apenas uma das duas;
 * {2/W} e phyrexiano podem ser pagos de outro jeito.
 */
function countStrictPips(manaCost: string, deckColors: Set<string>): Record<ManaColor, number> {
  const counts: Record<ManaColor, number> = { W: 0, U: 0, B: 0, R: 0, G: 0 };
  for (const raw of manaCost.match(/\{([^}]+)\}/g) || []) {
    const parts = raw.replace(/[{}]/g, '').toUpperCase().split('/');
    if (!parts.every((p) => p in counts)) continue;
    const usable = parts.filter((p) => deckColors.has(p));
    if (parts.length === 1) counts[parts[0] as ManaColor] += 1;
    else if (usable.length === 1) counts[usable[0] as ManaColor] += 1;
  }
  return counts;
}

/** Cores que um terreno fornece ao deck, incluindo os que buscam qualquer terreno básico. */
function landSources(card: Card, deckColors: Set<string>): string[] {
  // Carta ainda sem texto (deck sincronizado, sem rede): a identidade de cor é a melhor pista.
  const produced = getLandProducedColors(card, card.oracle_text ? [] : card.color_identity || []);
  if (produced.length > 0) return produced;
  return /search your library for (a|up to \w+) basic land/i.test(card.oracle_text || '') ? [...deckColors] : [];
}

/**
 * Computes Karsten-style hypergeometric mana base analysis for a deck.
 */
export function analyzeManaBase(deck: Deck): ManaOptimizationReport {
  const active = deck.cards.filter((c) => c.section === 'main');
  const totalCards = active.reduce((s, c) => s + c.count, 0);

  let totalLands = 0;
  let tappedLands = 0;
  let nonLandCount = 0;
  let totalCmc = 0;

  const sources: Record<ManaColor, number> = { W: 0, U: 0, B: 0, R: 0, G: 0 };
  const totalPips: Record<ManaColor, number> = { W: 0, U: 0, B: 0, R: 0, G: 0 };
  const strictest: Record<ManaColor, ColorManaReport['strictestRequirement']> = {
    W: null,
    U: null,
    B: null,
    R: null,
    G: null,
  };

  const deckColors = new Set<string>(
    deck.commander?.color_identity?.length
      ? deck.commander.color_identity.map((c) => c.toUpperCase())
      : active.flatMap((e) => (e.card.color_identity || []).map((c) => c.toUpperCase()))
  );

  for (const entry of active) {
    const card = entry.card;
    const frontType = (card.type_line || '').split('//')[0].toLowerCase();
    const isLand = frontType.includes('land');

    if (isLand) {
      totalLands += entry.count;
      if (isAlwaysOrMostlyTappedLand(card)) {
        tappedLands += entry.count;
      }
      for (const col of landSources(card, deckColors)) {
        if (col in sources) {
          sources[col as ManaColor] += entry.count;
        }
      }
    } else {
      nonLandCount += entry.count;
      totalCmc += (card.cmc || 0) * entry.count;

      // Mana dorks / cheap mana rocks count as 0.5 virtual source for early fixing
      const oracle = (card.oracle_text || '').toLowerCase();
      if ((card.cmc || 0) <= 2 && (oracle.includes('add {') || oracle.includes('mana of any color'))) {
        for (const col of ['W', 'U', 'B', 'R', 'G'] as ManaColor[]) {
          if (oracle.includes(`{${col.toLowerCase()}}`) || oracle.includes('any color')) {
            sources[col] += entry.count * 0.5;
          }
        }
      }

      const pips = countPipsInManaCost((card.mana_cost || '').split('//')[0]);
      for (const col of ['W', 'U', 'B', 'R', 'G'] as ManaColor[]) {
        totalPips[col] += pips[col] * entry.count;
      }
    }
  }

  // Só depois de somar todas as fontes: qual carta de cada cor é a mais difícil de conjurar na curva.
  for (const entry of active) {
    const card = entry.card;
    const frontType = (card.type_line || '').split('//')[0].toLowerCase();
    if (frontType.includes('land')) continue;
    const pips = countStrictPips((card.mana_cost || '').split('//')[0], deckColors);
    // Custo com X: conta X = 1, ninguém conjura com X = 0 na curva.
    const xCount = (card.mana_cost || '').split('//')[0].match(/\{X\}/gi)?.length || 0;
    const turnTarget = Math.max(1, Math.min(6, Math.round(card.cmc || 1) + xCount));
    for (const col of ['W', 'U', 'B', 'R', 'G'] as ManaColor[]) {
      const needed = pips[col];
      if (needed <= 0) continue;
      const probPct = Math.round(
        castOnCurveProbability(totalCards, totalLands, sources[col], turnTarget, needed) * 100
      );
      const cur = strictest[col];
      if (!cur || probPct < cur.probabilityPct) {
        strictest[col] = {
          cardName: card.name,
          cmc: card.cmc || turnTarget,
          pipsNeeded: needed,
          turnTarget,
          probabilityPct: probPct,
        };
      }
    }
  }

  const colors: ColorManaReport[] = (['W', 'U', 'B', 'R', 'G'] as ManaColor[])
    .filter((col) => totalPips[col] > 0)
    .map((col) => {
      const req = strictest[col];
      let recSources = Math.ceil(totalLands * 0.45);
      if (req) {
        // Estimate sources needed for ~90% on-curve probability
        let testK = 1;
        while (
          testK < totalLands &&
          castOnCurveProbability(totalCards, totalLands, testK, req.turnTarget, req.pipsNeeded) < 0.9
        ) {
          testK++;
        }
        recSources = testK;
      }
      const roundedSources = Math.round(sources[col] * 10) / 10;
      const prob = req?.probabilityPct ?? 100;
      const status: ColorManaReport['status'] =
        prob >= 85 ? 'ok' : prob >= 70 ? 'warn' : 'critical';

      return {
        color: col,
        sources: roundedSources,
        pips: totalPips[col],
        strictestRequirement: req,
        recommendedSources: recSources,
        status,
      };
    });

  const avgCmc = nonLandCount > 0 ? Number((totalCmc / nonLandCount).toFixed(2)) : 0;
  const isBrawl100 = totalCards >= 90;
  const recommendedLandRange: [number, number] = isBrawl100
    ? avgCmc <= 2.6
      ? [36, 38]
      : avgCmc <= 3.3
      ? [38, 40]
      : [40, 42]
    : avgCmc <= 2.1
    ? [20, 22]
    : avgCmc <= 2.8
    ? [23, 25]
    : [25, 27];

  const tappedRatioPct = totalLands > 0 ? Math.round((tappedLands / totalLands) * 100) : 0;
  const alerts: string[] = [];

  if (totalLands < recommendedLandRange[0]) {
    alerts.push(
      `Deck com ${totalLands} terrenos (recomendado ${recommendedLandRange[0]}–${recommendedLandRange[1]} para CMC médio ${avgCmc}). Risco de travar mana.`
    );
  } else if (totalLands > recommendedLandRange[1]) {
    alerts.push(
      `Deck com ${totalLands} terrenos (acima de ${recommendedLandRange[1]} para CMC médio ${avgCmc}). Pode sofrer com flood.`
    );
  }

  if (tappedRatioPct >= 35 && avgCmc <= 3.1) {
    alerts.push(
      `${tappedLands} de ${totalLands} terrenos (${tappedRatioPct}%) entram virados — pode atrasar sua curva em 1 turno.`
    );
  }

  for (const c of colors) {
    if (c.status === 'critical' && c.strictestRequirement) {
      alerts.push(
        `Cor ${c.color}: ${c.sources} fontes dão apenas ${c.strictestRequirement.probabilityPct}% de chance para ${c.strictestRequirement.cardName} no Turno ${c.strictestRequirement.turnTarget} (ideal: ~${c.recommendedSources} fontes).`
      );
    }
  }

  return {
    totalCards,
    totalLands,
    tappedLands,
    tappedRatioPct,
    averageCmc: avgCmc,
    recommendedLandRange,
    colors,
    alerts,
    ownedLandUpgrades: [],
  };
}

/**
 * Finds owned dual/tri-lands from offlineDb that fix deficient colors and aren't yet in the deck.
 */
export async function findOwnedManaUpgrades(
  deck: Deck,
  collection: PlayerCollection | null,
  deficientColors: ManaColor[],
  arenaOnly = true
): Promise<Card[]> {
  if (!collection || deficientColors.length === 0) return [];
  const existingNames = new Set(deck.cards.map((c) => c.card.name.toLowerCase()));
  const fmt = (deck.format || 'brawl') as RecommenderFormat;
  const cmdColors = (
    deck.commander?.color_identity ||
    Array.from(new Set(deck.cards.flatMap((c) => c.card.color_identity || [])))
  ).map((c) => c.toUpperCase());

  const candidates = await getOfflineCardsMatchingFilter((c) => {
    const tl = (c.type_line || '').toLowerCase();
    if (!tl.includes('land') || isBasicLandCard(c)) return false;
    if (existingNames.has(c.name.toLowerCase())) return false;
    if (!isCardLegalForFormat(c as LegalCard, fmt, arenaOnly, cmdColors)) return false;
    if (getOwnedCount(c, collection) <= 0) return false;
    const produced = getLandProducedColors(c);
    return deficientColors.some((dc) => produced.includes(dc)) && produced.length >= 2;
  }, 16).catch(() => []);

  return candidates.slice(0, 6);
}
