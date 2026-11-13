import { parseMtgaLog } from '../src/services/mtgaLogParser';
import { compareDeckWithCollection } from '../src/services/collectionStorage';
import type { Deck, Card, PlayerCollection } from '../src/types';

console.log('=== Testando MTGA Log Parser & Collection Engine ===');

const mockLogSnippet = `
[UnityCrossPlatformData]11/13/2026 18:00:00: Client.Connected
{"screenName":"TutorMaster#99999"}
[UnityCrossPlatformData]11/13/2026 18:01:00: <== PlayerInventory.GetPlayerInventory {"transactionId":"abc-123","payload":{"playerId":"user-1","wcCommon":140,"wcUncommon":75,"wcRare":22,"wcMythic":9,"gold":35000,"gems":2800,"vaultProgress":125.4}}
[UnityCrossPlatformData]11/13/2026 18:02:00: <== PlayerInventory.GetPlayerCardsV3 {"transactionId":"def-456","payload":{"82140":4,"82141":2,"75000":1,"88888":3}}
`;

// 1. Test Log Parsing
const parsed: PlayerCollection = parseMtgaLog(mockLogSnippet);

console.log('Jogador:', parsed.accountName);
console.log('Inventário:', parsed.inventory);
console.log('Total Cartas Únicas:', parsed.totalUniqueCards);
console.log('Total de Cópias:', parsed.totalCards);

if (parsed.accountName !== 'TutorMaster#99999') {
  throw new Error(`Account name mismatch: expected TutorMaster#99999, got ${parsed.accountName}`);
}
if (parsed.inventory.wcRare !== 22 || parsed.inventory.wcMythic !== 9) {
  throw new Error(`Inventory mismatch: expected 22 rare / 9 mythic, got ${parsed.inventory.wcRare}/${parsed.inventory.wcMythic}`);
}
if (parsed.cards[82140] !== 4 || parsed.cards[82141] !== 2) {
  throw new Error(`Card collection mismatch!`);
}

console.log('✓ Teste 1: Parsing de Player.log passou com sucesso!');

// 2. Test Compare Deck with Collection
const cardA: Card = {
  id: 'c1',
  arena_id: 82140,
  name: 'Orcish Bowmasters',
  cmc: 2,
  type_line: 'Creature — Orc Archer',
  colors: ['B'],
  color_identity: ['B'],
  rarity: 'rare',
  set: 'LTR',
  collector_number: '103',
};

const cardB: Card = {
  id: 'c2',
  arena_id: 82141, // User owns 2, deck needs 4
  name: 'Thoughtseize',
  cmc: 1,
  type_line: 'Sorcery',
  colors: ['B'],
  color_identity: ['B'],
  rarity: 'rare',
  set: 'AKR',
  collector_number: '127',
};

const cardC: Card = {
  id: 'c3',
  arena_id: 99999, // User owns 0, deck needs 1 (Mythic)
  name: 'Sheoldred, the Apocalypse',
  cmc: 4,
  type_line: 'Legendary Creature — Phyrexian Praetor',
  colors: ['B'],
  color_identity: ['B'],
  rarity: 'mythic',
  set: 'DMU',
  collector_number: '107',
};

const basicSwamp: Card = {
  id: 'c4',
  name: 'Swamp',
  cmc: 0,
  type_line: 'Basic Land — Swamp',
  colors: [],
  color_identity: ['B'],
  rarity: 'common',
  set: 'DMU',
  collector_number: '279',
};

const testDeck: Deck = {
  id: 'test-deck',
  name: 'Mono Black Test',
  format: 'timeless',
  updatedAt: Date.now(),
  createdAt: Date.now(),
  cards: [
    { count: 4, card: cardA, section: 'main' }, // 4 owned, 0 missing
    { count: 4, card: cardB, section: 'main' }, // 2 owned, 2 missing (rare)
    { count: 1, card: cardC, section: 'main' }, // 0 owned, 1 missing (mythic)
    { count: 20, card: basicSwamp, section: 'main' }, // basic land: 20 owned, 0 missing
  ],
};

const report = compareDeckWithCollection(testDeck, parsed);
console.log('Relatório de Crafting:', report);

if (report.totalDeckCards !== 29) {
  throw new Error(`Total deck cards mismatch: expected 29, got ${report.totalDeckCards}`);
}
// owned: 4 (cardA) + 2 (cardB) + 0 (cardC) + 20 (swamps) = 26
if (report.ownedDeckCards !== 26) {
  throw new Error(`Owned cards mismatch: expected 26, got ${report.ownedDeckCards}`);
}
// missing: 2 rare (cardB) + 1 mythic (cardC) = 3
if (report.missingDeckCards !== 3) {
  throw new Error(`Missing cards mismatch: expected 3, got ${report.missingDeckCards}`);
}
if (report.missingByRarity.rare !== 2 || report.missingByRarity.mythic !== 1) {
  throw new Error(`Missing rarity mismatch!`);
}
// User has 22 rares (needs 2) and 9 mythics (needs 1) => canCraft must be true!
if (!report.canCraft) {
  throw new Error(`canCraft should be true, user has plenty of wildcards!`);
}

console.log('✓ Teste 2: Análise de coleção vs deck e cálculo de crafting passaram com 100% de sucesso!');
