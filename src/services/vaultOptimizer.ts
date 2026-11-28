import type { PlayerCollection } from '../types';
import { scryfallFetch } from './scryfallClient';

export interface SetVaultAnalysis {
  setCode: string;
  setName: string;
  totalCommons: number;
  commonsAt4x: number;
  totalUncommons: number;
  uncommonsAt4x: number;
  vaultPercentPerPack: number; // Max 1.10% per pack
  packsToCompleteVault: number | null;
}

export const ARENA_STORE_SETS: { code: string; name: string }[] = [
  { code: 'TLA', name: 'Avatar: The Last Airbender' },
  { code: 'EOE', name: 'Edge of Eternities' },
  { code: 'FIN', name: 'Final Fantasy' },
  { code: 'TDM', name: 'Tarkir: Dragonstorm' },
  { code: 'DFT', name: 'Aetherdrift' },
  { code: 'FDN', name: 'Foundations' },
  { code: 'DSK', name: 'Duskmourn: House of Horror' },
  { code: 'BLB', name: 'Bloomburrow' },
  { code: 'MH3', name: 'Modern Horizons 3' },
  { code: 'OTJ', name: 'Outlaws of Thunder Junction' },
  { code: 'MKM', name: 'Murders at Karlov Manor' },
  { code: 'LCI', name: 'The Lost Caverns of Ixalan' },
  { code: 'WOE', name: 'Wilds of Eldraine' },
  { code: 'LTR', name: 'The Lord of the Rings' },
  { code: 'MOM', name: 'March of the Machine' },
  { code: 'ONE', name: 'Phyrexia: All Will Be One' },
  { code: 'BRO', name: "The Brothers' War" },
  { code: 'DMU', name: 'Dominaria United' },
  { code: 'NEO', name: 'Kamigawa: Neon Dynasty' },
];

interface CachedSetCards {
  timestamp: number;
  commons: number[]; // arena_ids
  uncommons: number[]; // arena_ids
}

const CACHE_PREFIX = 'mtgatutor_vault_set_v1_';
const CACHE_TTL_MS = 7 * 24 * 60 * 60 * 1000;

async function fetchSetCommonsAndUncommons(setCode: string): Promise<CachedSetCards> {
  const cacheKey = `${CACHE_PREFIX}${setCode}`;
  try {
    const raw = localStorage.getItem(cacheKey);
    if (raw) {
      const parsed: CachedSetCards = JSON.parse(raw);
      if (Date.now() - parsed.timestamp < CACHE_TTL_MS && parsed.commons.length > 0) {
        return parsed;
      }
    }
  } catch {
    // ignore cache error
  }

  const commons: number[] = [];
  const uncommons: number[] = [];

  let nextUrl: string | null =
    `https://api.scryfall.com/cards/search?q=set%3A${setCode.toLowerCase()}+in%3Aarena+(rarity%3Acommon+or+rarity%3Auncommon)+-type%3Abasic`;

  while (nextUrl) {
    const res = await scryfallFetch(nextUrl);
    if (!res.ok) break;
    const json = await res.json();
    for (const card of json.data || []) {
      if (typeof card.arena_id === 'number') {
        if (card.rarity === 'common') commons.push(card.arena_id);
        else if (card.rarity === 'uncommon') uncommons.push(card.arena_id);
      }
    }
    nextUrl = json.has_more && json.next_page ? json.next_page : null;
  }

  const result: CachedSetCards = {
    timestamp: Date.now(),
    commons,
    uncommons,
  };

  try {
    localStorage.setItem(cacheKey, JSON.stringify(result));
  } catch {
    // ignore storage quota
  }

  return result;
}

/**
 * Analyzes which Arena Store set gives the highest Vault progress % per pack opened
 */
export async function analyzeVaultBySet(
  collection: PlayerCollection,
  onProgress?: (current: number, total: number) => void
): Promise<SetVaultAnalysis[]> {
  const results: SetVaultAnalysis[] = [];
  const currentVault = collection.inventory.vaultProgress || 0;
  const remainingVault = Math.max(0, 100 - currentVault);

  for (let i = 0; i < ARENA_STORE_SETS.length; i++) {
    const set = ARENA_STORE_SETS[i];
    if (onProgress) onProgress(i + 1, ARENA_STORE_SETS.length);

    try {
      const setCards = await fetchSetCommonsAndUncommons(set.code);
      if (setCards.commons.length === 0 && setCards.uncommons.length === 0) continue;

      let commonsAt4x = 0;
      for (const id of setCards.commons) {
        if ((collection.cards[id] || 0) >= 4) commonsAt4x++;
      }

      let uncommonsAt4x = 0;
      for (const id of setCards.uncommons) {
        if ((collection.cards[id] || 0) >= 4) uncommonsAt4x++;
      }

      const commonRatio = setCards.commons.length > 0 ? commonsAt4x / setCards.commons.length : 0;
      const uncommonRatio = setCards.uncommons.length > 0 ? uncommonsAt4x / setCards.uncommons.length : 0;

      // 5 Commons * 1pt (0.1%) + 2 Uncommons * 3pts (0.3%)
      // Max = 5*0.1 + 2*0.3 = 1.10% per pack
      const vaultPercentPerPack = Number(((5 * commonRatio * 0.1) + (2 * uncommonRatio * 0.3)).toFixed(2));

      const packsToCompleteVault =
        vaultPercentPerPack > 0 && remainingVault > 0
          ? Math.ceil(remainingVault / vaultPercentPerPack)
          : remainingVault === 0
          ? 0
          : null;

      results.push({
        setCode: set.code,
        setName: set.name,
        totalCommons: setCards.commons.length,
        commonsAt4x,
        totalUncommons: setCards.uncommons.length,
        uncommonsAt4x,
        vaultPercentPerPack,
        packsToCompleteVault,
      });
    } catch {
      // skip failed set
    }
  }

  return results.sort((a, b) => b.vaultPercentPerPack - a.vaultPercentPerPack);
}
