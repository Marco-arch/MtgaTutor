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

  for (const entry of active) {
    const card = entry.card;
    const frontType = (card.type_line || '').split('//')[0].toLowerCase();
    const isLand = frontType.includes('land');

    if (isLand) {
      totalLands += entry.count;
      if (isAlwaysOrMostlyTappedLand(card)) {
        tappedLands += entry.count;
      }
      const produced = getLandProducedColors(card);
      for (const col of produced) {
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
      const turnTarget = Math.max(1, Math.min(6, Math.round(card.cmc || 1)));
      const cardsSeen = 6 + turnTarget; // On the play

      for (const col of ['W', 'U', 'B', 'R', 'G'] as ManaColor[]) {
        const needed = pips[col];
        if (needed <= 0) continue;
        totalPips[col] += needed * entry.count;
        const prob = hypergeomAtLeast(totalCards, Math.floor(sources[col]), cardsSeen, needed);
        const cur = strictest[col];
        // Pick the card with the lowest hit probability (hardest to cast on curve)
        if (!cur || prob * 100 < cur.probabilityPct) {
          strictest[col] = {
            cardName: card.name,
            cmc: card.cmc || turnTarget,
            pipsNeeded: needed,
            turnTarget,
            probabilityPct: Math.round(prob * 100),
          };
        }
      }
    }
  }

  // Recompute strictest probabilities after all sources are summed!
  for (const entry of active) {
    const card = entry.card;
    const frontType = (card.type_line || '').split('//')[0].toLowerCase();
    if (frontType.includes('land')) continue;
    const pips = countPipsInManaCost((card.mana_cost || '').split('//')[0]);
    const turnTarget = Math.max(1, Math.min(6, Math.round(card.cmc || 1)));
    const cardsSeen = 6 + turnTarget;
    for (const col of ['W', 'U', 'B', 'R', 'G'] as ManaColor[]) {
      const needed = pips[col];
      if (needed <= 0) continue;
      const probPct = Math.round(
        hypergeomAtLeast(totalCards, Math.floor(sources[col]), cardsSeen, needed) * 100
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
    .filter((col) => totalPips[col] > 0 || sources[col] >= 1)
    .map((col) => {
      const req = strictest[col];
      let recSources = Math.ceil(totalLands * 0.45);
      if (req) {
        // Estimate sources needed for ~90% on-curve probability
        let testK = 1;
        while (
          testK < totalCards &&
          hypergeomAtLeast(totalCards, testK, 6 + req.turnTarget, req.pipsNeeded) < 0.9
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
