import React, { useEffect, useMemo, useState } from 'react';
import { ChevronDown, ChevronRight, Loader2, Package, Coins } from 'lucide-react';
import type { LocalCardEntry } from '../services/scryfallCardFilter';
import type { ScryfallSetInfo } from '../services/scryfallSets';
import { getPlayerCollection } from '../services/collectionStorage';
import { loadSavedDecks } from '../services/deckStorage';
import { computeGlobalPackRoi } from '../services/packRecommender';
import { MtgaRarityIcon } from './MtgaCurrencyIcons';
import { ManaIcon } from './ManaSymbols';
import { scryfallFetch } from '../services/scryfallClient';

interface CollectionSetProgressProps {
  entries: LocalCardEntry[];
  sets: ScryfallSetInfo[];
  activeSetCode: string;
  onSelectSet: (code: string) => void;
}

interface SetBreakdownTotals {
  totalUnique: number;
  rarity: Record<'common' | 'uncommon' | 'rare' | 'mythic', number>;
  color: Record<'W' | 'U' | 'B' | 'R' | 'G' | 'C', number>;
}

const SET_TOTALS_CACHE = new Map<string, SetBreakdownTotals>();

async function fetchArenaSetBreakdown(code: string): Promise<SetBreakdownTotals | null> {
  const upper = code.toUpperCase();
  const cached = SET_TOTALS_CACHE.get(upper);
  if (cached) return cached;

  const totals: SetBreakdownTotals = {
    totalUnique: 0,
    rarity: { common: 0, uncommon: 0, rare: 0, mythic: 0 },
    color: { W: 0, U: 0, B: 0, R: 0, G: 0, C: 0 },
  };

  try {
    let url: string | null =
      `https://api.scryfall.com/cards/search?q=${encodeURIComponent(`set:${upper.toLowerCase()} game:arena is:booster`)}&unique=cards`;
    let pages = 0;
    while (url && pages < 5) {
      pages++;
      const res: Response = await scryfallFetch(url);
      if (!res.ok) {
        if (pages === 1 && url.includes('is%3Abooster')) {
          url = `https://api.scryfall.com/cards/search?q=${encodeURIComponent(`set:${upper.toLowerCase()} game:arena`)}&unique=cards`;
          continue;
        }
        break;
      }
      const json: any = await res.json();
      const data = Array.isArray(json.data) ? json.data : [];
      for (const c of data) {
        totals.totalUnique++;
        const r = (c.rarity || 'common') as keyof SetBreakdownTotals['rarity'];
        if (totals.rarity[r] !== undefined) totals.rarity[r]++;
        const ci: string[] = Array.isArray(c.color_identity) ? c.color_identity : [];
        if (ci.length === 0) {
          totals.color.C++;
        } else {
          for (const col of ci) {
            const k = col.toUpperCase() as keyof SetBreakdownTotals['color'];
            if (totals.color[k] !== undefined) totals.color[k]++;
          }
        }
      }
      url = json.has_more && json.next_page ? json.next_page : null;
    }

    if (totals.totalUnique > 0) {
      SET_TOTALS_CACHE.set(upper, totals);
      return totals;
    }
    return null;
  } catch {
    return null;
  }
}

const EXCLUDED_SET_TYPES = new Set(['commander', 'promo', 'funny', 'minigame', 'token', 'memorabilia']);

