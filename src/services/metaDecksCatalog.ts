import type { Deck, Card } from '../types';

function createCard(
  id: string,
  name: string,
  mana_cost: string,
  cmc: number,
  type_line: string,
  colors: string[],
  color_identity: string[],
  rarity: 'common' | 'uncommon' | 'rare' | 'mythic',
  set: string,
  collector_number: string,
  _ignored_url?: string,
  power?: string,
  toughness?: string
): Card {
  const encoded = encodeURIComponent(name);
  return {
    id,
    name,
    mana_cost,
    cmc,
    type_line,
    colors,
    color_identity,
    rarity,
    set,
    collector_number,
    image_uris: {
      small: `https://api.scryfall.com/cards/named?exact=${encoded}&format=image&version=small`,
      normal: `https://api.scryfall.com/cards/named?exact=${encoded}&format=image&version=normal`,
      large: `https://api.scryfall.com/cards/named?exact=${encoded}&format=image&version=large`,
      art_crop: `https://api.scryfall.com/cards/named?exact=${encoded}&format=image&version=art_crop`,
    },
    power,
    toughness,
  };
}

// 1. NADU, WINGED WISDOM (Simic cBrawl Tier 0/1)
const naduCommander = createCard(
  'nadu-winged-wisdom',
  'Nadu, Winged Wisdom',
  '{1}{G}{U}',
  3,
  'Legendary Creature — Bird Shaman',
  ['G', 'U'],
  ['G', 'U'],
  'rare',
  'MH3',
  '193',
  'https://cards.scryfall.io/normal/front/6/8/68200632-6a75-4c07-9e90-c089e90473a2.jpg',
  '3',
  '4'
);

