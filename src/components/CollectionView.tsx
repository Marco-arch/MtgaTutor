import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  Search,
  Library,
  RefreshCw,
  LayoutGrid,
  BookOpen,
  HelpCircle,
  X,
  RotateCcw,
} from 'lucide-react';
import type { Card, PlayerCollection } from '../types';
import { CardImage } from './CardImage';
import { CardDetailModal } from './CardDetailModal';
import { CustomSelect, parseMulti, type SelectOption } from './CustomSelect';
import { ManaIcon } from './ManaSymbols';
import { MTGA_CARD_TYPES } from './MtgaTypeIcons';
import { MtgaGoldIcon, MtgaGemIcon, MtgaRarityIcon } from './MtgaCurrencyIcons';
import {
  cachedMetaToCard,
  getCachedCardImage,
  getCachedCardMeta,
  resolveCardImagesBatch,
} from '../services/scryfallImageCache';
import { matchesScryfallCardQuery, type LocalCardEntry } from '../services/scryfallCardFilter';
import { fetchScryfallSets, type ScryfallSetInfo } from '../services/scryfallSets';
import { CollectionBinderView } from './CollectionBinderView';
import { CollectionSetProgress } from './CollectionSetProgress';
import { APP_LOCALE } from '../i18n/lang';

interface CollectionViewProps {
  collection: PlayerCollection | null;
  onOpenSync: () => void;
  initialSearch?: string;
  onClearInitialSearch?: () => void;
  onOpenSyntaxGuide?: () => void;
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

const RARITY_RANK: Record<string, number> = {
  common: 1,
  uncommon: 2,
  rare: 3,
  mythic: 4,
};

export const CollectionView: React.FC<CollectionViewProps> = ({
  collection,
  onOpenSync,
  initialSearch,
  onClearInitialSearch,
  onOpenSyntaxGuide,
}) => {
  const [viewMode, setViewMode] = useState<'grid' | 'binder'>('grid');
  const [nameSearch, setNameSearch] = useState('');
  const [search, setSearch] = useState(initialSearch || '');
  const [qtyFilter, setQtyFilter] = useState<'all' | '4' | '1-3'>('all');
  const [selectedColors, setSelectedColors] = useState<string[]>([]);
  const [selectedTypes, setSelectedTypes] = useState<string[]>([]);
  const [cmcFilter, setCmcFilter] = useState('');
  const [rarityFilter, setRarityFilter] = useState('');
  const [layoutFilter, setLayoutFilter] = useState('');
  const [setFilter, setSetFilter] = useState('');
  const [sortBy, setSortBy] = useState<'recent' | 'name' | 'qty' | 'cmc' | 'rarity'>('recent');

  const [sets, setSets] = useState<ScryfallSetInfo[]>([]);
  const [visibleLimit, setVisibleLimit] = useState(48);
  const [imgCacheTick, setImgCacheTick] = useState(0);
  const [isHydrating, setIsHydrating] = useState(false);
  const [inspectedCard, setInspectedCard] = useState<Card | null>(null);
  const sentinelRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    fetchScryfallSets().then(setSets);
  }, []);

  useEffect(() => {
    if (initialSearch !== undefined) {
      setSearch(initialSearch);
      setVisibleLimit(48);
      onClearInitialSearch?.();
    }
  }, [initialSearch, onClearInitialSearch]);

  const rawEntries = useMemo(() => {
    if (!collection) return [];

    let arenaNameMap: Record<string, string> = {};
    try {
      const raw = localStorage.getItem('mtgatutor_arena_id_names_v1');
      if (raw) arenaNameMap = JSON.parse(raw);
    } catch {
      // ignore storage errors
    }

    const list: LocalCardEntry[] = [];
    const seenLower = new Set<string>();

    if (collection.cards && Object.keys(collection.cards).length > 0) {
      for (const [grpId, qty] of Object.entries(collection.cards)) {
        if (qty <= 0) continue;
        const name = arenaNameMap[grpId];
        if (name) {
          seenLower.add(name.toLowerCase().trim());
          seenLower.add(name.toLowerCase().split(' // ')[0].trim());
          list.push({
            key: grpId,
            grpId,
            name,
            qty,
            meta: getCachedCardMeta(name, grpId),
          });
        }
      }
    }

    if (collection.cardNames && Object.keys(collection.cardNames).length > 0) {
      for (const [name, qty] of Object.entries(collection.cardNames)) {
        if (qty <= 0) continue;
        const lower = name.toLowerCase().trim();
        const front = lower.split(' // ')[0].trim();
        if (seenLower.has(lower) || seenLower.has(front)) continue;
        seenLower.add(lower);
        seenLower.add(front);
        list.push({
          key: name,
          name,
          qty,
          meta: getCachedCardMeta(name),
        });
      }
    }

    return list;
  }, [collection, imgCacheTick]);

  // Hydrate full collection metadata + CDN images in clean 75-card batches (no 429 cascade)
  useEffect(() => {
    if (rawEntries.length === 0) return;
    let cancelled = false;

    const missing = rawEntries.filter(
      (e) =>
        !getCachedCardMeta(e.name, e.grpId, Boolean(e.grpId)) ||
        !getCachedCardImage(e.name, e.grpId, 'normal', Boolean(e.grpId))
    );
    if (missing.length === 0) return;

    // Prioritize cards currently visible at the top/alphabetical start so images appear immediately
    const sortedMissing = [...missing].sort((a, b) => a.name.localeCompare(b.name));

    setIsHydrating(true);
    resolveCardImagesBatch(
      sortedMissing.map((m) => ({ name: m.name, grpId: m.grpId })),
      () => {
        if (!cancelled) setImgCacheTick((t) => t + 1);
      }
    )
      .then((updated) => {
        if (!cancelled && updated) setImgCacheTick((t) => t + 1);
      })
      .finally(() => {
        if (!cancelled) setIsHydrating(false);
      });

    return () => {
      cancelled = true;
    };
  }, [collection?.lastUpdated, rawEntries.length]);

  const setOptions: SelectOption[] = useMemo(() => {
    const ownedCodes = new Set<string>();
    for (const e of rawEntries) {
      if (e.meta?.set) ownedCodes.add(e.meta.set.toUpperCase());
    }
    const relevantSets =
      ownedCodes.size > 0
        ? sets.filter((s) => ownedCodes.has(s.code.toUpperCase()))
        : sets;
    return [
      { value: '', label: 'Todas' },
      ...relevantSets.map((s) => ({
        value: s.code,
        label: `${s.name} (${s.code})`,
        iconUrl: s.icon_svg_uri,
      })),
    ];
  }, [rawEntries, sets]);

  const entries = useMemo(() => {
    const nameQ = nameSearch.trim().toLowerCase();
    // Filtros multisseleção: vazio = todos; carta passa se casar com qualquer valor escolhido.
    const setList = parseMulti(setFilter).map((c) => c.toUpperCase());
    const rarityList = parseMulti(rarityFilter);
    const cmcList = parseMulti(cmcFilter);
    const layoutList = parseMulti(layoutFilter);
    const filtered = rawEntries.filter((item) => {
      if (qtyFilter === '4' && item.qty < 4) return false;
      if (qtyFilter === '1-3' && (item.qty < 1 || item.qty > 3)) return false;

      if (nameQ && !item.name.toLowerCase().includes(nameQ)) {
        return false;
      }

      if (search.trim() && !matchesScryfallCardQuery(item, search)) {
        return false;
      }

      if (setList.length && !setList.includes((item.meta?.set || '').toUpperCase())) {
        return false;
      }

      if (rarityList.length && !rarityList.includes((item.meta?.rarity || '').toLowerCase())) {
        return false;
      }

      if (cmcList.length) {
        const cardCmc = item.meta?.cmc ?? -1;
        const hasX = (item.meta?.mana_cost || '').toUpperCase().includes('{X}');
        const ok = cmcList.some((c) =>
          c === 'X' ? hasX : c === '7+' ? cardCmc >= 7 : cardCmc === Number(c)
        );
        if (!ok) return false;
      }

      if (layoutList.length) {
        const layout = (item.meta?.layout || '').toLowerCase();
        const tl = (item.meta?.type_line || '').toLowerCase();
        const oracle = (item.meta?.oracle_text || '').toLowerCase();
        const ok = layoutList.some((lf) => {
          if (lf === 'transform') return layout === 'transform';
          if (lf === 'modal_dfc') return layout === 'modal_dfc';
          if (lf === 'dfc')
            return layout === 'transform' || layout === 'modal_dfc' || (item.meta?.card_faces?.length || 0) > 1;
          if (lf === 'commander')
            return (
              oracle.includes('can be your commander') ||
              (tl.includes('legendary') &&
                (tl.includes('creature') || tl.includes('planeswalker') || tl.includes('vehicle')))
            );
          return true;
        });
        if (!ok) return false;
      }

      if (selectedTypes.length > 0) {
        const tl = (item.meta?.type_line || '').toLowerCase();
        if (!selectedTypes.some((t) => tl.includes(t))) return false;
      }

      if (selectedColors.length > 0) {
        const ci = item.meta?.color_identity || item.meta?.colors || [];
        if (selectedColors.includes('C')) {
          if (ci.length > 0) return false;
        } else if (selectedColors.includes('M')) {
          const mc = item.meta?.mana_cost || '';
          const nonHybridColors = new Set(
            (mc.match(/\{([WUBRG])\}/gi) || []).map((s) => s.replace(/[{}]/g, '').toUpperCase())
          );
          if (nonHybridColors.size < 2) return false;
          const specific = selectedColors.filter((c) => c !== 'M');
          if (specific.length > 0 && !specific.every((c) => ci.includes(c))) return false;
        } else {
          if (!selectedColors.every((c) => ci.includes(c))) return false;
        }
      }

      return true;
    });

    const setReleaseMap = new Map<string, string>();
    for (const s of sets) {
      if (s.code && s.released_at) {
        setReleaseMap.set(s.code.toUpperCase(), s.released_at);
      }
    }

    filtered.sort((a, b) => {
      if (sortBy === 'recent') {
        const relA = setReleaseMap.get((a.meta?.set || '').toUpperCase()) || '';
        const relB = setReleaseMap.get((b.meta?.set || '').toUpperCase()) || '';
        if (relB !== relA) return relB.localeCompare(relA);
        const idDiff = (Number(b.grpId) || 0) - (Number(a.grpId) || 0);
        if (idDiff !== 0) return idDiff;
      }
      if (sortBy === 'qty' && b.qty !== a.qty) return b.qty - a.qty;
      if (sortBy === 'cmc') {
        const diff = (a.meta?.cmc ?? 99) - (b.meta?.cmc ?? 99);
        if (diff !== 0) return diff;
      }
      if (sortBy === 'rarity') {
        const diff =
          (RARITY_RANK[b.meta?.rarity || 'common'] || 1) -
          (RARITY_RANK[a.meta?.rarity || 'common'] || 1);
        if (diff !== 0) return diff;
      }
      return a.name.localeCompare(b.name);
    });

    return filtered;
  }, [
    rawEntries,
    qtyFilter,
    nameSearch,
    search,
    setFilter,
    rarityFilter,
    cmcFilter,
    layoutFilter,
    selectedTypes,
    selectedColors,
    sortBy,
    sets,
  ]);

  // Infinite scroll observer
  useEffect(() => {
    if (viewMode !== 'grid') return;
    const node = sentinelRef.current;
    if (!node) return;

    const observer = new IntersectionObserver(
      (obs) => {
        if (obs[0]?.isIntersecting) {
          setVisibleLimit((prev) => Math.min(entries.length, prev + 48));
        }
      },
      { rootMargin: '300px' }
    );
    observer.observe(node);
    return () => observer.disconnect();
  }, [viewMode, entries.length]);

  const totalCopies = useMemo(() => {
    if (!collection) return 0;
    return Object.values(collection.cards || {}).reduce((acc, n) => acc + (n || 0), 0);
  }, [collection]);

  const toggleType = (id: string) => {
    setSelectedTypes((prev) =>
      prev.includes(id) ? prev.filter((t) => t !== id) : [...prev, id]
    );
    setVisibleLimit(48);
  };

  const toggleColor = (c: string) => {
    setSelectedColors((prev) => {
      if (c === 'C') return prev.includes('C') ? [] : ['C'];
      const withoutC = prev.filter((x) => x !== 'C');
      return withoutC.includes(c)
        ? withoutC.filter((x) => x !== c)
        : [...withoutC, c];
    });
    setVisibleLimit(48);
  };

  const hasFilters =
    nameSearch.trim().length > 0 ||
    search.trim().length > 0 ||
    qtyFilter !== 'all' ||
    selectedColors.length > 0 ||
    selectedTypes.length > 0 ||
    Boolean(cmcFilter) ||
    Boolean(setFilter) ||
    Boolean(rarityFilter) ||
    Boolean(layoutFilter);

  const resetAllFilters = () => {
    setNameSearch('');
    setSearch('');
    setQtyFilter('all');
    setSelectedColors([]);
    setSelectedTypes([]);
    setCmcFilter('');
    setSetFilter('');
    setRarityFilter('');
    setLayoutFilter('');
    setVisibleLimit(48);
  };

  const visibleEntries = entries.slice(0, visibleLimit);

  // Immediately batch-resolve visible cards first (1 single Scryfall /cards/collection request, 0 rate limit)
  const visibleMissingKey = visibleEntries
    .filter((e) => !getCachedCardImage(e.name, e.grpId, 'normal', Boolean(e.grpId)))
    .map((e) => e.key)
    .join(',');

  useEffect(() => {
    if (!visibleMissingKey) return;
    let cancelled = false;
    const visMissing = visibleEntries.filter(
      (e) => !getCachedCardImage(e.name, e.grpId, 'normal', Boolean(e.grpId))
    );
    if (visMissing.length === 0) return;

    resolveCardImagesBatch(
      visMissing.map((m) => ({ name: m.name, grpId: m.grpId })),
      () => {
        if (!cancelled) setImgCacheTick((t) => t + 1);
      }
    ).then((updated) => {
      if (!cancelled && updated) setImgCacheTick((t) => t + 1);
    });

    return () => {
      cancelled = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [visibleMissingKey]);

  if (!collection) {
    return (
      <div className="py-16 px-4 flex flex-col items-center justify-center text-center bg-zinc-900/50 border border-white/[0.06] rounded-2xl">
        <Library className="w-10 h-10 text-accent-400 mb-3" />
        <h3 className="text-base font-bold text-white mb-1">Nenhuma coleção sincronizada</h3>
        <p className="text-xs text-zinc-400 max-w-md mb-4">
          Sincronize sua coleção do MTG Arena pelo PC Sync ou importe seu arquivo para visualizar todas as suas cartas aqui.
        </p>
        <button
          onClick={onOpenSync}
          className="px-4 py-2 rounded-xl bg-accent-400 hover:bg-accent-300 text-zinc-950 text-xs font-bold flex items-center gap-2 transition-colors"
        >
          <RefreshCw className="w-3.5 h-3.5" />
          <span>Sincronizar Coleção</span>
        </button>
      </div>
    );
  }

  return (
    <div className="space-y-4">
      {/* Summary Header with Official Icons & Full Wildcard Names */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
        <div className="bg-zinc-900/80 border border-white/[0.08] rounded-xl p-3">
          <div className="text-[11px] text-zinc-400 font-medium">Cartas Únicas</div>
          <div className="text-lg font-bold text-white mt-0.5">
            {(collection.totalUniqueCards ?? 0).toLocaleString(APP_LOCALE)}
          </div>
          <div className="text-[11px] text-zinc-500">
            {(totalCopies ?? 0).toLocaleString(APP_LOCALE)} cópias no total
          </div>
        </div>

        <div className="bg-zinc-900/80 border border-white/[0.08] rounded-xl p-3">
          <div className="text-[11px] text-zinc-400 font-medium mb-1.5">Coringas (Wildcards)</div>
          <div className="grid grid-cols-2 gap-x-3 gap-y-1 text-xs font-bold">
            <span className="flex items-center gap-1.5 text-zinc-200">
              <MtgaRarityIcon rarity="common" className="w-3.5 h-4.5" />
              <span>Comum: {collection.inventory.wcCommon}</span>
            </span>
            <span className="flex items-center gap-1.5 text-sky-200">
              <MtgaRarityIcon rarity="uncommon" className="w-3.5 h-4.5" />
              <span>Incomum: {collection.inventory.wcUncommon}</span>
            </span>
            <span className="flex items-center gap-1.5 text-accent-300">
              <MtgaRarityIcon rarity="rare" className="w-3.5 h-4.5" />
              <span>Rara: {collection.inventory.wcRare}</span>
            </span>
            <span className="flex items-center gap-1.5 text-orange-400">
              <MtgaRarityIcon rarity="mythic" className="w-3.5 h-4.5" />
              <span>Mítica: {collection.inventory.wcMythic}</span>
            </span>
          </div>
        </div>

        <div className="bg-zinc-900/80 border border-white/[0.08] rounded-xl p-3">
          <div className="text-[11px] text-zinc-400 font-medium">Recursos</div>
          <div className="text-sm font-bold text-white mt-2 flex items-center gap-4">
            <span className="flex items-center gap-1.5 text-accent-300" title="Ouro (Gold)">
              <MtgaGoldIcon className="w-6 h-6" />
              {(collection.inventory?.gold ?? 0).toLocaleString(APP_LOCALE)}
            </span>
            <span className="flex items-center gap-1.5 text-sky-300" title="Gemas (Gems)">
              <MtgaGemIcon className="w-6 h-6" />
              {(collection.inventory?.gems ?? 0).toLocaleString(APP_LOCALE)}
            </span>
          </div>
        </div>

        <div className="bg-zinc-900/80 border border-white/[0.08] rounded-xl p-3 flex items-center justify-between">
          <div>
            <div className="text-[11px] text-zinc-400 font-medium">Atualizado em</div>
            <div className="text-xs font-semibold text-zinc-200 mt-0.5">
              {new Date(collection.lastUpdated).toLocaleDateString(APP_LOCALE)}
            </div>
            {isHydrating && (
              <div className="text-[11px] text-accent-300 mt-0.5">
                Carregando dados/imagens...
              </div>
            )}
          </div>
          <button
            onClick={onOpenSync}
            className="px-2.5 py-1.5 rounded-lg bg-accent-500/20 hover:bg-accent-500/30 border border-accent-500/30 text-accent-300 text-xs font-semibold flex items-center gap-1.5 transition-colors"
          >
            <RefreshCw className="w-3.5 h-3.5" />
            <span>Sync</span>
          </button>
        </div>
      </div>

      {/* Collapsible Set Progress Panel */}
      <CollectionSetProgress
        entries={rawEntries}
        sets={sets}
        activeSetCode={parseMulti(setFilter)[0] ?? ''}
        onSelectSet={(code) => {
          setSetFilter(code);
          setVisibleLimit(48);
        }}
      />

      {/* Full Search + Filters + View Mode Switcher */}
      <div className="bg-surface border border-white/[0.06] rounded-2xl p-3 space-y-2.5">
        {/* Row 1: Separate Name Search + General/Syntax Search + Syntax Guide + View Toggle */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-2">
          <div className="relative lg:col-span-4">
            <Search className="w-4 h-4 text-zinc-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="text"
              value={nameSearch}
              onChange={(e) => {
                setNameSearch(e.target.value);
                setVisibleLimit(48);
              }}
              placeholder="Nome da carta (ex: Circuit Mender)..."
              className="w-full pl-9 pr-7 py-2 bg-elevated border border-white/[0.08] rounded-xl text-xs text-white placeholder-zinc-500 focus:outline-none focus:border-accent-500/50"
            />
            {nameSearch && (
              <button
                type="button"
                onClick={() => {
                  setNameSearch('');
                  setVisibleLimit(48);
                }}
                className="absolute right-2 top-1/2 -translate-y-1/2 p-1 text-zinc-500 hover:text-zinc-300"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            )}
          </div>

          <div className="relative lg:col-span-5">
            <Search className="w-4 h-4 text-sky-400/70 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="text"
              value={search}
              onChange={(e) => {
                setSearch(e.target.value);
                setVisibleLimit(48);
              }}
              placeholder='Busca geral / texto / sintaxe (ex: layout:transform, o:draw)...'
              className="w-full pl-9 pr-7 py-2 bg-elevated border border-white/[0.08] rounded-xl text-xs text-white placeholder-zinc-500 focus:outline-none focus:border-sky-500/50"
            />
            {search && (
              <button
                type="button"
                onClick={() => {
                  setSearch('');
                  setVisibleLimit(48);
                }}
                className="absolute right-2 top-1/2 -translate-y-1/2 p-1 text-zinc-500 hover:text-zinc-300"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            )}
          </div>

          <div className="lg:col-span-3 flex items-center gap-2">
            {onOpenSyntaxGuide && (
              <button
                type="button"
                onClick={onOpenSyntaxGuide}
                className="px-3 py-2 rounded-xl bg-sky-500/10 hover:bg-sky-500/20 border border-sky-500/30 text-sky-300 text-xs font-semibold flex items-center gap-1.5 transition-colors shrink-0"
                title="Abrir Guia de Pesquisa (Scryfall Syntax)"
              >
                <HelpCircle className="w-3.5 h-3.5" />
                <span>Sintaxe</span>
              </button>
            )}

            <div className="flex-1 flex items-center justify-center bg-zinc-950 border border-white/[0.08] rounded-xl p-0.5 text-xs">
              <button
                type="button"
                onClick={() => setViewMode('grid')}
                className={`flex-1 px-2 py-1.5 rounded-lg font-semibold flex items-center justify-center gap-1 transition-colors ${
                  viewMode === 'grid'
                    ? 'bg-accent-600/30 text-white'
                    : 'text-zinc-400 hover:text-zinc-200'
                }`}
              >
                <LayoutGrid className="w-3.5 h-3.5" />
                <span>Grade</span>
              </button>
              <button
                type="button"
                onClick={() => setViewMode('binder')}
                className={`flex-1 px-2 py-1.5 rounded-lg font-semibold flex items-center justify-center gap-1 transition-colors ${
                  viewMode === 'binder'
                    ? 'bg-accent-600/30 text-accent-200'
                    : 'text-zinc-400 hover:text-zinc-200'
                }`}
              >
                <BookOpen className="w-3.5 h-3.5" />
                <span>Fichário</span>
              </button>
            </div>
          </div>
        </div>

        {/* Row 2: Dropdowns Grid (Rarity, Set with SVG icons, Layout, Quantity, Sort) */}
        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-2">
          <CustomSelect
            multiple
            value={rarityFilter}
            onChange={(val) => {
              setRarityFilter(val);
              setVisibleLimit(48);
            }}
            prefix="Raridade"
            options={[
              { value: '', label: 'Todas' },
              { value: 'common', label: 'Comum', iconNode: <MtgaRarityIcon rarity="common" className="w-3.5 h-4" /> },
              { value: 'uncommon', label: 'Incomum', iconNode: <MtgaRarityIcon rarity="uncommon" className="w-3.5 h-4" /> },
              { value: 'rare', label: 'Rara', iconNode: <MtgaRarityIcon rarity="rare" className="w-3.5 h-4" /> },
              { value: 'mythic', label: 'Mítica', iconNode: <MtgaRarityIcon rarity="mythic" className="w-3.5 h-4" /> },
            ]}
            className="w-full"
          />

          <CustomSelect
            multiple
            value={setFilter}
            onChange={(val) => {
              setSetFilter(val);
              setVisibleLimit(48);
            }}
            prefix="Coleção"
            options={setOptions}
            searchable
            className="w-full"
            title="Coleção / Pack (Set)"
          />

          <CustomSelect
            multiple
            value={layoutFilter}
            onChange={(val) => {
              setLayoutFilter(val);
              setVisibleLimit(48);
            }}
            options={[
              { value: '', label: 'Especial / Layout: Todos' },
              { value: 'transform', label: 'Transform (Dupla Face)' },
              { value: 'modal_dfc', label: 'Modal DFC (Terreno/Mágica)' },
              { value: 'dfc', label: 'Qualquer Dupla Face' },
              { value: 'commander', label: 'Elegível a Comandante' },
            ]}
            className="w-full"
          />

          <CustomSelect
            value={qtyFilter}
            onChange={(val) => {
              setQtyFilter(val as 'all' | '4' | '1-3');
              setVisibleLimit(48);
            }}
            options={[
              { value: 'all', label: 'Cópias: Todas' },
              { value: '4', label: '4x (Playset)' },
              { value: '1-3', label: '1–3x' },
            ]}
            className="w-full"
          />

          <CustomSelect
            value={sortBy}
            onChange={(val) => setSortBy(val as 'recent' | 'name' | 'qty' | 'cmc' | 'rarity')}
            options={[
              { value: 'recent', label: 'Ordenar: Mais recentes' },
              { value: 'name', label: 'Nome (A–Z)' },
              { value: 'qty', label: 'Quantidade' },
              { value: 'cmc', label: 'Custo de Mana' },
              { value: 'rarity', label: 'Raridade' },
            ]}
            className="w-full"
          />
        </div>

        {/* Row 3: Card Types with Official MTGA Icons */}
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
                    ? 'bg-accent-500/20 border-accent-500/40 text-accent-200'
                    : 'bg-zinc-900/70 border-white/[0.06] text-zinc-400 hover:text-zinc-200'
                }`}
              >
                <Icon className="w-3.5 h-3.5" />
                <span>{label}</span>
              </button>
            );
          })}
        </div>

        {/* Row 4: Colors + MTGA Cost Pills + Count/Reset */}
        <div className="flex flex-wrap items-center justify-between gap-2.5 pt-0.5">
          <div className="flex flex-wrap items-center gap-3">
            <div className="flex items-center gap-1.5">
              <span className="text-[11px] font-medium text-zinc-400">Cores:</span>
              {MANA_COLORS.map((c) => {
                const isSelected = selectedColors.includes(c.id);
                return (
                  <button
                    key={c.id}
                    type="button"
                    onClick={() => toggleColor(c.id)}
                    className={`inline-flex items-center justify-center rounded-full p-0.5 transition-all ${
                      isSelected
                        ? 'ring-2 ring-accent-400 scale-110 opacity-100 shadow-md'
                        : 'opacity-45 hover:opacity-90'
                    }`}
                    title={c.label}
                  >
                    <ManaIcon color={c.id} size="md" />
                  </button>
                );
              })}
            </div>

            <div className="flex items-center gap-1">
              <span className="text-[11px] font-medium text-zinc-400 mr-0.5">Custo:</span>
              {['0', '1', '2', '3', '4', '5', '6', '7+', 'X'].map((cost) => {
                const active = parseMulti(cmcFilter).includes(cost);
                return (
                  <button
                    key={cost}
                    type="button"
                    onClick={() => {
                      const cur = parseMulti(cmcFilter);
                      setCmcFilter((active ? cur.filter((c) => c !== cost) : [...cur, cost]).join(','));
                      setVisibleLimit(48);
                    }}
                    className={`w-6 h-6 rounded-full text-[11px] font-bold border flex items-center justify-center transition-all ${
                      active
                        ? 'bg-accent-500 text-zinc-950 border-accent-300 scale-110 shadow'
                        : 'bg-zinc-900 border-white/[0.12] text-zinc-300 hover:border-accent-400/50'
                    }`}
                    title={`Custo de Mana ${cost}`}
                  >
                    {cost}
                  </button>
                );
              })}
            </div>
          </div>

          <div className="flex items-center gap-3 text-[11px] text-zinc-400">
            <span>
              <strong className="text-zinc-200">{entries.length}</strong> cartas encontradas
            </span>
            {hasFilters && (
              <button
                type="button"
                onClick={resetAllFilters}
                className="px-2.5 py-1 rounded-lg bg-zinc-900 hover:bg-zinc-800 border border-white/[0.08] text-accent-300 hover:text-accent-200 font-semibold flex items-center gap-1 transition-colors"
              >
                <RotateCcw className="w-3 h-3" />
                <span>Resetar Filtros</span>
              </button>
            )}
          </div>
        </div>
      </div>

      {/* Cards Display: Infinite Grid or 3D Binder */}
      {entries.length === 0 ? (
        <div className="py-12 text-center text-xs text-zinc-400">
          {Object.keys(collection.cardNames || {}).length === 0
            ? 'Resolvendo nomes das cartas da sua coleção...'
            : 'Nenhuma carta encontrada com esses filtros.'}
        </div>
      ) : viewMode === 'binder' ? (
        <CollectionBinderView
          entries={entries}
          imgCacheTick={imgCacheTick}
          onInspectCard={setInspectedCard}
        />
      ) : (
        <>
          <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-5 lg:grid-cols-6 gap-3">
            {visibleEntries.map((item) => {
              const cachedUrl =
                getCachedCardImage(item.name, item.grpId, 'normal', Boolean(item.grpId)) ??
                (!isHydrating ? getCachedCardImage(item.name, item.grpId, 'normal', false) : undefined);
              return (
                <div
                  key={`${item.key}-${imgCacheTick}`}
                  onClick={() => {
                    if (item.meta) {
                      setInspectedCard(cachedMetaToCard(item.meta, item.name));
                    } else {
                      setInspectedCard({
                        id: item.name,
                        arena_id: item.grpId ? Number(item.grpId) : undefined,
                        name: item.name,
                        cmc: 0,
                        type_line: '',
                        colors: [],
                        color_identity: [],
                        rarity: 'common',
                        set: '',
                        collector_number: '',
                      });
                    }
                  }}
                  className="group relative bg-zinc-900/70 border border-white/[0.08] rounded-xl overflow-hidden hover:border-accent-500/40 transition-colors cursor-pointer"
                >
                  <CardImage
                    src={cachedUrl}
                    card={!cachedUrl && !isHydrating && item.grpId ? ({ arena_id: Number(item.grpId), name: item.name } as any) : undefined}
                    cardName={item.name}
                    alt={item.name}
                    deferNameLookup={isHydrating || Boolean(cachedUrl)}
                    className="w-full aspect-[488/680] object-cover bg-zinc-950"
                  />
                  <div className="absolute top-2 right-2 px-1.5 py-0.5 rounded-md bg-black/80 border border-white/20 text-[11px] font-bold text-white">
                    {item.qty}x
                  </div>
                  <div className="p-2 text-[11px] font-medium text-zinc-200 truncate" title={item.name}>
                    {item.name}
                  </div>
                </div>
              );
            })}
          </div>

          {visibleLimit < entries.length && (
            <div ref={sentinelRef} className="py-6 text-center text-xs text-zinc-500">
              Carregando mais cartas ({visibleEntries.length} de {entries.length})...
            </div>
          )}
        </>
      )}

      {inspectedCard && (
        <CardDetailModal
          card={inspectedCard}
          onClose={() => setInspectedCard(null)}
        />
      )}
    </div>
  );
};
