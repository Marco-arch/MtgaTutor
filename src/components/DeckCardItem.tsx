import React from 'react';
import type { Deck, PlayerCollection } from '../types';
import { FORMAT_OPTIONS } from './FormatPills';
import { ColorIdentityDots } from './ManaSymbols';
import { analyzeDeck } from '../services/analysisEngine';
import { compareDeckWithCollection } from '../services/collectionStorage';
import { getDeckMatchStats } from '../services/matchHistoryStorage';
import { Check, Trophy } from 'lucide-react';
import { CardImage } from './CardImage';
import { MtgaRarityIcon } from './MtgaCurrencyIcons';
import { APP_LOCALE, RESULT_LETTERS } from '../i18n/lang';

export type MyDecksViewMode = 'list' | 'compact' | 'cards';

interface DeckCardItemProps {
  deck: Deck;
  collection?: PlayerCollection | null;
  variant?: MyDecksViewMode;
  onOpenDeck: (deck: Deck) => void;
  onExportDeck: (deck: Deck) => void;
  onPlaytestDeck: (deck: Deck) => void;
}

const formatRelativeTime = (ts?: number): string | null => {
  if (!ts) return null;
  const diffSec = Math.max(0, Math.floor((Date.now() - ts) / 1000));
  if (diffSec < 60) return 'agora';
  const diffMin = Math.floor(diffSec / 60);
  if (diffMin < 60) return `há ${diffMin}m`;
  const diffHours = Math.floor(diffMin / 60);
  if (diffHours < 24) return `há ${diffHours}h`;
  const diffDays = Math.floor(diffHours / 24);
  if (diffDays < 30) return `há ${diffDays}d`;
  const diffMonths = Math.floor(diffDays / 30);
  if (diffMonths < 12) return `há ${diffMonths} ${diffMonths > 1 ? 'meses' : 'mês'}`;
  return `há ${Math.floor(diffMonths / 12)}a`;
};

