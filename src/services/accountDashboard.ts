import type { Deck, PlayerCollection, SeasonRankSummary } from '../types';
import { getDeckMatchStats, loadMatchHistoryStore } from './matchHistoryStorage';
import { getCachedCardMeta } from './scryfallImageCache';

export interface DeckRankEntry {
  deck: Deck;
  wins: number;
  losses: number;
  total: number;
  winratePct: number | null;
}

export interface AccountDashboardSummary {
  totalUniqueCards: number;
  totalCopies: number;
  decksCount: number;
  analyzedCardsCount: number;
  seasonRank: SeasonRankSummary | null;
  overallMatches: {
    wins: number;
    losses: number;
    total: number;
    winratePct: number | null;
    onPlayPct: number | null;
    onDrawPct: number | null;
    source: 'matches' | 'season' | 'events' | 'none';
  };
  bestDeck: DeckRankEntry | null;
  deckRankings: DeckRankEntry[];
  recentDecks: Deck[];
  rarityDistribution: Record<'mythic' | 'rare' | 'uncommon' | 'common', number>;
  colorDistribution: Record<'W' | 'U' | 'B' | 'R' | 'G' | 'C', number>;
  deckColorCounts: Record<'W' | 'U' | 'B' | 'R' | 'G', number>;
}

/**
 * Aggregates account-wide statistics across collection, saved decks, and recorded match/season history.
 */
export function computeAccountDashboard(
  collection: PlayerCollection | null,
  decks: Deck[]
): AccountDashboardSummary {
  const store = loadMatchHistoryStore();

  let wins = 0;
  let losses = 0;
  let playWins = 0;
  let playTotal = 0;
  let drawWins = 0;
  let drawTotal = 0;

  for (const m of store.matches) {
    if (m.result === 'win') wins++;
    else if (m.result === 'loss') losses++;
    if (m.onPlay === true) {
      playTotal++;
      if (m.result === 'win') playWins++;
    } else if (m.onPlay === false) {
      drawTotal++;
      if (m.result === 'win') drawWins++;
    }
  }

  let source: AccountDashboardSummary['overallMatches']['source'] =
    wins + losses > 0 ? 'matches' : 'none';

  // Fallback to Season Rank match totals from Player.log if per-match log is empty
  if (wins + losses === 0 && store.seasonRank) {
    const sr = store.seasonRank;
    const sWins = (sr.constructedMatchesWon || 0) + (sr.limitedMatchesWon || 0);
    const sLosses = (sr.constructedMatchesLost || 0) + (sr.limitedMatchesLost || 0);
    if (sWins + sLosses > 0) {
      wins = sWins;
      losses = sLosses;
      source = 'season';
    }
  }

  // Fallback to active course/event records if still 0
  if (wins + losses === 0 && store.courseActivity.length > 0) {
    let cWins = 0;
    let cLosses = 0;
    for (const c of store.courseActivity) {
      cWins += c.currentWins || 0;
      cLosses += c.currentLosses || 0;
    }
    if (cWins + cLosses > 0) {
      wins = cWins;
      losses = cLosses;
      source = 'events';
    }
  }

  const totalMatches = wins + losses;
  const deckRankings: DeckRankEntry[] = decks
    .map((deck) => {
      const st = getDeckMatchStats(deck, store);
      return {
        deck,
        wins: st.wins,
        losses: st.losses,
        total: st.total,
        winratePct: st.winratePct,
      };
    })
    .filter((d) => d.total > 0)
    .sort((a, b) => (b.winratePct ?? 0) - (a.winratePct ?? 0) || b.total - a.total);

  const bestDeck = deckRankings.find((d) => d.total >= 2) || deckRankings[0] || null;
  const recentDecks = [...decks]
    .sort((a, b) => (b.updatedAt || 0) - (a.updatedAt || 0))
    .slice(0, 5);

  const rarityDistribution = { mythic: 0, rare: 0, uncommon: 0, common: 0 };
  const colorDistribution = { W: 0, U: 0, B: 0, R: 0, G: 0, C: 0 };
  let analyzedCardsCount = 0;

  if (collection) {
    let arenaNameMap: Record<string, string> = {};
    try {
      const raw = localStorage.getItem('mtgatutor_arena_id_names_v1');
      if (raw) arenaNameMap = JSON.parse(raw);
    } catch { /* ignore */ }

    const seen = new Set<string>();
    const tallyMeta = (meta: { rarity?: string; color_identity?: string[]; colors?: string[] }) => {
      analyzedCardsCount++;
      const rar = (meta.rarity || 'common') as keyof typeof rarityDistribution;
      if (rarityDistribution[rar] !== undefined) rarityDistribution[rar]++;
      const ci = meta.color_identity || meta.colors || [];
      if (ci.length === 0) colorDistribution.C++;
      else {
        for (const c of ci) {
          const k = c.toUpperCase() as keyof typeof colorDistribution;
          if (colorDistribution[k] !== undefined) colorDistribution[k]++;
        }
      }
    };

    for (const [grpId, qty] of Object.entries(collection.cards || {})) {
      if (qty <= 0) continue;
      const name = arenaNameMap[grpId] || '';
      const meta = getCachedCardMeta(name, grpId, true);
      if (!meta) continue;
      if (name) {
        seen.add(name.toLowerCase());
        seen.add(name.toLowerCase().split(' // ')[0].trim());
      }
      tallyMeta(meta);
    }

    for (const [name, qty] of Object.entries(collection.cardNames || {})) {
      if (qty <= 0) continue;
      const lower = name.toLowerCase().trim();
      const front = lower.split(' // ')[0].trim();
      if (seen.has(lower) || seen.has(front)) continue;
      const meta = getCachedCardMeta(name);
      if (!meta) continue;
      seen.add(lower);
      seen.add(front);
      tallyMeta(meta);
    }
  }

  const deckColorCounts = { W: 0, U: 0, B: 0, R: 0, G: 0 };
  for (const d of decks) {
    const colors = new Set<string>();
    if (d.commander?.color_identity) {
      d.commander.color_identity.forEach((c) => colors.add(c.toUpperCase()));
    } else {
      d.cards.forEach((item) =>
        (item.card.color_identity || []).forEach((c) => colors.add(c.toUpperCase()))
      );
    }
    for (const c of colors) {
      if (c in deckColorCounts) {
        deckColorCounts[c as keyof typeof deckColorCounts]++;
      }
    }
  }

  return {
    totalUniqueCards: collection?.totalUniqueCards || 0,
    totalCopies: collection?.totalCards || 0,
    decksCount: decks.length,
    analyzedCardsCount,
    seasonRank: store.seasonRank,
    overallMatches: {
      wins,
      losses,
      total: totalMatches,
      winratePct: totalMatches > 0 ? Math.round((wins / totalMatches) * 100) : null,
      onPlayPct: playTotal > 0 ? Math.round((playWins / playTotal) * 100) : null,
      onDrawPct: drawTotal > 0 ? Math.round((drawWins / drawTotal) * 100) : null,
      source,
    },
    bestDeck,
    deckRankings: deckRankings.slice(0, 6),
    recentDecks,
    rarityDistribution,
    colorDistribution,
    deckColorCounts,
  };
}
