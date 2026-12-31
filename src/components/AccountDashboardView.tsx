import React from 'react';
import type { Deck, PlayerCollection } from '../types';
import { computeAccountDashboard, listOwnedCards } from '../services/accountDashboard';
import { resolveCardImagesBatch, whenCardCacheReady } from '../services/scryfallImageCache';
import { MtgaGemIcon, MtgaGoldIcon, MtgaRarityIcon } from './MtgaCurrencyIcons';
import { ManaIcon } from './ManaSymbols';
import { ArrowUpRight } from 'lucide-react';
import { APP_LOCALE, RESULT_LETTERS } from '../i18n/lang';

interface AccountDashboardViewProps {
  collection: PlayerCollection | null;
  decks: Deck[];
  onSelectDeck: (deck: Deck) => void;
  onOpenSync: () => void;
}

const COLOR_BAR_STYLES: Record<
  'W' | 'U' | 'B' | 'R' | 'G' | 'C',
  { label: string; bar: string; segment: string }
> = {
  W: { label: 'Branco', bar: 'bg-accent-200', segment: 'bg-accent-200' },
  U: { label: 'Azul', bar: 'bg-sky-400', segment: 'bg-sky-400' },
  B: { label: 'Preto', bar: 'bg-zinc-400', segment: 'bg-zinc-500' },
  R: { label: 'Vermelho', bar: 'bg-rose-500', segment: 'bg-rose-500' },
  G: { label: 'Verde', bar: 'bg-emerald-400', segment: 'bg-emerald-400' },
  C: { label: 'Incolor', bar: 'bg-slate-400', segment: 'bg-slate-500' },
};

const RARITY_STYLES: Record<
  'mythic' | 'rare' | 'uncommon' | 'common',
  { label: string; bar: string }
> = {
  mythic: { label: 'Míticas', bar: 'bg-orange-400' },
  rare: { label: 'Raras', bar: 'bg-accent-400' },
  uncommon: { label: 'Incomuns', bar: 'bg-sky-300' },
  common: { label: 'Comuns', bar: 'bg-zinc-400' },
};

