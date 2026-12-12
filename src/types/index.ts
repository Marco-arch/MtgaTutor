export type MTGARarity = 'common' | 'uncommon' | 'rare' | 'mythic';

export type MTGAFormat =
  | 'brawl'           // Historic / Competitive Brawl (100 cards, 1 commander)
  | 'standard_brawl'  // Standard Brawl (60 cards)
  | 'timeless'        // Timeless (MTGA non-rotating digital + paper)
  | 'historic'        // Historic
  | 'standard'        // Standard
  | 'explorer'        // Explorer / Pioneer
  | 'alchemy'         // Alchemy
  | 'limited'         // Draft / Sealed / DirectGameLimited
  | 'commander'       // Paper Commander (EDH)
  | 'modern'          // Paper Modern
  | 'legacy'          // Paper Legacy
  | 'pauper';         // Paper Pauper

export interface CardImageUris {
  small: string;
  normal: string;
  large: string;
  art_crop: string;
}

export interface CardFace {
  name: string;
  mana_cost?: string;
  type_line: string;
  oracle_text?: string;
  colors?: string[];
  image_uris?: CardImageUris;
}

export interface ScryfallRelatedCard {
  id: string;
  object?: string;
  component: string;
  name: string;
  type_line: string;
  uri?: string;
}

export interface Card {
  id: string;
  arena_id?: number;
  name: string;
  mana_cost?: string;
  cmc: number;
  type_line: string;
  oracle_text?: string;
  colors: string[];
  color_identity: string[];
  rarity: MTGARarity;
  set: string;
  collector_number: string;
  image_uris?: CardImageUris;
  card_faces?: CardFace[];
  legalities?: Record<string, string>;
  all_parts?: ScryfallRelatedCard[];
  is_alchemy?: boolean;
  edhrec_rank?: number;
  power?: string;
  toughness?: string;
  loyalty?: string;
}

export type DeckSection = 'commander' | 'companion' | 'main' | 'sideboard';

export interface DeckCard {
  count: number;
  card: Card;
  section: DeckSection;
}

export interface Deck {
  isCustom?: boolean;
  id: string;
  name: string;
  format: MTGAFormat;
  isCompetitive?: boolean;
  commander?: Card;
  companion?: Card;
  cards: DeckCard[];
  description?: string;
  tags?: string[];
  updatedAt: number;
  createdAt: number;
  sourceUrl?: string;
}

export interface DeckAnalysisData {
  totalCards: number;
  manaCurve: { cmc: number; count: number }[];
  averageCmc: number;
  averageCmcWithoutLands: number;
  colorPips: Record<string, number>; // W, U, B, R, G, C
  manaSources: Record<string, number>; // lands/rocks producing W, U, B, R, G, C
  typeBreakdown: { type: string; count: number; percentage: number }[];
  wildcards: {
    common: number;
    uncommon: number;
    rare: number;
    mythic: number;
    basicLands: number;
  };
  landCount: number;
  creatureCount: number;
  nonCreatureCount: number;
}

export interface PlayerInventory {
  wcCommon: number;
  wcUncommon: number;
  wcRare: number;
  wcMythic: number;
  gold: number;
  gems: number;
  vaultProgress: number;
  lastUpdated: string;
}

export interface PlayerCollection {
  cards: Record<number, number>; // arena_id (grpId) -> quantity owned (1..4)
  cardNames?: Record<string, number>; // normalized name -> quantity owned (1..4)
  inventory: PlayerInventory;
  totalUniqueCards: number;
  totalCards: number;
  lastUpdated: string;
  accountName?: string;
  /** Retrato completo da coleção (lido da memória do MTGA): substitui a salva em vez de somar. */
  complete?: boolean;
}

export interface DeckCraftingReport {
  totalDeckCards: number;
  ownedDeckCards: number;
  missingDeckCards: number;
  missingByRarity: {
    common: number;
    uncommon: number;
    rare: number;
    mythic: number;
    basicLands: number;
  };
  inventoryAvailable: {
    common: number;
    uncommon: number;
    rare: number;
    mythic: number;
  };
  canCraft: boolean;
  /** Comandantes do deck que o jogador não possui (nome). */
  missingCommanders?: string[];
  missingWildcards: {
    common: number;
    uncommon: number;
    rare: number;
    mythic: number;
  };
}

export interface SeasonRankSummary {
  seasonOrdinal: number;
  constructedClass: string;
  constructedLevel: number;
  constructedStep?: number;
  constructedPercentile?: number;
  constructedMatchesWon: number;
  constructedMatchesLost: number;
  constructedMatchesDrawn: number;
  limitedClass?: string;
  limitedLevel: number;
  limitedStep?: number;
  limitedMatchesWon: number;
  limitedMatchesLost: number;
  limitedMatchesDrawn?: number;
  updatedAt: number;
}

export interface CourseDeckActivity {
  eventName: string;
  deckId: string;
  deckName: string;
  format?: string;
  lastPlayed?: string;
  currentWins?: number;
  currentLosses?: number;
}

export interface MatchRecord {
  id: string;
  timestamp: number;
  deckId?: string;
  deckName: string;
  format?: string;
  eventName?: string;
  result: 'win' | 'loss' | 'draw';
  opponentName?: string;
  opponentColors?: string[];
  opponentCommander?: string;
  onPlay?: boolean;
  turns?: number;
  notes?: string;
  source: 'log' | 'manual';
}

export interface MatchHistoryStoreData {
  seasonRank: SeasonRankSummary | null;
  courseActivity: CourseDeckActivity[];
  matches: MatchRecord[];
  updatedAt: number;
}
