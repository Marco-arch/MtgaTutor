import type {
  CourseDeckActivity,
  Deck,
  MatchHistoryStoreData,
  MatchRecord,
  SeasonRankSummary,
} from '../types';

const STORAGE_KEY = 'mtgatutor_match_history_v1';

export interface DeckMatchStats {
  wins: number;
  losses: number;
  draws: number;
  total: number;
  winratePct: number | null;
  onPlayWins: number;
  onPlayTotal: number;
  onPlayWinratePct: number | null;
  onDrawWins: number;
  onDrawTotal: number;
  onDrawWinratePct: number | null;
  lastPlayedIso: string | null;
  lastEventName: string | null;
  recentMatches: MatchRecord[];
  byOpponentColor: Record<string, { wins: number; losses: number; total: number; winratePct: number }>;
}

function normalizeDeckKey(val?: string): string {
  return String(val || '')
    .toLowerCase()
    .replace(/^mtga_/, '')
    .trim();
}

export function loadMatchHistoryStore(): MatchHistoryStoreData {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) {
      return { seasonRank: null, courseActivity: [], matches: [], updatedAt: 0 };
    }
    const parsed = JSON.parse(raw);
    return {
      seasonRank: parsed?.seasonRank || null,
      courseActivity: Array.isArray(parsed?.courseActivity) ? parsed.courseActivity : [],
      matches: Array.isArray(parsed?.matches) ? parsed.matches : [],
      updatedAt: typeof parsed?.updatedAt === 'number' ? parsed.updatedAt : 0,
    };
  } catch {
    return { seasonRank: null, courseActivity: [], matches: [], updatedAt: 0 };
  }
}

export function saveMatchHistoryStore(data: MatchHistoryStoreData): MatchHistoryStoreData {
  const clean: MatchHistoryStoreData = {
    seasonRank: data.seasonRank || null,
    courseActivity: Array.isArray(data.courseActivity) ? data.courseActivity : [],
    matches: [...(data.matches || [])]
      .sort((a, b) => (b.timestamp || 0) - (a.timestamp || 0))
      .slice(0, 600),
    updatedAt: Math.max(data.updatedAt || 0, Date.now()),
  };
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(clean));
    if (typeof window !== 'undefined') {
      window.dispatchEvent(new CustomEvent('mtga_matches_updated', { detail: clean }));
    }
  } catch {
    // ignore quota error
  }
  return clean;
}

export function mergeIncomingMatchHistory(incoming: Partial<MatchHistoryStoreData>): MatchHistoryStoreData {
  const current = loadMatchHistoryStore();

  let seasonRank = current.seasonRank;
  if (incoming.seasonRank) {
    const incMatches =
      (incoming.seasonRank.constructedMatchesWon || 0) +
      (incoming.seasonRank.constructedMatchesLost || 0) +
      (incoming.seasonRank.limitedMatchesWon || 0) +
      (incoming.seasonRank.limitedMatchesLost || 0);
    const curMatches = seasonRank
      ? (seasonRank.constructedMatchesWon || 0) +
        (seasonRank.constructedMatchesLost || 0) +
        (seasonRank.limitedMatchesWon || 0) +
        (seasonRank.limitedMatchesLost || 0)
      : -1;
    if (
      !seasonRank ||
      (incoming.seasonRank.seasonOrdinal || 0) > (seasonRank.seasonOrdinal || 0) ||
      incMatches >= curMatches
    ) {
      seasonRank = {
        ...incoming.seasonRank,
        updatedAt: incoming.seasonRank.updatedAt || Date.now(),
      };
    }
  }

  // Merge course activity by eventName + deckId
  const activityMap = new Map<string, CourseDeckActivity>();
  for (const act of current.courseActivity) {
    if (act?.eventName || act?.deckId) {
      activityMap.set(`${act.eventName}|${act.deckId}`, act);
    }
  }
  if (Array.isArray(incoming.courseActivity)) {
    for (const act of incoming.courseActivity) {
      if (act?.eventName || act?.deckId) {
        activityMap.set(`${act.eventName}|${act.deckId}`, act);
      }
    }
  }

  // Merge matches by id (deduplicate)
  const matchMap = new Map<string, MatchRecord>();
  for (const m of current.matches) {
    if (m?.id) matchMap.set(m.id, m);
  }
  if (Array.isArray(incoming.matches)) {
    for (const m of incoming.matches) {
      if (m?.id) {
        const existing = matchMap.get(m.id);
        matchMap.set(m.id, existing ? { ...existing, ...m } : m);
      }
    }
  }

  return saveMatchHistoryStore({
    seasonRank,
    courseActivity: Array.from(activityMap.values()),
    matches: Array.from(matchMap.values()),
    updatedAt: Math.max(current.updatedAt, incoming.updatedAt || 0, Date.now()),
  });
}