const naduDeck: Deck = {
  id: 'meta-brawl-nadu',
  name: 'Nadu, Winged Wisdom - cBrawl Tier 1',
  format: 'brawl',
  commander: naduCommander,
  description: 'O deck mais dominante do Brawl Competitivo no MTG Arena. Mecânica de ramp e compras explosivas com Shuko, greaves e mágicas de alvo zero.',
  tags: ['cBrawl', 'Tier 1', 'Combo', 'Simic'],
  createdAt: Date.now() - 86400000,
  updatedAt: Date.now() - 3600000,
  cards: [
    { count: 1, section: 'commander', card: naduCommander },
    {
      count: 1,
      section: 'main',
      card: createCard('shuko', 'Shuko', '{1}', 1, 'Artifact — Equipment', [], [], 'uncommon', 'BOK', '159', 'https://cards.scryfall.io/normal/front/a/4/a47456b8-cef8-4520-9a95-75808b344016.jpg'),
    },
    {
      count: 1,
      section: 'main',
      card: createCard('lightning-greaves', 'Lightning Greaves', '{2}', 2, 'Artifact — Equipment', [], [], 'uncommon', 'MRD', '199', 'https://cards.scryfall.io/normal/front/d/a/da980a3f-677a-4ec6-91e7-2b7e51c890f6.jpg'),
    },
    {
      count: 1,
      section: 'main',
      card: createCard('sylvan-safekeeper', 'Sylvan Safekeeper', '{G}', 1, 'Creature — Human Wizard', ['G'], ['G'], 'rare', 'JUD', '133', 'https://cards.scryfall.io/normal/front/8/3/83de7b7d-3047-49f9-aa2f-3c6bc4770d19.jpg'),
    },
    {
      count: 1,
      section: 'main',
      card: createCard('scute-swarm', 'Scute Swarm', '{2}{G}', 3, 'Creature — Insect', ['G'], ['G'], 'rare', 'ZNR', '203', 'https://cards.scryfall.io/normal/front/a/c/acd42ebf-6dee-44cc-a023-a7f9b67cfa2f.jpg'),
    },
    {
      count: 1,
      section: 'main',
      card: createCard('mox-amber', 'Mox Amber', '{0}', 0, 'Legendary Artifact', [], [], 'mythic', 'BRR', '35', 'https://cards.scryfall.io/normal/front/6/6/66024e69-ad60-4c9a-a0ca-da138d33ad80.jpg'),
    },
    {
      count: 1,
      section: 'main',
      card: createCard('delighted-halfling', 'Delighted Halfling', '{G}', 1, 'Creature — Halfling Citizen', ['G'], ['G'], 'rare', 'LTR', '158', 'https://cards.scryfall.io/normal/front/7/1/71384418-173a-4f77-adab-56e52fa23692.jpg'),
    },
    {
      count: 1,
      section: 'main',
      card: createCard('counterspell', 'Counterspell', '{U}{U}', 2, 'Instant', ['U'], ['U'], 'uncommon', 'STA', '15', 'https://cards.scryfall.io/normal/front/1/9/1920dae4-fb92-4f19-ae4b-eb3276b8dac7.jpg'),
    },
    {
      count: 1,
      section: 'main',
      card: createCard('mana-drain', 'Mana Drain', '{U}{U}', 2, 'Instant', ['U'], ['U'], 'mythic', 'OTP', '11', 'https://cards.scryfall.io/normal/front/a/1/a1d56358-1543-4e4b-97ad-85cf83d219bb.jpg'),
    },
    {
      count: 1,
      section: 'main',
      card: createCard('wash-away', 'Wash Away', '{U}', 1, 'Instant', ['U'], ['U'], 'uncommon', 'VOW', '87', 'https://cards.scryfall.io/normal/front/4/3/43411ade-be80-4535-8baa-7055e78496df.jpg'),
    },
    {
      count: 1,
      section: 'main',
      card: createCard('breeding-pool', 'Breeding Pool', '', 0, 'Land — Forest Island', [], ['G', 'U'], 'rare', 'RNA', '246', 'https://cards.scryfall.io/normal/front/b/b/bb54233c-0844-4965-9cde-e8a4ef3e11b8.jpg'),
    },
    {
      count: 1,
      section: 'main',
      card: createCard('misty-rainforest', 'Misty Rainforest', '', 0, 'Land', [], [], 'rare', 'MH2', '250', 'https://cards.scryfall.io/normal/front/8/8/88231c0d-0cc8-44ec-bf75-81867c054751.jpg'),
    },
    {
      count: 1,
      section: 'main',
      card: createCard('command-tower', 'Command Tower', '', 0, 'Land', [], [], 'common', 'ELD', '333', 'https://cards.scryfall.io/normal/front/e/c/ec1f1041-f667-4b73-b1f2-e5bcae84095e.jpg'),
    },
    {
      count: 12,
      section: 'main',
      card: createCard('island-basic', 'Island', '', 0, 'Basic Land — Island', [], ['U'], 'common', 'MH3', '313', 'https://cards.scryfall.io/normal/front/e/7/e75fb621-e37c-4712-ba2c-29b13cf17d23.jpg'),
    },
    {
      count: 12,
      section: 'main',
      card: createCard('forest-basic', 'Forest', '', 0, 'Basic Land — Forest', [], ['G'], 'common', 'MH3', '315', 'https://cards.scryfall.io/normal/front/2/7/276707fb-b4f0-4ea0-8b17-7a54a0fba4bf.jpg'),
    },
  ],
};

// 2. POQ, SPECULATIVE HAVEN (Mono Green cBrawl Tier 1)
const poqCommander = createCard(
  'poq-speculative-haven',
  'Poq, Speculative Haven',
  '{2}{G}{G}',
  4,
  'Legendary Creature — Plant Elemental',
  ['G'],
  ['G'],
  'mythic',
  'Y24',
  '23',
  'https://cards.scryfall.io/normal/front/9/f/9f9c9b13-b26a-4a81-9b19-a1d13dbb3a81.jpg',
  '4',
  '4'
);

