import React, { useEffect, useMemo, useState } from 'react';
import type { Card, Deck, MTGARarity, PlayerCollection } from '../types';
import {
  computeWildcardRoiRanking,
  type WildcardCategory,
} from '../services/wildcardPlanner';
import { CardImage } from './CardImage';
import { CardDetailModal } from './CardDetailModal';
import { MtgaRarityIcon } from './MtgaCurrencyIcons';
import { ManaSymbols } from './ManaSymbols';
import {
  CheckCircle2,
  Crown,
  Heart,
  Layers,
  Search,
  Sparkles,
  TrendingUp,
  X,
} from 'lucide-react';

const PAGE_SIZE = 60;

interface WildcardPlannerViewProps {
  collection: PlayerCollection | null;
  decks: Deck[];
  onOpenDeck?: (deck: Deck) => void;
  onOpenSync?: () => void;
}

export const WildcardPlannerView: React.FC<WildcardPlannerViewProps> = ({
  collection,
  decks,
  onOpenDeck,
  onOpenSync,
}) => {
  const [rarityFilter, setRarityFilter] = useState<MTGARarity[]>([]);
  const [categoryFilter, setCategoryFilter] = useState<WildcardCategory[]>([]);
  const [includeMeta, setIncludeMeta] = useState(true);
  const [onlyCraftableNow, setOnlyCraftableNow] = useState(false);
  const [onlyUnlocksDeck, setOnlyUnlocksDeck] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [inspectedCard, setInspectedCard] = useState<Card | null>(null);

  const rankedItems = useMemo(() => {
    const all = computeWildcardRoiRanking(collection, decks, {
      includeMetaCatalog: includeMeta,
      rarityFilter,
      categoryFilter,
      onlyCraftableNow,
      onlyUnlocksDeck,
    });
    if (!searchQuery.trim()) return all;
    const q = searchQuery.trim().toLowerCase();
    return all.filter(
      (it) =>
        it.card.name.toLowerCase().includes(q) ||
        (it.card.type_line || '').toLowerCase().includes(q) ||
        it.usages.some((u) => u.deckName.toLowerCase().includes(q))
    );
  }, [
    collection,
    decks,
    includeMeta,
    rarityFilter,
    categoryFilter,
    onlyCraftableNow,
    onlyUnlocksDeck,
    searchQuery,
  ]);

  const [visibleLimit, setVisibleLimit] = useState(PAGE_SIZE);
  useEffect(() => setVisibleLimit(PAGE_SIZE), [rankedItems]);

  if (!collection) {
    return (
      <div className="py-14 text-center space-y-3 bg-zinc-900/50 border border-white/[0.08] rounded-2xl p-6">
        <TrendingUp className="w-8 h-8 text-accent-400 mx-auto" />
        <p className="text-sm font-semibold text-white">Sincronize sua coleção primeiro</p>
        <p className="text-xs text-zinc-400 max-w-md mx-auto">
          Para calcular quais curingas destravam mais decks da sua conta, conecte ou importe sua coleção do MTG Arena.
        </p>
        {onOpenSync && (
          <button
            type="button"
            onClick={onOpenSync}
            className="px-4 py-2 rounded-xl bg-accent-400 hover:bg-accent-300 text-zinc-950 text-xs font-bold transition-colors"
          >
            Sincronizar Coleção
          </button>
        )}
      </div>
    );
  }

  const inv = collection.inventory;

  return (
    <div className="space-y-4">
      {/* Header & Wildcard Balance Banner */}
      <div className="bg-surface border border-white/[0.07] rounded-2xl p-4 space-y-3.5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="text-base font-bold text-white flex items-center gap-2">
              <TrendingUp className="w-5 h-5 text-accent-400" />
              <span>Planejador de Curingas (Wildcard ROI)</span>
            </h2>
            <p className="text-xs text-zinc-400 mt-0.5">
              Cruza seus <strong>{decks.length} decks salvos</strong>, cartas favoritas e listas Meta Tier 1 para apontar os crafts de maior retorno.
            </p>
          </div>

          {/* Available Wildcards Pills */}
          <div className="flex items-center gap-2 bg-zinc-950/80 border border-white/[0.08] rounded-xl px-3 py-2 text-xs">
            <span className="text-zinc-400 text-[11px] font-medium mr-1">Seus Curingas:</span>
            <span className="inline-flex items-center gap-1 font-bold text-orange-400" title="Curingas Míticos">
              <MtgaRarityIcon rarity="mythic" className="w-3.5 h-4" />
              {inv.wcMythic}
            </span>
            <span className="inline-flex items-center gap-1 font-bold text-accent-300" title="Curingas Raros">
              <MtgaRarityIcon rarity="rare" className="w-3.5 h-4" />
              {inv.wcRare}
            </span>
            <span className="inline-flex items-center gap-1 font-bold text-sky-400" title="Curingas Incomuns">
              <MtgaRarityIcon rarity="uncommon" className="w-3.5 h-4" />
              {inv.wcUncommon}
            </span>
            <span className="inline-flex items-center gap-1 font-bold text-zinc-300" title="Curingas Comuns">
              <MtgaRarityIcon rarity="common" className="w-3.5 h-4" />
              {inv.wcCommon}
            </span>
          </div>
        </div>

        {/* Search & Filters */}
        <div className="grid grid-cols-1 sm:grid-cols-12 gap-2.5 pt-2 border-t border-white/[0.05]">
          <div className="relative sm:col-span-5 flex items-center">
            <Search className="w-4 h-4 text-zinc-500 absolute left-3 pointer-events-none" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Buscar carta, tipo ou deck..."
              className="w-full bg-elevated border border-white/[0.08] rounded-xl pl-9 pr-8 py-2 text-xs text-zinc-100 placeholder-zinc-500 focus:outline-hidden focus:border-accent-500/60"
            />
            {searchQuery && (
              <button
                type="button"
                onClick={() => setSearchQuery('')}
                className="absolute right-2.5 p-1 text-zinc-500 hover:text-zinc-300"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            )}
          </div>

          {/* Rarity Filter Pills */}
          <div className="sm:col-span-7 flex items-center gap-1.5 overflow-x-auto whitespace-nowrap sm:flex-wrap pb-0.5">
            {(
              [
                { id: 'all', label: 'Todas Raridades' },
                { id: 'rare', label: 'Raras' },
                { id: 'mythic', label: 'Míticas' },
                { id: 'uncommon', label: 'Incomuns' },
                { id: 'common', label: 'Comuns' },
              ] as const
            ).map((r) => (
              <button
                key={r.id}
                type="button"
                onClick={() =>
                  setRarityFilter((cur) =>
                    r.id === 'all' ? [] : cur.includes(r.id) ? cur.filter((x) => x !== r.id) : [...cur, r.id]
                  )
                }
                className={`px-2.5 py-1.5 rounded-xl text-xs font-semibold border flex items-center gap-1.5 transition-colors ${
                  (r.id === 'all' ? rarityFilter.length === 0 : rarityFilter.includes(r.id))
                    ? 'bg-accent-500/20 border-accent-400/50 text-accent-200'
                    : 'bg-zinc-900 border-white/[0.07] text-zinc-400 hover:text-zinc-200'
                }`}
              >
                {r.id !== 'all' && <MtgaRarityIcon rarity={r.id} className="w-3 h-3.5" />}
                <span>{r.label}</span>
              </button>
            ))}
          </div>
        </div>

        {/* Category & Smart Toggles */}
        <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
          <div className="flex items-center gap-1.5 overflow-x-auto whitespace-nowrap sm:flex-wrap max-w-full pb-0.5">
            {(
              [
                { id: 'all', label: 'Todas Categorias' },
                { id: 'mana_fixing', label: 'Terrenos Duais & Mana' },
                { id: 'staple_role', label: 'Staples (Ramp / Compra / Remoção)' },
                { id: 'synergy_core', label: 'Comandantes & Sinergia' },
              ] as const
            ).map((cat) => (
              <button
                key={cat.id}
                type="button"
                onClick={() =>
                  setCategoryFilter((cur) =>
                    cat.id === 'all' ? [] : cur.includes(cat.id) ? cur.filter((x) => x !== cat.id) : [...cur, cat.id]
                  )
                }
                className={`px-2.5 py-1 rounded-lg text-[11px] font-medium border transition-colors ${
                  (cat.id === 'all' ? categoryFilter.length === 0 : categoryFilter.includes(cat.id))
                    ? 'bg-accent-600/25 border-accent-500/50 text-accent-200'
                    : 'bg-zinc-900/70 border-white/[0.06] text-zinc-400 hover:text-zinc-200'
                }`}
              >
                {cat.label}
              </button>
            ))}
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => setOnlyCraftableNow((p) => !p)}
              title="Só as cartas que cabem no seu saldo de curingas, gastando na ordem do ranking"
              className={`px-2.5 py-1 rounded-lg text-[11px] font-semibold border transition-colors ${
                onlyCraftableNow
                  ? 'bg-emerald-500/20 border-emerald-500/45 text-emerald-200'
                  : 'bg-zinc-900 border-white/[0.07] text-zinc-400 hover:text-zinc-200'
              }`}
            >
              Tenho Curinga Agora
            </button>
            <button
              type="button"
              onClick={() => setOnlyUnlocksDeck((p) => !p)}
              className={`px-2.5 py-1 rounded-lg text-[11px] font-semibold border transition-colors ${
                onlyUnlocksDeck
                  ? 'bg-accent-500/20 border-accent-500/45 text-accent-200'
                  : 'bg-zinc-900 border-white/[0.07] text-zinc-400 hover:text-zinc-200'
              }`}
            >
              Destrava Deck Meu
            </button>
            <button
              type="button"
              onClick={() => setIncludeMeta((p) => !p)}
              className={`px-2.5 py-1 rounded-lg text-[11px] font-medium border transition-colors ${
                includeMeta
                  ? 'bg-accent-500/20 border-accent-500/40 text-accent-200'
                  : 'bg-zinc-900 border-white/[0.07] text-zinc-400 hover:text-zinc-200'
              }`}
            >
              + Meta Tier 1
            </button>
          </div>
        </div>
      </div>

      {/* Results Count */}
      <div className="flex items-center justify-between px-1 text-xs text-zinc-400">
        <span>
          Mostrando <strong className="text-white">{Math.min(visibleLimit, rankedItems.length)}</strong> de{' '}
          <strong className="text-white">{rankedItems.length}</strong> cartas ranqueadas por retorno por curinga
        </span>
      </div>

      {/* Ranked Cards Grid */}
      {rankedItems.length === 0 ? (
        <div className="py-12 text-center bg-surface border border-white/[0.06] rounded-2xl p-6 text-xs text-zinc-400">
          Nenhuma carta faltante encontrada com os filtros selecionados.
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
          {rankedItems.slice(0, visibleLimit).map((item, idx) => {
            const userUsages = item.usages.filter((u) => !u.isMetaCatalog);
            const metaUsages = item.usages.filter((u) => u.isMetaCatalog);

            return (
              <div
                key={`${item.card.name}-${idx}`}
                className="bg-surface border border-white/[0.08] hover:border-accent-500/40 rounded-2xl p-3.5 flex gap-3.5 transition-colors shadow-md"
              >
                {/* Left Thumbnail */}
                <div
                  onClick={() => setInspectedCard(item.card)}
                  className="relative shrink-0 cursor-pointer group"
                >
                  <CardImage
                    card={item.card}
                    alt={item.card.name}
                    className="w-24 aspect-[488/680] rounded-xl object-cover bg-zinc-950 ring-1 ring-white/10 group-hover:ring-accent-400/50 transition-all"
                  />
                  <div className="absolute -top-2 -left-2 px-2 py-0.5 rounded-full bg-accent-500 text-zinc-950 font-extrabold text-[11px] shadow">
                    #{idx + 1}
                  </div>
                </div>

                {/* Right Info */}
                <div className="flex-1 min-w-0 flex flex-col justify-between space-y-2">
                  <div className="space-y-1">
                    <div className="flex items-start justify-between gap-2">
                      <button
                        type="button"
                        onClick={() => setInspectedCard(item.card)}
                        className="text-sm font-bold text-white hover:text-accent-300 text-left truncate"
                      >
                        {item.card.name}
                      </button>
                      <div className="flex items-center gap-1.5 shrink-0">
                        {item.card.mana_cost && (
                          <ManaSymbols manaCost={item.card.mana_cost.split('//')[0].trim()} size="sm" />
                        )}
                        <MtgaRarityIcon rarity={item.rarity} className="w-3.5 h-4" />
                      </div>
                    </div>

                    <div className="flex flex-wrap items-center gap-1.5 text-[11px]">
                      <span className="px-2 py-0.5 rounded-md bg-accent-500/15 border border-accent-500/30 text-accent-200 font-semibold">
                        {item.categoryLabel}
                      </span>

                      {item.canCraftOneNow ? (
                        <span className="px-2 py-0.5 rounded-md bg-emerald-500/15 border border-emerald-500/30 text-emerald-300 font-semibold flex items-center gap-1">
                          <CheckCircle2 className="w-3 h-3" />
                          <span>Curinga Disponível</span>
                        </span>
                      ) : (
                        <span className="px-2 py-0.5 rounded-md bg-zinc-800 text-zinc-400">
                          Sem curinga {item.rarity} hoje
                        </span>
                      )}

                      {item.unlocksDecksCount > 0 && (
                        <span className="px-2 py-0.5 rounded-md bg-accent-500/20 border border-accent-400/40 text-accent-200 font-bold flex items-center gap-1">
                          <Sparkles className="w-3 h-3" />
                          <span>Destrava {item.unlocksDecksCount} deck!</span>
                        </span>
                      )}

                      {item.isFavorite && (
                        <span className="px-1.5 py-0.5 rounded-md bg-rose-500/20 text-rose-300 flex items-center gap-1">
                          <Heart className="w-3 h-3 fill-current" />
                          <span>Favorita</span>
                        </span>
                      )}
                    </div>
                  </div>

                  {/* Usages across user decks */}
                  <div className="space-y-1.5 pt-1 border-t border-white/[0.05]">
                    {userUsages.length > 0 && (
                      <div className="space-y-1">
                        <div className="text-[11px] text-zinc-300 font-semibold flex items-center gap-1">
                          <Layers className="w-3 h-3 text-accent-400" />
                          <span>
                            Falta em {userUsages.length}{' '}
                            {userUsages.length === 1 ? 'deck seu' : 'decks seus'}:
                          </span>
                        </div>
                        <div className="flex flex-wrap gap-1">
                          {userUsages.slice(0, 4).map((u) => {
                            const matchedDeck = decks.find((d) => d.id === u.deckId);
                            return (
                              <button
                                key={u.deckId}
                                type="button"
                                onClick={() => matchedDeck && onOpenDeck?.(matchedDeck)}
                                className="px-2 py-0.5 rounded-md bg-zinc-900 hover:bg-zinc-800 border border-white/[0.08] text-[11px] text-zinc-200 flex items-center gap-1 transition-colors max-w-[180px]"
                                title={`Abrir ${u.deckName} (${u.deckCompletenessPct}% completo)`}
                              >
                                <span className="truncate">{u.deckName}</span>
                                <span className="text-accent-300 font-bold shrink-0">
                                  ({u.deckCompletenessPct}%)
                                </span>
                              </button>
                            );
                          })}
                          {userUsages.length > 4 && (
                            <span className="text-[11px] text-zinc-500 self-center">
                              +{userUsages.length - 4} mais
                            </span>
                          )}
                        </div>
                      </div>
                    )}

                    {metaUsages.length > 0 && (
                      <div className="text-[11px] text-zinc-400 flex items-center gap-1 truncate">
                        <Crown className="w-3 h-3 text-accent-400 shrink-0" />
                        <span className="truncate">
                          Meta Tier 1: {metaUsages.map((m) => m.deckName).join(', ')}
                        </span>
                      </div>
                    )}
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {rankedItems.length > visibleLimit && (
        <div className="flex justify-center pt-1">
          <button
            type="button"
            onClick={() => setVisibleLimit((n) => n + PAGE_SIZE)}
            className="px-5 py-2.5 rounded-xl bg-zinc-900 hover:bg-zinc-800 border border-white/[0.1] text-xs font-semibold text-zinc-200 transition-colors"
          >
            Carregar mais cartas
          </button>
        </div>
      )}

      {inspectedCard && (
        <CardDetailModal card={inspectedCard} onClose={() => setInspectedCard(null)} />
      )}
    </div>
  );
};