export function addManualMatchRecord(params: {
  deck: Deck;
  result: 'win' | 'loss' | 'draw';
  opponentName?: string;
  opponentColors?: string[];
  opponentCommander?: string;
  onPlay?: boolean;
  turns?: number;
  notes?: string;
}): MatchHistoryStoreData {
  const current = loadMatchHistoryStore();
  const record: MatchRecord = {
    id: `manual-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
    timestamp: Date.now(),
    deckId: params.deck.id,
    deckName: params.deck.name,
    format: params.deck.format,
    result: params.result,
    opponentName: params.opponentName?.trim() || undefined,
    opponentColors: params.opponentColors?.length ? params.opponentColors : undefined,
    opponentCommander: params.opponentCommander?.trim() || undefined,
    onPlay: params.onPlay,
    turns: params.turns && params.turns > 0 ? params.turns : undefined,
    notes: params.notes?.trim() || undefined,
    source: 'manual',
  };
  return saveMatchHistoryStore({
    ...current,
    matches: [record, ...current.matches],
    updatedAt: Date.now(),
  });
}

export function deleteMatchRecord(matchId: string): MatchHistoryStoreData {
  const current = loadMatchHistoryStore();
  return saveMatchHistoryStore({
    ...current,
    matches: current.matches.filter((m) => m.id !== matchId),
    updatedAt: Date.now(),
  });
}

export function getDeckMatchStats(
  deck: Pick<Deck, 'id' | 'name'>,
  store?: MatchHistoryStoreData
): DeckMatchStats {
  const data = store || loadMatchHistoryStore();
  const targetId = normalizeDeckKey(deck.id);
  const targetName = normalizeDeckKey(deck.name);

  const deckMatches = data.matches.filter((m) => {
    const mId = normalizeDeckKey(m.deckId);
    const mName = normalizeDeckKey(m.deckName);
    if (targetId && mId && targetId === mId) return true;
    if (targetName && mName && targetName === mName) return true;
    return false;
  });

  let wins = 0;
  let losses = 0;
  let draws = 0;
  let onPlayWins = 0;
  let onPlayTotal = 0;
  let onDrawWins = 0;
  let onDrawTotal = 0;
  const colorStats: Record<string, { wins: number; losses: number; total: number; winratePct: number }> = {};

  for (const m of deckMatches) {
    if (m.result === 'win') wins++;
    else if (m.result === 'loss') losses++;
    else draws++;

    if (m.onPlay === true) {
      onPlayTotal++;
      if (m.result === 'win') onPlayWins++;
    } else if (m.onPlay === false) {
      onDrawTotal++;
      if (m.result === 'win') onDrawWins++;
    }

    for (const col of m.opponentColors || []) {
      const c = col.toUpperCase();
      if (!colorStats[c]) {
        colorStats[c] = { wins: 0, losses: 0, total: 0, winratePct: 0 };
      }
      colorStats[c].total++;
      if (m.result === 'win') colorStats[c].wins++;
      else if (m.result === 'loss') colorStats[c].losses++;
      colorStats[c].winratePct = Math.round((colorStats[c].wins / colorStats[c].total) * 100);
    }
  }

  // Also check CourseDeckActivity for official LastPlayed timestamp & active event wins/losses if no individual match records exist yet
  let lastPlayedIso: string | null = null;
  let lastEventName: string | null = null;
  for (const act of data.courseActivity) {
    const aId = normalizeDeckKey(act.deckId);
    const aName = normalizeDeckKey(act.deckName);
    if ((targetId && aId === targetId) || (targetName && aName === targetName)) {
      if (act.lastPlayed) {
        const cleanIso = act.lastPlayed.replace(/^"+|"+$/g, '');
        if (!lastPlayedIso || cleanIso > lastPlayedIso) {
          lastPlayedIso = cleanIso;
          lastEventName = act.eventName || null;
        }
      } else if (!lastEventName && act.eventName) {
        lastEventName = act.eventName;
      }
      if (deckMatches.length === 0 && ((act.currentWins || 0) > 0 || (act.currentLosses || 0) > 0)) {
        wins += act.currentWins || 0;
        losses += act.currentLosses || 0;
      }
    }
  }

  if (deckMatches.length > 0 && deckMatches[0].timestamp) {
    const latestMatchIso = new Date(deckMatches[0].timestamp).toISOString();
    if (!lastPlayedIso || latestMatchIso > lastPlayedIso) {
      lastPlayedIso = latestMatchIso;
    }
    if (!lastEventName && deckMatches[0].eventName) {
      lastEventName = deckMatches[0].eventName;
    }
  }

  const total = wins + losses + draws;
  const decisive = wins + losses;
  const winratePct = decisive > 0 ? Math.round((wins / decisive) * 100) : null;

  return {
    wins,
    losses,
    draws,
    total,
    winratePct,
    onPlayWins,
    onPlayTotal,
    onPlayWinratePct: onPlayTotal > 0 ? Math.round((onPlayWins / onPlayTotal) * 100) : null,
    onDrawWins,
    onDrawTotal,
    onDrawWinratePct: onDrawTotal > 0 ? Math.round((onDrawWins / onDrawTotal) * 100) : null,
    lastPlayedIso,
    lastEventName,
    recentMatches: deckMatches.slice(0, 30),
    byOpponentColor: colorStats,
  };
}

export function getSeasonConstructedWinrate(rank: SeasonRankSummary | null): {
  total: number;
  winratePct: number;
} | null {
  if (!rank) return null;
  const w = rank.constructedMatchesWon || 0;
  const l = rank.constructedMatchesLost || 0;
  const d = rank.constructedMatchesDrawn || 0;
  const total = w + l + d;
  if (total === 0) return null;
  return {
    total,
    winratePct: Math.round((w / Math.max(1, w + l)) * 1000) / 10,
  };
}
