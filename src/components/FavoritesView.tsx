import React, { useMemo, useState } from 'react';
import { Heart, Search, Crown, Sparkles, X, RotateCcw } from 'lucide-react';
import type { Card } from '../types';
import { loadFavoriteCards, toggleFavoriteCard } from '../services/favoritesStorage';
import { CardImage } from './CardImage';
import { CardDetailModal } from './CardDetailModal';
import { ManaIcon, ManaSymbols } from './ManaSymbols';
import { CustomSelect, parseMulti } from './CustomSelect';
import { MTGA_CARD_TYPES } from './MtgaTypeIcons';
import { MtgaRarityIcon } from './MtgaCurrencyIcons';

interface FavoritesViewProps {
  arenaOnly?: boolean;
  onSuggestDeckForCard?: (card: Card) => void;
}

const MANA_COLORS = [
  { id: 'W', label: 'Branco' },
  { id: 'U', label: 'Azul' },
  { id: 'B', label: 'Preto' },
  { id: 'R', label: 'Vermelho' },
  { id: 'G', label: 'Verde' },
  { id: 'C', label: 'Incolor' },
  { id: 'M', label: 'Multicolorido (Dourado)' },
];

function isEligibleCommander(card: Card): boolean {
  const tl = (card.type_line || '').toLowerCase();
  const oracle = (card.oracle_text || '').toLowerCase();
  if (oracle.includes('can be your commander')) return true;
  return (
    tl.includes('legendary') &&
    (tl.includes('creature') || tl.includes('planeswalker') || tl.includes('vehicle'))
  );
}

