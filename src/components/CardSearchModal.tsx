import React from 'react';
import type { Card, DeckSection } from '../types';
import { searchScryfall } from '../services/scryfall';
import { ManaSymbols } from './ManaSymbols';
import { X, Search, Plus, Loader2 } from 'lucide-react';
import { CardImage } from './CardImage';
import { useModalScrollLock } from '../hooks/useModalScrollLock';

interface CardSearchModalProps {
  onClose: () => void;
  onAddCard: (card: Card, section: DeckSection) => void;
  onSelectCard: (card: Card) => void;
}

export const CardSearchModal: React.FC<CardSearchModalProps> = ({
  onClose,
  onAddCard,
  onSelectCard,
}) => {
  useModalScrollLock(true);
  const [query, setQuery] = React.useState('');
  const [results, setResults] = React.useState<Card[]>([]);
  const [loading, setLoading] = React.useState(false);
  const [targetSection, setTargetSection] = React.useState<DeckSection>('main');

  const handleSearch = async (val: string) => {
    if (!val || val.length < 2) {
      setResults([]);
      return;
    }
    setLoading(true);
    try {
      const cards = await searchScryfall(val);
      setResults(cards.slice(0, 30));
    } catch (err) {
      console.error(err);
      setResults([]);
    } finally {
      setLoading(false);
    }
  };

  const handleKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === 'Enter') {
      handleSearch(query);
    }
  };

  return (
    <div onClick={onClose} className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4 bg-black/85 backdrop-blur-xs animate-in fade-in duration-150 touch-none">
      <div 
        className="relative w-full max-w-2xl max-h-[90vh] flex flex-col bg-neutral-900 border border-neutral-800 rounded-2xl shadow-2xl overflow-hidden text-neutral-200 overscroll-contain touch-pan-y"
        onClick={e => e.stopPropagation()}
      >
        <div className="p-4 bg-neutral-950/80 border-b border-neutral-800 flex items-center justify-between">
          <div className="flex items-center gap-2">
            <Search className="w-5 h-5 text-accent-400" />
            <h2 className="text-base font-bold text-white">Buscar Cartas (Scryfall)</h2>
          </div>
          <button
            onClick={onClose}
            className="p-2 rounded-full bg-neutral-800/80 text-neutral-400 hover:text-white hover:bg-neutral-700 transition-colors"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="p-4 space-y-3 bg-neutral-950/40 border-b border-neutral-800">
          <div className="relative">
            <Search className="w-4 h-4 absolute left-3 top-3 text-neutral-500" />
            <input
              type="text"
              autoFocus
              placeholder="Digite o nome da carta ou sintaxe (ex: Orcish Bowmasters, c:esper t:instant)..."
              value={query}
              onChange={e => {
                setQuery(e.target.value);
                if (e.target.value.length >= 3) {
                  handleSearch(e.target.value);
                }
              }}
              onKeyDown={handleKeyDown}
              className="w-full pl-9 pr-10 py-2.5 bg-neutral-950 border border-neutral-800 rounded-xl text-xs text-white placeholder-neutral-500 focus:outline-hidden focus:border-accent-500"
            />
            {loading && (
              <Loader2 className="w-4 h-4 absolute right-3 top-3 text-accent-400 animate-spin" />
            )}
          </div>

          <div className="flex items-center justify-between text-xs text-neutral-400">
            <span>Adicionar para:</span>
            <div className="flex items-center gap-1.5 bg-neutral-900 p-1 rounded-lg border border-neutral-800">
              {(['main', 'commander', 'sideboard'] as DeckSection[]).map(sec => (
                <button
                  key={sec}
                  onClick={() => setTargetSection(sec)}
                  className={`px-2.5 py-1 rounded-md capitalize font-semibold transition-all ${
                    targetSection === sec
                      ? 'bg-accent-400 text-zinc-950 shadow-xs'
                      : 'text-neutral-400 hover:text-neutral-200'
                  }`}
                >
                  {sec === 'main' ? 'Deck Principal' : sec === 'commander' ? 'Comandante' : 'Sideboard'}
                </button>
              ))}
            </div>
          </div>
        </div>

        <div className="flex-1 overflow-y-auto p-4 space-y-2">
          {results.map(card => {
            const artUrl = card.image_uris?.art_crop || card.image_uris?.small;

            return (
              <div
                key={card.id}
                className="group flex items-center justify-between p-2.5 bg-neutral-950/60 hover:bg-neutral-800/60 border border-neutral-800/80 rounded-xl transition-all"
              >
                <div
                  className="flex items-center gap-3 cursor-pointer flex-1 min-w-0"
                  onClick={() => onSelectCard(card)}
                >
                  <div className="w-12 h-9 rounded-md bg-neutral-900 overflow-hidden shrink-0 border border-neutral-800">
                    <CardImage
                      card={card}
                      src={artUrl}
                      alt={card.name}
                      version="art_crop"
                      className="w-full h-full object-cover"
                    />
                  </div>

                  <div className="min-w-0 flex-1">
                    <div className="flex items-center gap-2">
                      <span className="text-xs font-bold text-white group-hover:text-accent-300 transition-colors truncate">
                        {card.name}
                      </span>
                      <ManaSymbols manaCost={card.mana_cost} size="sm" />
                    </div>
                    <div className="flex items-center gap-2 text-[11px] text-neutral-400 mt-0.5 truncate">
                      <span>{card.type_line}</span>
                      <span>•</span>
                      <span className="capitalize">{card.rarity}</span>
                      <span>•</span>
                      <span>{card.set}</span>
                    </div>
                  </div>
                </div>

                <button
                  onClick={() => onAddCard(card, targetSection)}
                  className="ml-2 px-3 py-1.5 bg-accent-400 hover:bg-accent-300 text-zinc-950 rounded-lg text-xs font-semibold flex items-center gap-1 shadow-xs transition-all active:scale-95 shrink-0"
                >
                  <Plus className="w-3.5 h-3.5" />
                  Adicionar
                </button>
              </div>
            );
          })}

          {!loading && results.length === 0 && query.trim().length >= 2 && (
            <div className="text-center py-12 text-neutral-500 text-xs">
              Nenhuma carta encontrada para "{query}". Tente outro termo ou verifique a ortografia.
            </div>
          )}

          {!loading && query.trim().length < 2 && (
            <div className="text-center py-12 text-neutral-500 text-xs">
              Digite pelo menos 2 caracteres para buscar na Scryfall.
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