const poqDeck: Deck = {
  id: 'meta-brawl-poq',
  name: 'Poq, Speculative Haven - Landfall Ramp',
  format: 'brawl',
  commander: poqCommander,
  description: 'Puro poder verde no Arena Brawl. Duplica terrenos ao entrar em campo gerando mana infinita para Ulamog, Craterhoof e Portal to Phyrexia.',
  tags: ['cBrawl', 'Tier 1', 'Ramp', 'Mono-Green'],
  createdAt: Date.now() - 90000000,
  updatedAt: Date.now() - 4000000,
  cards: [
    { count: 1, section: 'commander', card: poqCommander },
    {
      count: 1,
      section: 'main',
      card: createCard('craterhoof-behemoth', 'Craterhoof Behemoth', '{5}{G}{G}{G}', 8, 'Creature — Beast', ['G'], ['G'], 'mythic', 'JMP', '385', 'https://cards.scryfall.io/normal/front/4/4/44ae40dd-f404-45d5-a135-827a95066c46.jpg'),
    },
    {
      count: 1,
      section: 'main',
      card: createCard('ancient-greenwarden', 'Ancient Greenwarden', '{4}{G}{G}', 6, 'Creature — Elemental', ['G'], ['G'], 'mythic', 'ZNR', '178', 'https://cards.scryfall.io/normal/front/d/f/dfe08e59-fdc4-436f-b05c-6ad386c46310.jpg'),
    },
    {
      count: 1,
      section: 'main',
      card: createCard('azusa-lost-but-seeking', 'Azusa, Lost but Seeking', '{2}{G}', 3, 'Legendary Creature — Human Monk', ['G'], ['G'], 'rare', 'M21', '173', 'https://cards.scryfall.io/normal/front/0/b/0b8aff2c-1f7b-4507-b914-53f8c4706b3d.jpg'),
    },
    {
      count: 1,
      section: 'main',
      card: createCard('lotus-cobra', 'Lotus Cobra', '{1}{G}', 2, 'Creature — Snake', ['G'], ['G'], 'rare', 'ZNR', '193', 'https://cards.scryfall.io/normal/front/a/4/a4b759f0-901f-4be3-93fa-224609b08d48.jpg'),
    },
    {
      count: 1,
      section: 'main',
      card: createCard('the-one-ring', 'The One Ring', '{4}', 4, 'Legendary Artifact', [], [], 'mythic', 'LTR', '246', 'https://cards.scryfall.io/normal/front/d/5/d5806e68-1054-458e-866d-5f4707f68295.jpg'),
    },
    {
      count: 1,
      section: 'main',
      card: createCard('boseiju-who-endures', 'Boseiju, Who Endures', '', 0, 'Legendary Land', [], ['G'], 'rare', 'NEO', '266', 'https://cards.scryfall.io/normal/front/2/1/2135ac5a-187b-4dc9-8f82-34e8d1603416.jpg'),
    },
    {
      count: 24,
      section: 'main',
      card: createCard('forest-basic', 'Forest', '', 0, 'Basic Land — Forest', [], ['G'], 'common', 'MH3', '315', 'https://cards.scryfall.io/normal/front/2/7/276707fb-b4f0-4ea0-8b17-7a54a0fba4bf.jpg'),
    },
  ],
};

// 3. KINNAN, BONDER PRODIGY (Simic Infinite Mana Tier 1)
const kinnanCommander = createCard(
  'kinnan-bonder-prodigy',
  'Kinnan, Bonder Prodigy',
  '{G}{U}',
  2,
  'Legendary Creature — Human Druid',
  ['G', 'U'],
  ['G', 'U'],
  'mythic',
  'IKO',
  '192',
  'https://cards.scryfall.io/normal/front/6/3/63cda4a0-0dff-4edb-ae67-a2b7e2971350.jpg',
  '2',
  '2'
);

const kinnanDeck: Deck = {
  id: 'meta-brawl-kinnan',
  name: 'Kinnan, Bonder Prodigy - Fast Mana Combo',
  format: 'brawl',
  commander: kinnanCommander,
  description: 'Aceleração brutal de mana não-terreno. Coloca criaturas gigantescas da biblioteca direto no campo por apenas 7 manas.',
  tags: ['cBrawl', 'Tier 1', 'Simic', 'Mana Ramp'],
  createdAt: Date.now() - 95000000,
  updatedAt: Date.now() - 7200000,
  cards: [
    { count: 1, section: 'commander', card: kinnanCommander },
    {
      count: 1,
      section: 'main',
      card: createCard('basalt-monolith', 'Basalt Monolith', '{3}', 3, 'Artifact', [], [], 'uncommon', '2XM', '232', 'https://cards.scryfall.io/normal/front/f/7/f79de5e7-1545-420c-bfe1-ee2444fca85b.jpg'),
    },
    {
      count: 1,
      section: 'main',
      card: createCard('jin-gitaxias-progress-tyrant', 'Jin-Gitaxias, Progress Tyrant', '{5}{U}{U}', 7, 'Legendary Creature — Phyrexian Praetor', ['U'], ['U'], 'mythic', 'NEO', '59', 'https://cards.scryfall.io/normal/front/c/5/c57b4876-5387-4f73-b8e2-8e7bdca8b0bc.jpg'),
    },
    {
      count: 1,
      section: 'main',
      card: createCard('mox-amber', 'Mox Amber', '{0}', 0, 'Legendary Artifact', [], [], 'mythic', 'DOM', '224', 'https://cards.scryfall.io/normal/front/6/6/66024e69-ad60-4c9a-a0aa-0121a97db80c.jpg'),
    },
    {
      count: 1,
      section: 'main',
      card: createCard('arcane-signet', 'Arcane Signet', '{2}', 2, 'Artifact', [], [], 'common', 'ELD', '331', 'https://cards.scryfall.io/normal/front/1/4/1486170d-4ad3-4318-bf72-f948617d567f.jpg'),
    },
    {
      count: 10,
      section: 'main',
      card: createCard('island-basic', 'Island', '', 0, 'Basic Land — Island', [], ['U'], 'common', 'MH3', '313', 'https://cards.scryfall.io/normal/front/e/7/e75fb621-e37c-4712-ba2c-29b13cf17d23.jpg'),
    },
    {
      count: 10,
      section: 'main',
      card: createCard('forest-basic', 'Forest', '', 0, 'Basic Land — Forest', [], ['G'], 'common', 'MH3', '315', 'https://cards.scryfall.io/normal/front/2/7/276707fb-b4f0-4ea0-8b17-7a54a0fba4bf.jpg'),
    },
  ],
};