export const FavoritesView: React.FC<FavoritesViewProps> = ({
  arenaOnly = true,
  onSuggestDeckForCard,
}) => {
  const [favorites, setFavorites] = useState<Card[]>(() => loadFavoriteCards());
  const [search, setSearch] = useState('');
  const [selectedTypes, setSelectedTypes] = useState<string[]>([]);
  const [selectedColors, setSelectedColors] = useState<string[]>([]);
  const [rarity, setRarity] = useState('');
  const [commandersOnly, setCommandersOnly] = useState(false);
  const [sortBy, setSortBy] = useState<'recent' | 'name' | 'cmc'>('recent');
  const [inspectedCard, setInspectedCard] = useState<Card | null>(null);

  const toggleType = (id: string) => {
    setSelectedTypes((prev) =>
      prev.includes(id) ? prev.filter((t) => t !== id) : [...prev, id]
    );
  };

  const toggleColor = (c: string) => {
    setSelectedColors((prev) => {
      if (c === 'C') return prev.includes('C') ? [] : ['C'];
      const withoutC = prev.filter((x) => x !== 'C');
      return withoutC.includes(c)
        ? withoutC.filter((x) => x !== c)
        : [...withoutC, c];
    });
  };

  const handleUnfavorite = (e: React.MouseEvent, card: Card) => {
    e.stopPropagation();
    const { favorites: updated } = toggleFavoriteCard(card);
    setFavorites(updated);
  };

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    const list = favorites.filter((card) => {
      if (arenaOnly && card.legalities) {
        const arenaLegal =
          card.legalities.historic === 'legal' ||
          card.legalities.timeless === 'legal' ||
          card.legalities.brawl === 'legal' ||
          card.legalities.standard === 'legal' ||
          card.legalities.alchemy === 'legal' ||
          card.legalities.explorer === 'legal';
        if (!arenaLegal) return false;
      }

      if (q) {
        const inName = card.name.toLowerCase().includes(q);
        const inText = (card.oracle_text || '').toLowerCase().includes(q);
        const inType = (card.type_line || '').toLowerCase().includes(q);
        if (!inName && !inText && !inType) return false;
      }

      if (commandersOnly && !isEligibleCommander(card)) {
        return false;
      }

      if (selectedTypes.length > 0) {
        const tl = (card.type_line || '').toLowerCase();
        const hasType = selectedTypes.some((t) => tl.includes(t));
        if (!hasType) return false;
      }

      const rarityList = parseMulti(rarity);
      if (rarityList.length && !rarityList.includes(card.rarity)) {
        return false;
      }

      if (selectedColors.length > 0) {
        const ci = card.color_identity || card.colors || [];
        if (selectedColors.includes('C')) {
          if (ci.length > 0) return false;
        } else if (selectedColors.includes('M')) {
          const mc = card.mana_cost || '';
          const nonHybridColors = new Set(
            (mc.match(/\{([WUBRG])\}/gi) || []).map((s) => s.replace(/[{}]/g, '').toUpperCase())
          );
          if (nonHybridColors.size < 2) return false;
          const specific = selectedColors.filter((c) => c !== 'M');
          if (specific.length > 0 && !specific.every((c) => ci.includes(c))) return false;
        } else {
          const matchesAll = selectedColors.every((c) => ci.includes(c));
          if (!matchesAll) return false;
        }
      }

      return true;
    });

    if (sortBy === 'name') {
      return [...list].sort((a, b) => a.name.localeCompare(b.name));
    }
    if (sortBy === 'cmc') {
      return [...list].sort((a, b) => (a.cmc ?? 0) - (b.cmc ?? 0));
    }
    return list;
  }, [favorites, arenaOnly, search, commandersOnly, selectedTypes, rarity, selectedColors, sortBy]);

  const hasFilters =
    search.trim().length > 0 ||
    selectedTypes.length > 0 ||
    selectedColors.length > 0 ||
    Boolean(rarity) ||
    commandersOnly;

  return (
    <div className="space-y-4">
      {/* Filter Bar */}
      <div className="bg-surface border border-white/[0.06] rounded-2xl p-3 space-y-2.5">
        <div className="grid grid-cols-1 sm:grid-cols-12 gap-2">
          <div className="relative sm:col-span-5 flex items-center">
            <Search className="w-4 h-4 text-zinc-500 absolute left-3 pointer-events-none" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Buscar nas cartas favoritas..."
              className="w-full bg-elevated border border-white/[0.08] rounded-xl pl-9 pr-8 py-2 text-xs text-zinc-100 placeholder-zinc-500 focus:outline-hidden focus:border-rose-500/50 transition-colors"
            />
            {search && (
              <button
                type="button"
                onClick={() => setSearch('')}
                className="absolute right-2.5 p-1 text-zinc-500 hover:text-zinc-300"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            )}
          </div>

          <div className="sm:col-span-3">
            <CustomSelect
              multiple
              value={rarity}
              onChange={setRarity}
              prefix="Raridade"
              options={[
                { value: '', label: 'Todas' },
                { value: 'common', label: 'Comum', iconNode: <MtgaRarityIcon rarity="common" className="w-3.5 h-3.5" /> },
                { value: 'uncommon', label: 'Incomum', iconNode: <MtgaRarityIcon rarity="uncommon" className="w-3.5 h-3.5" /> },
                { value: 'rare', label: 'Rara', iconNode: <MtgaRarityIcon rarity="rare" className="w-3.5 h-3.5" /> },
                { value: 'mythic', label: 'Mítica', iconNode: <MtgaRarityIcon rarity="mythic" className="w-3.5 h-3.5" /> },
              ]}
              className="w-full"
            />
          </div>

          <div className="sm:col-span-4">
            <CustomSelect
              value={sortBy}
              onChange={(val) => setSortBy(val as 'recent' | 'name' | 'cmc')}
              prefix="Ordenar"
              options={[
                { value: 'recent', label: 'Mais recentes' },
                { value: 'name', label: 'Nome (A–Z)' },
                { value: 'cmc', label: 'Custo de Mana' },
              ]}
              className="w-full"
            />
          </div>
        </div>

        {/* Card Types (MTGA Icons) */}
        <div className="flex flex-wrap items-center gap-1.5">
          {MTGA_CARD_TYPES.map(({ id, label, Icon }) => {
            const active = selectedTypes.includes(id);
            return (
              <button
                key={id}
                type="button"
                onClick={() => toggleType(id)}
                className={`px-2.5 py-1 rounded-lg text-xs font-medium border flex items-center gap-1.5 transition-colors ${
                  active
                    ? 'bg-rose-500/20 border-rose-500/40 text-rose-200'
                    : 'bg-zinc-900/70 border-white/[0.06] text-zinc-400 hover:text-zinc-200'
                }`}
              >
                <Icon className="w-3.5 h-3.5" />
                <span>{label}</span>
              </button>
            );
          })}
        </div>

        {/* Colors + Commander Toggle */}
        <div className="flex flex-wrap items-center justify-between gap-2 pt-0.5">
          <div className="flex items-center gap-2">
            <span className="text-[11px] font-medium text-zinc-400">Cores:</span>
            <div className="flex items-center gap-1.5">
              {MANA_COLORS.map((c) => {
                const isSelected = selectedColors.includes(c.id);
                return (
                  <button
                    key={c.id}
                    type="button"
                    onClick={() => toggleColor(c.id)}
                    className={`rounded-full p-0.5 transition-all ${
                      isSelected
                        ? 'ring-2 ring-rose-400 scale-110 opacity-100 shadow-md'
                        : 'opacity-45 hover:opacity-90'
                    }`}
                    title={c.label}
                  >
                    <ManaIcon color={c.id} size="md" />
                  </button>
                );
              })}
            </div>
          </div>

          <button
            type="button"
            onClick={() => setCommandersOnly((prev) => !prev)}
            className={`px-2.5 py-1 rounded-lg text-xs font-medium border flex items-center gap-1.5 transition-colors ${
              commandersOnly
                ? 'bg-accent-500/20 border-accent-500/40 text-accent-200'
                : 'bg-zinc-900/70 border-white/[0.06] text-zinc-400 hover:text-zinc-200'
            }`}
          >
            <Crown className="w-3.5 h-3.5 text-accent-400" />
            <span>Apenas Comandantes</span>
          </button>
        </div>

        <div className="flex items-center justify-between text-[11px] text-zinc-500 pt-1 border-t border-white/[0.05]">
          <span>
            <strong className="text-zinc-300">{filtered.length}</strong> carta
            {filtered.length === 1 ? '' : 's'} favorita{filtered.length === 1 ? '' : 's'}
          </span>
          {hasFilters && (
            <button
              type="button"
              onClick={() => {
                setSearch('');
                setSelectedTypes([]);
                setSelectedColors([]);
                setRarity('');
                setCommandersOnly(false);
              }}
              className="px-2.5 py-1 rounded-lg bg-zinc-900 hover:bg-zinc-800 border border-white/[0.08] text-rose-300 hover:text-rose-200 font-semibold flex items-center gap-1 transition-colors"
            >
              <RotateCcw className="w-3 h-3" />
              <span>Resetar Filtros</span>
            </button>
          )}
        </div>
      </div>

      {/* Results */}
      {favorites.length === 0 ? (
        <div className="py-16 px-4 bg-surface border border-white/[0.06] rounded-2xl text-center space-y-2">
          <Heart className="w-8 h-8 text-rose-400/70 mx-auto" />
          <p className="text-sm font-semibold text-zinc-200">
            Nenhuma carta favoritada ainda
          </p>
          <p className="text-xs text-zinc-400 max-w-md mx-auto">
            Abra qualquer carta na aba Cartas ou em um deck e toque no ícone de coração para salvá-la aqui.
          </p>
        </div>
      ) : filtered.length === 0 ? (
        <div className="py-12 text-center text-xs text-zinc-500">
          Nenhuma carta favorita corresponde aos filtros selecionados.
        </div>
      ) : (
        <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-5 lg:grid-cols-6 gap-3">
          {filtered.map((card) => (
            <div
              key={card.id || card.name}
              onClick={() => setInspectedCard(card)}
              className="group relative bg-zinc-900/70 border border-white/[0.08] rounded-xl overflow-hidden hover:border-rose-500/40 transition-all cursor-pointer flex flex-col"
            >
              <div className="relative">
                <CardImage
                  card={card}
                  alt={card.name}
                  className="w-full aspect-[488/680] object-cover bg-zinc-950"
                />
                <button
                  type="button"
                  onClick={(e) => handleUnfavorite(e, card)}
                  title="Remover dos favoritos"
                  className="absolute top-2 right-2 p-1.5 rounded-full bg-black/75 border border-white/15 text-rose-400 hover:text-rose-300 hover:scale-110 transition-all"
                >
                  <Heart className="w-3.5 h-3.5 fill-current" />
                </button>
                {isEligibleCommander(card) && (
                  <div
                    title="Pode ser Comandante"
                    className="absolute top-2 left-2 p-1 rounded-md bg-black/75 border border-accent-500/40 text-accent-400"
                  >
                    <Crown className="w-3 h-3" />
                  </div>
                )}
              </div>

              <div className="p-2 space-y-1.5 flex-1 flex flex-col justify-between">
                <div>
                  <div className="text-[11px] font-semibold text-zinc-100 truncate" title={card.name}>
                    {card.name}
                  </div>
                  <div className="flex items-center justify-between gap-1 mt-0.5">
                    <ManaSymbols manaCost={card.mana_cost} size="sm" />
                    <MtgaRarityIcon rarity={card.rarity} className="w-3 h-3" />
                  </div>
                </div>

                {onSuggestDeckForCard && (
                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      onSuggestDeckForCard(card);
                    }}
                    className="w-full py-1 px-2 rounded-lg bg-accent-500/15 hover:bg-accent-500/25 border border-accent-500/30 text-accent-200 text-[11px] font-semibold flex items-center justify-center gap-1 transition-colors"
                  >
                    <Sparkles className="w-3 h-3" />
                    <span>Sugerir Deck</span>
                  </button>
                )}
              </div>
            </div>
          ))}
        </div>
      )}

      {inspectedCard && (
        <CardDetailModal
          card={inspectedCard}
          onClose={() => {
            setInspectedCard(null);
            setFavorites(loadFavoriteCards());
          }}
        />
      )}
    </div>
  );
};
