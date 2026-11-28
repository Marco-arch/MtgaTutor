import type { Deck, PlayerCollection } from '../types';
import { getOwnedCount } from './collectionStorage';

export interface PackRecommendation {
  setCode: string;
  setName: string;
  missingMythics: number;
  missingRares: number;
  missingUncommons: number;
  missingCommons: number;
  totalMissingCards: number;
  priorityScore: number;
  sampleCards: string[];
  bonusSheetNote?: string;
}

const SET_NAMES: Record<string, string> = {
  TLA: 'Avatar: The Last Airbender',
  SPM: 'Marvel’s Spider-Man / Through the Omenpaths',
  EOE: 'Edge of Eternities',
  FIN: 'Final Fantasy',
  TDM: 'Tarkir: Dragonstorm',
  DFT: 'Aetherdrift',
  PIO: 'Pioneer Masters',
  FDN: 'Foundations',
  DSK: 'Duskmourn: House of Horror',
  BLB: 'Bloomburrow',
  MH3: 'Modern Horizons 3',
  OTJ: 'Outlaws of Thunder Junction',
  MKM: 'Murders at Karlov Manor',
  LCI: 'The Lost Caverns of Ixalan',
  WOE: 'Wilds of Eldraine',
  LTR: 'The Lord of the Rings',
  MOM: 'March of the Machine',
  ONE: 'Phyrexia: All Will Be One',
  BRO: "The Brothers' War",
  DMU: 'Dominaria United',
  SNC: 'Streets of New Capenna',
  NEO: 'Kamigawa: Neon Dynasty',
  VOW: 'Innistrad: Crimson Vow',
  MID: 'Innistrad: Midnight Hunt',
  AFR: 'Adventures in the Forgotten Realms',
  STX: 'Strixhaven: School of Mages',
  KHM: 'Kaldheim',
  ZNR: 'Zendikar Rising',
  IKO: 'Ikoria: Lair of Behemoths',
  THB: 'Theros Beyond Death',
  ELD: 'Throne of Eldraine',
  M21: 'Core Set 2021',
  M20: 'Core Set 2020',
  WAR: 'War of the Spark',
  RNA: 'Ravnica Allegiance',
  GRN: 'Guilds of Ravnica',
  DOM: 'Dominaria',
  XLN: 'Ixalan',
  RIX: 'Rivals of Ixalan',
  KTK: 'Khans of Tarkir',
  SIR: 'Shadows over Innistrad Remastered',
  KLR: 'Kaladesh Remastered',
  AKR: 'Amonkhet Remastered',
};

// Map bonus sheets / Special Guests to the Store Pack where they can be opened
const BONUS_SHEET_TO_PACK: Record<string, { pack: string; note: string }> = {
  OTP: { pack: 'OTJ', note: 'Inclui cartas Breaking News (OTP)' },
  BIG: { pack: 'OTJ', note: 'Inclui cartas The Big Score (BIG)' },
  STA: { pack: 'STX', note: 'Inclui Mystical Archive (STA)' },
  BRR: { pack: 'BRO', note: 'Inclui Artefatos Retrô (BRR)' },
  MUL: { pack: 'MOM', note: 'Inclui Multiverse Legends (MUL)' },
  WOT: { pack: 'WOE', note: 'Inclui Enchanting Tales (WOT)' },
};

// Paper-only Commander / Masters / Promo / Jumpstart sets not sold as standard packs in MTGA Store
const NON_STORE_PACK_SETS = new Set([
  'SPG', 'SLD', 'PANA', 'ANA', 'OMB', 'J21', 'JMP', 'J22', 'J25', 'PLST', 'LIST', 'MB2', 'PRM',
  'CMM', 'CLB', 'CMR', 'MOC', 'WOC', 'ONC', 'BLC', 'DSC', 'DRC', 'TDC', 'EOC', 'M3C', 'BRC',
  'LTC', 'LCC', 'MKC', 'OTC', 'PIP', 'WHO', '40K', 'BOT', 'REX', 'SCD', 'CMA', 'CMD', 'VOC',
  'MIC', 'AFC', 'KHC', 'ZNC', 'C13', 'C14', 'C15', 'C16', 'C17', 'C18', 'C19', 'C20', 'C21',
  'MH2', 'MH1', '2X2', '2XM', 'UMA', 'EMA', 'IMA', 'MM2', 'MM3', 'MMA', 'CNS', 'CN2', 'BBD',
]);

/**
 * Recommends which Arena Store Packs contain the most missing Rares/Mythics for a deck
 */