// 4. RUSKO, CLOCKMAKER (Dimir Blink / Control Tier 1)
const ruskoCommander = createCard(
  'rusko-clockmaker',
  'Rusko, Clockmaker',
  '{1}{U}{B}',
  3,
  'Legendary Creature — Human Artificer',
  ['U', 'B'],
  ['U', 'B'],
  'rare',
  'Y23',
  '24',
  'https://cards.scryfall.io/normal/front/d/d/ddf9bd12-8c0b-4770-b49e-277579dd38ea.jpg',
  '3',
  '3'
);

const ruskoDeck: Deck = {
  id: 'meta-brawl-rusko',
  name: 'Rusko, Clockmaker - Dimir Paradox Control',
  format: 'brawl',
  commander: ruskoCommander,
  description: 'Cria o Midnight Clock ao entrar, acelera compras, drena a vida do oponente com mágicas de custo 1 e controla com remoções cirúrgicas.',
  tags: ['cBrawl', 'Tier 1', 'Control', 'Dimir'],
  createdAt: Date.now() - 100000000,
  updatedAt: Date.now() - 5000000,
  cards: [
    { count: 1, section: 'commander', card: ruskoCommander },
    {
      count: 1,
      section: 'main',
      card: createCard('orcish-bowmasters', 'Orcish Bowmasters', '{1}{B}', 2, 'Creature — Orc Archer', ['B'], ['B'], 'rare', 'LTR', '103', 'https://cards.scryfall.io/normal/front/7/c/7c024bae-5631-4e20-ac69-df392ac9e109.jpg'),
    },
    {
      count: 1,
      section: 'main',
      card: createCard('thoughtseize', 'Thoughtseize', '{B}', 1, 'Sorcery', ['B'], ['B'], 'rare', 'THS', '107', 'https://cards.scryfall.io/normal/front/b/2/b281a308-ab6b-47b6-bec7-632c9aaecede.jpg'),
    },
    {
      count: 1,
      section: 'main',
      card: createCard('dark-ritual', 'Dark Ritual', '{B}', 1, 'Instant', ['B'], ['B'], 'common', 'STA', '26', 'https://cards.scryfall.io/normal/front/5/6/56665ce4-5317-460e-924b-a33fa4ab0ce9.jpg'),
    },
    {
      count: 1,
      section: 'main',
      card: createCard('watery-grave', 'Watery Grave', '', 0, 'Land — Island Swamp', [], ['U', 'B'], 'rare', 'GRN', '259', 'https://cards.scryfall.io/normal/front/7/d/7d0e7cca-9293-4121-bf22-290074c30c33.jpg'),
    },
    {
      count: 10,
      section: 'main',
      card: createCard('island-basic', 'Island', '', 0, 'Basic Land — Island', [], ['U'], 'common', 'MH3', '313', 'https://cards.scryfall.io/normal/front/e/7/e75fb621-e37c-4712-ba2c-29b13cf17d23.jpg'),
    },
    {
      count: 10,
      section: 'main',
      card: createCard('swamp-basic', 'Swamp', '', 0, 'Basic Land — Swamp', [], ['B'], 'common', 'MH3', '314', 'https://cards.scryfall.io/normal/front/4/2/42f9b19e-e24e-4f11-9a74-b5a0d33e0811.jpg'),
    },
  ],
};

