import type { Card, Deck, DeckAnalysisData } from '../types';

const BASIC_LANDS = new Set([
  'Plains', 'Island', 'Swamp', 'Mountain', 'Forest', 'Wastes',
  'Snow-Covered Plains', 'Snow-Covered Island', 'Snow-Covered Swamp',
  'Snow-Covered Mountain', 'Snow-Covered Forest'
]);

export function analyzeDeck(deck: Deck): DeckAnalysisData {
  let totalCards = 0;
  let totalCmc = 0;
  let nonLandCards = 0;
  let landCount = 0;
  let creatureCount = 0;
  let nonCreatureCount = 0;

  const curveMap: Record<number, number> = { 0: 0, 1: 0, 2: 0, 3: 0, 4: 0, 5: 0, 6: 0, 7: 0 };
  const colorPips: Record<string, number> = { W: 0, U: 0, B: 0, R: 0, G: 0, C: 0 };
  const manaSources: Record<string, number> = { W: 0, U: 0, B: 0, R: 0, G: 0, C: 0 };
  const typeCounts: Record<string, number> = {};

  const wildcards = {
    common: 0,
    uncommon: 0,
    rare: 0,
    mythic: 0,
    basicLands: 0,
  };

  const activeCards = deck.cards.filter(c => c.section === 'main' || c.section === 'commander');

  for (const item of activeCards) {
    const card = item.card;
    const count = item.count;
    totalCards += count;

    const isBasic = BASIC_LANDS.has(card.name);
    if (isBasic) {
      wildcards.basicLands += count;
    } else {
      const rarity = card.rarity || 'common';
      if (rarity === 'mythic') wildcards.mythic += count;
      else if (rarity === 'rare') wildcards.rare += count;
      else if (rarity === 'uncommon') wildcards.uncommon += count;
      else wildcards.common += count;
    }

    const typeLine = card.type_line || '';
    const frontTypeLine = typeLine.split('//')[0];
    const isLand = frontTypeLine.includes('Land');

    if (isLand) {
      landCount += count;
    } else {
      nonLandCards += count;
      totalCmc += card.cmc * count;

      const bracket = Math.min(Math.floor(card.cmc), 7);
      curveMap[bracket] = (curveMap[bracket] || 0) + count;
    }

    if (!isLand && frontTypeLine.includes('Creature')) {
      creatureCount += count;
    } else if (!isLand) {
      nonCreatureCount += count;
    }

    let primaryType = 'Other';
    if (isLand) primaryType = 'Land';
    else if (frontTypeLine.includes('Planeswalker')) primaryType = 'Planeswalker';
    else if (frontTypeLine.includes('Creature')) primaryType = 'Creature';
    else if (frontTypeLine.includes('Instant')) primaryType = 'Instant';
    else if (frontTypeLine.includes('Sorcery')) primaryType = 'Sorcery';
    else if (frontTypeLine.includes('Artifact')) primaryType = 'Artifact';
    else if (frontTypeLine.includes('Enchantment')) primaryType = 'Enchantment';
    else if (frontTypeLine.includes('Battle')) primaryType = 'Battle';

    typeCounts[primaryType] = (typeCounts[primaryType] || 0) + count;

    if (card.mana_cost) {
      const pips = card.mana_cost.match(/\{([WUBRGC])\}/g) || [];
      for (const pip of pips) {
        const symbol = pip.replace(/[\{\}]/g, '');
        if (colorPips[symbol] !== undefined) {
          colorPips[symbol] += count;
        }
      }
    }

    if (isLand || typeLine.includes('Artifact') || typeLine.includes('Creature')) {
      const text = (card.oracle_text || '') + (card.type_line || '');
      const colorsProduced = new Set<string>();

      if (/\{T\}: Add \{W\}/i.test(text) || card.name.includes('Plains')) colorsProduced.add('W');
      if (/\{T\}: Add \{U\}/i.test(text) || card.name.includes('Island')) colorsProduced.add('U');
      if (/\{T\}: Add \{B\}/i.test(text) || card.name.includes('Swamp')) colorsProduced.add('B');
      if (/\{T\}: Add \{R\}/i.test(text) || card.name.includes('Mountain')) colorsProduced.add('R');
      if (/\{T\}: Add \{G\}/i.test(text) || card.name.includes('Forest')) colorsProduced.add('G');
      if (/\{T\}: Add \{C\}/i.test(text) || /Add one colorless mana/i.test(text)) colorsProduced.add('C');
      if (/any color/i.test(text) || /mana of any color/i.test(text)) {
        colorsProduced.add('W');
        colorsProduced.add('U');
        colorsProduced.add('B');
        colorsProduced.add('R');
        colorsProduced.add('G');
      }

      for (const col of colorsProduced) {
        manaSources[col] = (manaSources[col] || 0) + count;
      }
    }
  }

  const averageCmc = totalCards > 0 ? Number((totalCmc / totalCards).toFixed(2)) : 0;
  const averageCmcWithoutLands = nonLandCards > 0 ? Number((totalCmc / nonLandCards).toFixed(2)) : 0;

  const manaCurve = Object.entries(curveMap).map(([cmc, count]) => ({
    cmc: Number(cmc),
    count,
  }));

  const typeBreakdown = Object.entries(typeCounts).map(([type, count]) => ({
    type,
    count,
    percentage: totalCards > 0 ? Math.round((count / totalCards) * 100) : 0,
  }));

  return {
    totalCards,
    manaCurve,
    averageCmc,
    averageCmcWithoutLands,
    colorPips,
    manaSources,
    typeBreakdown,
    wildcards,
    landCount,
    creatureCount,
    nonCreatureCount,
  };
}

export function simulateOpeningHand(deck: Deck, isBo1Smoother: boolean = true): {
  hand: Card[];
  lands: number;
  spells: number;
  deckLandRatio: number;
} {
  const pool: Card[] = [];
  deck.cards
    .filter(c => c.section === 'main')
    .forEach(c => {
      for (let i = 0; i < c.count; i++) {
        pool.push(c.card);
      }
    });

  if (pool.length === 0) {
    return { hand: [], lands: 0, spells: 0, deckLandRatio: 0 };
  }

  const totalLandsInDeck = pool.filter(c => c.type_line?.includes('Land')).length;
  const expectedLandRatio = totalLandsInDeck / pool.length;
  const expectedLandsIn7 = expectedLandRatio * 7;

  function drawRandomHand(): Card[] {
    const shuffled = [...pool].sort(() => Math.random() - 0.5);
    return shuffled.slice(0, 7);
  }

  if (!isBo1Smoother) {
    const hand = drawRandomHand();
    const lands = hand.filter(c => c.type_line?.includes('Land')).length;
    return {
      hand,
      lands,
      spells: 7 - lands,
      deckLandRatio: Number(expectedLandRatio.toFixed(3)),
    };
  }

  const candidateA = drawRandomHand();
  const candidateB = drawRandomHand();

  const landsA = candidateA.filter(c => c.type_line?.includes('Land')).length;
  const landsB = candidateB.filter(c => c.type_line?.includes('Land')).length;

  const diffA = Math.abs(landsA - expectedLandsIn7);
  const diffB = Math.abs(landsB - expectedLandsIn7);

  const chosenHand = diffA <= diffB ? candidateA : candidateB;
  const chosenLands = chosenHand.filter(c => c.type_line?.includes('Land')).length;

  return {
    hand: chosenHand,
    lands: chosenLands,
    spells: 7 - chosenLands,
    deckLandRatio: Number(expectedLandRatio.toFixed(3)),
  };
}
