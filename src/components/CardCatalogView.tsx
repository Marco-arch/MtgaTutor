import React from 'react';
import type { Card } from '../types';
import { CardImage } from './CardImage';
import { CardDetailModal } from './CardDetailModal';
import { isArenaPlayableCard, loadFavoriteCards } from '../services/favoritesStorage';
import { CustomSelect, parseMulti, type SelectOption } from './CustomSelect';
import { MTG_MECHANICS, fetchAllMtgMechanics, mechanicToScryfallQuery } from '../services/mtgMechanics';
import { fetchScryfallSets } from '../services/scryfallSets';
import { searchOfflineCards } from '../services/offlineDb';
import { ColorFilter, CostFilter, FilterBar, FilterChip, FilterGroup, RARITY_OPTIONS, SearchField, SyntaxGuideButton, TypeFilter } from './FilterBar';
import { useDeckBuilder } from '../services/deckBuilderStore';

const SCRYFALL_CACHE = new Map<string, { cards: Card[]; total: number; next: string | null }>();
import { Loader2, Heart, Plus } from 'lucide-react';
import { scryfallFetch } from '../services/scryfallClient';
import { translateNaturalQuery } from '../services/naturalSearch';
import { APP_LOCALE } from '../i18n/lang';

const SCRYFALL_SEARCH = 'https://api.scryfall.com/cards/search';

const SCRYFALL_ROLE_OTAGS = [
  { id: 'ramp', label: 'Ramp' },
  { id: 'removal', label: 'Remoção' },
  { id: 'board-wipe', label: 'Remoção em massa' },
  { id: 'draw', label: 'Compra' },
  { id: 'tutor', label: 'Tutor' },
  { id: 'flicker', label: 'Blink / Flicker' },
  { id: 'reanimate', label: 'Reanimar' },
];

function normalizeCard(raw: any): Card {
  const imageUris = raw.image_uris || raw.card_faces?.[0]?.image_uris;
  return {
    id: raw.id,
    name: raw.name,
    mana_cost: raw.mana_cost || raw.card_faces?.[0]?.mana_cost || '',
    cmc: raw.cmc ?? 0,
    type_line: raw.type_line || '',
    oracle_text: raw.oracle_text || raw.card_faces?.map((f: any) => f.oracle_text).join('\n//\n') || '',
    colors: raw.colors || raw.card_faces?.[0]?.colors || [],
    color_identity: raw.color_identity || [],
    rarity: raw.rarity || 'common',
    set: (raw.set || '').toUpperCase(),
    collector_number: raw.collector_number || '',
    arena_id: raw.arena_id,
    image_uris: imageUris,
    card_faces: raw.card_faces,
    legalities: raw.legalities,
  };
}

const RARITY_RANK: Record<string, number> = { common: 1, uncommon: 2, rare: 3, mythic: 4 };
/** O Scryfall recusa consultas acima de ~1000 caracteres. */
const MAX_QUERY_CHARS = 950;

const frontKey = (name: string) => name.split(' // ')[0].trim().toLowerCase();

/** Aplica a mesma consulta da tela só às favoritas, em lotes que cabem no limite do Scryfall. */
async function filterFavoritesOnScryfall(favs: Card[], query: string): Promise<Card[]> {
  const batches: string[][] = [];
  let size = Infinity;
  for (const f of favs) {
    const clause = `!"${f.name.replace(/"/g, '')}"`;
    if (size + clause.length + 4 > MAX_QUERY_CHARS) {
      batches.push([]);
      size = query.length + 3;
    }
    batches[batches.length - 1].push(clause);
    size += clause.length + 4;
  }
  const matched = new Set<string>();
  for (const batch of batches) {
    const q = `(${query}) (${batch.join(' OR ')})`;
    const res = await scryfallFetch(`${SCRYFALL_SEARCH}?q=${encodeURIComponent(q)}`);
    if (res.status === 404) continue;
    if (!res.ok) throw new Error(`Erro Scryfall (${res.status})`);
    const data = await res.json();
    for (const c of data.data || []) matched.add(frontKey(c.name));
  }
  return favs.filter((f) => matched.has(frontKey(f.name)));
}