// 5. RAGAVAN, NIMBLE PILFERER (Mono Red Turbo cBrawl Tier 1)
const ragavanCommander = createCard(
  'ragavan-nimble-pilferer',
  'Ragavan, Nimble Pilferer',
  '{R}',
  1,
  'Legendary Creature — Monkey Pirate',
  ['R'],
  ['R'],
  'mythic',
  'MH2',
  '138',
  'https://cards.scryfall.io/normal/front/a/9/a9738cda-adb1-47fb-9f4c-ecd930228c4d.jpg',
  '2',
  '1'
);

const ragavanDeck: Deck = {
  id: 'meta-brawl-ragavan',
  name: 'Ragavan, Nimble Pilferer - Turbo Red Aggro',
  format: 'brawl',
  commander: ragavanCommander,
  description: 'Pressão absurda no turno 1, tesouros a cada ataque e roubo de cartas do topo adversário. Vence antes do controle se estabilizar.',
  tags: ['cBrawl', 'Tier 1', 'Aggro', 'Mono-Red'],
  createdAt: Date.now() - 110000000,
  updatedAt: Date.now() - 8000000,
  cards: [
    { count: 1, section: 'commander', card: ragavanCommander },
    {
      count: 1,
      section: 'main',
      card: createCard('lightning-bolt', 'Lightning Bolt', '{R}', 1, 'Instant', ['R'], ['R'], 'uncommon', 'STA', '42', 'https://cards.scryfall.io/normal/front/c/e/ce711943-c1a1-43a0-8b89-8d169cfb8e06.jpg'),
    },
    {
      count: 1,
      section: 'main',
      card: createCard('blood-moon', 'Blood Moon', '{2}{R}', 3, 'Enchantment', ['R'], ['R'], 'rare', '2XM', '118', 'https://cards.scryfall.io/normal/front/d/0/d072e9ca-aae7-45dc-8025-3ce590bae63f.jpg'),
    },
    {
      count: 1,
      section: 'main',
      card: createCard('urzas-saga', "Urza's Saga", '', 0, 'Enchantment Land — Urza’s Saga', [], [], 'rare', 'MH2', '259', 'https://cards.scryfall.io/normal/front/c/1/c1e0f201-42cb-46a1-901a-65bb4fc18f6c.jpg'),
    },
    {
      count: 18,
      section: 'main',
      card: createCard('mountain-basic', 'Mountain', '', 0, 'Basic Land — Mountain', [], ['R'], 'common', 'MH3', '316', 'https://cards.scryfall.io/normal/front/1/2/12b4d99c-e4df-4cb9-9e87-2bf4c47b5c87.jpg'),
    },
  ],
};

// 6. ATRAXA, GRAND UNIFIER (4-Color cBrawl Tier 1)
const atraxaCommander = createCard(
  'atraxa-grand-unifier',
  'Atraxa, Grand Unifier',
  '{3}{G}{W}{U}{B}',
  7,
  'Legendary Creature — Phyrexian Angel',
  ['W', 'U', 'B', 'G'],
  ['W', 'U', 'B', 'G'],
  'mythic',
  'ONE',
  '196',
  'https://cards.scryfall.io/normal/front/4/a/4a1f905f-1d55-4d02-9d24-e58070793d3f.jpg',
  '7',
  '7'
);

