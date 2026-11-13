import type { Deck } from '../types';

const STORAGE_KEY = 'mtgatutor_decks_v1';
const LEGACY_STORAGE_KEY = 'mtga_deck_hub_decks_v1';

export const SAMPLE_DECKS: Deck[] = [
  {
    id: 'sample-brawl-atraxa',
    name: 'Atraxa, Grand Unifier - cBrawl Control',
    format: 'brawl',
    commander: {
      id: 'atraxa-grand-unifier',
      name: 'Atraxa, Grand Unifier',
      mana_cost: '{3}{G}{W}{U}{B}',
      cmc: 7,
      type_line: 'Legendary Creature — Phyrexian Angel',
      oracle_text: 'Flying, vigilance, deathtouch, lifelink\nWhen Atraxa enters, reveal the top ten cards of your library...',
      colors: ['W', 'U', 'B', 'G'],
      color_identity: ['W', 'U', 'B', 'G'],
      rarity: 'mythic',
      set: 'ONE',
      collector_number: '196',
      image_uris: {
        small: 'https://cards.scryfall.io/small/front/4/a/4a1f905f-1d55-4d02-9d24-e58070793d3f.jpg',
        normal: 'https://cards.scryfall.io/normal/front/4/a/4a1f905f-1d55-4d02-9d24-e58070793d3f.jpg',
        large: 'https://cards.scryfall.io/large/front/4/a/4a1f905f-1d55-4d02-9d24-e58070793d3f.jpg',
        art_crop: 'https://cards.scryfall.io/art_crop/front/4/a/4a1f905f-1d55-4d02-9d24-e58070793d3f.jpg',
      },
      power: '7',
      toughness: '7',
    },
    cards: [
      {
        count: 1,
        section: 'commander',
        card: {
          id: 'atraxa-grand-unifier',
          name: 'Atraxa, Grand Unifier',
          mana_cost: '{3}{G}{W}{U}{B}',
          cmc: 7,
          type_line: 'Legendary Creature — Phyrexian Angel',
          colors: ['W', 'U', 'B', 'G'],
          color_identity: ['W', 'U', 'B', 'G'],
          rarity: 'mythic',
          set: 'ONE',
          collector_number: '196',
          image_uris: {
            small: 'https://cards.scryfall.io/small/front/4/a/4a1f905f-1d55-4d02-9d24-e58070793d3f.jpg',
            normal: 'https://cards.scryfall.io/normal/front/4/a/4a1f905f-1d55-4d02-9d24-e58070793d3f.jpg',
            large: 'https://cards.scryfall.io/large/front/4/a/4a1f905f-1d55-4d02-9d24-e58070793d3f.jpg',
            art_crop: 'https://cards.scryfall.io/art_crop/front/4/a/4a1f905f-1d55-4d02-9d24-e58070793d3f.jpg',
          },
        },
      },
      {
        count: 1,
        section: 'main',
        card: {
          id: 'mana-drain',
          name: 'Mana Drain',
          mana_cost: '{U}{U}',
          cmc: 2,
          type_line: 'Instant',
          colors: ['U'],
          color_identity: ['U'],
          rarity: 'mythic',
          set: 'OTP',
          collector_number: '11',
          image_uris: {
            small: 'https://cards.scryfall.io/small/front/a/1/a1d56358-1543-4e4b-97ad-85cf83d219bb.jpg',
            normal: 'https://cards.scryfall.io/normal/front/a/1/a1d56358-1543-4e4b-97ad-85cf83d219bb.jpg',
            large: 'https://cards.scryfall.io/large/front/a/1/a1d56358-1543-4e4b-97ad-85cf83d219bb.jpg',
            art_crop: 'https://cards.scryfall.io/art_crop/front/a/1/a1d56358-1543-4e4b-97ad-85cf83d219bb.jpg',
          },
        },
      },
      {
        count: 1,
        section: 'main',
        card: {
          id: 'swords-to-plowshares',
          name: 'Swords to Plowshares',
          mana_cost: '{W}',
          cmc: 1,
          type_line: 'Instant',
          colors: ['W'],
          color_identity: ['W'],
          rarity: 'uncommon',
          set: 'STA',
          collector_number: '10',
          image_uris: {
            small: 'https://cards.scryfall.io/small/front/0/6/06d67c87-ae38-4b84-98da-818e451a727f.jpg',
            normal: 'https://cards.scryfall.io/normal/front/0/6/06d67c87-ae38-4b84-98da-818e451a727f.jpg',
            large: 'https://cards.scryfall.io/large/front/0/6/06d67c87-ae38-4b84-98da-818e451a727f.jpg',
            art_crop: 'https://cards.scryfall.io/art_crop/front/0/6/06d67c87-ae38-4b84-98da-818e451a727f.jpg',
          },
        },
      },
      {
        count: 1,
        section: 'main',
        card: {
          id: 'demonic-tutor',
          name: 'Demonic Tutor',
          mana_cost: '{1}{B}',
          cmc: 2,
          type_line: 'Sorcery',
          colors: ['B'],
          color_identity: ['B'],
          rarity: 'mythic',
          set: 'STA',
          collector_number: '27',
          image_uris: {
            small: 'https://cards.scryfall.io/small/front/9/a/9ab06311-56f1-4577-be90-8794f8745370.jpg',
            normal: 'https://cards.scryfall.io/normal/front/9/a/9ab06311-56f1-4577-be90-8794f8745370.jpg',
            large: 'https://cards.scryfall.io/large/front/9/a/9ab06311-56f1-4577-be90-8794f8745370.jpg',
            art_crop: 'https://cards.scryfall.io/art_crop/front/9/a/9ab06311-56f1-4577-be90-8794f8745370.jpg',
          },
        },
      },
      {
        count: 1,
        section: 'main',
        card: {
          id: 'arcane-signet',
          name: 'Arcane Signet',
          mana_cost: '{2}',
          cmc: 2,
          type_line: 'Artifact',
          colors: [],
          color_identity: [],
          rarity: 'common',
          set: 'ELD',
          collector_number: '331',
          image_uris: {
            small: 'https://cards.scryfall.io/small/front/1/4/1486170d-4ad3-4318-bf72-f948617a567f.jpg',
            normal: 'https://cards.scryfall.io/normal/front/1/4/1486170d-4ad3-4318-bf72-f948617a567f.jpg',
            large: 'https://cards.scryfall.io/large/front/1/4/1486170d-4ad3-4318-bf72-f948617a567f.jpg',
            art_crop: 'https://cards.scryfall.io/art_crop/front/1/4/1486170d-4ad3-4318-bf72-f948617a567f.jpg',
          },
        },
      },
      {
        count: 1,
        section: 'main',
        card: {
          id: 'overgrown-tomb',
          name: 'Overgrown Tomb',
          mana_cost: '',
          cmc: 0,
          type_line: 'Land — Swamp Forest',
          colors: [],
          color_identity: ['B', 'G'],
          rarity: 'rare',
          set: 'GRN',
          collector_number: '253',
          image_uris: {
            small: 'https://cards.scryfall.io/small/front/e/f/eff1f52c-5c43-4260-aaa0-6920846a191c.jpg',
            normal: 'https://cards.scryfall.io/normal/front/e/f/eff1f52c-5c43-4260-aaa0-6920846a191c.jpg',
            large: 'https://cards.scryfall.io/large/front/e/f/eff1f52c-5c43-4260-aaa0-6920846a191c.jpg',
            art_crop: 'https://cards.scryfall.io/art_crop/front/e/f/eff1f52c-5c43-4260-aaa0-6920846a191c.jpg',
          },
        },
      },
      {
        count: 1,
        section: 'main',
        card: {
          id: 'watery-grave',
          name: 'Watery Grave',
          mana_cost: '',
          cmc: 0,
          type_line: 'Land — Island Swamp',
          colors: [],
          color_identity: ['U', 'B'],
          rarity: 'rare',
          set: 'GRN',
          collector_number: '259',
          image_uris: {
            small: 'https://cards.scryfall.io/small/front/7/d/7d4595f2-9297-40dc-b2dd-7144bbb401f7.jpg',
            normal: 'https://cards.scryfall.io/normal/front/7/d/7d4595f2-9297-40dc-b2dd-7144bbb401f7.jpg',
            large: 'https://cards.scryfall.io/large/front/7/d/7d4595f2-9297-40dc-b2dd-7144bbb401f7.jpg',
            art_crop: 'https://cards.scryfall.io/art_crop/front/7/d/7d4595f2-9297-40dc-b2dd-7144bbb401f7.jpg',
          },
        },
      },
      {
        count: 1,
        section: 'main',
        card: {
          id: 'godless-shrine',
          name: 'Godless Shrine',
          mana_cost: '',
          cmc: 0,
          type_line: 'Land — Plains Swamp',
          colors: [],
          color_identity: ['W', 'B'],
          rarity: 'rare',
          set: 'RNA',
          collector_number: '248',
          image_uris: {
            small: 'https://cards.scryfall.io/small/front/c/e/ced4c824-2dfc-42ae-84e6-09f8e3f51b5b.jpg',
            normal: 'https://cards.scryfall.io/normal/front/c/e/ced4c824-2dfc-42ae-84e6-09f8e3f51b5b.jpg',
            large: 'https://cards.scryfall.io/large/front/c/e/ced4c824-2dfc-42ae-84e6-09f8e3f51b5b.jpg',
            art_crop: 'https://cards.scryfall.io/art_crop/front/c/e/ced4c824-2dfc-42ae-84e6-09f8e3f51b5b.jpg',
          },
        },
      },
      {
        count: 1,
        section: 'main',
        card: {
          id: 'command-tower',
          name: 'Command Tower',
          mana_cost: '',
          cmc: 0,
          type_line: 'Land',
          colors: [],
          color_identity: [],
          rarity: 'common',
          set: 'ELD',
          collector_number: '333',
          image_uris: {
            small: 'https://cards.scryfall.io/small/front/e/c/ec1f1041-f667-4b73-b1f2-e5bcae84095e.jpg',
            normal: 'https://cards.scryfall.io/normal/front/e/c/ec1f1041-f667-4b73-b1f2-e5bcae84095e.jpg',
            large: 'https://cards.scryfall.io/large/front/e/c/ec1f1041-f667-4b73-b1f2-e5bcae84095e.jpg',
            art_crop: 'https://cards.scryfall.io/art_crop/front/e/c/ec1f1041-f667-4b73-b1f2-e5bcae84095e.jpg',
          },
        },
      },
    ],
    updatedAt: Date.now() - 3600000,
    createdAt: Date.now() - 86400000,
  },
  {
    id: 'sample-timeless-rakdos',
    name: 'Rakdos Scam & Burn - Timeless Tier 1',
    format: 'timeless',
    cards: [
      {
        count: 4,
        section: 'main',
        card: {
          id: 'orcish-bowmasters',
          name: 'Orcish Bowmasters',
          mana_cost: '{1}{B}',
          cmc: 2,
          type_line: 'Creature — Orc Archer',
          colors: ['B'],
          color_identity: ['B'],
          rarity: 'rare',
          set: 'LTR',
          collector_number: '103',
          image_uris: {
            small: 'https://cards.scryfall.io/small/front/7/c/7c024bae-5631-4e20-ac69-df392ac9e109.jpg',
            normal: 'https://cards.scryfall.io/normal/front/7/c/7c024bae-5631-4e20-ac69-df392ac9e109.jpg',
            large: 'https://cards.scryfall.io/large/front/7/c/7c024bae-5631-4e20-ac69-df392ac9e109.jpg',
            art_crop: 'https://cards.scryfall.io/art_crop/front/7/c/7c024bae-5631-4e20-ac69-df392ac9e109.jpg',
          },
          power: '1',
          toughness: '1',
        },
      },
      {
        count: 4,
        section: 'main',
        card: {
          id: 'lightning-bolt',
          name: 'Lightning Bolt',
          mana_cost: '{R}',
          cmc: 1,
          type_line: 'Instant',
          colors: ['R'],
          color_identity: ['R'],
          rarity: 'uncommon',
          set: 'STA',
          collector_number: '42',
          image_uris: {
            small: 'https://cards.scryfall.io/small/front/c/e/ce711943-c1a1-43a0-8b89-8d169cfb8e06.jpg',
            normal: 'https://cards.scryfall.io/normal/front/c/e/ce711943-c1a1-43a0-8b89-8d169cfb8e06.jpg',
            large: 'https://cards.scryfall.io/large/front/c/e/ce711943-c1a1-43a0-8b89-8d169cfb8e06.jpg',
            art_crop: 'https://cards.scryfall.io/art_crop/front/c/e/ce711943-c1a1-43a0-8b89-8d169cfb8e06.jpg',
          },
        },
      },
      {
        count: 4,
        section: 'main',
        card: {
          id: 'thoughtseize',
          name: 'Thoughtseize',
          mana_cost: '{B}',
          cmc: 1,
          type_line: 'Sorcery',
          colors: ['B'],
          color_identity: ['B'],
          rarity: 'rare',
          set: 'AKR',
          collector_number: '127',
          image_uris: {
            small: 'https://cards.scryfall.io/small/front/b/2/b281a308-ab6b-47b6-bec7-632c9aaecede.jpg',
            normal: 'https://cards.scryfall.io/normal/front/b/2/b281a308-ab6b-47b6-bec7-632c9aaecede.jpg',
            large: 'https://cards.scryfall.io/large/front/b/2/b281a308-ab6b-47b6-bec7-632c9aaecede.jpg',
            art_crop: 'https://cards.scryfall.io/art_crop/front/b/2/b281a308-ab6b-47b6-bec7-632c9aaecede.jpg',
          },
        },
      },
      {
        count: 4,
        section: 'main',
        card: {
          id: 'blood-crypt',
          name: 'Blood Crypt',
          mana_cost: '',
          cmc: 0,
          type_line: 'Land — Swamp Mountain',
          colors: [],
          color_identity: ['B', 'R'],
          rarity: 'rare',
          set: 'RNA',
          collector_number: '245',
          image_uris: {
            small: 'https://cards.scryfall.io/small/front/5/f/5fffd118-2029-4d6b-b98a-211c4709d023.jpg',
            normal: 'https://cards.scryfall.io/normal/front/5/f/5fffd118-2029-4d6b-b98a-211c4709d023.jpg',
            large: 'https://cards.scryfall.io/large/front/5/f/5fffd118-2029-4d6b-b98a-211c4709d023.jpg',
            art_crop: 'https://cards.scryfall.io/art_crop/front/5/f/5fffd118-2029-4d6b-b98a-211c4709d023.jpg',
          },
        },
      },
    ],
    updatedAt: Date.now() - 7200000,
    createdAt: Date.now() - 172800000,
  },
];

