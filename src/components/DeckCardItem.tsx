import React from 'react';
import type { Deck, PlayerCollection } from '../types';
import { FORMAT_OPTIONS } from './FormatPills';
import { ColorIdentityDots } from './ManaSymbols';
import { analyzeDeck } from '../services/analysisEngine';
import { compareDeckWithCollection } from '../services/collectionStorage';
import { Check } from 'lucide-react';

interface DeckCardItemProps {
  deck: Deck;
  collection?: PlayerCollection | null;
  onOpenDeck: (deck: Deck) => void;
  onExportDeck: (deck: Deck) => void;
  onPlaytestDeck: (deck: Deck) => void;
}

export const DeckCardItem: React.FC<DeckCardItemProps> = ({
  deck,
  collection,
  onOpenDeck,
}) => {
  const formatConfig = FORMAT_OPTIONS.find(f => f.id === deck.format) || FORMAT_OPTIONS[1];
  const commanderCard = deck.commander || deck.cards.find(c => c.section === 'commander')?.card;
  const artUrl = commanderCard?.image_uris?.art_crop || deck.cards[0]?.card.image_uris?.art_crop;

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

  return (
    <div
      onClick={() => onOpenDeck(deck)}
      className="group relative flex flex-col rounded-2xl overflow-hidden bg-[#15171e] hover:bg-[#1a1c25] border border-white/[0.07] hover:border-white/[0.16] shadow-sm hover:shadow-md transition-all duration-200 cursor-pointer"
    >
      {/* Background Banner */}
      <div className="relative h-24 sm:h-28 w-full overflow-hidden bg-zinc-950">
        {artUrl ? (
          <img
            src={artUrl}
            alt=""
            className="w-full h-full object-cover filter brightness-[0.8] group-hover:scale-[1.03] transition-transform duration-300"
          />
        ) : (
          <div className="w-full h-full bg-gradient-to-r from-zinc-900 to-zinc-800" />
        )}
        <div className="absolute inset-0 bg-gradient-to-t from-[#15171e] via-[#15171e]/40 to-black/30" />

        {/* Top Badges */}
        <div className="absolute top-2.5 left-2.5 right-2.5 flex items-center justify-between">
          <span className="px-2 py-0.5 rounded-md text-[10px] font-semibold tracking-wider uppercase bg-black/60 backdrop-blur-md text-zinc-300 border border-white/[0.1]">
            {formatConfig.badge}
          </span>

          <div className="flex items-center gap-1.5">
            {craftingReport && (
              <span
                className={`px-2 py-0.5 rounded-md text-[10px] font-semibold backdrop-blur-md flex items-center gap-1 border ${
                  craftingReport.canCraft
                    ? 'bg-emerald-950/80 text-emerald-300 border-emerald-500/30'
                    : 'bg-zinc-900/90 text-amber-300 border-amber-500/30'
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
          <h3 className="text-sm font-bold text-white group-hover:text-violet-300 transition-colors line-clamp-1">
            {deck.name}
          </h3>

          {commanderCard ? (
            <p className="text-xs text-zinc-400 font-normal mt-0.5 truncate">
              {commanderCard.name}
            </p>
          ) : (
            <p className="text-xs text-zinc-500 mt-0.5">Sem comandante</p>
          )}
        </div>

        {/* Stats footer */}
        <div className="pt-2 border-t border-white/[0.05] flex items-center justify-between text-xs text-zinc-400">
          <span>{totalCards} cartas</span>
          <div className="flex items-center gap-2 text-zinc-500">
            <span>CMC {analysis.averageCmcWithoutLands}</span>
            <span>•</span>
            <span className="text-zinc-300 font-medium">
              {analysis.wildcards.rare + analysis.wildcards.mythic} R/M
            </span>
          </div>
        </div>
      </div>
    </div>
  );
};