export const CollectionSetProgress: React.FC<CollectionSetProgressProps> = ({
  entries,
  sets,
  activeSetCode,
  onSelectSet,
}) => {
  const [expanded, setExpanded] = useState(false);
  const [setTotals, setSetTotals] = useState<SetBreakdownTotals | null>(null);
  const [loadingTotals, setLoadingTotals] = useState(false);

  const setStats = useMemo(() => {
    const ownedBySet = new Map<string, Map<string, LocalCardEntry>>();
    for (const e of entries) {
      const code = (e.meta?.set || '').toUpperCase();
      if (!code) continue;
      if (!ownedBySet.has(code)) ownedBySet.set(code, new Map());
      const map = ownedBySet.get(code)!;
      const key = e.name.toLowerCase();
      const prev = map.get(key);
      if (!prev || e.qty > prev.qty) {
        map.set(key, e);
      }
    }

    const setMap = new Map<string, ScryfallSetInfo>();
    for (const s of sets) {
      setMap.set(s.code.toUpperCase(), s);
    }

    const list: {
      code: string;
      name: string;
      iconUrl?: string;
      ownedUnique: number;
      ownedCopies: number;
      totalUnique: number;
      totalCopies: number;
      pct: number;
      releasedAt: string;
      entriesList: LocalCardEntry[];
    }[] = [];

    const todayIso = new Date().toISOString().slice(0, 10);

    for (const [code, cardMap] of ownedBySet.entries()) {
      const info = setMap.get(code);
      if (info && EXCLUDED_SET_TYPES.has(info.set_type)) continue;
      if (info && info.set_type === 'masters' && !info.digital) continue;
      if (info?.released_at && info.released_at > todayIso) continue;
      if (info && info.card_count < 30) continue;

      const entriesList = Array.from(cardMap.values());
      const ownedUnique = entriesList.length;
      const ownedCopies = entriesList.reduce((sum, e) => sum + Math.min(4, Math.max(1, e.qty)), 0);
      const rawCount = info?.card_count || ownedUnique;
      const estimatedArenaUnique = rawCount > 360 ? 290 : rawCount;
      const totalUnique = Math.max(ownedUnique, estimatedArenaUnique);
      const totalCopies = totalUnique * 4;
      const pct = totalCopies > 0 ? Math.min(100, Number(((ownedCopies / totalCopies) * 100).toFixed(1))) : 0;

      list.push({
        code,
        name: info?.name || code,
        iconUrl: info?.icon_svg_uri,
        ownedUnique,
        ownedCopies,
        totalUnique,
        totalCopies,
        pct,
        releasedAt: info?.released_at || '',
        entriesList,
      });
    }

    return list.sort((a, b) => {
      const dateCmp = (b.releasedAt || '').localeCompare(a.releasedAt || '');
      if (dateCmp !== 0) return dateCmp;
      return b.ownedCopies - a.ownedCopies;
    });
  }, [entries, sets]);

  const activeSet = useMemo(
    () => setStats.find((s) => s.code === activeSetCode.toUpperCase()) || null,
    [setStats, activeSetCode]
  );

  useEffect(() => {
    if (!activeSet) {
      setSetTotals(null);
      return;
    }
    let cancelled = false;
    setLoadingTotals(true);
    fetchArenaSetBreakdown(activeSet.code)
      .then((res) => {
        if (!cancelled) setSetTotals(res);
      })
      .finally(() => {
        if (!cancelled) setLoadingTotals(false);
      });
    return () => {
      cancelled = true;
    };
  }, [activeSet?.code]);

  const activeBreakdown = useMemo(() => {
    if (!activeSet) return null;
    const rarityOwned = { common: 0, uncommon: 0, rare: 0, mythic: 0 };
    const colorOwned = { W: 0, U: 0, B: 0, R: 0, G: 0, C: 0 };

    for (const e of activeSet.entriesList) {
      const r = (e.meta?.rarity || 'common') as keyof typeof rarityOwned;
      if (rarityOwned[r] !== undefined) rarityOwned[r]++;
      const ci = e.meta?.color_identity || e.meta?.colors || [];
      if (ci.length === 0) {
        colorOwned.C++;
      } else {
        for (const col of ci) {
          const k = col.toUpperCase() as keyof typeof colorOwned;
          if (colorOwned[k] !== undefined) colorOwned[k]++;
        }
      }
    }

    const totalUnique = setTotals?.totalUnique || activeSet.totalUnique;
    const totalCopies = totalUnique * 4;
    const pct = totalCopies > 0 ? Math.min(100, Number(((activeSet.ownedCopies / totalCopies) * 100).toFixed(1))) : activeSet.pct;

    return {
      totalUnique,
      totalCopies,
      pct,
      rarityOwned,
      colorOwned,
      rarityTotal: setTotals?.rarity || {
        common: Math.max(rarityOwned.common, Math.round(totalUnique * 0.34)),
        uncommon: Math.max(rarityOwned.uncommon, Math.round(totalUnique * 0.34)),
        rare: Math.max(rarityOwned.rare, Math.round(totalUnique * 0.24)),
        mythic: Math.max(rarityOwned.mythic, Math.round(totalUnique * 0.08)),
      },
      colorTotal: setTotals?.color || {
        W: Math.max(colorOwned.W, Math.round(totalUnique * 0.18)),
        U: Math.max(colorOwned.U, Math.round(totalUnique * 0.18)),
        B: Math.max(colorOwned.B, Math.round(totalUnique * 0.18)),
        R: Math.max(colorOwned.R, Math.round(totalUnique * 0.18)),
        G: Math.max(colorOwned.G, Math.round(totalUnique * 0.18)),
        C: Math.max(colorOwned.C, Math.round(totalUnique * 0.12)),
      },
    };
  }, [activeSet, setTotals]);

  const packRoi = useMemo(() => {
    return computeGlobalPackRoi(loadSavedDecks(), getPlayerCollection());
  }, [entries.length]);

  if (setStats.length === 0) return null;

  const displayedSets = expanded ? setStats : setStats.slice(0, 3);

  return (
    <div className="bg-[#12141c] border border-white/[0.08] rounded-2xl overflow-hidden">
      <button
        type="button"
        onClick={() => setExpanded((prev) => !prev)}
        className="w-full px-4 py-2.5 flex items-center justify-between text-left hover:bg-white/[0.02] transition-colors"
      >
        <div className="flex items-center gap-2 text-xs font-bold text-zinc-200 min-w-0">
          <Package className="w-4 h-4 text-cyan-400 shrink-0" />
          <span className="truncate">Progresso por Coleção (Sets)</span>
          <span className="px-2 py-0.5 rounded-full bg-cyan-500/15 border border-cyan-500/30 text-[10px] text-cyan-200 font-semibold whitespace-nowrap shrink-0">
            {setStats.length} coleções
          </span>
        </div>
        <span className="flex items-center gap-1 text-[11px] font-semibold text-zinc-400 whitespace-nowrap shrink-0">
          <span>{expanded ? 'Recolher' : 'Ver todas'}</span>
          {expanded ? (
            <ChevronDown className="w-4 h-4" />
          ) : (
            <ChevronRight className="w-4 h-4" />
          )}
        </span>
      </button>

      {/* Circular MTGA Medallion Grid */}
      <div
        className={`px-4 pb-3.5 pt-2 border-t border-white/[0.05] grid gap-2.5 ${
          expanded
            ? 'grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 max-h-80 overflow-y-auto overscroll-contain'
            : 'grid-cols-1 md:grid-cols-3'
        }`}
      >
        {displayedSets.map((st) => {
          const isSelected = activeSetCode.toUpperCase() === st.code;
          const radius = 17;
          const circumference = 2 * Math.PI * radius;
          const strokeDashoffset = circumference - (Math.min(100, st.pct) / 100) * circumference;

          return (
            <button
              key={st.code}
              type="button"
              onClick={() => onSelectSet(isSelected ? '' : st.code)}
              className={`p-2.5 rounded-xl border text-left transition-all flex items-center gap-3 ${
                isSelected
                  ? 'bg-cyan-500/15 border-cyan-400/80 ring-1 ring-cyan-400/60 shadow-[0_0_22px_rgba(34,211,238,0.35)]'
                  : 'bg-zinc-950/65 border-white/[0.07] hover:border-cyan-400/40 hover:bg-zinc-900/80'
              }`}
            >
              {/* MTGA Circular Medallion Ring */}
              <div className="relative w-10 h-10 shrink-0 flex items-center justify-center">
                <svg className="w-10 h-10 -rotate-90" viewBox="0 0 40 40">
                  <circle
                    cx="20"
                    cy="20"
                    r={radius}
                    fill="rgba(9,9,11,0.85)"
                    stroke="rgba(255,255,255,0.12)"
                    strokeWidth="3"
                  />
                  <circle
                    cx="20"
                    cy="20"
                    r={radius}
                    fill="none"
                    stroke="#22d3ee"
                    strokeWidth="3"
                    strokeLinecap="round"
                    strokeDasharray={circumference}
                    strokeDashoffset={strokeDashoffset}
                    className={isSelected ? 'drop-shadow-[0_0_6px_rgba(34,211,238,0.9)]' : ''}
                  />
                </svg>
                <div className="absolute inset-0 flex items-center justify-center">
                  {st.iconUrl ? (
                    <img
                      src={st.iconUrl}
                      alt={st.code}
                      className={`w-4.5 h-4.5 invert transition-opacity ${
                        isSelected ? 'opacity-100' : 'opacity-85'
                      }`}
                      loading="lazy"
                    />
                  ) : (
                    <span className="text-[9px] font-bold text-zinc-200">{st.code}</span>
                  )}
                </div>
              </div>

              <div className="min-w-0 flex-1 space-y-1">
                <div className="flex items-center justify-between gap-2 text-[11px]">
                  <span className={`font-semibold truncate ${isSelected ? 'text-cyan-100' : 'text-zinc-100'}`}>
                    {st.name}
                  </span>
                  <span className={`font-bold shrink-0 ${isSelected ? 'text-cyan-300' : 'text-zinc-300'}`}>
                    {st.pct}%
                  </span>
                </div>
                <div className="w-full h-1.5 bg-zinc-800/90 rounded-full overflow-hidden">
                  <div
                    className={`h-full rounded-full transition-all bg-gradient-to-r from-cyan-500 to-sky-300 ${
                      isSelected ? 'shadow-[0_0_8px_rgba(34,211,238,0.85)]' : ''
                    }`}
                    style={{ width: `${Math.max(2, st.pct)}%` }}
                  />
                </div>
                <div className="flex items-center justify-between text-[10px] text-zinc-400">
                  <span>{st.code}</span>
                  <span className="font-mono">
                    {st.ownedCopies.toLocaleString('pt-BR')}/{st.totalCopies.toLocaleString('pt-BR')}
                  </span>
                </div>
              </div>
            </button>
          );
        })}
      </div>

      {/* MTGA Detailed Breakdown for Selected Set */}
      {activeSet && activeBreakdown && (
        <div className="px-4 py-3.5 border-t border-cyan-500/25 bg-gradient-to-b from-cyan-950/25 to-zinc-950/80 space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2.5">
              {activeSet.iconUrl && (
                <img
                  src={activeSet.iconUrl}
                  alt={activeSet.code}
                  className="w-6 h-6 invert opacity-95 drop-shadow-[0_0_8px_rgba(34,211,238,0.5)]"
                />
              )}
              <div>
                <h4 className="text-sm font-bold text-white flex items-center gap-2">
                  <span>{activeSet.name}</span>
                  <span className="text-xs font-semibold text-cyan-300">{activeBreakdown.pct}%</span>
                </h4>
                {activeSet.releasedAt && (
                  <p className="text-[11px] text-zinc-400">
                    Lançamento: {new Date(`${activeSet.releasedAt}T12:00:00Z`).toLocaleDateString('pt-BR', { day: '2-digit', month: 'long', year: 'numeric' })}
                  </p>
                )}
              </div>
            </div>

            <div className="flex items-center gap-2 text-xs font-mono text-zinc-300">
              {loadingTotals && <Loader2 className="w-3.5 h-3.5 animate-spin text-cyan-400" />}
              <span>
                {activeSet.ownedCopies.toLocaleString('pt-BR')} / {activeBreakdown.totalCopies.toLocaleString('pt-BR')} cópias
              </span>
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
            {/* Rarities */}
            <div className="space-y-1.5">
              {(['common', 'uncommon', 'rare', 'mythic'] as const).map((rar) => {
                const owned = activeBreakdown.rarityOwned[rar];
                const total = Math.max(owned, activeBreakdown.rarityTotal[rar]);
                const pct = total > 0 ? Math.min(100, (owned / total) * 100) : 0;
                return (
                  <div key={rar} className="flex items-center gap-2 text-[11px]">
                    <MtgaRarityIcon rarity={rar} className="w-3.5 h-4 shrink-0" />
                    <span className="w-12 font-mono text-zinc-300 shrink-0">
                      {owned}/{total}
                    </span>
                    <div className="flex-1 h-2 bg-zinc-900 rounded-full overflow-hidden border border-white/[0.06]">
                      <div
                        className="h-full bg-gradient-to-r from-cyan-500 to-sky-300 shadow-[0_0_8px_rgba(34,211,238,0.65)] rounded-full transition-all"
                        style={{ width: `${pct}%` }}
                      />
                    </div>
                  </div>
                );
              })}
            </div>

            {/* Colors */}
            <div className="space-y-1.5">
              {(['W', 'U', 'B', 'R', 'G', 'C'] as const).map((col) => {
                const owned = activeBreakdown.colorOwned[col];
                const total = Math.max(owned, activeBreakdown.colorTotal[col]);
                const pct = total > 0 ? Math.min(100, (owned / total) * 100) : 0;
                return (
                  <div key={col} className="flex items-center gap-2 text-[11px]">
                    <ManaIcon color={col} size="xs" />
                    <span className="w-12 font-mono text-zinc-300 shrink-0">
                      {owned}/{total}
                    </span>
                    <div className="flex-1 h-2 bg-zinc-900 rounded-full overflow-hidden border border-white/[0.06]">
                      <div
                        className="h-full bg-gradient-to-r from-cyan-500 to-sky-300 shadow-[0_0_8px_rgba(34,211,238,0.65)] rounded-full transition-all"
                        style={{ width: `${pct}%` }}
                      />
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      )}

      {expanded && packRoi.length > 0 && (
        <div className="px-4 py-3 border-t border-white/[0.06] bg-amber-950/15 space-y-2">
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-bold uppercase tracking-wider text-amber-300 flex items-center gap-1.5">
              <Coins className="w-3.5 h-3.5" />
              Onde Gastar Ouro (Melhores Pacotes p/ Seus Decks)
            </span>
            <span className="text-[10px] text-zinc-400">Toque para filtrar a coleção</span>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2">
            {packRoi.map((roi) => (
              <button
                key={roi.setCode}
                type="button"
                onClick={() => onSelectSet(roi.setCode)}
                className="text-left p-2.5 rounded-xl bg-zinc-950/70 hover:bg-zinc-900 border border-amber-500/25 hover:border-amber-400/50 transition-colors space-y-1"
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs font-bold text-white truncate">
                    {roi.setCode} — {roi.setName}
                  </span>
                  <span className="text-[10px] px-1.5 py-0.5 rounded bg-amber-500/20 text-amber-300 font-bold shrink-0">
                    {roi.decksImpacted} deck(s)
                  </span>
                </div>
                <div className="text-[10px] text-zinc-400">
                  Faltam <strong className="text-amber-300">{roi.missingMythics}M</strong> •{' '}
                  <strong className="text-amber-200">{roi.missingRares}R</strong> ({roi.sampleCards.slice(0, 2).join(', ')})
                </div>
              </button>
            ))}
          </div>
        </div>
      )}
    </div>
  );
};
