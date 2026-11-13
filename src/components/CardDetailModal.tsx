import React from 'react';
import type { Card } from '../types';
import { ManaSymbols } from './ManaSymbols';
import { X, ExternalLink, Copy, Check, Plus, Trash2 } from 'lucide-react';

interface CardDetailModalProps {
  card: Card | null;
  onClose: () => void;
  onAddCard?: (card: Card) => void;
  onRemoveCard?: (card: Card) => void;
  countInDeck?: number;
}

export const CardDetailModal: React.FC<CardDetailModalProps> = ({
  card,
  onClose,
  onAddCard,
  onRemoveCard,
  countInDeck = 0,
}) => {
  const [copied, setCopied] = React.useState(false);

  if (!card) return null;

  const handleCopyName = () => {
    navigator.clipboard.writeText(card.name);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  const highResImg = card.image_uris?.large || card.image_uris?.normal || card.image_uris?.small;
  const legalities = card.legalities || {};

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/80 backdrop-blur-xs animate-in fade-in duration-150">
      <div 
        className="relative w-full max-w-lg max-h-[92vh] overflow-y-auto bg-neutral-900 border border-neutral-800 rounded-2xl shadow-2xl p-5 text-neutral-200"
        onClick={e => e.stopPropagation()}
      >
        <button
          onClick={onClose}
          className="absolute top-4 right-4 p-2 rounded-full bg-neutral-800/80 text-neutral-400 hover:text-white hover:bg-neutral-700 transition-colors z-10"
        >
          <X className="w-5 h-5" />
        </button>

        <div className="flex flex-col sm:flex-row gap-5 items-center sm:items-start">
          <div className="w-56 shrink-0 aspect-[5/7] rounded-xl overflow-hidden shadow-lg border border-neutral-800 bg-neutral-950 flex items-center justify-center">
            {highResImg ? (
              <img
                src={highResImg}
                alt={card.name}
                className="w-full h-full object-cover select-none"
                loading="eager"
              />
            ) : (
              <div className="p-4 text-center text-xs text-neutral-500">
                Sem imagem disponível
              </div>
            )}
          </div>

          <div className="flex-1 w-full space-y-3">
            <div>
              <div className="flex items-center justify-between gap-2">
                <h3 className="text-lg font-bold text-white tracking-tight">{card.name}</h3>
                <ManaSymbols manaCost={card.mana_cost} size="md" />
              </div>
              <p className="text-xs text-neutral-400 font-medium mt-0.5">{card.type_line}</p>
            </div>

            {card.oracle_text && (
              <div className="p-3 bg-neutral-950/70 border border-neutral-800/80 rounded-xl text-xs leading-relaxed text-neutral-300 whitespace-pre-line font-serif">
                {card.oracle_text}
              </div>
            )}

            {(card.power || card.loyalty) && (
              <div className="flex items-center gap-3 text-xs font-semibold text-neutral-300">
                {card.power && (
                  <span className="px-2.5 py-1 bg-neutral-800 rounded-lg border border-neutral-700">
                    Poder / Resistência: {card.power}/{card.toughness}
                  </span>
                )}
                {card.loyalty && (
                  <span className="px-2.5 py-1 bg-purple-950/70 text-purple-300 rounded-lg border border-purple-800">
                    Lealdade: {card.loyalty}
                  </span>
                )}
              </div>
            )}

            <div className="flex items-center justify-between text-xs text-neutral-400 pt-1 border-t border-neutral-800/80">
              <span>Coleção: <strong className="text-neutral-200">{card.set}</strong> #{card.collector_number}</span>
              <span className="capitalize px-2 py-0.5 rounded-full text-[11px] font-semibold bg-neutral-800 text-neutral-300 border border-neutral-700">
                {card.rarity}
              </span>
            </div>

            <div className="pt-2">
              <span className="text-[11px] font-semibold uppercase tracking-wider text-neutral-400 block mb-1.5">
                Legalidade nos Formatos MTGA
              </span>
              <div className="grid grid-cols-3 gap-1.5 text-[11px]">
                {[
                  { name: 'Brawl', key: 'brawl' },
                  { name: 'Historic', key: 'historic' },
                  { name: 'Timeless', key: 'timeless' },
                  { name: 'Standard', key: 'standard' },
                  { name: 'Explorer', key: 'pioneer' },
                  { name: 'Alchemy', key: 'alchemy' },
                ].map(fmt => {
                  const status = legalities[fmt.key] || 'not_legal';
                  const isLegal = status === 'legal' || status === 'restricted';
                  return (
                    <div
                      key={fmt.key}
                      className={`px-2 py-1 rounded-md text-center border font-medium ${
                        isLegal
                          ? 'bg-emerald-950/50 text-emerald-300 border-emerald-800/60'
                          : 'bg-neutral-950 text-neutral-500 border-neutral-800 line-through'
                      }`}
                    >
                      {fmt.name}
                    </div>
                  );
                })}
              </div>
            </div>

            <div className="pt-3 flex flex-wrap gap-2 items-center">
              {onAddCard && (
                <button
                  onClick={() => onAddCard(card)}
                  className="flex-1 flex items-center justify-center gap-1.5 px-3 py-2 bg-purple-600 hover:bg-purple-500 text-white rounded-xl text-xs font-semibold shadow-md transition-all active:scale-95"
                >
                  <Plus className="w-4 h-4" />
                  Adicionar ao Deck ({countInDeck})
                </button>
              )}
              {onRemoveCard && countInDeck > 0 && (
                <button
                  onClick={() => onRemoveCard(card)}
                  className="p-2 bg-neutral-800 hover:bg-red-950/60 text-red-400 border border-neutral-700 hover:border-red-800 rounded-xl transition-all"
                  title="Remover uma cópia"
                >
                  <Trash2 className="w-4 h-4" />
                </button>
              )}
              <button
                onClick={handleCopyName}
                className="p-2 bg-neutral-800 hover:bg-neutral-700 text-neutral-300 rounded-xl border border-neutral-700 transition-colors"
                title="Copiar nome da carta"
              >
                {copied ? <Check className="w-4 h-4 text-emerald-400" /> : <Copy className="w-4 h-4" />}
              </button>
              <a
                href={`https://scryfall.com/search?q=${encodeURIComponent(card.name)}`}
                target="_blank"
                rel="noreferrer"
                className="p-2 bg-neutral-800 hover:bg-neutral-700 text-neutral-300 rounded-xl border border-neutral-700 transition-colors"
                title="Abrir no Scryfall"
              >
                <ExternalLink className="w-4 h-4" />
              </a>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
