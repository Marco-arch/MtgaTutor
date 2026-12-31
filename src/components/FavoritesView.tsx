import React, { useMemo, useState } from 'react';
import { Heart, Crown, Sparkles } from 'lucide-react';
import type { Card } from '../types';
import { ColorFilter, FilterBar, FilterChip, RARITY_OPTIONS, SearchField, TypeFilter } from './FilterBar';
import { matchesCardColors } from '../services/scryfallQueryEngine';
import { loadFavoriteCards, toggleFavoriteCard, isArenaPlayableCard } from '../services/favoritesStorage';
import { CardImage } from './CardImage';
import { CardDetailModal } from './CardDetailModal';
import { ManaSymbols } from './ManaSymbols';
import { CustomSelect, parseMulti } from './CustomSelect';
import { MtgaRarityIcon } from './MtgaCurrencyIcons';

interface FavoritesViewProps {
  arenaOnly?: boolean;
  onSuggestDeckForCard?: (card: Card) => void;
}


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

  const handleUnfavorite = (e: React.MouseEvent, card: Card) => {
    e.stopPropagation();
    const { favorites: updated } = toggleFavoriteCard(card);
    setFavorites(updated);
  };

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    const list = favorites.filter((card) => {
      if (arenaOnly && !isArenaPlayableCard(card)) return false;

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

      if (!matchesCardColors(card.color_identity || card.colors || [], card.mana_cost, selectedColors)) return false;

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

  const activeFilterCount = [
    selectedTypes.length > 0,
    selectedColors.length > 0,
    Boolean(rarity),
    commandersOnly,
    sortBy !== 'recent',
  ].filter(Boolean).length;

  return (
    <div className="space-y-4">
      <FilterBar
        search={<SearchField value={search} onChange={setSearch} placeholder="Buscar nas cartas favoritas..." />}
        activeCount={activeFilterCount}
        canClear={search.trim().length > 0}
        onClear={() => {
          setSearch('');
          setSelectedTypes([]);
          setSelectedColors([]);
          setRarity('');
          setCommandersOnly(false);
          setSortBy('recent');
        }}
        summary={
          <>
            <strong className="text-zinc-300">{filtered.length}</strong> carta
            {filtered.length === 1 ? '' : 's'} favorita{filtered.length === 1 ? '' : 's'}
          </>
        }
      >
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
          <CustomSelect
            multiple
            value={rarity}
            onChange={setRarity}
            prefix="Raridade"
            options={RARITY_OPTIONS}
            className="w-full"
            title="Raridade"
          />
          <CustomSelect
            value={sortBy}
            onChange={(val) => setSortBy(val as 'recent' | 'name' | 'cmc')}
            prefix="Ordenar"
            options={[
              { value: 'recent', label: 'Mais recentes' },
              { value: 'name', label: 'Nome (A–Z)' },
              { value: 'cmc', label: 'Custo de mana' },
            ]}
            className="w-full"
            title="Ordenar"
          />
        </div>
        <TypeFilter value={selectedTypes} onChange={setSelectedTypes} />
        <div className="flex flex-wrap items-center justify-between gap-2.5">
          <ColorFilter value={selectedColors} onChange={setSelectedColors} withMulti />
          <FilterChip active={commandersOnly} onClick={() => setCommandersOnly((prev) => !prev)}>
            <Crown className="w-3.5 h-3.5" />
            Só comandantes
          </FilterChip>
        </div>
      </FilterBar>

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