export function recommendPacksForDeck(
  deck: Deck,
  collection: PlayerCollection | null
): PackRecommendation[] {
  const bySet = new Map<string, PackRecommendation>();

  for (const item of deck.cards) {
    const typeLine = (item.card.type_line || '').toLowerCase();
    if (typeLine.includes('basic') && typeLine.includes('land')) continue;

    const owned = collection ? getOwnedCount(item.card, collection) : 0;
    const missing = Math.max(0, item.count - owned);
    if (missing === 0) continue;

    let rawSet = (item.card.set || '').toUpperCase();
    if (!rawSet) continue;

    let bonusNote: string | undefined;
    if (BONUS_SHEET_TO_PACK[rawSet]) {
      bonusNote = BONUS_SHEET_TO_PACK[rawSet].note;
      rawSet = BONUS_SHEET_TO_PACK[rawSet].pack;
    }

    // Ignore non-pack promo/commander/paper-only sets that aren't sold as Arena store packs
    if (NON_STORE_PACK_SETS.has(rawSet)) {
      continue;
    }

    let entry = bySet.get(rawSet);
    if (!entry) {
      entry = {
        setCode: rawSet,
        setName: SET_NAMES[rawSet] || `Coleção ${rawSet}`,
        missingMythics: 0,
        missingRares: 0,
        missingUncommons: 0,
        missingCommons: 0,
        totalMissingCards: 0,
        priorityScore: 0,
        sampleCards: [],
        bonusSheetNote: bonusNote,
      };
      bySet.set(rawSet, entry);
    }

    const rarity = item.card.rarity || 'common';
    if (rarity === 'mythic') {
      entry.missingMythics += missing;
      entry.priorityScore += missing * 10;
    } else if (rarity === 'rare') {
      entry.missingRares += missing;
      entry.priorityScore += missing * 6;
    } else if (rarity === 'uncommon') {
      entry.missingUncommons += missing;
      entry.priorityScore += missing * 1.5;
    } else {
      entry.missingCommons += missing;
      entry.priorityScore += missing * 0.5;
    }

    entry.totalMissingCards += missing;
    if (entry.sampleCards.length < 4 && (rarity === 'mythic' || rarity === 'rare' || entry.sampleCards.length < 2)) {
      if (!entry.sampleCards.includes(item.card.name)) {
        entry.sampleCards.push(item.card.name);
      }
    }
    if (bonusNote && !entry.bonusSheetNote) {
      entry.bonusSheetNote = bonusNote;
    }
  }

  return Array.from(bySet.values())
    .filter(r => r.missingRares > 0 || r.missingMythics > 0 || r.totalMissingCards >= 2)
    .sort((a, b) => b.priorityScore - a.priorityScore)
    .slice(0, 5);
}

export interface GlobalPackRoiItem extends PackRecommendation {
  decksImpacted: number;
}

/**
 * Cross-references all saved decks against the user's collection to rank
 * which Arena Store Packs yield the highest ROI for Gold / Gems.
 */
export function computeGlobalPackRoi(
  decks: Deck[],
  collection: PlayerCollection | null
): GlobalPackRoiItem[] {
  if (!collection || decks.length === 0) return [];

  const bySet = new Map<string, GlobalPackRoiItem & { _deckIds: Set<string>; _seenCards: Set<string> }>();

  for (const deck of decks) {
    for (const item of deck.cards) {
      const typeLine = (item.card.type_line || '').toLowerCase();
      if (typeLine.includes('basic') && typeLine.includes('land')) continue;

      const owned = getOwnedCount(item.card, collection);
      const missing = Math.max(0, item.count - owned);
      if (missing === 0) continue;

      let rawSet = (item.card.set || '').toUpperCase();
      if (!rawSet) continue;

      let bonusNote: string | undefined;
      if (BONUS_SHEET_TO_PACK[rawSet]) {
        bonusNote = BONUS_SHEET_TO_PACK[rawSet].note;
        rawSet = BONUS_SHEET_TO_PACK[rawSet].pack;
      }
      if (NON_STORE_PACK_SETS.has(rawSet)) continue;

      let entry = bySet.get(rawSet);
      if (!entry) {
        entry = {
          setCode: rawSet,
          setName: SET_NAMES[rawSet] || `Coleção ${rawSet}`,
          missingMythics: 0,
          missingRares: 0,
          missingUncommons: 0,
          missingCommons: 0,
          totalMissingCards: 0,
          priorityScore: 0,
          sampleCards: [],
          bonusSheetNote: bonusNote,
          decksImpacted: 0,
          _deckIds: new Set(),
          _seenCards: new Set(),
        };
        bySet.set(rawSet, entry);
      }

      entry._deckIds.add(deck.id);
      entry.decksImpacted = entry._deckIds.size;

      const cardKey = item.card.name.toLowerCase();
      if (!entry._seenCards.has(cardKey)) {
        entry._seenCards.add(cardKey);
        const rarity = item.card.rarity || 'common';
        if (rarity === 'mythic') {
          entry.missingMythics += 1;
          entry.priorityScore += 10;
        } else if (rarity === 'rare') {
          entry.missingRares += 1;
          entry.priorityScore += 6;
        } else if (rarity === 'uncommon') {
          entry.missingUncommons += 1;
          entry.priorityScore += 1.5;
        } else {
          entry.missingCommons += 1;
          entry.priorityScore += 0.5;
        }
        entry.totalMissingCards += 1;
        if (entry.sampleCards.length < 4 && (rarity === 'mythic' || rarity === 'rare' || entry.sampleCards.length < 2)) {
          entry.sampleCards.push(item.card.name);
        }
      } else {
        // Extra bonus if the same missing card helps multiple decks
        entry.priorityScore += 2;
      }
    }
  }

  return Array.from(bySet.values())
    .filter((r) => r.missingRares > 0 || r.missingMythics > 0)
    .sort((a, b) => b.priorityScore - a.priorityScore)
    .slice(0, 5)
    .map(({ _deckIds, _seenCards, ...rest }) => rest);
}