const atraxaDeck: Deck = {
  id: 'meta-brawl-atraxa',
  name: 'Atraxa, Grand Unifier - 4C Superfriends & Control',
  format: 'brawl',
  commander: atraxaCommander,
  description: 'Compre 5 a 8 cartas ao conjurar a comandante. Acesso às melhores mágicas e remoções de 4 cores do Magic.',
  tags: ['cBrawl', 'Tier 1', 'Control', '4-Color'],
  createdAt: Date.now() - 120000000,
  updatedAt: Date.now() - 1000000,
  cards: [
    { count: 1, section: 'commander', card: atraxaCommander },
    {
      count: 1,
      section: 'main',
      card: createCard('swords-to-plowshares', 'Swords to Plowshares', '{W}', 1, 'Instant', ['W'], ['W'], 'uncommon', 'STA', '10', 'https://cards.scryfall.io/normal/front/0/6/06d67c87-ae38-4b84-98da-818e451a727f.jpg'),
    },
    {
      count: 1,
      section: 'main',
      card: createCard('mana-drain', 'Mana Drain', '{U}{U}', 2, 'Instant', ['U'], ['U'], 'mythic', 'OTP', '11', 'https://cards.scryfall.io/normal/front/a/1/a1d56358-1543-4e4b-97ad-85cf83d219bb.jpg'),
    },
    {
      count: 1,
      section: 'main',
      card: createCard('demonic-tutor', 'Demonic Tutor', '{1}{B}', 2, 'Sorcery', ['B'], ['B'], 'mythic', 'STA', '27', 'https://cards.scryfall.io/normal/front/3/b/3bdbc231-5316-4abd-9d8d-d87cff2c9847.jpg'),
    },
    {
      count: 1,
      section: 'main',
      card: createCard('command-tower', 'Command Tower', '', 0, 'Land', [], [], 'common', 'ELD', '333', 'https://cards.scryfall.io/normal/front/e/c/ec1f1041-f667-4b73-b1f2-e5bcae84095e.jpg'),
    },
    {
      count: 6,
      section: 'main',
      card: createCard('plains-basic', 'Plains', '', 0, 'Basic Land — Plains', [], ['W'], 'common', 'MH3', '311', 'https://cards.scryfall.io/normal/front/7/8/7841f3e7-910a-4fa9-b873-199a46f2aa3c.jpg'),
    },
    {
      count: 6,
      section: 'main',
      card: createCard('island-basic', 'Island', '', 0, 'Basic Land — Island', [], ['U'], 'common', 'MH3', '313', 'https://cards.scryfall.io/normal/front/e/7/e75fb621-e37c-4712-ba2c-29b13cf17d23.jpg'),
    },
    {
      count: 6,
      section: 'main',
      card: createCard('swamp-basic', 'Swamp', '', 0, 'Basic Land — Swamp', [], ['B'], 'common', 'MH3', '314', 'https://cards.scryfall.io/normal/front/4/2/42f9b19e-e24e-4f11-9a74-b5a0d33e0811.jpg'),
    },
    {
      count: 6,
      section: 'main',
      card: createCard('forest-basic', 'Forest', '', 0, 'Basic Land — Forest', [], ['G'], 'common', 'MH3', '315', 'https://cards.scryfall.io/normal/front/2/7/276707fb-b4f0-4ea0-8b17-7a54a0fba4bf.jpg'),
    },
  ],
};

// 7. TIMELESS SHOW AND TELL (Timeless Tier 1)
const showAndTellDeck: Deck = {
  id: 'meta-timeless-show-and-tell',
  name: 'Timeless Show and Tell Combo',
  format: 'timeless',
  description: 'O deck combo mais poderoso do Timeless no MTGA. Coloca Omniscience no turno 2 ou 3 com Dark Ritual e Show and Tell.',
  tags: ['Timeless', 'Tier 1', 'Combo', 'Sultai'],
  createdAt: Date.now() - 130000000,
  updatedAt: Date.now() - 12000000,
  cards: [
    {
      count: 4,
      section: 'main',
      card: createCard('show-and-tell', 'Show and Tell', '{2}{U}', 3, 'Sorcery', ['U'], ['U'], 'mythic', 'SPG', '21', 'https://cards.scryfall.io/normal/front/3/7/37a4e69b-3a05-467f-9f79-6ea43f9a941f.jpg'),
    },
    {
      count: 4,
      section: 'main',
      card: createCard('omniscience', 'Omniscience', '{7}{U}{U}{U}', 10, 'Enchantment', ['U'], ['U'], 'mythic', 'M19', '65', 'https://cards.scryfall.io/normal/front/d/b/db534b4e-8bff-4924-baea-9988d195fb25.jpg'),
    },
    {
      count: 4,
      section: 'main',
      card: createCard('dark-ritual', 'Dark Ritual', '{B}', 1, 'Instant', ['B'], ['B'], 'common', 'STA', '26', 'https://cards.scryfall.io/normal/front/5/6/56665ce4-5317-460e-924b-a33fa4ab0ce9.jpg'),
    },
    {
      count: 4,
      section: 'main',
      card: atraxaCommander,
    },
    {
      count: 4,
      section: 'main',
      card: createCard('thoughtseize', 'Thoughtseize', '{B}', 1, 'Sorcery', ['B'], ['B'], 'rare', 'THS', '107', 'https://cards.scryfall.io/normal/front/b/2/b281a308-ab6b-47b6-bec7-632c9aaecede.jpg'),
    },
    {
      count: 4,
      section: 'main',
      card: createCard('watery-grave', 'Watery Grave', '', 0, 'Land — Island Swamp', [], ['U', 'B'], 'rare', 'GRN', '259', 'https://cards.scryfall.io/normal/front/7/d/7d0e7cca-9293-4121-bf22-290074c30c33.jpg'),
    },
    {
      count: 4,
      section: 'main',
      card: createCard('polluted-delta', 'Polluted Delta', '', 0, 'Land', [], [], 'rare', 'KTK', '239', 'https://cards.scryfall.io/normal/front/f/f/ff3f5075-0463-4c54-9a3e-7977a4613204.jpg'),
    },
    {
      count: 8,
      section: 'main',
      card: createCard('island-basic', 'Island', '', 0, 'Basic Land — Island', [], ['U'], 'common', 'MH3', '313', 'https://cards.scryfall.io/normal/front/e/7/e75fb621-e37c-4712-ba2c-29b13cf17d23.jpg'),
    },
  ],
};

