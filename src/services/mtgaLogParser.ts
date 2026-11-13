import type { PlayerCollection, PlayerInventory } from '../types';

/**
 * Helper to safely extract JSON object substring from a line or block
 */
function extractJsonObject(str: string, startIndex: number): any | null {
  const openBrace = str.indexOf('{', startIndex);
  if (openBrace === -1) return null;

  let depth = 0;
  let inString = false;
  let escape = false;

  for (let i = openBrace; i < str.length; i++) {
    const char = str[i];

    if (escape) {
      escape = false;
      continue;
    }

    if (char === '\\') {
      escape = true;
      continue;
    }

    if (char === '"') {
      inString = !inString;
      continue;
    }

    if (!inString) {
      if (char === '{') {
        depth++;
      } else if (char === '}') {
        depth--;
        if (depth === 0) {
          const jsonSub = str.slice(openBrace, i + 1);
          try {
            return JSON.parse(jsonSub);
          } catch {
            return null;
          }
        }
      }
    }
  }

  return null;
}

/**
 * Parses MTGA Player.log text content to extract card collection and player inventory (wildcards, gold, gems)
 */
export function parseMtgaLog(logContent: string): PlayerCollection {
  let cards: Record<number, number> = {};
  let inventory: PlayerInventory = {
    wcCommon: 0,
    wcUncommon: 0,
    wcRare: 0,
    wcMythic: 0,
    gold: 0,
    gems: 0,
    vaultProgress: 0,
    lastUpdated: new Date().toISOString(),
  };
  let accountName: string | undefined;

  // 1. Scan for Account / ScreenName
  const screenNameRegex = /"(?:screenName|displayName)"\s*:\s*"([^"]+)"/g;
  let match: RegExpExecArray | null;
  while ((match = screenNameRegex.exec(logContent)) !== null) {
    if (match[1] && !match[1].startsWith('{')) {
      accountName = match[1];
    }
  }

  // 2. Scan for Inventory (GetPlayerInventory / PlayerInventory.GetPlayerInventory)
  // Search backward or iterate to get the latest inventory snapshot
  const inventoryMatches = [
    ...logContent.matchAll(/(?:GetPlayerInventory|PlayerInventory\.GetPlayerInventory|PlayerInventory\.Updated)[\s\S]{0,300}?(\{[\s\S]{10,800}?\})/g),
  ];

  for (const invMatch of inventoryMatches) {
    try {
      const parsed = JSON.parse(invMatch[1]);
      const payload = parsed.payload || parsed;
      const invObj = payload.inventory || payload;

      if (
        typeof invObj.wcRare === 'number' ||
        typeof invObj.wcMythic === 'number' ||
        typeof invObj.gold === 'number'
      ) {
        inventory = {
          wcCommon: invObj.wcCommon ?? inventory.wcCommon,
          wcUncommon: invObj.wcUncommon ?? inventory.wcUncommon,
          wcRare: invObj.wcRare ?? inventory.wcRare,
          wcMythic: invObj.wcMythic ?? inventory.wcMythic,
          gold: invObj.gold ?? inventory.gold,
          gems: invObj.gems ?? inventory.gems,
          vaultProgress: typeof invObj.vaultProgress === 'number' ? Math.round(invObj.vaultProgress * 10) / 10 : inventory.vaultProgress,
          lastUpdated: new Date().toISOString(),
        };
      }
    } catch {
      // ignore malformed snippet
    }
  }

  // Fallback direct scan for inventory fields if pattern didn't catch nested wrapper
  if (inventory.wcRare === 0 && inventory.wcMythic === 0) {
    const rawInvRegex = /"wcCommon"\s*:\s*(\d+)[\s\S]*?"wcUncommon"\s*:\s*(\d+)[\s\S]*?"wcRare"\s*:\s*(\d+)[\s\S]*?"wcMythic"\s*:\s*(\d+)/g;
    let rawMatch: RegExpExecArray | null;
    while ((rawMatch = rawInvRegex.exec(logContent)) !== null) {
      inventory.wcCommon = parseInt(rawMatch[1], 10);
      inventory.wcUncommon = parseInt(rawMatch[2], 10);
      inventory.wcRare = parseInt(rawMatch[3], 10);
      inventory.wcMythic = parseInt(rawMatch[4], 10);
    }

    const goldMatch = /"gold"\s*:\s*(\d+)/.exec(logContent);
    if (goldMatch) inventory.gold = parseInt(goldMatch[1], 10);

    const gemsMatch = /"gems"\s*:\s*(\d+)/.exec(logContent);
    if (gemsMatch) inventory.gems = parseInt(gemsMatch[1], 10);

    const vaultMatch = /"vaultProgress"\s*:\s*([\d.]+)/.exec(logContent);
    if (vaultMatch) inventory.vaultProgress = parseFloat(vaultMatch[1]);
  }

  // 3. Scan for Card Collection (GetPlayerCardsV3)
  // MTGA outputs `GetPlayerCardsV3` followed by a payload of `{ "arena_id": count, ... }`
  const cardsIndex = logContent.lastIndexOf('GetPlayerCardsV3');
  if (cardsIndex !== -1) {
    // Try extractJsonObject right after GetPlayerCardsV3
    const parsedObj = extractJsonObject(logContent, cardsIndex);
    if (parsedObj) {
      let rawCards = parsedObj.payload || parsedObj;
      if (typeof rawCards === 'string') {
        try {
          rawCards = JSON.parse(rawCards);
        } catch {
          // ignore
        }
      }

      if (rawCards && typeof rawCards === 'object') {
        const foundCards: Record<number, number> = {};
        for (const [key, val] of Object.entries(rawCards)) {
          const numId = parseInt(key, 10);
          const count = typeof val === 'number' ? val : parseInt(String(val), 10);
          if (!isNaN(numId) && !isNaN(count) && count > 0) {
            foundCards[numId] = count;
          }
        }
        if (Object.keys(foundCards).length > 0) {
          cards = foundCards;
        }
      }
    }
  }

  // Fallback: search for earlier GetPlayerCards if V3 wasn't found or was empty
  if (Object.keys(cards).length === 0) {
    const cardIndices = [...logContent.matchAll(/GetPlayerCards/g)];
    for (let i = cardIndices.length - 1; i >= 0; i--) {
      const idx = cardIndices[i].index;
      if (idx !== undefined) {
        const parsedObj = extractJsonObject(logContent, idx);
        if (parsedObj) {
          let rawCards = parsedObj.payload || parsedObj;
          if (typeof rawCards === 'string') {
            try {
              rawCards = JSON.parse(rawCards);
            } catch {
              // ignore
            }
          }
          if (rawCards && typeof rawCards === 'object') {
            const foundCards: Record<number, number> = {};
            for (const [key, val] of Object.entries(rawCards)) {
              const numId = parseInt(key, 10);
              const count = typeof val === 'number' ? val : parseInt(String(val), 10);
              if (!isNaN(numId) && !isNaN(count) && count > 0) {
                foundCards[numId] = count;
              }
            }
            if (Object.keys(foundCards).length > 0) {
              cards = foundCards;
              break;
            }
          }
        }
      }
    }
  }

  const totalUniqueCards = Object.keys(cards).length;
  const totalCards = Object.values(cards).reduce((acc, c) => acc + c, 0);

  return {
    cards,
    inventory,
    totalUniqueCards,
    totalCards,
    lastUpdated: new Date().toISOString(),
    accountName,
  };
}

/**
 * Reads a File chunk by chunk or as text depending on size to prevent mobile browser memory spikes
 */
export async function parseMtgaLogFile(
  file: File,
  onProgress?: (progressPercent: number) => void
): Promise<PlayerCollection> {
  // For files under 40MB, reading text directly is fast and memory safe in modern mobile WebViews
  if (file.size < 40 * 1024 * 1024) {
    onProgress?.(30);
    const text = await file.text();
    onProgress?.(70);
    const result = parseMtgaLog(text);
    onProgress?.(100);
    return result;
  }

  // For larger files, slice into chunks to extract the last 30MB where recent GetPlayerCardsV3 & GetPlayerInventory live
  onProgress?.(20);
  const tailSize = 30 * 1024 * 1024;
  const start = Math.max(0, file.size - tailSize);
  const tailBlob = file.slice(start, file.size);
  const text = await tailBlob.text();
  onProgress?.(80);
  const result = parseMtgaLog(text);
  onProgress?.(100);
  return result;
}