export const AccountDashboardView: React.FC<AccountDashboardViewProps> = ({
  collection,
  decks,
  onSelectDeck,
  onOpenSync,
}) => {
  // Cor e raridade dependem dos dados das cartas: busca aqui o que faltar, sem exigir abrir a Coleção.
  const [cardDataTick, setCardDataTick] = React.useState(0);
  React.useEffect(() => {
    const owned = listOwnedCards(collection);
    if (owned.length === 0) return;
    let cancelled = false;
    const refresh = () => {
      if (!cancelled) setCardDataTick((t) => t + 1);
    };
    whenCardCacheReady()
      .then(() => {
        refresh();
        return cancelled ? false : resolveCardImagesBatch(owned, refresh);
      })
      .catch(() => false)
      .finally(refresh);
    return () => {
      cancelled = true;
    };
  }, [collection]);

  const summary = React.useMemo(
    () => computeAccountDashboard(collection, decks),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [collection, decks, cardDataTick]
  );
  const catalogPending = summary.analyzedCardsCount < summary.ownedCardsCount;

  const colorOrder = ['W', 'U', 'B', 'R', 'G', 'C'] as const;
  const totalColorHits = Math.max(
    1,
    colorOrder.reduce((acc, k) => acc + summary.colorDistribution[k], 0)
  );
  const maxColorHit = Math.max(
    1,
    ...colorOrder.map((k) => summary.colorDistribution[k])
  );

  const rarityOrder = ['mythic', 'rare', 'uncommon', 'common'] as const;
  const totalRarityHits = Math.max(
    1,
    rarityOrder.reduce((acc, k) => acc + summary.rarityDistribution[k], 0)
  );
  const maxRarityHit = Math.max(
    1,
    ...rarityOrder.map((k) => summary.rarityDistribution[k])
  );

  const maxDeckColor = Math.max(1, ...Object.values(summary.deckColorCounts));

  // SVG Radial Gauge for Winrate
  const wr = summary.overallMatches.winratePct ?? 0;
  const radius = 34;
  const circumference = 2 * Math.PI * radius;
  const dashOffset =
    summary.overallMatches.winratePct !== null
      ? circumference - (wr / 100) * circumference
      : circumference;

  const vaultPct = Math.min(100, collection?.inventory.vaultProgress ?? 0);

  return (
    <div className="space-y-4">
      {/* Ambient Telemetry Header */}
      <div className="relative overflow-hidden rounded-2xl border border-white/[0.08] bg-[#0b0d14] p-5 shadow-2xl">
        <div
          className="pointer-events-none absolute -top-24 -right-24 h-64 w-64 rounded-full opacity-25 blur-3xl"
          style={{
            background: 'radial-gradient(circle, rgba(34,211,238,0.55) 0%, rgba(124,58,237,0.2) 60%, transparent 100%)',
          }}
        />
        <div className="relative flex flex-wrap items-center justify-between gap-4">
          <div>
            <div className="flex items-center gap-2">
              <span className="h-2 w-2 rounded-full bg-sky-400 shadow-[0_0_8px_rgba(34,211,238,0.9)]" />
              <span className="text-[11px] font-bold uppercase tracking-[0.2em] text-sky-300/90">
                Telemetria da Conta
              </span>
            </div>
            <h2 className="mt-1 text-lg font-bold tracking-tight text-white">
              Painel Geral MTG Arena
            </h2>
            <p className="text-xs text-zinc-400">
              {collection
                ? `Última sincronização: ${new Date(collection.lastUpdated).toLocaleString(APP_LOCALE, {
                    day: '2-digit',
                    month: 'short',
                    hour: '2-digit',
                    minute: '2-digit',
                  })}`
                : 'Conecte seu Player.log para carregar métricas da conta.'}
            </p>
          </div>

          <button
            type="button"
            onClick={onOpenSync}
            className="rounded-xl border border-sky-400/30 bg-sky-500/10 px-3.5 py-2 text-xs font-semibold text-sky-200 transition-colors hover:bg-sky-500/20"
          >
            {collection ? 'Atualizar Sync' : 'Sincronizar Conta'}
          </button>
        </div>
      </div>

      {/* Bento Row 1: 4 Telemetry Cards */}
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-4">
        {/* 1. Winrate Radial Gauge */}
        <div className="rounded-2xl border border-white/[0.08] bg-canvas/90 p-4 backdrop-blur-md flex items-center gap-4">
          <div className="relative h-20 w-20 shrink-0">
            <svg className="h-full w-full -rotate-90" viewBox="0 0 80 80">
              <circle
                cx="40"
                cy="40"
                r={radius}
                fill="none"
                stroke="rgba(255,255,255,0.07)"
                strokeWidth="7"
              />
              <circle
                cx="40"
                cy="40"
                r={radius}
                fill="none"
                stroke="url(#wrGrad)"
                strokeWidth="7"
                strokeLinecap="round"
                strokeDasharray={circumference}
                strokeDashoffset={dashOffset}
              />
              <defs>
                <linearGradient id="wrGrad" x1="0" y1="0" x2="1" y2="1">
                  <stop offset="0%" stopColor="#22d3ee" />
                  <stop offset="100%" stopColor="#34d399" />
                </linearGradient>
              </defs>
            </svg>
            <div className="absolute inset-0 flex flex-col items-center justify-center">
              <span className="text-base font-black tabular-nums text-white">
                {summary.overallMatches.winratePct !== null
                  ? `${summary.overallMatches.winratePct}%`
                  : '—'}
              </span>
            </div>
          </div>

          <div className="min-w-0 flex-1 space-y-1">
            <div className="text-[11px] font-bold uppercase tracking-wider text-zinc-400">
              Winrate Geral
            </div>
            <div className="text-sm font-bold tabular-nums text-white">
              {summary.overallMatches.total > 0
                ? `${summary.overallMatches.wins}${RESULT_LETTERS.win} – ${summary.overallMatches.losses}${RESULT_LETTERS.loss}`
                : 'Sem partidas'}
            </div>
            <div className="text-[11px] text-zinc-400">
              {summary.overallMatches.source === 'matches' && (
                <span>
                  Play {summary.overallMatches.onPlayPct ?? '—'}% • Draw{' '}
                  {summary.overallMatches.onDrawPct ?? '—'}%
                </span>
              )}
              {summary.overallMatches.source === 'season' && (
                <span className="text-sky-300/90">Partidas ranqueadas da temporada</span>
              )}
              {summary.overallMatches.source === 'events' && (
                <span className="text-sky-300/90">Baseado em Eventos ativos</span>
              )}
              {summary.overallMatches.source === 'none' && (
                <span>Jogue no PC ou registre V/D no deck</span>
              )}
            </div>
          </div>
        </div>

        {/* 2. Season Rank */}
        <div className="rounded-2xl border border-white/[0.08] bg-canvas/90 p-4 backdrop-blur-md flex flex-col justify-between">
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-bold uppercase tracking-wider text-zinc-400">
              Rank da Temporada
            </span>
            {summary.seasonRank?.constructedPercentile ? (
              <span className="rounded-full bg-accent-500/15 px-2 py-0.5 text-[11px] font-bold text-accent-300 tabular-nums">
                Top {summary.seasonRank.constructedPercentile}%
              </span>
            ) : null}
          </div>

          <div className="mt-2 space-y-1.5">
            <div className="flex items-baseline justify-between">
              <span className="text-xs text-zinc-400">Constructed</span>
              <span className="text-sm font-bold text-white">
                {summary.seasonRank?.constructedClass
                  ? `${summary.seasonRank.constructedClass} ${summary.seasonRank.constructedLevel || ''}`.trim()
                  : 'Não registrado'}
              </span>
            </div>
            <div className="flex items-baseline justify-between">
              <span className="text-xs text-zinc-400">Limited</span>
              <span className="text-sm font-semibold text-zinc-200">
                {summary.seasonRank?.limitedClass
                  ? `${summary.seasonRank.limitedClass} ${summary.seasonRank.limitedLevel || ''}`.trim()
                  : '—'}
              </span>
            </div>
          </div>
        </div>

        {/* 3. Economy & Vault */}
        <div className="rounded-2xl border border-white/[0.08] bg-canvas/90 p-4 backdrop-blur-md flex flex-col justify-between space-y-2.5">
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-bold uppercase tracking-wider text-zinc-400">
              Economia & Cofre
            </span>
            <span className="text-xs font-bold tabular-nums text-accent-300">
              Cofre {vaultPct.toFixed(1)}%
            </span>
          </div>

          <div className="h-1.5 w-full overflow-hidden rounded-full bg-zinc-900">
            <div
              className="h-full rounded-full bg-gradient-to-r from-accent-500 to-yellow-300"
              style={{ width: `${vaultPct}%` }}
            />
          </div>

          {collection ? (
            <div className="flex flex-wrap items-center justify-between gap-2 pt-0.5 text-xs">
              <div className="flex items-center gap-3 font-bold tabular-nums text-white">
                <span className="flex items-center gap-1">
                  <MtgaGoldIcon className="h-3.5 w-3.5" />
                  {collection.inventory.gold.toLocaleString(APP_LOCALE)}
                </span>
                <span className="flex items-center gap-1">
                  <MtgaGemIcon className="h-3.5 w-3.5" />
                  {collection.inventory.gems.toLocaleString(APP_LOCALE)}
                </span>
              </div>
              <div className="flex items-center gap-2 text-[11px] font-semibold tabular-nums text-zinc-300">
                <span className="flex items-center gap-0.5">
                  <MtgaRarityIcon rarity="mythic" className="h-3 w-3" />
                  {collection.inventory.wcMythic}
                </span>
                <span className="flex items-center gap-0.5">
                  <MtgaRarityIcon rarity="rare" className="h-3 w-3" />
                  {collection.inventory.wcRare}
                </span>
                <span className="flex items-center gap-0.5">
                  <MtgaRarityIcon rarity="uncommon" className="h-3 w-3" />
                  {collection.inventory.wcUncommon}
                </span>
                <span className="flex items-center gap-0.5">
                  <MtgaRarityIcon rarity="common" className="h-3 w-3" />
                  {collection.inventory.wcCommon}
                </span>
              </div>
            </div>
          ) : (
            <div className="text-xs text-zinc-500">Sem dados</div>
          )}
        </div>

        {/* 4. Acervo & Decks */}
        <div className="rounded-2xl border border-white/[0.08] bg-canvas/90 p-4 backdrop-blur-md flex flex-col justify-between">
          <span className="text-[11px] font-bold uppercase tracking-wider text-zinc-400">
            Acervo Sincronizado
          </span>
          <div className="mt-1 flex items-baseline gap-2">
            <span className="text-2xl font-black tabular-nums text-white">
              {summary.totalUniqueCards.toLocaleString(APP_LOCALE)}
            </span>
            <span className="text-xs text-zinc-400">cartas únicas</span>
          </div>
          <div className="mt-1 flex items-center justify-between text-[11px] text-zinc-400 tabular-nums">
            <span>{summary.totalCopies.toLocaleString(APP_LOCALE)} cópias totais</span>
            <span className="font-semibold text-accent-300">{summary.decksCount} decks</span>
          </div>
        </div>
      </div>

      {/* Bento Row 2: Collection by Color & Rarity */}
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
        {/* Coleção por Cor (Tight alignment + Segmented bar) */}
        <div className="rounded-2xl border border-white/[0.08] bg-canvas/90 p-4 space-y-3">
          <div className="flex items-center justify-between">
            <h3 className="text-xs font-bold uppercase tracking-wider text-zinc-300">
              Coleção por Cor
            </h3>
            <span className="text-[11px] text-zinc-500 tabular-nums">
              {summary.analyzedCardsCount.toLocaleString(APP_LOCALE)}
              {catalogPending && <> de {summary.ownedCardsCount.toLocaleString(APP_LOCALE)}</>} cartas catalogadas
            </span>
          </div>

          {/* Segmented overview bar */}
          <div className="flex h-2 w-full overflow-hidden rounded-full bg-zinc-900">
            {colorOrder.map((c) => {
              const w = (summary.colorDistribution[c] / totalColorHits) * 100;
              if (w <= 0) return null;
              return (
                <div
                  key={c}
                  className={COLOR_BAR_STYLES[c].segment}
                  style={{ width: `${w}%` }}
                />
              );
            })}
          </div>

          <div className="space-y-2 pt-1">
            {colorOrder.map((c) => {
              const cnt = summary.colorDistribution[c];
              const pct = Math.round((cnt / totalColorHits) * 100);
              const barW = Math.round((cnt / maxColorHit) * 100);
              return (
                <div key={c} className="flex items-center gap-2.5 text-xs">
                  <div className="flex w-24 shrink-0 items-center gap-2">
                    <ManaIcon color={c} size="xs" />
                    <span className="font-medium text-zinc-200">{COLOR_BAR_STYLES[c].label}</span>
                  </div>
                  <div className="h-2 flex-1 overflow-hidden rounded-full bg-zinc-900">
                    <div
                      className={`h-full rounded-full ${COLOR_BAR_STYLES[c].bar}`}
                      style={{ width: `${barW}%` }}
                    />
                  </div>
                  <span className="w-20 shrink-0 text-right font-mono text-[11px] tabular-nums text-zinc-300">
                    {cnt.toLocaleString(APP_LOCALE)} <span className="text-zinc-500">({pct}%)</span>
                  </span>
                </div>
              );
            })}
          </div>
        </div>

        {/* Coleção por Raridade */}
        <div className="rounded-2xl border border-white/[0.08] bg-canvas/90 p-4 space-y-3">
          <div className="flex items-center justify-between">
            <h3 className="text-xs font-bold uppercase tracking-wider text-zinc-300">
              Coleção por Raridade
            </h3>
            <span className="text-[11px] text-zinc-500">Proporção do acervo</span>
          </div>

          <div className="space-y-2.5 pt-2">
            {rarityOrder.map((r) => {
              const cnt = summary.rarityDistribution[r];
              const pct = Math.round((cnt / totalRarityHits) * 100);
              const barW = Math.round((cnt / maxRarityHit) * 100);
              return (
                <div key={r} className="flex items-center gap-2.5 text-xs">
                  <div className="flex w-24 shrink-0 items-center gap-2">
                    <MtgaRarityIcon rarity={r} className="h-3.5 w-3.5 shrink-0" />
                    <span className="font-medium text-zinc-200">{RARITY_STYLES[r].label}</span>
                  </div>
                  <div className="h-2 flex-1 overflow-hidden rounded-full bg-zinc-900">
                    <div
                      className={`h-full rounded-full ${RARITY_STYLES[r].bar}`}
                      style={{ width: `${barW}%` }}
                    />
                  </div>
                  <span className="w-20 shrink-0 text-right font-mono text-[11px] tabular-nums text-zinc-300">
                    {cnt.toLocaleString(APP_LOCALE)} <span className="text-zinc-500">({pct}%)</span>
                  </span>
                </div>
              );
            })}
          </div>
        </div>
      </div>

      {/* Bento Row 3: Deck Performance + Deck Color Identity */}
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
        <div className="rounded-2xl border border-white/[0.08] bg-canvas/90 p-4 space-y-3">
          <div className="flex items-center justify-between">
            <h3 className="text-xs font-bold uppercase tracking-wider text-zinc-300">
              {summary.deckRankings.length > 0 ? 'Desempenho por Deck' : 'Decks Mais Recentes'}
            </h3>
            <span className="text-[11px] text-zinc-500">Toque para abrir</span>
          </div>

          {summary.deckRankings.length > 0 ? (
            <div className="divide-y divide-white/[0.06]">
              {summary.deckRankings.map((entry, idx) => (
                <button
                  key={entry.deck.id}
                  type="button"
                  onClick={() => onSelectDeck(entry.deck)}
                  className="flex w-full items-center justify-between gap-3 py-2.5 text-left transition-colors hover:bg-white/[0.02] px-1 rounded-lg"
                >
                  <div className="flex items-center gap-3 min-w-0">
                    <span className="font-mono text-xs font-bold text-zinc-500 tabular-nums">
                      0{idx + 1}
                    </span>
                    <div className="min-w-0">
                      <div className="truncate text-xs font-bold text-white">{entry.deck.name}</div>
                      <div className="text-[11px] text-zinc-400">
                        {entry.deck.format.toUpperCase()} • {entry.wins}{RESULT_LETTERS.win}–{entry.losses}{RESULT_LETTERS.loss}
                      </div>
                    </div>
                  </div>
                  <span
                    className={`rounded-lg px-2 py-0.5 text-xs font-bold tabular-nums ${
                      (entry.winratePct ?? 0) >= 55
                        ? 'bg-emerald-500/15 text-emerald-300'
                        : (entry.winratePct ?? 0) >= 45
                        ? 'bg-accent-500/15 text-accent-300'
                        : 'bg-rose-500/15 text-rose-300'
                    }`}
                  >
                    {entry.winratePct ?? 0}%
                  </span>
                </button>
              ))}
            </div>
          ) : summary.recentDecks.length > 0 ? (
            <div className="divide-y divide-white/[0.06]">
              {summary.recentDecks.map((d, idx) => (
                <button
                  key={d.id}
                  type="button"
                  onClick={() => onSelectDeck(d)}
                  className="flex w-full items-center justify-between gap-3 py-2.5 text-left transition-colors hover:bg-white/[0.02] px-1 rounded-lg"
                >
                  <div className="flex items-center gap-3 min-w-0">
                    <span className="font-mono text-xs font-bold text-zinc-500 tabular-nums">
                      0{idx + 1}
                    </span>
                    <div className="min-w-0">
                      <div className="truncate text-xs font-bold text-white">{d.name}</div>
                      <div className="text-[11px] text-zinc-400">{d.format.toUpperCase()}</div>
                    </div>
                  </div>
                  <ArrowUpRight className="h-4 w-4 text-zinc-500 shrink-0" />
                </button>
              ))}
            </div>
          ) : (
            <p className="py-4 text-xs text-zinc-500">Nenhum deck salvo ainda.</p>
          )}
        </div>

        <div className="rounded-2xl border border-white/[0.08] bg-canvas/90 p-4 space-y-3">
          <h3 className="text-xs font-bold uppercase tracking-wider text-zinc-300">
            Cores Mais Presentes nos Seus Decks
          </h3>
          <div className="space-y-2.5 pt-1">
            {(['W', 'U', 'B', 'R', 'G'] as const).map((col) => {
              const count = summary.deckColorCounts[col];
              const pct = Math.round((count / maxDeckColor) * 100);
              return (
                <div key={col} className="flex items-center gap-2.5 text-xs">
                  <div className="flex w-24 shrink-0 items-center gap-2">
                    <ManaIcon color={col} size="xs" />
                    <span className="font-medium text-zinc-200">{COLOR_BAR_STYLES[col].label}</span>
                  </div>
                  <div className="h-2 flex-1 overflow-hidden rounded-full bg-zinc-900">
                    <div
                      className={`h-full rounded-full ${COLOR_BAR_STYLES[col].bar}`}
                      style={{ width: `${pct}%` }}
                    />
                  </div>
                  <span className="w-16 shrink-0 text-right font-mono text-[11px] tabular-nums text-zinc-300">
                    {count} decks
                  </span>
                </div>
              );
            })}
          </div>
        </div>
      </div>
    </div>
  );
};
