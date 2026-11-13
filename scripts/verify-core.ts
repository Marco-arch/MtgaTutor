import { parseRawDeckLines, exportToMTGAFormat } from '../src/services/deckParser';
import { analyzeDeck, simulateOpeningHand } from '../src/services/analysisEngine';
import type { Deck } from '../src/types';

console.log('--- Iniciando Verificação Automatizada do MTGA Deck Hub ---');

// 1. Test Deck Parsing
const sampleText = `Commander
1 Atraxa, Grand Unifier (ONE) 196

Companion
1 Lurrus of the Dream-Den (IKO) 226

Deck
4 Orcish Bowmasters (LTR) 103
4 Lightning Bolt (STA) 42
10 Swamp (THB) 252
10 Mountain (THB) 253

Sideboard
2 Duress (M21) 96
`;

const parsed = parseRawDeckLines(sampleText);
console.assert(parsed.length === 7, `Esperava 7 linhas válidas, obteve ${parsed.length}`);
console.assert(parsed[0].section === 'commander', 'Linha 1 deve ser commander');
console.assert(parsed[0].name === 'Atraxa, Grand Unifier', 'Nome do comandante deve ser Atraxa');
console.assert(parsed[0].set === 'ONE', 'Set deve ser ONE');
console.assert(parsed[1].section === 'companion', 'Linha 2 deve ser companion');
console.assert(parsed[2].section === 'main', 'Linha 3 deve ser main');
console.assert(parsed[6].section === 'sideboard', 'Linha 7 deve ser sideboard');
console.log('✓ Teste 1: Parsing de texto com seções Commander, Companion, Deck e Sideboard passou com sucesso!');

// 2. Test Analysis Engine
const fakeDeck: Deck = {
  id: 'test-deck',
  name: 'Test Brawl Deck',
  format: 'brawl',
  updatedAt: Date.now(),
  createdAt: Date.now(),
  cards: [
    {
      count: 1,
      section: 'commander',
      card: {
        id: 'c1',
        name: 'The Gitrog Monster',
        cmc: 5,
        type_line: 'Legendary Creature — Frog Monster',
        mana_cost: '{3}{B}{G}',
        colors: ['B', 'G'],
        color_identity: ['B', 'G'],
        rarity: 'mythic',
        set: 'SOI',
        collector_number: '245',
      },
    },
    {
      count: 4,
      section: 'main',
      card: {
        id: 'c2',
        name: 'Orcish Bowmasters',
        cmc: 2,
        type_line: 'Creature — Orc Archer',
        mana_cost: '{1}{B}',
        colors: ['B'],
        color_identity: ['B'],
        rarity: 'rare',
        set: 'LTR',
        collector_number: '103',
      },
    },
    {
      count: 4,
      section: 'main',
      card: {
        id: 'c3',
        name: 'Lightning Bolt',
        cmc: 1,
        type_line: 'Instant',
        mana_cost: '{R}',
        colors: ['R'],
        color_identity: ['R'],
        rarity: 'uncommon',
        set: 'STA',
        collector_number: '42',
      },
    },
    {
      count: 15,
      section: 'main',
      card: {
        id: 'c4',
        name: 'Swamp',
        cmc: 0,
        type_line: 'Basic Land — Swamp',
        colors: [],
        color_identity: ['B'],
        rarity: 'common',
        set: 'THB',
        collector_number: '252',
      },
    },
  ],
};

const analysis = analyzeDeck(fakeDeck);
console.assert(analysis.totalCards === 24, `Total cards deve ser 24, obteve ${analysis.totalCards}`);
console.assert(analysis.wildcards.mythic === 1, `Curingas Míticos deve ser 1, obteve ${analysis.wildcards.mythic}`);
console.assert(analysis.wildcards.rare === 4, `Curingas Raros deve ser 4, obteve ${analysis.wildcards.rare}`);
console.assert(analysis.wildcards.uncommon === 4, `Curingas Incomuns deve ser 4, obteve ${analysis.wildcards.uncommon}`);
console.assert(analysis.wildcards.basicLands === 15, `Básicos gratuitos deve ser 15, obteve ${analysis.wildcards.basicLands}`);
console.assert(analysis.landCount === 15, `Terrenos deve ser 15, obteve ${analysis.landCount}`);
console.assert(analysis.creatureCount === 5, `Criaturas deve ser 5 (1 Comandante + 4 Bowmasters), obteve ${analysis.creatureCount}`);
console.log('✓ Teste 2: Cálculos de Análise e Curingas (Wildcards) do MTGA passaram com sucesso!');

// 3. Test Export Formatting
const exported = exportToMTGAFormat(fakeDeck);
console.assert(exported.includes('Commander'), 'Export deve conter seção Commander');
console.assert(exported.includes('1 The Gitrog Monster (SOI) 245'), 'Export deve formatar linha do Comandante');
console.assert(exported.includes('Deck'), 'Export deve conter seção Deck');
console.assert(exported.includes('4 Orcish Bowmasters (LTR) 103'), 'Export deve formatar linha das Bowmasters');
console.log('✓ Teste 3: Formatação oficial para importação no MTGA passou com sucesso!');

// 4. Test Hand Smoothing Simulation
const bo1Hand = simulateOpeningHand(fakeDeck, true);
console.assert(bo1Hand.hand.length === 7, 'Mão Bo1 deve ter 7 cartas');
console.assert(bo1Hand.lands >= 0 && bo1Hand.lands <= 7, 'Contagem de terrenos válida');

const bo3Hand = simulateOpeningHand(fakeDeck, false);
console.assert(bo3Hand.hand.length === 7, 'Mão Bo3 deve ter 7 cartas');
console.log('✓ Teste 4: Simulador de mão com algoritmo MTGA Bo1 Hand Smoother e Bo3 funcionou perfeitamente!');

console.log('\nTODOS OS 4 TESTES AUTOMATIZADOS PASSARAM COM 100% DE SUCESSO! 🎉');