// 8. STANDARD MONO RED AGGRO (Standard Tier 1)
const standardMonoRed: Deck = {
  id: 'meta-standard-mono-red',
  name: 'Standard Mono Red Slickshot Prowess',
  format: 'standard',
  description: 'O deck mais rápido e eficiente do formato Standard no MTG Arena. Slickshot Show-Off e Monstrous Rage fecham jogos no turno 3.',
  tags: ['Standard', 'Tier 1', 'Aggro', 'Mono-Red'],
  createdAt: Date.now() - 140000000,
  updatedAt: Date.now() - 14000000,
  cards: [
    {
      count: 4,
      section: 'main',
      card: createCard('slickshot-show-off', 'Slickshot Show-Off', '{1}{R}', 2, 'Creature — Bird Wizard', ['R'], ['R'], 'rare', 'OTJ', '145', 'https://cards.scryfall.io/normal/front/7/0/7054012b-4f9d-44a0-aaf9-7fd3bddc7b9d.jpg', '1', '2'),
    },
    {
      count: 4,
      section: 'main',
      card: createCard('monastery-swiftspear', 'Monastery Swiftspear', '{R}', 1, 'Creature — Human Monk', ['R'], ['R'], 'uncommon', 'BRO', '144', 'https://cards.scryfall.io/normal/front/d/6/d6bfa222-9309-40ed-91a0-413932338c31.jpg', '1', '2'),
    },
    {
      count: 4,
      section: 'main',
      card: createCard('monstrous-rage', 'Monstrous Rage', '{R}', 1, 'Instant', ['R'], ['R'], 'uncommon', 'WOE', '142', 'https://cards.scryfall.io/normal/front/e/6/e690e36d-145b-4583-a8c6-fe05015e189d.jpg'),
    },
    {
      count: 4,
      section: 'main',
      card: createCard('shock', 'Shock', '{R}', 1, 'Instant', ['R'], ['R'], 'common', 'M21', '159', 'https://cards.scryfall.io/normal/front/5/9/59fa8e8d-bcb8-47bf-b21a-df10c8d4025a.jpg'),
    },
    {
      count: 4,
      section: 'main',
      card: createCard('kumano-faces-kakkazan', 'Kumano Faces Kakkazan', '{R}', 1, 'Enchantment — Saga', ['R'], ['R'], 'uncommon', 'NEO', '152', 'https://cards.scryfall.io/normal/front/2/8/28d92cad-45b0-479d-9e4c-a904a5df7217.jpg'),
    },
    {
      count: 20,
      section: 'main',
      card: createCard('mountain-basic', 'Mountain', '', 0, 'Basic Land — Mountain', [], ['R'], 'common', 'MH3', '316', 'https://cards.scryfall.io/normal/front/1/2/12b4d99c-e4df-4cb9-9e87-2bf4c47b5c87.jpg'),
    },
  ],
};

export const META_DECKS_CATALOG: Deck[] = [
  naduDeck,
  poqDeck,
  kinnanDeck,
  ruskoDeck,
  ragavanDeck,
  atraxaDeck,
  showAndTellDeck,
  standardMonoRed,
];
