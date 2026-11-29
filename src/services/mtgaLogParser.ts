import type {
  CourseDeckActivity,
  MatchRecord,
  PlayerCollection,
  PlayerInventory,
  SeasonRankSummary,
} from '../types';
import { mergeIncomingMatchHistory } from './matchHistoryStorage';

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

  // 2. Scan for Inventory: prefer modern `InventoryInfo` (StartHook / EventJoin), fallback to legacy `GetPlayerInventory`
  const invInfoRegex = /"InventoryInfo"\s*:\s*/g;
  let invInfoMatch: RegExpExecArray | null;
  let foundModernInventory = false;
  while ((invInfoMatch = invInfoRegex.exec(logContent)) !== null) {
    const invObj = extractJsonObject(logContent, invInfoMatch.index + invInfoMatch[0].length);
    if (!invObj || typeof invObj !== 'object') continue;

    const hasModernFields =
      typeof invObj.WildCardCommons === 'number' ||
      typeof invObj.WildCardUnCommons === 'number' ||
      typeof invObj.WildCardRares === 'number' ||
      typeof invObj.WildCardMythics === 'number' ||
      typeof invObj.Gold === 'number' ||
      typeof invObj.Gems === 'number' ||
      typeof invObj.TotalVaultProgress === 'number';

    if (hasModernFields) {
      foundModernInventory = true;
      inventory = {
        wcCommon: Number(invObj.WildCardCommons ?? invObj.wcCommon ?? 0),
        wcUncommon: Number(invObj.WildCardUnCommons ?? invObj.wcUncommon ?? 0),
        wcRare: Number(invObj.WildCardRares ?? invObj.wcRare ?? 0),
        wcMythic: Number(invObj.WildCardMythics ?? invObj.wcMythic ?? 0),
        gold: Number(invObj.Gold ?? invObj.gold ?? 0),
        gems: Number(invObj.Gems ?? invObj.gems ?? 0),
        vaultProgress:
          typeof invObj.TotalVaultProgress === 'number'
            ? Math.round(invObj.TotalVaultProgress) / 10
            : typeof invObj.vaultProgress === 'number'
              ? Math.round(invObj.vaultProgress * 10) / 10
              : 0,
        lastUpdated: new Date().toISOString(),
      };
    }
  }

  if (!foundModernInventory) {
    // Legacy: Scan for GetPlayerInventory / PlayerInventory.GetPlayerInventory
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
    if (inventory.wcRare === 0 && inventory.wcMythic === 0 && inventory.wcCommon === 0) {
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

  // Fallback 2: Modern MTGA logs (post-deprecation of GetPlayerCardsV3) still include played decks
  // in StartHook (DeckSummaries + DecksInternal) and EventJoin/EventGetCoursesV2 (CourseDeck).
  // Restricting to played decks/events prevents importing unowned wishlist brews as owned cards.
  if (Object.keys(cards).length === 0) {
    const fallbackCards: Record<number, number> = {};
    const addDeckEntries = (deckObj: any) => {
      if (!deckObj || typeof deckObj !== 'object') return;
      for (const sec of ['MainDeck', 'Sideboard', 'CommandZone', 'Companions']) {
        const list = deckObj[sec];
        if (!Array.isArray(list)) continue;
        for (const item of list) {
          const cid = Number(item?.cardId);
          const qty = Number(item?.quantity);
          if (!isNaN(cid) && cid > 0 && !isNaN(qty) && qty > 0) {
            fallbackCards[cid] = Math.max(fallbackCards[cid] || 0, qty);
          }
        }
      }
    };

    const startHookMatches = [...logContent.matchAll(/<== StartHook/g)];
    for (const shMatch of startHookMatches) {
      if (shMatch.index === undefined) continue;
      const startHookObj = extractJsonObject(logContent, shMatch.index);
      const summaries = Array.isArray(startHookObj?.DeckSummaries) ? startHookObj.DeckSummaries : [];
      const decksInternal = startHookObj?.DecksInternal;
      if (decksInternal && typeof decksInternal === 'object') {
        const playedDeckIds = new Set<string>();
        for (const sum of summaries) {
          const attrs = Array.isArray(sum?.Attributes) ? sum.Attributes : [];
          const lastPlayed = attrs.find((a: any) => a?.name === 'LastPlayed')?.value;
          if (typeof lastPlayed === 'string' && !lastPlayed.includes('0001-01-01')) {
            if (sum?.DeckIdInternal) playedDeckIds.add(sum.DeckIdInternal);
          }
        }
        for (const [deckId, deckData] of Object.entries(decksInternal)) {
          if (playedDeckIds.size === 0 || playedDeckIds.has(deckId)) {
            addDeckEntries(deckData);
          }
        }
      }
    }

    const courseDeckRegex = /"CourseDeck"\s*:\s*/g;
    let courseMatch: RegExpExecArray | null;
    while ((courseMatch = courseDeckRegex.exec(logContent)) !== null) {
      const deckObj = extractJsonObject(logContent, courseMatch.index + courseMatch[0].length);
      addDeckEntries(deckObj);
    }

    if (Object.keys(fallbackCards).length > 0) {
      cards = fallbackCards;
    }
  }

  const totalUniqueCards = Object.keys(cards).length;
  const totalCards = Object.values(cards).reduce((acc, c) => acc + c, 0);

  // Extract Season Rank, Course Deck Activity, and Match Results from logContent
  try {
    const matchData = extractMatchDataFromLog(logContent, accountName);
    if (
      matchData.seasonRank ||
      matchData.courseActivity.length > 0 ||
      matchData.matches.length > 0
    ) {
      mergeIncomingMatchHistory(matchData);
    }
  } catch {
    // ignore match extraction errors
  }

  return {
    cards,
    inventory,
    totalUniqueCards,
    totalCards,
    lastUpdated: new Date().toISOString(),
    accountName,
  };
}

export function extractMatchDataFromLog(
  logContent: string,
  accountName?: string
): {
  seasonRank: SeasonRankSummary | null;
  courseActivity: CourseDeckActivity[];
  matches: MatchRecord[];
} {
  let seasonRank: SeasonRankSummary | null = null;
  const rankRegex = /"constructedSeasonOrdinal"\s*:\s*\d+/g;
  let rankMatch: RegExpExecArray | null;
  while ((rankMatch = rankRegex.exec(logContent)) !== null) {
    const startBrace = logContent.lastIndexOf('{', rankMatch.index);
    if (startBrace === -1) continue;
    const obj = extractJsonObject(logContent, startBrace);
    if (obj && typeof obj.constructedSeasonOrdinal === 'number') {
      seasonRank = {
        seasonOrdinal: Number(obj.constructedSeasonOrdinal),
        constructedClass: String(obj.constructedClass || 'Unranked'),
        constructedLevel: Number(obj.constructedLevel || 0),
        constructedStep: typeof obj.constructedStep === 'number' ? obj.constructedStep : undefined,
        constructedPercentile:
          typeof obj.constructedPercentile === 'number'
            ? Math.round(obj.constructedPercentile * 10) / 10
            : undefined,
        constructedMatchesWon: Number(obj.constructedMatchesWon || 0),
        constructedMatchesLost: Number(obj.constructedMatchesLost || 0),
        constructedMatchesDrawn: Number(obj.constructedMatchesDrawn || 0),
        limitedClass: obj.limitedClass ? String(obj.limitedClass) : undefined,
        limitedLevel: Number(obj.limitedLevel || 0),
        limitedStep: typeof obj.limitedStep === 'number' ? obj.limitedStep : undefined,
        limitedMatchesWon: Number(obj.limitedMatchesWon || 0),
        limitedMatchesLost: Number(obj.limitedMatchesLost || 0),
        limitedMatchesDrawn:
          typeof obj.limitedMatchesDrawn === 'number' ? obj.limitedMatchesDrawn : undefined,
        updatedAt: Date.now(),
      };
    }
  }

  const courseActivityMap = new Map<string, CourseDeckActivity>();
  const eventToDeckMap = new Map<string, CourseDeckActivity>();
  const coursesRegex = /"Courses"\s*:\s*\[/g;
  let cMatch: RegExpExecArray | null;
  while ((cMatch = coursesRegex.exec(logContent)) !== null) {
    const startBrace = logContent.lastIndexOf('{', cMatch.index);
    if (startBrace === -1) continue;
    const obj = extractJsonObject(logContent, startBrace);
    if (!obj || !Array.isArray(obj.Courses)) continue;
    for (const c of obj.Courses) {
      const summary = c?.CourseDeckSummary;
      if (!summary?.DeckId || !summary?.Name) continue;
      if (String(summary.Name).startsWith('?=?Loc/')) continue;
      const attrs: { name: string; value: string }[] = Array.isArray(summary.Attributes)
        ? summary.Attributes
        : [];
      const fmtAttr = attrs.find((a) => a.name === 'Format')?.value?.replace(/^"+|"+$/g, '');
      const lpAttr = attrs.find((a) => a.name === 'LastPlayed')?.value?.replace(/^"+|"+$/g, '');
      const act: CourseDeckActivity = {
        eventName: String(c.InternalEventName || ''),
        deckId: String(summary.DeckId),
        deckName: String(summary.Name),
        format: fmtAttr,
        lastPlayed: lpAttr,
        currentWins: typeof c.CurrentWins === 'number' ? c.CurrentWins : undefined,
        currentLosses: typeof c.CurrentLosses === 'number' ? c.CurrentLosses : undefined,
      };
      courseActivityMap.set(`${act.eventName}|${act.deckId}`, act);
      if (act.eventName) eventToDeckMap.set(act.eventName, act);
    }
  }

  const matches: MatchRecord[] = [];
  const seenMatchIds = new Set<string>();
  const roomRegex = /"matchGameRoomStateChangedEvent"\s*:\s*/g;
  let rMatch: RegExpExecArray | null;
  while ((rMatch = roomRegex.exec(logContent)) !== null) {
    const roomWrapper = extractJsonObject(logContent, rMatch.index + rMatch[0].length);
    const info = roomWrapper?.gameRoomInfo;
    const finalRes = info?.finalMatchResult;
    const cfg = info?.gameRoomConfig;
    if (!finalRes || !Array.isArray(finalRes.resultList)) continue;
    const matchId = String(finalRes.matchId || cfg?.matchId || '');
    if (!matchId || seenMatchIds.has(matchId)) continue;

    const matchEntry =
      finalRes.resultList.find((r: any) => r.scope === 'MatchScope_Match') ||
      finalRes.resultList[finalRes.resultList.length - 1];
    if (!matchEntry || typeof matchEntry.winningTeamId !== 'number') continue;

    const players: any[] = Array.isArray(cfg?.reservedPlayers) ? cfg.reservedPlayers : [];
    let myTeamId = 1;
    let opponentName: string | undefined;
    let eventName: string | undefined = cfg?.eventId;

    for (const p of players) {
      const pName = String(p.playerName || '');
      if (p.eventId && !eventName) eventName = String(p.eventId);
      if (accountName && pName === accountName) {
        myTeamId = Number(p.teamId || 1);
      } else if (pName && (!accountName || pName !== accountName)) {
        opponentName = pName;
      }
    }

    const courseDeck = eventName ? eventToDeckMap.get(eventName) : undefined;
    const result: 'win' | 'loss' = matchEntry.winningTeamId === myTeamId ? 'win' : 'loss';

    seenMatchIds.add(matchId);
    matches.push({
      id: matchId,
      timestamp: Date.now(),
      deckId: courseDeck?.deckId ? `mtga_${courseDeck.deckId}` : undefined,
      deckName: courseDeck?.deckName || eventName || 'Deck MTGA',
      format: courseDeck?.format,
      eventName,
      result,
      opponentName,
      source: 'log',
    });
  }

  return {
    seasonRank,
    courseActivity: Array.from(courseActivityMap.values()),
    matches,
  };
}

/**
 * Reads a File chunk by chunk or as text depending on size to prevent mobile browser memory spikes
 */
export async function parseMtgaLogFile(
  file: File,
  onProgress?: (progressPercent: number) => void
): Promise<PlayerCollection> {
  // Até 150 MB lê o arquivo inteiro: decks e cartas vistas ficam espalhados pelo log todo, e ler só o
  // final perdia ~2/3 das cartas num Player.log de 43 MB. Acima disso, só a cauda (memória do WebView).
  if (file.size < 150 * 1024 * 1024) {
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
