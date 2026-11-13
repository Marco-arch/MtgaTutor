import React from 'react';
import type { Card, Deck } from '../types';
import { simulateOpeningHand } from '../services/analysisEngine';
import { X, RefreshCw, PlusCircle, ShieldCheck, Dice6 } from 'lucide-react';
import { ManaSymbols } from './ManaSymbols';

interface PlaytestModalProps {
  deck: Deck;
  onClose: () => void;
  onSelectCard: (card: Card) => void;
}

export const PlaytestModal: React.FC<PlaytestModalProps> = ({ deck, onClose, onSelectCard }) => {
  const [isBo1Smoother, setIsBo1Smoother] = React.useState(true);
  const [hand, setHand] = React.useState<Card[]>([]);
  const [landsCount, setLandsCount] = React.useState(0);
  const [deckRatio, setDeckRatio] = React.useState(0);
  const [mulliganCount, setMulliganCount] = React.useState(0);
  const [playedCardIds, setPlayedCardIds] = React.useState<Set<string>>(new Set());

  const poolRef = React.useRef<Card[]>([]);

  const restartHand = React.useCallback(() => {
    const pool: Card[] = [];
    deck.cards
      .filter(c => c.section === 'main')
      .forEach(c => {
        for (let i = 0; i < c.count; i++) {
          pool.push(c.card);
        }
      });
    poolRef.current = pool.sort(() => Math.random() - 0.5);

    const result = simulateOpeningHand(deck, isBo1Smoother);
    setHand(result.hand);
    setLandsCount(result.lands);
    setDeckRatio(result.deckLandRatio);
    setMulliganCount(0);
    setPlayedCardIds(new Set());
  }, [deck, isBo1Smoother]);

  React.useEffect(() => {
    restartHand();
  }, [restartHand]);

  const handleMulligan = () => {
    const nextMulligan = mulliganCount + 1;
    setMulliganCount(nextMulligan);
    const result = simulateOpeningHand(deck, isBo1Smoother);
    setHand(result.hand);
    setLandsCount(result.lands);
    setPlayedCardIds(new Set());
  };

  const handleDrawOne = () => {
    if (poolRef.current.length === 0) return;
    const drawn = poolRef.current.pop()!;
    setHand(prev => [...prev, drawn]);
    if (drawn.type_line?.includes('Land')) {
      setLandsCount(prev => prev + 1);
    }
  };

  const togglePlayed = (index: number) => {
    const key = `${index}`;
    setPlayedCardIds(prev => {
      const next = new Set(prev);
      if (next.has(key)) next.delete(key);
      else next.add(key);
      return next;
    });
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4 bg-black/85 backdrop-blur-xs animate-in fade-in duration-150">
      <div 
        className="relative w-full max-w-4xl max-h-[94vh] flex flex-col bg-neutral-900 border border-neutral-800 rounded-2xl shadow-2xl overflow-hidden text-neutral-200"
        onClick={e => e.stopPropagation()}
      >
        <div className="p-4 bg-neutral-950/80 border-b border-neutral-800 flex items-center justify-between">
          <div>
            <div className="flex items-center gap-2">
              <Dice6 className="w-5 h-5 text-purple-400" />
              <h2 className="text-base font-bold text-white">Simulador de Mão Inicial & Playtest</h2>
            </div>
            <p className="text-xs text-neutral-400 mt-0.5">
              Deck: <strong className="text-neutral-200">{deck.name}</strong> • Terrenos esperados no deck: {(deckRatio * 100).toFixed(1)}%
            </p>
          </div>

          <button
            onClick={onClose}
            className="p-2 rounded-full bg-neutral-800/80 text-neutral-400 hover:text-white hover:bg-neutral-700 transition-colors"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="px-4 py-3 bg-neutral-950/40 border-b border-neutral-800/80 flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2 bg-neutral-900 border border-neutral-800 rounded-xl p-1 text-xs">
            <button
              onClick={() => setIsBo1Smoother(true)}
              className={`px-3 py-1.5 rounded-lg font-semibold flex items-center gap-1.5 transition-all ${
                isBo1Smoother
                  ? 'bg-purple-600 text-white shadow-xs'
                  : 'text-neutral-400 hover:text-neutral-200'
              }`}
            >
              <ShieldCheck className="w-3.5 h-3.5" />
              MTGA Bo1 Smoother
            </button>
            <button
              onClick={() => setIsBo1Smoother(false)}
              className={`px-3 py-1.5 rounded-lg font-semibold transition-all ${
                !isBo1Smoother
                  ? 'bg-purple-600 text-white shadow-xs'
                  : 'text-neutral-400 hover:text-neutral-200'
              }`}
            >
              Tradicional Bo3 (Puro)
            </button>
          </div>

          <div className="flex items-center gap-3 text-xs">
            <span className="px-2.5 py-1 bg-emerald-950/60 border border-emerald-800/60 text-emerald-300 font-semibold rounded-lg">
              {landsCount} Terrenos
            </span>
            <span className="px-2.5 py-1 bg-purple-950/60 border border-purple-800/60 text-purple-300 font-semibold rounded-lg">
              {hand.length - landsCount} Mágicas
            </span>
            {mulliganCount > 0 && (
              <span className="px-2.5 py-1 bg-amber-950/60 border border-amber-800/60 text-amber-300 font-semibold rounded-lg">
                Mulligan para {Math.max(7 - mulliganCount, 1)}
              </span>
            )}
          </div>

          <div className="flex items-center gap-2">
            <button
              onClick={handleDrawOne}
              className="flex items-center gap-1.5 px-3 py-1.5 bg-neutral-800 hover:bg-neutral-700 text-neutral-200 rounded-lg text-xs font-semibold border border-neutral-700 transition-colors"
            >
              <PlusCircle className="w-3.5 h-3.5" />
              Comprar (+1)
            </button>
            <button
              onClick={handleMulligan}
              className="flex items-center gap-1.5 px-3 py-1.5 bg-amber-950/60 hover:bg-amber-900/60 text-amber-300 rounded-lg text-xs font-semibold border border-amber-800/60 transition-colors"
            >
              <RefreshCw className="w-3.5 h-3.5" />
              Mulligan
            </button>
            <button
              onClick={restartHand}
              className="flex items-center gap-1.5 px-3 py-1.5 bg-purple-600 hover:bg-purple-500 text-white rounded-lg text-xs font-semibold shadow-xs transition-colors"
            >
              Nova Mão
            </button>
          </div>
        </div>

        <div className="flex-1 overflow-y-auto p-4">
          <div className="grid grid-cols-2 sm:grid-cols-4 md:grid-cols-7 gap-3">
            {hand.map((card, idx) => {
              const isPlayed = playedCardIds.has(`${idx}`);
              const isLand = card.type_line?.includes('Land');
              const imgUrl = card.image_uris?.normal || card.image_uris?.small;

              return (
                <div
                  key={idx}
                  className={`group relative flex flex-col rounded-xl overflow-hidden border transition-all duration-200 cursor-pointer ${
                    isPlayed
                      ? 'opacity-40 scale-95 border-neutral-800 grayscale'
                      : isLand
                      ? 'border-emerald-600/60 hover:border-emerald-400 shadow-md'
                      : 'border-purple-600/40 hover:border-purple-400 shadow-md'
                  }`}
                  onClick={() => togglePlayed(idx)}
                >
                  <div className="aspect-[5/7] bg-neutral-950 relative overflow-hidden">
                    {imgUrl ? (
                      <img
                        src={imgUrl}
                        alt={card.name}
                        className="w-full h-full object-cover"
                        loading="eager"
                      />
                    ) : (
                      <div className="p-2 text-center text-xs flex flex-col justify-center h-full">
                        <span className="font-bold">{card.name}</span>
                        <span className="text-[10px] text-neutral-400 mt-1">{card.type_line}</span>
                      </div>
                    )}

                    <button
                      onClick={e => {
                        e.stopPropagation();
                        onSelectCard(card);
                      }}
                      className="absolute top-1 right-1 p-1 bg-black/70 hover:bg-black text-white rounded-md text-[10px] opacity-0 group-hover:opacity-100 transition-opacity"
                      title="Ver Detalhes"
                    >
                      Ver
                    </button>
                  </div>

                  <div className="p-2 bg-neutral-900 flex flex-col gap-1">
                    <span className="text-xs font-bold text-white truncate" title={card.name}>
                      {card.name}
                    </span>
                    <div className="flex items-center justify-between text-[10px] text-neutral-400">
                      <ManaSymbols manaCost={card.mana_cost} size="sm" />
                      <span className={isLand ? 'text-emerald-400 font-semibold' : 'text-neutral-400'}>
                        {isLand ? 'Terreno' : `CMC ${card.cmc}`}
                      </span>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>

          {hand.length === 0 && (
            <div className="text-center py-16 text-neutral-500 text-sm">
              Nenhuma carta na mão. Clique em "Nova Mão".
            </div>
          )}
        </div>

        <div className="p-3 bg-neutral-950/80 border-t border-neutral-800 text-[11px] text-neutral-400 flex items-center justify-between">
          <span>💡 Toque em uma carta para marcá-la como jogada/virada. Passe o mouse para inspecionar.</span>
          <span className="hidden sm:inline text-purple-400 font-medium">
            {isBo1Smoother ? 'Algoritmo MTGA Bo1 Ativo' : 'Sorteio Aleatório Bo3 Ativo'}
          </span>
        </div>
      </div>
    </div>
  );
};
