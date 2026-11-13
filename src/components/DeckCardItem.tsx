import React from 'react';
import type { Deck, PlayerCollection } from '../types';
import { FORMAT_OPTIONS } from './FormatPills';
import { ColorIdentityDots } from './ManaSymbols';
import { analyzeDeck } from '../services/analysisEngine';
import { compareDeckWithCollection } from '../services/collectionStorage';
import { Share2, Dice6, Sparkles, ChevronRight, CheckCircle2 } from 'lucide-react';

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
  onExportDeck,
  onPlaytestDeck,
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
      className="group relative flex flex-col rounded-2xl overflow-hidden border border-neutral-800 bg-neutral-900/90 hover:border-purple-500/80 hover:shadow-xl transition-all duration-200 cursor-pointer"
    >
      {/* Background Banner */}
      <div className="relative h-28 w-full overflow-hidden bg-neutral-950">
        {artUrl ? (
          <img
            src={artUrl}
            alt=""
            className="w-full h-full object-cover filter brightness-75 group-hover:scale-105 transition-transform duration-300"
          />
        ) : (
          <div className="w-full h-full bg-gradient-to-r from-purple-950 to-neutral-900" />
        )}
        <div className="absolute inset-0 bg-gradient-to-t from-neutral-900 via-neutral-900/50 to-transparent" />

        {/* Top Pills */}
        <div className="absolute top-2.5 left-2.5 right-2.5 flex items-center justify-between">
          <span className={`px-2 py-0.5 rounded-full text-[10px] font-bold border tracking-wider uppercase backdrop-blur-xs ${formatConfig.color}`}>
            {formatConfig.badge}
          </span>
          <div className="flex items-center gap-1.5">
            {craftingReport && (
              <span
                className={`px-2 py-0.5 rounded-full text-[10px] font-bold backdrop-blur-xs flex items-center gap-1 border ${
                  craftingReport.canCraft
                    ? 'bg-emerald-950/80 text-emerald-300 border-emerald-600/50'
                    : 'bg-amber-950/80 text-amber-300 border-amber-600/50'
                }`}
              >
                {craftingReport.canCraft ? (
                  <>
                    <CheckCircle2 className="w-3 h-3 text-emerald-400" />
                    <span>Craftável</span>
                  </>
                ) : (
                  <span>Faltam {craftingReport.missingDeckCards}</span>
                )}
              </span>
            )}
            <div className="p-1 rounded-full bg-black/60 backdrop-blur-xs">
              <ColorIdentityDots colors={deckColors} />
            </div>
          </div>
        </div>
      </div>

      {/* Body info */}
      <div className="p-4 flex-1 flex flex-col justify-between space-y-3">
        <div>
          <h3 className="text-base font-bold text-white group-hover:text-purple-300 transition-colors line-clamp-1">
            {deck.name}
          </h3>

          {commanderCard && (
            <p className="text-xs text-purple-400 font-medium mt-0.5 truncate">
              Comandante: {commanderCard.name}
            </p>
          )}

          <div className="flex items-center gap-3 text-xs text-neutral-400 mt-2">
            <span><strong>{totalCards}</strong> cartas</span>
            <span>•</span>
            <span className="flex items-center gap-1 text-amber-300/90 font-medium">
              <Sparkles className="w-3 h-3 text-amber-400" />
              {analysis.wildcards.rare + analysis.wildcards.mythic} Raras/Míticas
            </span>
          </div>
        </div>

        {/* Quick action bar */}
        <div className="pt-2 border-t border-neutral-800/80 flex items-center justify-between">
          <span className="text-[11px] text-neutral-500">
            CMC Médio: {analysis.averageCmcWithoutLands}
          </span>

          <div className="flex items-center gap-1">
            <button
              onClick={e => {
                e.stopPropagation();
                onPlaytestDeck(deck);
              }}
              className="p-1.5 rounded-lg bg-neutral-800 hover:bg-neutral-700 text-neutral-300 transition-colors"
              title="Playtest / Mão Inicial"
            >
              <Dice6 className="w-3.5 h-3.5" />
            </button>
            <button
              onClick={e => {
                e.stopPropagation();
                onExportDeck(deck);
              }}
              className="p-1.5 rounded-lg bg-purple-950/80 hover:bg-purple-900/80 text-purple-300 border border-purple-800/60 transition-colors"
              title="Exportar para Arena"
            >
              <Share2 className="w-3.5 h-3.5" />
            </button>
            <button
              onClick={() => onOpenDeck(deck)}
              className="p-1.5 rounded-lg bg-neutral-800 hover:bg-neutral-700 text-neutral-300 transition-colors"
              title="Abrir Deck"
            >
              <ChevronRight className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