interface CardCatalogViewProps {
  arenaOnly?: boolean;
  initialQuery?: string;
  onClearInitialQuery?: () => void;
  onOpenSyntaxGuide?: () => void;
}

export const CardCatalogView: React.FC<CardCatalogViewProps> = ({
  arenaOnly = true,
  initialQuery,
  onClearInitialQuery,
  onOpenSyntaxGuide,
}) => {
  const [nameQuery, setNameQuery] = React.useState('');
  const [query, setQuery] = React.useState(initialQuery || '');
  const [mtgaOnly, setMtgaOnly] = React.useState(arenaOnly);
  const [orderBy, setOrderBy] = React.useState<'cmc' | 'released' | 'name' | 'rarity'>('released');

  React.useEffect(() => {
    if (initialQuery !== undefined) {
      setQuery(initialQuery);
      onClearInitialQuery?.();
    }
  }, [initialQuery, onClearInitialQuery]);

  React.useEffect(() => {
    setMtgaOnly(arenaOnly);
  }, [arenaOnly]);
  const [selectedColors, setSelectedColors] = React.useState<string[]>([]);
  const [rarity, setRarity] = React.useState('');
  const [selectedTypes, setSelectedTypes] = React.useState<string[]>([]);
  const [cmc, setCmc] = React.useState('');
  const [setCode, setSetCode] = React.useState('');
  const [mechanic, setMechanic] = React.useState('');
  const [selectedOtag, setSelectedOtag] = React.useState('');
  const [favoritesOnly, setFavoritesOnly] = React.useState(false);
  const [partnerOnly, setPartnerOnly] = React.useState(false);
  const [companionOnly, setCompanionOnly] = React.useState(false);

  const [cards, setCards] = React.useState<Card[]>([]);
  const [totalCards, setTotalCards] = React.useState(0);
  const [nextPageUrl, setNextPageUrl] = React.useState<string | null>(null);
  const [isLoading, setIsLoading] = React.useState(false);
  const [isLoadingMore, setIsLoadingMore] = React.useState(false);
  const [errorMsg, setErrorMsg] = React.useState<string | null>(null);
  const [selectedCard, setSelectedCard] = React.useState<Card | null>(null);
  const builder = useDeckBuilder();

  const activeFilterCount = [
    selectedColors.length > 0,
    Boolean(rarity),
    selectedTypes.length > 0,
    Boolean(cmc),
    Boolean(setCode),
    Boolean(mechanic),
    Boolean(selectedOtag),
    favoritesOnly,
    partnerOnly || companionOnly,
    mtgaOnly !== arenaOnly,
    orderBy !== 'released',
  ].filter(Boolean).length;

  const naturalQuery = React.useMemo(() => translateNaturalQuery(query), [query]);

  const buildScryfallQuery = React.useCallback(() => {
    const parts: string[] = [];
    if (mtgaOnly) {
      parts.push('(game:arena AND (f:historic OR f:timeless OR f:brawl OR f:standard OR f:alchemy OR f:explorer))');
    }
    if (nameQuery.trim()) {
      parts.push(`name:"${nameQuery.trim()}"`);
    }
    if (query.trim()) {
      parts.push(naturalQuery ? naturalQuery.query : query.trim());
    }
    if (selectedColors.length > 0) {
      if (selectedColors.includes('C')) {
        parts.push('id=c');
      } else if (selectedColors.includes('M')) {
        const specific = selectedColors.filter(c => c !== 'M').join('');
        parts.push(specific ? `c:m -is:hybrid c>=${specific}` : 'c:m -is:hybrid');
      } else {
        parts.push(`id=${selectedColors.join('')}`);
      }
    }
    // Multisseleção: vários valores do mesmo filtro viram OR.
    const anyOf = (list: string[]) =>
      list.length === 0 ? '' : list.length === 1 ? list[0] : `(${list.join(' OR ')})`;
    const mClause = anyOf(
      parseMulti(mechanic)
        .map((m) => mechanicToScryfallQuery(m))
        .filter((c): c is string => Boolean(c))
    );
    if (mClause) parts.push(mClause);
    if (selectedOtag) {
      parts.push(`otag:${selectedOtag}`);
    }
    const rClause = anyOf(parseMulti(rarity).map((r) => `r:${r}`));
    if (rClause) parts.push(rClause);
    if (partnerOnly && companionOnly) {
      parts.push('(is:partner OR is:companion)');
    } else if (partnerOnly) {
      parts.push('is:partner');
    } else if (companionOnly) {
      parts.push('is:companion');
    }
    if (selectedTypes.length > 0) {
      if (selectedTypes.length === 1) {
        parts.push(`t:${selectedTypes[0]}`);
      } else {
        parts.push(`(${selectedTypes.map(t => `t:${t}`).join(' OR ')})`);
      }
    }
    const cClause = anyOf(
      parseMulti(cmc).map((c) => (c === '7+' ? 'cmc>=7' : c === 'X' ? 'm:{X}' : `cmc=${c}`))
    );
    if (cClause) parts.push(cClause);
    const eClause = anyOf(parseMulti(setCode).map((e) => `e:${e.trim().toLowerCase()}`));
    if (eClause) parts.push(eClause);
    if (parts.length === 0) {
      parts.push(mtgaOnly ? 'game:arena' : '(game:paper OR game:arena)');
    }
    return parts.join(' ');
  }, [mtgaOnly, nameQuery, query, naturalQuery, selectedColors, rarity, partnerOnly, companionOnly, selectedTypes, cmc, setCode, mechanic, selectedOtag]);

  const [setOptions, setSetOptions] = React.useState<SelectOption[]>([
    { value: '', label: 'Todas' },
  ]);
  const [mechanicOptions, setMechanicOptions] = React.useState<SelectOption[]>(MTG_MECHANICS);

  React.useEffect(() => {
    fetchAllMtgMechanics().then(setMechanicOptions);
    fetchScryfallSets().then((sets) => {
      if (sets.length === 0) return;
      setSetOptions([
        { value: '', label: 'Todas' },
        ...sets.map((s) => ({
          value: s.code,
          label: `${s.name} (${s.code})`,
          iconUrl: s.icon_svg_uri,
        })),
      ]);
    });
  }, []);

  // Respostas de filtros que já mudaram são descartadas.
  const requestRef = React.useRef(0);

  const fetchCards = React.useCallback(async () => {
    const reqId = ++requestRef.current;
    const isStale = () => reqId !== requestRef.current;
    setIsLoadingMore(false);
    setIsLoading(true);
    setErrorMsg(null);
    try {
      const q = buildScryfallQuery();
      const dir = orderBy === 'released' ? 'desc' : 'asc';
      const url = `${SCRYFALL_SEARCH}?q=${encodeURIComponent(q)}&order=${orderBy}&dir=${dir}`;

      const cached = SCRYFALL_CACHE.get(url);
      if (cached) {
        setCards(cached.cards);
        setTotalCards(cached.total);
        setNextPageUrl(cached.next);
        setIsLoading(false);
        return;
      }

      const res = await scryfallFetch(url);
      if (isStale()) return;
      if (res.status === 404) {
        setCards([]);
        setTotalCards(0);
        setNextPageUrl(null);
        return;
      }
      if (res.status === 429) {
        throw new Error('Muitas buscas seguidas no Scryfall (429). Aguarde alguns segundos e tente novamente.');
      }
      if (!res.ok) {
        throw new Error(`Erro Scryfall (${res.status})`);
      }
      const data = await res.json();
      const normalized = (data.data || []).map(normalizeCard);
      const total = data.total_cards || 0;
      const next = data.has_more ? data.next_page : null;
      SCRYFALL_CACHE.set(url, { cards: normalized, total, next });
      if (isStale()) return;
      setCards(normalized);
      setTotalCards(total);
      setNextPageUrl(next);
    } catch (err: any) {
      const offlineHits = await searchOfflineCards({
        query: [nameQuery, query].filter(Boolean).join(' '),
        colors: selectedColors.filter((c) => c !== 'M'),
        typeFilter: selectedTypes[0],
        rarity: parseMulti(rarity).length === 1 ? rarity : undefined,
        limit: 80,
      });
      if (isStale()) return;
      if (offlineHits.length > 0) {
        setCards(offlineHits);
        setTotalCards(offlineHits.length);
        setNextPageUrl(null);
        setErrorMsg(null);
      } else {
        setErrorMsg(err?.message || 'Erro ao buscar cartas (offline sem base local baixada).');
      }
    } finally {
      if (!isStale()) setIsLoading(false);
    }
  }, [buildScryfallQuery, orderBy, nameQuery, query, selectedColors, selectedTypes, rarity]);

  React.useEffect(() => {
    const handleBack = (e: Event) => {
      if (selectedCard) {
        e.preventDefault();
        setSelectedCard(null);
      }
    };
    window.addEventListener('app:backButton', handleBack);
    return () => window.removeEventListener('app:backButton', handleBack);
  }, [selectedCard]);

  const hasFavoriteFilters = Boolean(
    nameQuery.trim() ||
      query.trim() ||
      selectedColors.length ||
      rarity ||
      selectedTypes.length ||
      cmc ||
      setCode ||
      mechanic ||
      selectedOtag ||
      partnerOnly ||
      companionOnly
  );

  const fetchFavorites = React.useCallback(async () => {
    const reqId = ++requestRef.current;
    const isStale = () => reqId !== requestRef.current;
    setIsLoadingMore(false);
    setErrorMsg(null);
    setNextPageUrl(null);
    const show = (list: Card[]) => {
      if (isStale()) return;
      const sorted = [...list];
      if (orderBy === 'name') sorted.sort((a, b) => a.name.localeCompare(b.name));
      if (orderBy === 'cmc') sorted.sort((a, b) => (a.cmc ?? 0) - (b.cmc ?? 0));
      if (orderBy === 'rarity') sorted.sort((a, b) => (RARITY_RANK[a.rarity] || 1) - (RARITY_RANK[b.rarity] || 1));
      setCards(sorted);
      setTotalCards(sorted.length);
      setIsLoading(false);
    };
    const favs = loadFavoriteCards();
    if (!hasFavoriteFilters || favs.length === 0) {
      show(mtgaOnly ? favs.filter(isArenaPlayableCard) : favs);
      return;
    }
    setIsLoading(true);
    try {
      show(await filterFavoritesOnScryfall(favs, buildScryfallQuery()));
    } catch (err: any) {
      show([]);
      if (!isStale()) setErrorMsg(err?.message || 'Erro ao buscar cartas (offline sem base local baixada).');
    }
  }, [buildScryfallQuery, hasFavoriteFilters, mtgaOnly, orderBy]);

  React.useEffect(() => {
    const timer = setTimeout(favoritesOnly ? fetchFavorites : fetchCards, favoritesOnly && !hasFavoriteFilters ? 0 : 350);
    return () => clearTimeout(timer);
  }, [fetchCards, fetchFavorites, favoritesOnly, hasFavoriteFilters]);

  const handleLoadMore = async () => {
    if (!nextPageUrl || isLoadingMore) return;
    const reqId = requestRef.current;
    setIsLoadingMore(true);
    try {
      const res = await scryfallFetch(nextPageUrl);
      if (!res.ok) return;
      const data = await res.json();
      if (reqId !== requestRef.current) return;
      setCards(prev => [...prev, ...(data.data || []).map(normalizeCard)]);
      setNextPageUrl(data.has_more ? data.next_page : null);
    } finally {
      if (reqId === requestRef.current) setIsLoadingMore(false);
    }
  };

  const resetFilters = () => {
    setNameQuery('');
    setQuery('');
    setMtgaOnly(arenaOnly);
    setOrderBy('released');
    setSelectedColors([]);
    setRarity('');
    setSelectedTypes([]);
    setCmc('');
    setSetCode('');
    setMechanic('');
    setSelectedOtag('');
    setFavoritesOnly(false);
    setPartnerOnly(false);
    setCompanionOnly(false);
  };

  const selectedIdx = selectedCard
    ? cards.findIndex(c => c.id === selectedCard.id)
    : -1;

  return (
    <div className="space-y-4">
      <FilterBar
        search={
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-2">
            <SearchField value={nameQuery} onChange={setNameQuery} placeholder="Nome da carta (ex: Tamiyo)..." />
            <div className="min-w-0">
              <SearchField
                value={query}
                onChange={setQuery}
                placeholder="Escreva em português ou sintaxe (ex: encantamentos verdes que compram cartas)"
              />
              {naturalQuery && (
                <div className="mt-1 px-1 text-[10px] text-accent-300/80 truncate" title={naturalQuery.query}>
                  Consulta: <code>{naturalQuery.query}</code>
                  {naturalQuery.ignored.length > 0 && (
                    <span className="text-zinc-500"> · ignorado: {naturalQuery.ignored.join(', ')}</span>
                  )}
                </div>
              )}
              </div>
          </div>
        }
        actions={onOpenSyntaxGuide && <SyntaxGuideButton onClick={onOpenSyntaxGuide} />}
        activeCount={activeFilterCount}
        canClear={Boolean(nameQuery.trim() || query.trim())}
        onClear={resetFilters}
        summary={
          isLoading
            ? 'Buscando cartas...'
            : `${totalCards.toLocaleString(APP_LOCALE)} ${totalCards === 1 ? 'carta encontrada' : 'cartas encontradas'}`
        }
      >
        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-2">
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
            multiple
            value={setCode}
            onChange={setSetCode}
            prefix="Edição"
            options={setOptions}
            searchable
            className="w-full"
            title="Edição"
          />

          <CustomSelect
            multiple
            value={mechanic}
            onChange={setMechanic}
            prefix="Tema"
            options={mechanicOptions}
            searchable
            className="w-full"
            title="Tema"
          />

          <CustomSelect
            value={partnerOnly && companionOnly ? 'both' : partnerOnly ? 'partner' : companionOnly ? 'companion' : ''}
            onChange={val => {
              setPartnerOnly(val === 'partner' || val === 'both');
              setCompanionOnly(val === 'companion' || val === 'both');
            }}
            prefix="Parceria"
            options={[
              { value: '', label: 'Todas' },
              { value: 'partner', label: 'Partner / Friends Forever' },
              { value: 'companion', label: 'Companion' },
              { value: 'both', label: 'Partner + Companion' },
            ]}
            className="w-full"
            title="Filtrar por Partner ou Companion"
          />

          <CustomSelect
            value={orderBy}
            onChange={val => setOrderBy(val as 'cmc' | 'released' | 'name' | 'rarity')}
            prefix="Ordenar"
            options={[
              { value: 'released', label: 'Mais recentes' },
              { value: 'cmc', label: 'Custo de mana' },
              { value: 'name', label: 'Nome (A–Z)' },
              { value: 'rarity', label: 'Raridade' },
            ]}
            className="w-full col-span-2 sm:col-span-1"
            title="Ordenar"
          />
        </div>
        <TypeFilter value={selectedTypes} onChange={setSelectedTypes} />
        <FilterGroup label="Função">
          {SCRYFALL_ROLE_OTAGS.map(tag => (
            <FilterChip
              key={tag.id}
              active={selectedOtag === tag.id}
              onClick={() => setSelectedOtag(prev => (prev === tag.id ? '' : tag.id))}
            >
              {tag.label}
            </FilterChip>
          ))}
        </FilterGroup>
        <div className="flex flex-wrap items-center gap-x-4 gap-y-2.5">
          <ColorFilter value={selectedColors} onChange={setSelectedColors} withMulti />
          <CostFilter value={parseMulti(cmc)} onChange={v => setCmc(v.join(','))} />
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <FilterChip
            active={mtgaOnly}
            onClick={() => setMtgaOnly(prev => !prev)}
            title="Mostra só cartas que existem no Arena"
          >
            Só Arena
          </FilterChip>
          <FilterChip active={favoritesOnly} onClick={() => setFavoritesOnly(prev => !prev)}>
            <Heart className={`w-3.5 h-3.5 ${favoritesOnly ? 'fill-current' : ''}`} />
            Só favoritas
          </FilterChip>
        </div>
      </FilterBar>

      {/* Results */}
      {isLoading ? (
        <div className="flex flex-col items-center justify-center py-16 text-zinc-400">
          <Loader2 className="w-7 h-7 animate-spin text-accent-500 mb-2" />
          <p className="text-sm">Carregando catálogo de cartas...</p>
        </div>
      ) : errorMsg ? (
        <div className="text-center py-12 text-red-400 text-sm">{errorMsg}</div>
      ) : cards.length === 0 ? (
        <div className="text-center py-14 bg-zinc-900/40 rounded-2xl border border-dashed border-zinc-800 text-zinc-400 text-sm">
          Nenhuma carta encontrada com esses filtros.
        </div>
      ) : (
        <>
          <div className="grid grid-cols-2 sm:grid-cols-4 md:grid-cols-6 gap-3">
            {cards.map(card => {
              const inDeck = builder.getCountInActive(card.name);
              return (
                <div
                  key={card.id}
                  onClick={() => setSelectedCard(card)}
                  role="button"
                  tabIndex={0}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' || e.key === ' ') {
                      e.preventDefault();
                      setSelectedCard(card);
                    }
                  }}
                  className="group relative aspect-[5/7] rounded-xl overflow-hidden bg-zinc-900 border border-white/[0.06] hover:border-accent-500/50 transition-all shadow-sm cursor-pointer"
                >
                  <CardImage card={card} alt={card.name} version="normal" />
                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      builder.addCard(card);
                    }}
                    title={builder.activeDeck ? `Adicionar a "${builder.activeDeck.name}"` : 'Criar deck e adicionar carta'}
                    className={`absolute bottom-1.5 right-1.5 h-7 px-2 rounded-lg text-[11px] font-bold flex items-center gap-1 shadow-lg border transition-all ${
                      inDeck > 0
                        ? 'bg-accent-400 text-zinc-950 border-accent-400'
                        : 'bg-black/80 hover:bg-accent-600 text-zinc-100 border-white/20 sm:opacity-0 sm:group-hover:opacity-100'
                    }`}
                  >
                    <Plus className="w-3.5 h-3.5" />
                    {inDeck > 0 && <span>{inDeck}</span>}
                  </button>
                </div>
              );
            })}
          </div>

          {nextPageUrl && (
            <div className="flex justify-center pt-4">
              <button
                type="button"
                onClick={handleLoadMore}
                disabled={isLoadingMore}
                className="px-5 py-2.5 bg-zinc-800 hover:bg-zinc-700 text-zinc-200 rounded-xl text-xs font-semibold flex items-center gap-2 border border-white/[0.08] transition-colors"
              >
                {isLoadingMore && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
                <span>{isLoadingMore ? 'Carregando...' : 'Carregar mais cartas'}</span>
              </button>
            </div>
          )}
        </>
      )}

      {selectedCard && (
        <CardDetailModal
          card={selectedCard}
          arenaOnly={mtgaOnly}
          onClose={() => setSelectedCard(null)}
          cardIndex={selectedIdx >= 0 ? selectedIdx : undefined}
          totalCards={cards.length}
          onPrevCard={selectedIdx > 0 ? () => setSelectedCard(cards[selectedIdx - 1]) : undefined}
          onNextCard={selectedIdx >= 0 && selectedIdx < cards.length - 1 ? () => setSelectedCard(cards[selectedIdx + 1]) : undefined}
        />
      )}
    </div>
  );
};