export function loadSavedDecks(): Deck[] {
  try {
    let raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) {
      raw = localStorage.getItem(LEGACY_STORAGE_KEY);
    }
    if (!raw) {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(SAMPLE_DECKS));
      return SAMPLE_DECKS;
    }
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) && parsed.length > 0 ? parsed : SAMPLE_DECKS;
  } catch (err) {
    console.error('Failed to load decks from localStorage:', err);
    return SAMPLE_DECKS;
  }
}

export function saveDeck(deck: Deck): Deck[] {
  const existing = loadSavedDecks();
  const index = existing.findIndex(d => d.id === deck.id);
  const updatedDeck = { ...deck, updatedAt: Date.now() };

  let updatedList: Deck[];
  if (index >= 0) {
    updatedList = [...existing];
    updatedList[index] = updatedDeck;
  } else {
    updatedList = [updatedDeck, ...existing];
  }

  localStorage.setItem(STORAGE_KEY, JSON.stringify(updatedList));
  return updatedList;
}

export function deleteDeck(deckId: string): Deck[] {
  const existing = loadSavedDecks();
  const filtered = existing.filter(d => d.id !== deckId);
  localStorage.setItem(STORAGE_KEY, JSON.stringify(filtered));
  return filtered;
}

export function exportAllDecksBackup(): string {
  const decks = loadSavedDecks();
  return JSON.stringify(decks, null, 2);
}

export function importBackupDecks(jsonString: string): Deck[] {
  const decks = JSON.parse(jsonString);
  if (!Array.isArray(decks)) throw new Error('O arquivo de backup não contém uma lista válida de decks.');
  localStorage.setItem(STORAGE_KEY, JSON.stringify(decks));
  return decks;
}
