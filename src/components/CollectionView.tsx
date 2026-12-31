import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  Library,
  RefreshCw,
  LayoutGrid,
  BookOpen,
} from 'lucide-react';
import type { Card, PlayerCollection } from '../types';
import { CardImage } from './CardImage';
import { CardDetailModal } from './CardDetailModal';
import { CustomSelect, parseMulti, type SelectOption } from './CustomSelect';
import { ColorFilter, CostFilter, FilterBar, RARITY_OPTIONS, SearchField, SyntaxGuideButton, TypeFilter } from './FilterBar';
import { matchesCardColors } from '../services/scryfallQueryEngine';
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
        // Dados ainda não carregados: não é o mesmo que incolor.
        if (!item.meta) return false;
        const ci = item.meta.color_identity || item.meta.colors || [];
        if (!matchesCardColors(ci, item.meta.mana_cost, selectedColors)) return false;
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

  const activeFilterCount = [
    qtyFilter !== 'all',
    selectedColors.length > 0,
    selectedTypes.length > 0,
    Boolean(cmcFilter),
    Boolean(setFilter),
    Boolean(rarityFilter),
    Boolean(layoutFilter),
    sortBy !== 'recent',
  ].filter(Boolean).length;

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
    setSortBy('recent');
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
          <div className="text-[11px] text-zinc-400 font-medium mb-1.5">Curingas</div>
          <div className="grid grid-cols-4 gap-2 text-sm font-bold tabular-nums">
            {([
              ['common', 'Comum', collection.inventory.wcCommon, 'text-zinc-200'],
              ['uncommon', 'Incomum', collection.inventory.wcUncommon, 'text-sky-200'],
              ['rare', 'Rara', collection.inventory.wcRare, 'text-accent-300'],
              ['mythic', 'Mítica', collection.inventory.wcMythic, 'text-orange-400'],
            ] as const).map(([rarity, label, n, tone]) => (
              <span key={rarity} className={`flex items-center gap-1 ${tone}`} title={label}>
                <MtgaRarityIcon rarity={rarity} className="w-3.5 h-4.5 shrink-0" />
                <span>{n}</span>
              </span>
            ))}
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

      <FilterBar
        search={
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-2">
            <SearchField
              value={nameSearch}
              onChange={(v) => {
                setNameSearch(v);
                setVisibleLimit(48);
              }}
              placeholder="Nome da carta (ex: Tamiyo)..."
            />
            <SearchField
              value={search}
              onChange={(v) => {
                setSearch(v);
                setVisibleLimit(48);
              }}
              placeholder="Busca geral / texto / sintaxe (ex: layout:transform, o:draw)..."
            />
          </div>
        }
        actions={onOpenSyntaxGuide && <SyntaxGuideButton onClick={onOpenSyntaxGuide} />}
        activeCount={activeFilterCount}
        canClear={Boolean(nameSearch.trim() || search.trim())}
        onClear={resetAllFilters}
        summary={
          <>
            <strong className="text-zinc-300">{entries.length}</strong> cartas encontradas
          </>
        }
        footerActions={
            <div className="inline-flex items-center bg-zinc-950 border border-white/[0.08] rounded-xl p-0.5 text-xs">
              <button
                type="button"
                onClick={() => setViewMode('grid')}
                className={`px-2 py-1 rounded-lg font-semibold flex items-center justify-center gap-1 transition-colors ${
                  viewMode === 'grid'
                    ? 'bg-accent-500/20 text-accent-200'
                    : 'text-zinc-400 hover:text-zinc-200'
                }`}
              >
                <LayoutGrid className="w-3.5 h-3.5" />
                <span>Grade</span>
              </button>
              <button
                type="button"
                onClick={() => setViewMode('binder')}
                className={`px-2 py-1 rounded-lg font-semibold flex items-center justify-center gap-1 transition-colors ${
                  viewMode === 'binder'
                    ? 'bg-accent-500/20 text-accent-200'
                    : 'text-zinc-400 hover:text-zinc-200'
                }`}
              >
                <BookOpen className="w-3.5 h-3.5" />
                <span>Fichário</span>
              </button>
            </div>
        }
      >
        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-2">
          <CustomSelect
            multiple
            value={rarityFilter}
            onChange={(val) => {
              setRarityFilter(val);
              setVisibleLimit(48);
            }}
            prefix="Raridade"
            options={RARITY_OPTIONS}
            className="w-full"
            title="Raridade"
          />
          <CustomSelect
            multiple
            value={setFilter}
            onChange={(val) => {
              setSetFilter(val);
              setVisibleLimit(48);
            }}
            prefix="Edição"
            options={setOptions}
            searchable
            className="w-full"
            title="Edição"
          />

          <CustomSelect
            multiple
            value={layoutFilter}
            onChange={(val) => {
              setLayoutFilter(val);
              setVisibleLimit(48);
            }}
            prefix="Layout"
            options={[
              { value: '', label: 'Todos' },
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
            prefix="Cópias"
            options={[
              { value: 'all', label: 'Todas' },
              { value: '4', label: '4x (Playset)' },
              { value: '1-3', label: '1–3x' },
            ]}
            className="w-full"
          />

          <CustomSelect
            value={sortBy}
            onChange={(val) => setSortBy(val as 'recent' | 'name' | 'qty' | 'cmc' | 'rarity')}
            prefix="Ordenar"
            options={[
              { value: 'recent', label: 'Mais recentes' },
              { value: 'name', label: 'Nome (A–Z)' },
              { value: 'qty', label: 'Quantidade' },
              { value: 'cmc', label: 'Custo de mana' },
              { value: 'rarity', label: 'Raridade' },
            ]}
            className="w-full col-span-2 sm:col-span-1"
          />
        </div>
        <TypeFilter
          value={selectedTypes}
          onChange={(v) => {
            setSelectedTypes(v);
            setVisibleLimit(48);
          }}
        />
        <div className="flex flex-wrap items-center gap-x-4 gap-y-2.5">
          <ColorFilter
            withMulti
            value={selectedColors}
            onChange={(v) => {
              setSelectedColors(v);
              setVisibleLimit(48);
            }}
          />
          <CostFilter
            value={parseMulti(cmcFilter)}
            onChange={(v) => {
              setCmcFilter(v.join(','));
              setVisibleLimit(48);
            }}
          />
        </div>
      </FilterBar>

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