export const DeckCardItem: React.FC<DeckCardItemProps> = ({
  deck,
  collection,
  variant = 'cards',
  onOpenDeck,
}) => {
  const formatConfig = FORMAT_OPTIONS.find(f => f.id === deck.format) || FORMAT_OPTIONS[1];
  const commanderCard = deck.commander || deck.cards.find(c => c.section === 'commander')?.card;
  const heroCard = commanderCard || deck.cards[0]?.card;
  const artUrl = heroCard?.image_uris?.art_crop;

  const totalCards = React.useMemo(() => {
    return deck.cards.reduce((sum, c) => sum + c.count, 0);
  }, [deck.cards]);

  const deckColors = React.useMemo(() => {
    const set = new Set<string>();
    deck.cards.forEach(c => {
      (c.card.color_identity || []).forEach(col => set.add(col));
    });
    return Array.from(set);
  }, [deck.cards]);

  const analysis = React.useMemo(() => analyzeDeck(deck), [deck]);
  const craftingReport = React.useMemo(() => {
    return collection ? compareDeckWithCollection(deck, collection) : null;
  }, [deck, collection]);
  const matchStats = React.useMemo(() => getDeckMatchStats(deck), [deck]);
  const relativeTime = formatRelativeTime(deck.updatedAt);
  const formatLabel = deck.format === 'brawl' && deck.isCompetitive ? 'Comp. Brawl' : formatConfig.badge;

  if (variant === 'list') {
    return (
      <div
        onClick={() => onOpenDeck(deck)}
        className="group flex items-center gap-3 px-3 py-2 rounded-xl bg-surface hover:bg-elevated border border-white/[0.07] hover:border-white/[0.16] transition-all duration-150 cursor-pointer"
      >
        {/* Thumbnail */}
        <div className="relative w-11 h-11 rounded-lg overflow-hidden bg-zinc-950 shrink-0 border border-white/[0.06]">
          {heroCard ? (
            <CardImage
              card={heroCard}
              src={artUrl}
              alt={commanderCard?.name || deck.name}
              version="art_crop"
              loading="lazy"
              className="w-full h-full object-cover object-[50%_25%] group-hover:scale-105 transition-transform duration-200"
              fallback={<div className="w-full h-full bg-zinc-900" />}
            />
          ) : (
            <div className="w-full h-full bg-zinc-900" />
          )}
        </div>

        {/* Main info */}
        <div className="min-w-0 flex-1 space-y-1">
          <div className="flex items-center justify-between gap-2 min-w-0">
            <div className="flex items-center gap-2 min-w-0">
              <h3 className="text-sm font-bold text-white group-hover:text-accent-300 transition-colors truncate">
                {deck.name}
              </h3>
              <span
                className={`hidden sm:inline-flex px-1.5 py-0.5 rounded text-[10px] font-semibold tracking-wider uppercase border whitespace-nowrap shrink-0 ${
                  deck.format === 'brawl' && deck.isCompetitive
                    ? 'bg-accent-500/15 text-accent-300 border-accent-500/35'
                    : 'bg-zinc-900 text-zinc-300 border-white/[0.08]'
                }`}
              >
                {formatLabel}
              </span>
              <div className="hidden sm:flex shrink-0">
                <ColorIdentityDots colors={deckColors} />
              </div>
            </div>

            {/* Right badges (on line 1 so line 2 gets full width on mobile) */}
            <div className="shrink-0 flex items-center gap-1.5">
              {matchStats.total > 0 && matchStats.winratePct !== null && (
                <span
                  className={`hidden sm:inline-flex px-1.5 py-0.5 rounded-md text-[11px] font-bold items-center gap-1 border whitespace-nowrap ${
                    matchStats.winratePct >= 55
                      ? 'bg-emerald-950/70 text-emerald-300 border-emerald-500/30'
                      : matchStats.winratePct >= 45
                        ? 'bg-accent-950/70 text-accent-300 border-accent-500/30'
                        : 'bg-rose-950/70 text-rose-300 border-rose-500/30'
                  }`}
                  title={`Desempenho do deck: ${matchStats.wins}V - ${matchStats.losses}D`}
                >
                  <Trophy className="w-3 h-3" />
                  <span>{matchStats.winratePct}%</span>
                </span>
              )}

              {craftingReport && (
                craftingReport.missingDeckCards === 0 ? (
                  <span className="px-2 py-0.5 rounded-md text-[11px] font-semibold bg-emerald-950/70 text-emerald-300 border border-emerald-500/30 whitespace-nowrap">
                    Completo ✓
                  </span>
                ) : craftingReport.canCraft ? (
                  <span className="px-2 py-0.5 rounded-md text-[11px] font-semibold bg-emerald-950/70 text-emerald-300 border border-emerald-500/30 flex items-center gap-1 whitespace-nowrap">
                    <Check className="w-3 h-3 text-emerald-400" />
                    <span>Pronto</span>
                  </span>
                ) : (
                  <div className="flex items-center gap-1.5">
                    <span className="px-2 py-0.5 rounded-md text-[11px] font-semibold bg-zinc-900 text-accent-300 border border-accent-500/30 whitespace-nowrap">
                      {craftingReport.missingDeckCards === 1
                        ? '1 falta'
                        : `${craftingReport.missingDeckCards} faltam`}
                    </span>
                    <span
                      className="hidden md:inline-flex items-center gap-1 text-[11px] text-zinc-300 font-medium"
                      title="Curingas faltando para completar este deck"
                    >
                      {(['mythic', 'rare', 'uncommon', 'common'] as const).map(rar => {
                        const qty = craftingReport.missingByRarity[rar];
                        if (!qty) return null;
                        return (
                          <span key={rar} className="inline-flex items-center gap-0.5 font-semibold">
                            <MtgaRarityIcon rarity={rar} className="w-2.5 h-3" />
                            {qty}
                          </span>
                        );
                      })}
                    </span>
                  </div>
                )
              )}
            </div>
          </div>

          <div className="flex items-center gap-1.5 text-[11px] text-zinc-400 min-w-0">
            <span className="sm:hidden px-1.5 py-px rounded text-[10px] font-semibold uppercase bg-zinc-900 text-zinc-300 border border-white/[0.08] shrink-0">
              {formatLabel}
            </span>
            <div className="sm:hidden shrink-0">
              <ColorIdentityDots colors={deckColors} />
            </div>
            {commanderCard && (
              <span className="truncate text-zinc-400">{commanderCard.name}</span>
            )}
            <span className="text-zinc-600 shrink-0">•</span>
            <span className="shrink-0 text-zinc-400">{totalCards} cartas</span>
            {relativeTime && (
              <>
                <span className="hidden sm:inline text-zinc-600 shrink-0">•</span>
                <span className="hidden sm:inline shrink-0 text-zinc-500">{relativeTime}</span>
              </>
            )}
          </div>
        </div>
      </div>
    );
  }

  if (variant === 'compact') {
    return (
      <div
        onClick={() => onOpenDeck(deck)}
        className="group relative flex flex-col rounded-xl overflow-hidden bg-surface hover:bg-elevated border border-white/[0.07] hover:border-white/[0.16] shadow-sm transition-all duration-150 cursor-pointer"
      >
        <div className="relative h-16 sm:h-20 w-full overflow-hidden bg-zinc-950">
          {heroCard ? (
            <CardImage
              card={heroCard}
              src={artUrl}
              alt={commanderCard?.name || deck.name}
              version="art_crop"
              loading="lazy"
              className="w-full h-full object-cover object-[50%_25%] filter brightness-[0.82] group-hover:scale-[1.03] transition-transform duration-300"
              fallback={<div className="w-full h-full bg-gradient-to-br from-zinc-900 via-surface to-zinc-950" />}
            />
          ) : (
            <div className="w-full h-full bg-gradient-to-br from-zinc-900 via-surface to-zinc-950" />
          )}
          <div className="absolute inset-0 bg-gradient-to-t from-surface via-surface/35 to-black/30" />

          <div className="absolute top-1.5 left-1.5 right-1.5 flex items-center justify-between gap-1">
            <span className="px-1.5 py-0.5 rounded text-[10px] font-semibold tracking-wider uppercase bg-black/65 backdrop-blur-md text-zinc-200 border border-white/[0.1] truncate">
              {formatLabel}
            </span>
            <div className="px-1 py-0.5 rounded bg-black/65 backdrop-blur-md border border-white/[0.08] shrink-0">
              <ColorIdentityDots colors={deckColors} />
            </div>
          </div>
        </div>

        <div className="p-2.5 flex-1 flex flex-col justify-between gap-1.5">
          <div>
            <h3 className="text-xs sm:text-sm font-bold text-white group-hover:text-accent-300 transition-colors line-clamp-1">
              {deck.name}
            </h3>
            <p className="text-[11px] text-zinc-400 truncate mt-0.5">
              {commanderCard ? commanderCard.name : 'Sem comandante'}
            </p>
          </div>

          <div className="pt-1.5 border-t border-white/[0.05] flex items-center justify-between gap-1 text-[11px]">
            <span className="text-zinc-500 truncate">{totalCards} cartas</span>
            {craftingReport ? (
              craftingReport.missingDeckCards === 0 ? (
                <span className="text-emerald-400 font-semibold shrink-0">Completo ✓</span>
              ) : craftingReport.canCraft ? (
                <span className="text-emerald-400 font-semibold shrink-0">Pronto</span>
              ) : (
                <span className="text-accent-300 font-semibold shrink-0">
                  {craftingReport.missingDeckCards === 1
                    ? '1 falta'
                    : `${craftingReport.missingDeckCards} faltam`}
                </span>
              )
            ) : matchStats.total > 0 && matchStats.winratePct !== null ? (
              <span className="text-zinc-300 font-semibold shrink-0">{matchStats.winratePct}% WR</span>
            ) : null}
          </div>
        </div>
      </div>
    );
  }

  return (
    <div
      onClick={() => onOpenDeck(deck)}
      className="group relative flex flex-col rounded-2xl overflow-hidden bg-surface hover:bg-elevated border border-white/[0.07] hover:border-white/[0.16] shadow-sm hover:shadow-md transition-all duration-200 cursor-pointer"
    >
      {/* Background Banner */}
      <div className="relative h-28 w-full overflow-hidden bg-zinc-950">
        {heroCard ? (
          <CardImage
            card={heroCard}
            src={artUrl}
            alt={commanderCard?.name || deck.name}
            version="art_crop"
            loading="lazy"
            className="w-full h-full object-cover object-[50%_25%] filter brightness-[0.82] group-hover:scale-[1.03] transition-transform duration-300"
            fallback={<div className="w-full h-full bg-gradient-to-br from-zinc-900 via-surface to-zinc-950" />}
          />
        ) : (
          <div className="w-full h-full bg-gradient-to-br from-zinc-900 via-surface to-zinc-950" />
        )}
        <div className="absolute inset-0 bg-gradient-to-t from-surface via-surface/40 to-black/30" />

        {/* Top Badges */}
        <div className="absolute top-2.5 left-2.5 right-2.5 flex items-start justify-between gap-1.5">
          {deck.format === 'brawl' && deck.isCompetitive ? (
            <span className="px-2 py-0.5 rounded-md text-[11px] font-bold tracking-wider uppercase bg-accent-500/20 backdrop-blur-md text-accent-300 border border-accent-500/40 whitespace-nowrap shrink-0">
              Comp. Brawl
            </span>
          ) : (
            <span className="px-2 py-0.5 rounded-md text-[11px] font-semibold tracking-wider uppercase bg-black/60 backdrop-blur-md text-zinc-300 border border-white/[0.1] whitespace-nowrap shrink-0">
              {formatConfig.badge}
            </span>
          )}

          <div className="flex items-center gap-1 flex-wrap justify-end">
            {matchStats.total > 0 && matchStats.winratePct !== null && (
              <span
                className={`px-1.5 py-0.5 rounded-md text-[11px] font-bold backdrop-blur-md flex items-center gap-1 border whitespace-nowrap ${
                  matchStats.winratePct >= 55
                    ? 'bg-emerald-950/85 text-emerald-300 border-emerald-500/40'
                    : matchStats.winratePct >= 45
                      ? 'bg-accent-950/85 text-accent-300 border-accent-500/40'
                      : 'bg-rose-950/85 text-rose-300 border-rose-500/40'
                }`}
                title={`Desempenho do deck: ${matchStats.wins}V - ${matchStats.losses}D`}
              >
                <Trophy className="w-3 h-3" />
                <span>
                  {matchStats.winratePct}% ({matchStats.wins}{RESULT_LETTERS.win}-{matchStats.losses}{RESULT_LETTERS.loss})
                </span>
              </span>
            )}
            {craftingReport && (
              <span
                className={`px-2 py-0.5 rounded-md text-[11px] font-semibold backdrop-blur-md flex items-center gap-1 border ${
                  craftingReport.canCraft
                    ? 'bg-emerald-950/80 text-emerald-300 border-emerald-500/30'
                    : 'bg-zinc-900/90 text-accent-300 border-accent-500/30'
                }`}
              >
                {craftingReport.canCraft ? (
                  <>
                    <Check className="w-3 h-3 text-emerald-400" />
                    <span>Pronto</span>
                  </>
                ) : (
                  <span>
                    {craftingReport.missingDeckCards === 1
                      ? '1 carta falta'
                      : `${craftingReport.missingDeckCards} faltam`}
                  </span>
                )}
              </span>
            )}
            <div className="px-1.5 py-0.5 rounded-md bg-black/60 backdrop-blur-md border border-white/[0.08]">
              <ColorIdentityDots colors={deckColors} />
            </div>
          </div>
        </div>
      </div>

      {/* Body info */}
      <div className="p-3.5 flex-1 flex flex-col justify-between space-y-2.5">
        <div>
          <h3 className="text-sm font-bold text-white group-hover:text-accent-300 transition-colors line-clamp-1">
            {deck.name}
          </h3>

          {commanderCard ? (
            <p className="text-xs text-zinc-400 font-normal mt-0.5 truncate">
              {commanderCard.name}
            </p>
          ) : (
            <p className="text-xs text-zinc-500 mt-0.5">Sem comandante</p>
          )}
          {matchStats.lastPlayedIso && (
            <p className="text-[11px] text-accent-300/80 mt-0.5 truncate">
              Jogado no Arena: {new Date(matchStats.lastPlayedIso).toLocaleDateString(APP_LOCALE)}
              {matchStats.lastEventName ? ` (${matchStats.lastEventName})` : ''}
            </p>
          )}
        </div>

        {/* Stats footer */}
        <div className="pt-2 border-t border-white/[0.05] flex items-center justify-between text-xs text-zinc-400">
          <span>
            {totalCards} cartas
            {formatRelativeTime(deck.updatedAt) && (
              <span className="text-zinc-500"> • {formatRelativeTime(deck.updatedAt)}</span>
            )}
          </span>
          <div className="flex items-center gap-2 text-zinc-500">
            <span>Custo {analysis.averageCmcWithoutLands}</span>
            {craftingReport && (
              <>
                <span>•</span>
                {craftingReport.missingDeckCards === 0 ? (
                  <span className="text-emerald-400 font-semibold">Completo ✓</span>
                ) : (
                  <span
                    className="inline-flex items-center gap-1.5 text-zinc-300 font-medium"
                    title="Curingas faltando para completar este deck"
                  >
                    <span className="text-zinc-400">Faltam:</span>
                    {(['mythic', 'rare', 'uncommon', 'common'] as const).map(rar => {
                      const qty = craftingReport.missingByRarity[rar];
                      if (!qty) return null;
                      return (
                        <span key={rar} className="inline-flex items-center gap-0.5 font-semibold">
                          <MtgaRarityIcon rarity={rar} className="w-2.5 h-3" />
                          {qty}
                        </span>
                      );
                    })}
                  </span>
                )}
              </>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
