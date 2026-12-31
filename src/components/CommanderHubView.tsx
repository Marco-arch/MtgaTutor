import { APP_LOCALE } from '../i18n/lang';
import React from 'react';
import type { Card, Deck, PlayerCollection } from '../types';
import {
  fetchCommanderDossier,
  fetchTopEdhrecCommandersPage,
  exploreScryfallCommanders,
  discoverHiddenGemCommanders,
  HIDDEN_GEM_LEVELS,
  HIDDEN_GEM_START,
  type HiddenGemCursor,
  type HiddenGemLevel,
  fetchEdhrecSaltPage,
  getDecksCommanders,
  getOwnedCommandersForHub,
  searchScryfallCommanders,
  type CommanderDossier,
  type CommanderShowcaseCard,
  type HubCardItem,
  type HubSectionKey,
  type SaltCardItem,
} from '../services/commanderHubService';
import { useDeckBuilder } from '../services/deckBuilderStore';
import { getCardByName } from '../services/scryfall';
import { isDigitalOnlyCard } from '../services/synergyService';
import { CardImage, CdnImg } from './CardImage';
import { CustomSelect } from './CustomSelect';
import { ColorIdentityDots, ManaIcon, ManaSymbols, ManaText } from './ManaSymbols';
import { MtgaRarityIcon } from './MtgaCurrencyIcons';
import { OwnershipBadge } from './OwnershipBadge';
import {
  Compass,
  Search,
  Sparkles,
  Loader2,
  Crown,
  Layers,
  Globe,
  CheckCircle2,
  Filter,
  Flame,
  TrendingUp,
  Coins,
  AlertCircle,
  ArrowLeft,
  Zap,
  ExternalLink,
  Plus,
  Shuffle,
} from 'lucide-react';

interface CommanderHubViewProps {
  collection: PlayerCollection | null;
  decks: Deck[];
  arenaOnly: boolean;
  initialCommanderName?: string | null;
  onClearInitialCommander?: () => void;
  onInspectCard: (card: Card) => void;
  onOpenInMoxfield: (commanderName: string) => void;
  onRecommendWithCommander: (card: Card) => void;
}

type DiscoveryScope = 'month' | 'year' | 'explore' | 'gems' | 'salt' | 'owned' | 'my_decks';
type SortMode = 'synergy' | 'inclusion' | 'cmc';

const HUB_SCOPE_KEY = 'mtgatutor_hub_scope_v1';
/** Abas que não dependem de coleção/decks e podem ser reabertas com segurança. */
const REMEMBERED_SCOPES: DiscoveryScope[] = ['month', 'year', 'gems', 'explore', 'salt'];

const COLOR_OPTIONS: { code: string; label: string }[] = [
  { code: 'W', label: 'Branco' },
  { code: 'U', label: 'Azul' },
  { code: 'B', label: 'Preto' },
  { code: 'R', label: 'Vermelho' },
  { code: 'G', label: 'Verde' },
  { code: 'C', label: 'Incolor' },
];

export const CommanderHubView: React.FC<CommanderHubViewProps> = ({
  collection,
  decks,
  arenaOnly = true,
  initialCommanderName,
  onClearInitialCommander,
  onInspectCard,
  onOpenInMoxfield,
  onRecommendWithCommander,
}) => {
  const [selectedCommander, setSelectedCommander] = React.useState<string | null>(
    initialCommanderName || null
  );

  // Discovery state (Stage 1)
  // Reabre na última aba usada: evita carregar "Em Alta" à toa (e enfileirar consultas na Scryfall)
  // quando a pessoa sempre vai direto para outra aba.
  const [scope, setScope] = React.useState<DiscoveryScope>(() => {
    try {
      const saved = localStorage.getItem(HUB_SCOPE_KEY) as DiscoveryScope | null;
      if (saved && REMEMBERED_SCOPES.includes(saved)) return saved;
    } catch {
      // ignore storage errors
    }
    return 'month';
  });
  React.useEffect(() => {
    try {
      localStorage.setItem(HUB_SCOPE_KEY, scope);
    } catch {
      // ignore storage errors
    }
  }, [scope]);
  const [selectedColors, setSelectedColors] = React.useState<string[]>([]);
  // Começa no modo do app (MTGA/Papel) e acompanha quando ele muda no menu.
  const [hubArenaFilter, setHubArenaFilter] = React.useState(arenaOnly);
  React.useEffect(() => setHubArenaFilter(arenaOnly), [arenaOnly]);
  const [showcaseCards, setShowcaseCards] = React.useState<CommanderShowcaseCard[]>([]);
  const [saltCards, setSaltCards] = React.useState<SaltCardItem[]>([]);
  const [loadingShowcase, setLoadingShowcase] = React.useState(false);
  const [loadingMoreShowcase, setLoadingMoreShowcase] = React.useState(false);
  const [explorePage, setExplorePage] = React.useState(1);
  const [exploreHasMore, setExploreHasMore] = React.useState(false);
  const [exploreTotal, setExploreTotal] = React.useState(0);
  // Carta do comandante aberto: mostrada na hora, antes (ou no lugar) dos dados do EDHREC.
  const [selectedCard, setSelectedCard] = React.useState<Card | null>(null);
  const selectedCardRef = React.useRef<Card | null>(null);
  React.useEffect(() => {
    selectedCardRef.current = selectedCard;
  }, [selectedCard]);
  React.useEffect(() => {
    if (!selectedCommander) return;
    const sameName = (a: string, b: string) =>
      a.split(' // ')[0].trim().toLowerCase() === b.split(' // ')[0].trim().toLowerCase();
    if (selectedCardRef.current && sameName(selectedCardRef.current.name, selectedCommander)) return;
    let cancelled = false;
    getCardByName(selectedCommander)
      .then((card) => {
        if (!cancelled) setSelectedCard(card);
      })
      .catch(() => {});
    return () => {
      cancelled = true;
    };
  }, [selectedCommander]);
  const [expandedTexts, setExpandedTexts] = React.useState<Set<string>>(() => new Set());
  const toggleExpandedText = React.useCallback((name: string) => {
    setExpandedTexts((prev) => {
      const next = new Set(prev);
      if (next.has(name)) next.delete(name);
      else next.add(name);
      return next;
    });
  }, []);
  const [gemLevel, setGemLevel] = React.useState<HiddenGemLevel>('rare_sight');
  const gemCursorRef = React.useRef<HiddenGemCursor>(HIDDEN_GEM_START);
  const [edhrecMorePath, setEdhrecMorePath] = React.useState<string | null>(null);
  const exploreSentinelRef = React.useRef<HTMLDivElement | null>(null);
  const builder = useDeckBuilder();

  // Autocomplete Search
  const [searchQuery, setSearchQuery] = React.useState('');
  const [searchResults, setSearchResults] = React.useState<Card[]>([]);
  const [searching, setSearching] = React.useState(false);
  const [searchFocused, setSearchFocused] = React.useState(false);

  // Dossier state (Stage 2)
  const [themeSlug, setThemeSlug] = React.useState<string | undefined>(undefined);
  const [showAllThemes, setShowAllThemes] = React.useState(false);
  const [budgetOnly, setBudgetOnly] = React.useState(false);
  const [dossier, setDossier] = React.useState<CommanderDossier | null>(null);
  const [loadingDossier, setLoadingDossier] = React.useState(false);
  const [isUpdatingDossier, setIsUpdatingDossier] = React.useState(false);
  const [dossierError, setDossierError] = React.useState<string | null>(null);

  // Handle Android back gesture inside Commander Dossier -> return to gallery
  React.useEffect(() => {
    if (!selectedCommander) return;
    const handleBack = (e: Event) => {
      e.preventDefault();
      setSelectedCommander(null);
    };
    window.addEventListener('app:backButton', handleBack);
    return () => window.removeEventListener('app:backButton', handleBack);
  }, [selectedCommander]);

  const [activeSection, setActiveSection] = React.useState<
    HubSectionKey | 'all' | 'combos' | 'similar'
  >('all');
  const [ownershipFilter, setOwnershipFilter] = React.useState<'all' | 'owned' | 'missing'>('all');
  const [sortMode, setSortMode] = React.useState<SortMode>('synergy');

  React.useEffect(() => {
    if (initialCommanderName) {
      setSelectedCommander(initialCommanderName);
      setThemeSlug(undefined);
      setShowAllThemes(false);
      setActiveSection('all');
      onClearInitialCommander?.();
    }
  }, [initialCommanderName, onClearInitialCommander]);

  // Cada troca de aba/filtro abre um novo pedido; páginas de pedidos antigos são descartadas.
  const galleryRequestRef = React.useRef(0);
  const galleryReadyRef = React.useRef(-1);

  // Load Stage 1 gallery
  React.useEffect(() => {
    if (selectedCommander) return;
    let cancelled = false;
    const reqId = ++galleryRequestRef.current;
    setLoadingMoreShowcase(false);
    setLoadingShowcase(true);
    setExplorePage(1);
    setExploreHasMore(false);
    setEdhrecMorePath(null);

    const load = async () => {
      try {
        if (scope === 'salt') {
          const res = await fetchEdhrecSaltPage({
            arenaOnly: hubArenaFilter,
            collection,
          });
          if (!cancelled) {
            setSaltCards(res.cards);
            setEdhrecMorePath(res.morePath);
          }
          return;
        }
        if (scope === 'explore') {
          const res = await exploreScryfallCommanders({
            colors: selectedColors,
            arenaOnly: hubArenaFilter,
            page: 1,
            collection,
            decks,
          });
          if (!cancelled) {
            setShowcaseCards(res.commanders);
            setExploreHasMore(res.hasMore);
            setExploreTotal(res.totalCards);
          }
          return;
        }
        if (scope === 'gems') {
          const res = await discoverHiddenGemCommanders({
            colors: selectedColors,
            level: gemLevel,
            collection,
            decks,
          });
          if (!cancelled) {
            gemCursorRef.current = res.cursor;
            setShowcaseCards(res.commanders);
            setExploreHasMore(res.hasMore);
          }
          return;
        }
        if (scope === 'my_decks') {
          const list = getDecksCommanders(decks, collection, selectedColors);
          if (!cancelled) setShowcaseCards(list);
          return;
        }
        if (scope === 'owned') {
          const list = await getOwnedCommandersForHub(
            collection,
            hubArenaFilter,
            decks,
            selectedColors
          );
          if (!cancelled) setShowcaseCards(list);
          return;
        }
        const res = await fetchTopEdhrecCommandersPage({
          timeframe: scope,
          colors: selectedColors,
          arenaOnly: hubArenaFilter,
          collection,
          decks,
        });
        if (!cancelled) {
          setShowcaseCards(res.commanders);
          setEdhrecMorePath(res.morePath);
        }
      } finally {
        if (!cancelled) {
          galleryReadyRef.current = reqId;
          setLoadingShowcase(false);
        }
      }
    };

    load();
    return () => {
      cancelled = true;
    };
  }, [selectedCommander, scope, selectedColors, hubArenaFilter, collection, decks, gemLevel]);

  const loadNextPage = React.useCallback(async () => {
    const reqId = galleryRequestRef.current;
    // A primeira página ainda não chegou: o cursor guardado é o da aba anterior.
    if (loadingMoreShowcase || galleryReadyRef.current !== reqId) return;
    const isStale = () => galleryRequestRef.current !== reqId;
    if (scope === 'explore') {
      if (!exploreHasMore) return;
      setLoadingMoreShowcase(true);
      try {
        const nextPage = explorePage + 1;
        const res = await exploreScryfallCommanders({
          colors: selectedColors,
          arenaOnly: hubArenaFilter,
          page: nextPage,
          collection,
          decks,
        });
        if (isStale()) return;
        setShowcaseCards((prev) => {
          const existing = new Set(prev.map((c) => c.name));
          const merged = [...prev];
          for (const item of res.commanders) {
            if (!existing.has(item.name)) merged.push(item);
          }
          return merged;
        });
        setExplorePage(nextPage);
        setExploreHasMore(res.hasMore);
      } finally {
        if (!isStale()) setLoadingMoreShowcase(false);
      }
      return;
    }

    if (scope === 'gems') {
      if (!exploreHasMore) return;
      setLoadingMoreShowcase(true);
      try {
        const res = await discoverHiddenGemCommanders({
          colors: selectedColors,
          level: gemLevel,
          cursor: gemCursorRef.current,
          collection,
          decks,
        });
        if (isStale()) return;
        gemCursorRef.current = res.cursor;
        setShowcaseCards((prev) => {
          const existing = new Set(prev.map((c) => c.name));
          return [...prev, ...res.commanders.filter((c) => !existing.has(c.name))];
        });
        setExploreHasMore(res.hasMore);
      } finally {
        if (!isStale()) setLoadingMoreShowcase(false);
      }
      return;
    }

    if ((scope === 'month' || scope === 'year') && edhrecMorePath) {
      setLoadingMoreShowcase(true);
      try {
        const res = await fetchTopEdhrecCommandersPage({
          timeframe: scope,
          colors: selectedColors,
          arenaOnly: hubArenaFilter,
          collection,
          decks,
          morePath: edhrecMorePath,
        });
        if (isStale()) return;
        setShowcaseCards((prev) => {
          const existing = new Set(prev.map((c) => c.name));
          const merged = [...prev];
          for (const item of res.commanders) {
            if (!existing.has(item.name)) merged.push(item);
          }
          return merged;
        });
        setEdhrecMorePath(res.morePath);
      } finally {
        if (!isStale()) setLoadingMoreShowcase(false);
      }
      return;
    }

    if (scope === 'salt' && edhrecMorePath) {
      setLoadingMoreShowcase(true);
      try {
        const res = await fetchEdhrecSaltPage({
          arenaOnly: hubArenaFilter,
          collection,
          morePath: edhrecMorePath,
        });
        if (isStale()) return;
        setSaltCards((prev) => {
          const existing = new Set(prev.map((c) => c.name));
          const merged = [...prev];
          for (const item of res.cards) {
            if (!existing.has(item.name)) merged.push(item);
          }
          return merged;
        });
        setEdhrecMorePath(res.morePath);
      } finally {
        if (!isStale()) setLoadingMoreShowcase(false);
      }
    }
  }, [
    scope,
    exploreHasMore,
    edhrecMorePath,
    loadingMoreShowcase,
    explorePage,
    selectedColors,
    hubArenaFilter,
    collection,
    decks,
    gemLevel,
  ]);

  const hasMoreForCurrentScope =
    ((scope === 'explore' || scope === 'gems') && exploreHasMore) ||
    ((scope === 'month' || scope === 'year' || scope === 'salt') && Boolean(edhrecMorePath));

  // Auto-prefetch page 2 in background once page 1 (~100 items) is loaded so count immediately goes past 100
  React.useEffect(() => {
    if (
      selectedCommander ||
      loadingShowcase ||
      loadingMoreShowcase ||
      !edhrecMorePath ||
      (scope !== 'month' && scope !== 'year' && scope !== 'salt')
    ) {
      return;
    }
    const currentCount = scope === 'salt' ? saltCards.length : showcaseCards.length;
    if (currentCount > 0 && currentCount <= 100) {
      loadNextPage();
    }
  }, [
    selectedCommander,
    loadingShowcase,
    loadingMoreShowcase,
    edhrecMorePath,
    scope,
    showcaseCards.length,
    saltCards.length,
    loadNextPage,
  ]);

  // Automatic infinite scroll for EDHREC (`month`, `year`, `salt`) and Scryfall (`explore`)
  React.useEffect(() => {
    if (selectedCommander || !hasMoreForCurrentScope) return;
    const el = exploreSentinelRef.current;
    if (!el || typeof IntersectionObserver === 'undefined') return;
    const obs = new IntersectionObserver(
      (entries) => {
        if (entries[0]?.isIntersecting) {
          loadNextPage();
        }
      },
      { rootMargin: '700px' }
    );
    obs.observe(el);
    return () => obs.disconnect();
  }, [selectedCommander, hasMoreForCurrentScope, loadNextPage]);

  // Só mostra o filtro onde ele muda o resultado.
  const colorFilterApplies = !selectedCommander && scope !== 'salt';
  const arenaFilterApplies = Boolean(selectedCommander) || (scope !== 'gems' && scope !== 'my_decks');

  // Autocomplete search dropdown
  React.useEffect(() => {
    if (searchQuery.trim().length < 2) {
      setSearchResults([]);
      setSearching(false);
      return;
    }
    let cancelled = false;
    setSearching(true);
    const timer = setTimeout(async () => {
      try {
        const res = await searchScryfallCommanders(
          searchQuery,
          colorFilterApplies ? selectedColors : [],
          hubArenaFilter
        );
        if (!cancelled) setSearchResults(res);
      } finally {
        if (!cancelled) setSearching(false);
      }
    }, 280);
    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
  }, [searchQuery, selectedColors, hubArenaFilter, colorFilterApplies]);

  // Load Stage 2 EDHREC dossier
  const lastDossierCommanderRef = React.useRef<string | null>(null);
  // Lido dentro do efeito sem virar dependência (senão cada dossiê carregado recarregaria tudo).
  const hasDossierRef = React.useRef(false);
  React.useEffect(() => {
    hasDossierRef.current = Boolean(dossier);
  }, [dossier]);
  React.useEffect(() => {
    if (!selectedCommander) {
      lastDossierCommanderRef.current = null;
      return;
    }
    let cancelled = false;
    const isSameCommander = lastDossierCommanderRef.current === selectedCommander && hasDossierRef.current;
    lastDossierCommanderRef.current = selectedCommander;

    if (isSameCommander) {
      setIsUpdatingDossier(true);
    } else {
      setLoadingDossier(true);
      setDossier(null);
    }
    setDossierError(null);

    const knownCard = selectedCardRef.current;
    if (knownCard && !isSameCommander && isDigitalOnlyCard(knownCard)) {
      // Comandante só do digital: o EDHREC não tem página dele, não adianta consultar.
      setDossier(null);
      setLoadingDossier(false);
      setDossierError('digital_only');
      return;
    }

    fetchCommanderDossier(selectedCommander, {
      themeSlug,
      budgetOnly,
      arenaOnly: hubArenaFilter,
      collection,
    })
      .then((res) => {
        if (cancelled) return;
        if (!res) {
          if (!isSameCommander) {
            setDossier(null);
            setDossierError('Não foi possível encontrar dados no EDHREC para este comandante.');
          }
        } else {
          setDossier(res);
        }
      })
      .catch(() => {
        if (!cancelled && !isSameCommander) {
          setDossierError('Falha ao consultar EDHREC. Verifique sua conexão.');
        }
      })
      .finally(() => {
        if (!cancelled) {
          setLoadingDossier(false);
          setIsUpdatingDossier(false);
        }
      });

    return () => {
      cancelled = true;
    };
  }, [selectedCommander, themeSlug, budgetOnly, hubArenaFilter, collection]);

  const toggleColor = (code: string) => {
    setSelectedColors((prev) => {
      if (code === 'C') return prev.includes('C') ? [] : ['C'];
      const withoutC = prev.filter((c) => c !== 'C');
      return withoutC.includes(code) ? withoutC.filter((c) => c !== code) : [...withoutC, code];
    });
  };

  const openCommander = (name: string, card?: Card) => {
    setSelectedCard(card ?? showcaseCards.find((c) => c.name === name)?.card ?? null);
    setSelectedCommander(name);
    setThemeSlug(undefined);
    setShowAllThemes(false);
    setActiveSection('all');
    setOwnershipFilter('all');
    setSearchQuery('');
    setSearchFocused(false);
  };

  const renderCommanderCardPanel = (card: Card) => {
    const cost = card.mana_cost || card.card_faces?.[0]?.mana_cost;
    const oracle =
      card.oracle_text || card.card_faces?.map((f) => f.oracle_text).filter(Boolean).join('\n\n//\n\n');
    return (
      <div className="p-4 rounded-2xl border border-white/[0.08] bg-zinc-900/80 flex flex-col sm:flex-row gap-4">
        <button
          type="button"
          onClick={() => onInspectCard(card)}
          className="w-36 sm:w-44 shrink-0 mx-auto sm:mx-0 rounded-xl overflow-hidden border border-white/15 shadow-xl"
        >
          <CardImage card={card} cardName={card.name} alt={card.name} version="normal" className="w-full h-auto block" />
        </button>
        <div className="flex-1 min-w-0 space-y-2">
          <div className="flex items-start justify-between gap-2">
            <h2 className="text-lg font-extrabold text-white leading-tight">{card.name}</h2>
            <div className="shrink-0 pt-1">
              <ColorIdentityDots colors={card.color_identity || []} />
            </div>
          </div>
          {cost && <ManaSymbols manaCost={cost} size="md" />}
          <p className="text-xs text-zinc-400">{card.type_line}</p>
          {oracle && (
            <p className="p-3 rounded-xl bg-black/40 border border-white/[0.06] text-xs leading-relaxed text-zinc-200 whitespace-pre-line">
              <ManaText text={oracle} />
            </p>
          )}
          <button
            type="button"
            onClick={() => onInspectCard(card)}
            className="text-[11px] font-semibold text-sky-300 hover:text-sky-200"
          >
            Ver detalhes da carta (regras ocultas, spellbook, combos)
          </button>
        </div>
      </div>
    );
  };

  const filteredSections = React.useMemo(() => {
    if (!dossier) return [];
    const base =
      activeSection === 'all'
        ? dossier.sections
        : activeSection === 'similar' || activeSection === 'combos'
          ? []
          : dossier.sections.filter((s) => s.key === activeSection);

    const sortCards = (cards: HubCardItem[]) => {
      return [...cards].sort((a, b) => {
        if (sortMode === 'inclusion') {
          return (b.inclusionPct ?? -1) - (a.inclusionPct ?? -1);
        }
        if (sortMode === 'cmc') {
          return a.cmc - b.cmc || (b.synergyPct ?? -999) - (a.synergyPct ?? -999);
        }
        return (b.synergyPct ?? -999) - (a.synergyPct ?? -999);
      });
    };

    return base
      .map((sec) => ({
        ...sec,
        cards: sortCards(
          sec.cards.filter((c) => {
            if (ownershipFilter === 'owned') return c.ownedCount > 0;
            if (ownershipFilter === 'missing') return c.ownedCount === 0;
            return true;
          })
        ),
      }))
      .filter((sec) => sec.cards.length > 0);
  }, [dossier, activeSection, ownershipFilter, sortMode]);

  const maxCurveCount = React.useMemo(() => {
    if (!dossier || dossier.manaCurve.length === 0) return 1;
    return Math.max(1, ...dossier.manaCurve.map((b) => b.count));
  }, [dossier]);

  const handleCardClick = (item: HubCardItem) => {
    if (item.card) {
      onInspectCard(item.card);
      return;
    }
    onInspectCard({
      id: item.id,
      name: item.name,
      mana_cost: '',
      cmc: 0,
      type_line: '',
      colors: [],
      color_identity: [],
      set: '',
      collector_number: '',
      rarity: item.rarity === 'unknown' ? 'rare' : item.rarity,
      image_uris: {
        small: item.imageUrl,
        normal: item.imageUrl,
        large: item.imageUrl,
        art_crop: item.artCropUrl,
      },
    });
  };

  const avgRows = dossier
    ? [
        { label: 'Terrenos', val: dossier.averages.land, color: 'bg-accent-400' },
        { label: 'Criaturas', val: dossier.averages.creature, color: 'bg-emerald-400' },
        { label: 'Instantâneas', val: dossier.averages.instant, color: 'bg-sky-400' },
        { label: 'Feitiços', val: dossier.averages.sorcery, color: 'bg-rose-400' },
        { label: 'Artefatos', val: dossier.averages.artifact, color: 'bg-zinc-300' },
        { label: 'Encantamentos', val: dossier.averages.enchantment, color: 'bg-accent-400' },
        { label: 'Planeswalkers', val: dossier.averages.planeswalker, color: 'bg-accent-400' },
      ].filter((r) => r.val > 0)
    : [];

  const visibleThemes = dossier
    ? showAllThemes
      ? dossier.themes
      : dossier.themes.slice(0, 6)
    : [];

  return (
    <div className="space-y-5 pb-10">
      {/* Top Search & Global Controls */}
      <div className="bg-zinc-900/75 border border-white/[0.08] rounded-2xl p-4 space-y-3.5">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-xl bg-sky-500/15 border border-sky-400/30 flex items-center justify-center shrink-0">
              <Compass className="w-4.5 h-4.5 text-sky-300" />
            </div>
            <div>
              <h2 className="text-base sm:text-lg font-bold text-white leading-tight">
                Comandantes (EDHREC)
              </h2>
              <p className="text-xs text-zinc-400">
                Rankings reais do EDHREC, arquétipos, combos e cruzamento com sua coleção.
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {selectedCommander && (
              <button
                type="button"
                onClick={() => setSelectedCommander(null)}
                className="px-3 py-1.5 rounded-lg text-xs font-semibold bg-white/[0.06] hover:bg-white/[0.12] border border-white/[0.1] text-white inline-flex items-center gap-1.5 transition-colors"
              >
                <ArrowLeft className="w-3.5 h-3.5" />
                Todos os Comandantes
              </button>
            )}
            {arenaFilterApplies && (
            <button
              type="button"
              aria-pressed={hubArenaFilter}
              onClick={() => setHubArenaFilter((v) => !v)}
              title="Mostra só comandantes e cartas que existem no Arena"
              className={`px-3 py-1.5 rounded-lg text-xs font-semibold border transition-colors ${
                hubArenaFilter
                  ? 'bg-accent-500/20 border-accent-400/50 text-accent-200'
                  : 'bg-zinc-950/70 border-white/[0.08] text-zinc-400 hover:text-zinc-200'
              }`}
            >
              {hubArenaFilter ? 'Só Arena (ON)' : 'Só Arena (OFF)'}
            </button>
            )}
          </div>
        </div>

        {/* Search Input with Floating Autocomplete + Color Filter */}
        <div className="flex flex-col sm:flex-row gap-2.5">
          <div className="relative flex-1">
            <Search className="w-4 h-4 text-zinc-500 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="text"
              value={searchQuery}
              onFocus={() => setSearchFocused(true)}
              onBlur={() => setTimeout(() => setSearchFocused(false), 180)}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Buscar qualquer comandante por nome (ex: Atraxa, Yuriko, Ral, Giada)..."
              className="w-full pl-9 pr-9 py-2 rounded-xl bg-zinc-950/80 border border-white/[0.1] text-sm text-white placeholder-zinc-500 focus:outline-none focus:border-sky-400/60"
            />
            {searching && (
              <Loader2 className="w-4 h-4 text-sky-400 animate-spin absolute right-3 top-1/2 -translate-y-1/2" />
            )}

            {/* Dropdown Autocomplete */}
            {searchFocused && searchQuery.trim().length >= 2 && (
              <div className="absolute left-0 right-0 top-full mt-1.5 z-30 bg-zinc-950/95 backdrop-blur-xl border border-white/[0.12] rounded-xl shadow-2xl overflow-hidden max-h-80 overflow-y-auto">
                {!searching && searchResults.length === 0 ? (
                  <div className="px-4 py-3 text-xs text-zinc-400">
                    Nenhum comandante encontrado para "{searchQuery}".
                  </div>
                ) : (
                  searchResults.map((cmd) => (
                    <button
                      key={cmd.id || cmd.name}
                      type="button"
                      onMouseDown={(e) => {
                        e.preventDefault();
                        openCommander(cmd.name, cmd);
                      }}
                      className="w-full px-3.5 py-2.5 text-left hover:bg-white/[0.06] flex items-center justify-between gap-3 border-b border-white/[0.05] last:border-0 transition-colors"
                    >
                      <div className="min-w-0">
                        <p className="text-xs font-semibold text-white truncate">{cmd.name}</p>
                        <p className="text-[11px] text-zinc-400 truncate">{cmd.type_line}</p>
                      </div>
                      <ColorIdentityDots colors={cmd.color_identity || []} />
                    </button>
                  ))
                )}
              </div>
            )}
          </div>

          {colorFilterApplies && (
          <div className="flex items-center gap-1.5 bg-zinc-950/70 border border-white/[0.08] rounded-xl px-2.5 py-1.5 shrink-0">
            <span className="text-[11px] text-zinc-500 mr-1">Cores:</span>
            {COLOR_OPTIONS.map((c) => {
              const active = selectedColors.includes(c.code);
              return (
                <button
                  key={c.code}
                  type="button"
                  title={c.label}
                  onClick={() => toggleColor(c.code)}
                  className={`p-0.5 rounded-full transition-all ${
                    active ? 'ring-2 ring-sky-400 scale-105' : 'opacity-60 hover:opacity-100'
                  }`}
                >
                  <ManaIcon color={c.code} size="sm" />
                </button>
              );
            })}
            {selectedColors.length > 0 && (
              <button
                type="button"
                onClick={() => setSelectedColors([])}
                className="text-[11px] text-zinc-400 hover:text-white ml-1"
              >
                Limpar
              </button>
            )}
          </div>
          )}
        </div>
      </div>

      {/* STAGE 1: VISUAL DISCOVERY GALLERY */}
      {!selectedCommander && (
        <div className="space-y-4">
          <div className="space-y-2">
            <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar pb-1">
              {(
                [
                  { id: 'month', label: 'Em Alta (Mês)' },
                  { id: 'year', label: 'Top Geral' },
                  { id: 'gems', label: 'Fora do Meta' },
                  { id: 'explore', label: 'Explorar Tudo' },
                  { id: 'salt', label: 'Salt Score' },
                  { id: 'owned', label: 'Minha Coleção' },
                  { id: 'my_decks', label: 'Meus Decks' },
                ] as { id: DiscoveryScope; label: string }[]
              ).map((tab) => {
                const disabled =
                  (tab.id === 'owned' && !collection) ||
                  (tab.id === 'my_decks' && decks.length === 0);
                return (
                  <button
                    key={tab.id}
                    type="button"
                    disabled={disabled}
                    onClick={() => setScope(tab.id)}
                    className={`px-3.5 py-2 rounded-xl text-xs font-semibold whitespace-nowrap shrink-0 border transition-colors disabled:opacity-40 ${
                      scope === tab.id
                        ? tab.id === 'salt'
                          ? 'bg-rose-500/20 text-rose-100 border-rose-400/50 shadow-xs'
                          : 'bg-sky-500/25 text-sky-100 border-sky-400/50 shadow-xs'
                        : 'bg-zinc-900/70 text-zinc-400 border-white/[0.08] hover:text-zinc-200 hover:border-white/20'
                    }`}
                  >
                    {tab.label}
                  </button>
                );
              })}
            </div>

            {scope === 'gems' && (
              <div className="space-y-1.5">
                <p className="text-[11px] text-zinc-400 px-0.5">
                  Comandantes pouco jogados no EDHREC que você ainda não tem (precisa craftar). Escolha o quanto quer fugir do meta:
                </p>
                <div className="grid grid-cols-3 gap-1 p-1 rounded-xl bg-zinc-900/70 border border-white/[0.08]">
                  {HIDDEN_GEM_LEVELS.map((lvl) => (
                    <button
                      key={lvl.id}
                      type="button"
                      onClick={() => setGemLevel(lvl.id)}
                      className={`py-1.5 rounded-lg text-[11px] font-semibold whitespace-nowrap transition-colors ${
                        gemLevel === lvl.id
                          ? 'bg-sky-500/25 text-sky-100 shadow-xs'
                          : 'text-zinc-400 hover:text-zinc-200'
                      }`}
                    >
                      {lvl.label}
                    </button>
                  ))}
                </div>
              </div>
            )}

            {!loadingShowcase && (
              <div className="flex items-center justify-between text-xs text-zinc-400 px-0.5">
                <span>
                  {scope === 'salt'
                    ? `${saltCards.length}${hasMoreForCurrentScope ? '+' : ''} cartas (Salt Score EDHREC)`
                    : scope === 'explore'
                      ? `${showcaseCards.length} de ${exploreTotal.toLocaleString(APP_LOCALE)} comandantes`
                      : scope === 'gems'
                        ? `${showcaseCards.length}${hasMoreForCurrentScope ? '+' : ''} comandantes fora do meta`
                      : `${showcaseCards.length}${hasMoreForCurrentScope ? '+' : ''} comandantes`}
                </span>
                {scope === 'gems' && showcaseCards.length > 1 && (
                  <button
                    type="button"
                    onClick={() =>
                      setShowcaseCards((prev) => {
                        const arr = [...prev];
                        for (let i = arr.length - 1; i > 0; i--) {
                          const j = Math.floor(Math.random() * (i + 1));
                          [arr[i], arr[j]] = [arr[j], arr[i]];
                        }
                        return arr;
                      })
                    }
                    title="Embaralhar a ordem da lista"
                    className="shrink-0 inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg text-[11px] font-semibold whitespace-nowrap bg-zinc-900/70 text-zinc-300 border border-white/[0.08] hover:text-white hover:border-white/20 transition-colors"
                  >
                    <Shuffle className="w-3.5 h-3.5" />
                    Embaralhar
                  </button>
                )}
                {scope === 'salt' && (
                  <span className="text-[11px] text-rose-300/90">
                    Cartas mais salgadas / odiadas no Commander
                  </span>
                )}
              </div>
            )}
          </div>

          {loadingShowcase ? (
            <div className="py-16 flex flex-col items-center justify-center gap-3 bg-zinc-900/40 border border-white/[0.06] rounded-2xl">
              <Loader2 className="w-7 h-7 text-sky-400 animate-spin" />
              <p className="text-xs text-zinc-400">
                {scope === 'salt'
                  ? 'Carregando ranking Salt Score do EDHREC...'
                  : scope === 'explore'
                    ? 'Carregando catálogo completo de comandantes...'
                    : scope === 'gems'
                      ? 'Buscando comandantes fora do meta...'
                    : 'Carregando ranking real do EDHREC...'}
              </p>
            </div>
          ) : scope === 'salt' ? (
            saltCards.length === 0 ? (
              <div className="py-14 px-6 text-center space-y-2 bg-zinc-900/50 border border-white/[0.08] rounded-2xl">
                <Flame className="w-7 h-7 text-rose-400 mx-auto" />
                <p className="text-sm font-semibold text-white">
                  Nenhuma carta Salt encontrada com esses filtros
                </p>
              </div>
            ) : (
              <>
                <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-6 gap-3">
                  {saltCards.map((item, idx) => {
                    const cardObj: Card = item.card || {
                      id: item.id,
                      name: item.name,
                      cmc: 0,
                      type_line: '',
                      colors: [],
                      color_identity: [],
                      set: '',
                      collector_number: '',
                      rarity: 'rare',
                      image_uris: { small: item.imageUrl, normal: item.imageUrl, large: item.imageUrl, art_crop: item.artCropUrl },
                    };
                    const inDeck = builder.getCountInActive(item.name);
                    return (
                      <div
                        key={item.id}
                        onClick={() => onInspectCard(cardObj)}
                        role="button"
                        tabIndex={0}
                        onKeyDown={(e) => {
                          if (e.key === 'Enter' || e.key === ' ') {
                            e.preventDefault();
                            onInspectCard(cardObj);
                          }
                        }}
                        className="group relative bg-zinc-900/80 border border-white/[0.08] hover:border-rose-400/50 rounded-xl overflow-hidden transition-all cursor-pointer flex flex-col"
                      >
                        <div className="relative aspect-[5/7] w-full bg-zinc-950">
                          <CardImage
                            card={item.card}
                            cardName={item.name}
                            src={item.imageUrl}
                            version="normal"
                            alt={item.name}
                            className="w-full h-full object-cover"
                          />
                          <span className="absolute top-1.5 left-1.5 px-1.5 py-0.5 rounded-md text-[11px] font-bold bg-rose-600/95 text-white shadow">
                            #{idx + 1} • Salt {item.salt.toFixed(2)}
                          </span>
                          <OwnershipBadge
                            ownedCount={item.ownedCount}
                            rarity={item.card?.rarity || 'rare'}
                            showMissing={Boolean(collection)}
                            className="absolute top-1.5 right-1.5"
                          />
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              builder.addCard(cardObj);
                            }}
                            title={builder.activeDeck ? `Adicionar a "${builder.activeDeck.name}"` : 'Criar deck e adicionar'}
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
                      </div>
                    );
                  })}
                </div>
                {hasMoreForCurrentScope && (
                  <div ref={exploreSentinelRef} className="flex justify-center py-4">
                    {loadingMoreShowcase && (
                      <div className="flex items-center gap-2 text-xs text-zinc-400">
                        <Loader2 className="w-4 h-4 animate-spin text-rose-400" />
                        <span>Carregando mais cartas Salt...</span>
                      </div>
                    )}
                  </div>
                )}
              </>
            )
          ) : showcaseCards.length === 0 ? (
            <div className="py-14 px-6 text-center space-y-2 bg-zinc-900/50 border border-white/[0.08] rounded-2xl">
              <Compass className="w-7 h-7 text-zinc-500 mx-auto" />
              <p className="text-sm font-semibold text-white">
                Nenhum comandante encontrado com esses filtros
              </p>
              <p className="text-xs text-zinc-400">
                Tente limpar o filtro de cores, trocar para Commander Completo ou buscar pelo nome acima.
              </p>
            </div>
          ) : (
            <>
              <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-3.5 items-start">
                {showcaseCards.map((cmd) => (
                  <div
                    key={cmd.name}
                    role="button"
                    tabIndex={0}
                    onClick={() => openCommander(cmd.name, cmd.card)}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter' || e.key === ' ') {
                        e.preventDefault();
                        openCommander(cmd.name, cmd.card);
                      }
                    }}
                    className="group cursor-pointer text-left bg-zinc-900/75 border border-white/[0.08] hover:border-sky-400/50 rounded-2xl overflow-hidden transition-all flex flex-col shadow-sm hover:shadow-lg"
                  >
                    <div className="relative aspect-[16/10] w-full overflow-hidden bg-zinc-950">
                      <CardImage
                        card={cmd.card}
                        cardName={cmd.name}
                        src={cmd.artCropUrl}
                        version="art_crop"
                        alt={cmd.name}
                        className="w-full h-full object-cover object-[50%_20%] group-hover:scale-105 transition-transform duration-300"
                      />
                      <div className="absolute inset-0 bg-gradient-to-t from-zinc-950 via-zinc-950/20 to-transparent" />

                      <div className="absolute top-2 left-2 flex items-center gap-1.5">
                        {cmd.ownedCount > 0 && (
                          <span className="px-2 py-0.5 rounded-md text-[11px] font-bold bg-emerald-600/90 text-white shadow">
                            Na Coleção
                          </span>
                        )}
                        {cmd.decksUsingCount > 0 && (
                          <span className="px-2 py-0.5 rounded-md text-[11px] font-bold bg-accent-500/90 text-zinc-950 shadow">
                            {cmd.decksUsingCount} {cmd.decksUsingCount === 1 ? 'deck' : 'decks'}
                          </span>
                        )}
                      </div>

                      {cmd.numDecks > 0 && (
                        <span className="absolute bottom-2 right-2 px-2 py-0.5 rounded-md text-[11px] font-bold bg-black/75 border border-white/10 text-zinc-100 backdrop-blur-sm">
                          {cmd.numDecks.toLocaleString(APP_LOCALE)} decks
                        </span>
                      )}
                    </div>

                    <div className="p-3 space-y-1 flex-1 flex flex-col justify-between w-full">
                      <div className="flex items-start justify-between gap-2">
                        <h3 className="text-xs sm:text-sm font-bold text-white group-hover:text-sky-200 transition-colors line-clamp-2 leading-snug">
                          {cmd.name.split(' // ')[0]}
                        </h3>
                        <div className="shrink-0 pt-0.5">
                          <ColorIdentityDots colors={cmd.colorIdentity} />
                        </div>
                      </div>
                      {cmd.typeLine && (
                        <p className="text-[11px] text-zinc-400 truncate">{cmd.typeLine}</p>
                      )}
                      {(() => {
                        const c = cmd.card;
                        const cost = c?.mana_cost || c?.card_faces?.[0]?.mana_cost;
                        const oracle = c?.oracle_text || c?.card_faces?.[0]?.oracle_text;
                        if (!oracle && !cost) return null;
                        return (
                          <div className="pt-1 space-y-1">
                            {cost && <ManaSymbols manaCost={cost} size="sm" />}
                            {oracle && (
                              <>
                                <p
                                  className={`text-[11px] leading-snug text-zinc-300 whitespace-pre-line ${
                                    expandedTexts.has(cmd.name) ? '' : 'line-clamp-5'
                                  }`}
                                >
                                  <ManaText text={oracle} />
                                </p>
                                {oracle.length > 160 && (
                                  <button
                                    type="button"
                                    onClick={(e) => {
                                      e.stopPropagation();
                                      toggleExpandedText(cmd.name);
                                    }}
                                    className="text-[11px] font-semibold text-sky-300 hover:text-sky-200"
                                  >
                                    {expandedTexts.has(cmd.name) ? 'ver menos' : 'ver mais'}
                                  </button>
                                )}
                              </>
                            )}
                          </div>
                        );
                      })()}
                    </div>
                  </div>
                ))}
              </div>

              {hasMoreForCurrentScope && (
                <div ref={exploreSentinelRef} className="flex justify-center py-4">
                  {loadingMoreShowcase && (
                    <div className="flex items-center gap-2 text-xs text-zinc-400">
                      <Loader2 className="w-4 h-4 animate-spin text-sky-400" />
                      <span>Carregando próximos comandantes...</span>
                    </div>
                  )}
                </div>
              )}
            </>
          )}
        </div>
      )}

      {/* STAGE 2: COMMANDER DOSSIER */}
      {selectedCommander && (loadingDossier || dossierError) && (
        <div className="space-y-3">
          {selectedCard && renderCommanderCardPanel(selectedCard)}

          {loadingDossier && (
            <div className="py-6 flex items-center justify-center gap-2.5 bg-zinc-900/40 border border-white/[0.06] rounded-2xl">
              <Loader2 className="w-5 h-5 text-sky-400 animate-spin" />
              <p className="text-xs text-zinc-400">Carregando estatísticas do EDHREC...</p>
            </div>
          )}

          {!loadingDossier && dossierError && (
            <div className="py-6 px-5 text-center space-y-3 bg-zinc-900/50 border border-white/[0.08] rounded-2xl">
              <AlertCircle className="w-6 h-6 text-zinc-400 mx-auto" />
              <p className="text-sm text-zinc-200">
                {dossierError === 'digital_only' || (selectedCard && isDigitalOnlyCard(selectedCard))
                  ? 'Comandante exclusivo do Arena (digital). O EDHREC só tem estatísticas de Commander de papel, então não há lista de cartas recomendadas para ele.'
                  : dossierError}
              </p>
              <div className="flex flex-wrap justify-center gap-2">
                {selectedCard && (
                  <button
                    type="button"
                    onClick={() => onRecommendWithCommander(selectedCard)}
                    className="px-4 py-2 rounded-xl bg-accent-500 hover:bg-accent-400 text-xs font-bold text-zinc-950 transition-colors"
                  >
                    Montar deck com ele
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => setSelectedCommander(null)}
                  className="px-4 py-2 rounded-xl bg-white/10 hover:bg-white/15 text-xs font-semibold text-white transition-colors"
                >
                  Voltar para a galeria
                </button>
              </div>
            </div>
          )}
        </div>
      )}

      {selectedCommander && !loadingDossier && dossier && (
        <>
          {/* Hero Card */}
          <div className="relative overflow-hidden rounded-2xl border border-white/[0.08] bg-zinc-900/80">
            <CdnImg
              src={dossier.artCropUrl}
              alt=""
              className="absolute inset-0 w-full h-full object-cover opacity-20 blur-[2px] scale-105 pointer-events-none"
            />
            <div className="absolute inset-0 bg-gradient-to-r from-zinc-950 via-zinc-950/85 to-zinc-950/65 pointer-events-none" />

            <div className="relative p-4 sm:p-6 flex flex-col md:flex-row gap-5 items-start">
              <div
                onClick={() => dossier.commanderCard && onInspectCard(dossier.commanderCard)}
                className="w-36 sm:w-44 shrink-0 rounded-xl overflow-hidden border border-white/15 shadow-2xl cursor-pointer hover:scale-[1.02] transition-transform mx-auto md:mx-0"
              >
                <CardImage
                  cardName={dossier.commanderName}
                  src={dossier.imageUrl}
                  alt={dossier.commanderName}
                  className="w-full h-auto block"
                />
              </div>

              <div className="flex-1 min-w-0 space-y-3.5 w-full">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="px-2.5 py-0.5 rounded-full text-[11px] font-bold bg-accent-500/20 border border-accent-400/40 text-accent-200 inline-flex items-center gap-1">
                    <Crown className="w-3 h-3" />
                    EDHREC Dossiê
                  </span>
                  <ColorIdentityDots colors={dossier.colorIdentity} />
                  {dossier.commanderOwnedCount > 0 && (
                    <span className="px-2.5 py-0.5 rounded-full text-[11px] font-bold bg-emerald-500/20 border border-emerald-400/40 text-emerald-200">
                      Você possui {dossier.commanderOwnedCount}x
                    </span>
                  )}
                  {dossier.numDecks > 0 && (
                    <span className="px-2.5 py-0.5 rounded-full text-[11px] font-semibold bg-white/[0.06] border border-white/[0.08] text-zinc-200">
                      {dossier.numDecks.toLocaleString(APP_LOCALE)} decks
                    </span>
                  )}
                  {dossier.rank && (
                    <span className="px-2.5 py-0.5 rounded-full text-[11px] font-semibold bg-accent-500/15 border border-accent-400/30 text-accent-200">
                      Rank #{dossier.rank}
                    </span>
                  )}
                  {dossier.salt !== undefined && dossier.salt > 0 && (
                    <span className="px-2.5 py-0.5 rounded-full text-[11px] font-semibold bg-rose-500/15 border border-rose-400/30 text-rose-200">
                      Salt {dossier.salt}
                    </span>
                  )}
                  {dossier.combosCount > 0 && (
                    <button
                      type="button"
                      onClick={() => setActiveSection('combos')}
                      className="px-2.5 py-0.5 rounded-full text-[11px] font-semibold bg-accent-500/20 hover:bg-accent-500/30 border border-accent-400/40 text-accent-200 transition-colors"
                    >
                      {dossier.combosCount} combos
                    </button>
                  )}
                </div>

                <div>
                  <h1 className="text-xl sm:text-2xl font-extrabold text-white tracking-tight">
                    {dossier.commanderName}
                  </h1>
                  {dossier.commanderCard?.type_line && (
                    <p className="text-xs text-zinc-400 mt-0.5">{dossier.commanderCard.type_line}</p>
                  )}
                </div>

                {(() => {
                  const c = dossier.commanderCard || selectedCard;
                  const cost = c?.mana_cost || c?.card_faces?.[0]?.mana_cost;
                  const oracle =
                    c?.oracle_text ||
                    c?.card_faces?.map((f) => f.oracle_text).filter(Boolean).join('\n\n//\n\n');
                  if (!c || (!cost && !oracle)) return null;
                  return (
                    <div className="p-3 rounded-xl bg-black/40 border border-white/[0.08] space-y-2">
                      {cost && <ManaSymbols manaCost={cost} size="md" />}
                      {oracle && (
                        <p className="text-xs leading-relaxed text-zinc-200 whitespace-pre-line">
                          <ManaText text={oracle} />
                        </p>
                      )}
                      <button
                        type="button"
                        onClick={() => onInspectCard(c)}
                        className="text-[11px] font-semibold text-sky-300 hover:text-sky-200"
                      >
                        Ver detalhes da carta (regras ocultas, spellbook, combos)
                      </button>
                    </div>
                  );
                })()}

                {/* Compact Themes */}
                {dossier.themes.length > 0 && (
                  <div className="space-y-1.5">
                    <span className="text-[11px] font-semibold uppercase tracking-wider text-zinc-400">
                      Arquétipo / Tema
                    </span>
                    <div className="flex flex-wrap gap-1.5 items-center">
                      <button
                        type="button"
                        onClick={() => setThemeSlug(undefined)}
                        className={`px-2.5 py-1 rounded-lg text-xs font-medium border transition-colors ${
                          !themeSlug
                            ? 'bg-sky-500/25 border-sky-400/60 text-sky-100'
                            : 'bg-black/40 border-white/[0.08] text-zinc-300 hover:border-white/20'
                        }`}
                      >
                        Geral
                      </button>
                      {visibleThemes.map((t) => (
                        <button
                          key={t.slug}
                          type="button"
                          onClick={() => setThemeSlug(t.slug === themeSlug ? undefined : t.slug)}
                          className={`px-2.5 py-1 rounded-lg text-xs font-medium border transition-colors ${
                            themeSlug === t.slug
                              ? 'bg-sky-500/25 border-sky-400/60 text-sky-100'
                              : 'bg-black/40 border-white/[0.08] text-zinc-300 hover:border-white/20'
                          }`}
                        >
                          {t.label}{' '}
                          <span className="text-zinc-500 text-[11px]">({t.count})</span>
                        </button>
                      ))}
                      {dossier.themes.length > 6 && (
                        <button
                          type="button"
                          onClick={() => setShowAllThemes((v) => !v)}
                          className="px-2 py-1 text-[11px] font-semibold text-sky-300 hover:text-sky-200"
                        >
                          {showAllThemes ? 'Menos temas' : `+${dossier.themes.length - 6} temas`}
                        </button>
                      )}
                    </div>
                  </div>
                )}

                {/* Actions */}
                <div className="flex flex-wrap items-center gap-2 pt-1">
                  <button
                    type="button"
                    onClick={() => setBudgetOnly((v) => !v)}
                    className={`px-3 py-1.5 rounded-xl text-xs font-semibold border inline-flex items-center gap-1.5 transition-colors ${
                      budgetOnly
                        ? 'bg-emerald-500/20 border-emerald-400/50 text-emerald-200'
                        : 'bg-black/40 border-white/[0.1] text-zinc-300 hover:text-white'
                    }`}
                  >
                    {isUpdatingDossier ? (
                      <Loader2 className="w-3.5 h-3.5 animate-spin text-sky-400" />
                    ) : (
                      <Coins className="w-3.5 h-3.5" />
                    )}
                    Modo Budget
                  </button>
                  {isUpdatingDossier && (
                    <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-sky-500/15 border border-sky-400/30 text-[11px] font-semibold text-sky-200">
                      <Loader2 className="w-3 h-3 animate-spin" />
                      Atualizando filtro...
                    </span>
                  )}

                  {dossier.commanderCard && (
                    <button
                      type="button"
                      onClick={() => onRecommendWithCommander(dossier.commanderCard!)}
                      className="px-3.5 py-1.5 rounded-xl text-xs font-bold bg-accent-500 hover:bg-accent-400 text-zinc-950 inline-flex items-center gap-1.5 transition-colors"
                    >
                      <Sparkles className="w-3.5 h-3.5" />
                      Montar Deck Adaptado
                    </button>
                  )}

                  <button
                    type="button"
                    onClick={() => onOpenInMoxfield(dossier.commanderName)}
                    className="px-3.5 py-1.5 rounded-xl text-xs font-semibold bg-accent-600/25 hover:bg-accent-600/40 border border-accent-400/40 text-accent-100 inline-flex items-center gap-1.5 transition-colors"
                  >
                    <Globe className="w-3.5 h-3.5" />
                    Ver Listas no Moxfield
                  </button>
                </div>
              </div>
            </div>
          </div>

          {/* Bento Telemetry */}
          <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
            {/* Average Deck Distribution */}
            <div className="bg-zinc-900/70 border border-white/[0.08] rounded-2xl p-4 space-y-3">
              <div className="flex items-center justify-between">
                <h3 className="text-xs font-bold uppercase tracking-wider text-zinc-400 flex items-center gap-1.5">
                  <Layers className="w-3.5 h-3.5 text-accent-400" />
                  Média do Deck
                </h3>
                <span className="text-[11px] text-zinc-500">
                  {dossier.averages.basic} básicas / {dossier.averages.nonbasic} não-básicas
                </span>
              </div>
              <div className="space-y-2">
                {avgRows.map((row) => (
                  <div key={row.label} className="flex items-center gap-2.5 text-xs">
                    <span className="w-28 text-zinc-300 truncate">{row.label}</span>
                    <div className="flex-1 h-2 rounded-full bg-zinc-800 overflow-hidden">
                      <div
                        className={`h-full rounded-full ${row.color}`}
                        style={{ width: `${Math.min(100, Math.round((row.val / 45) * 100))}%` }}
                      />
                    </div>
                    <span className="w-7 text-right font-mono font-semibold text-white">
                      {row.val}
                    </span>
                  </div>
                ))}
              </div>
            </div>

            {/* Mana Curve */}
            <div className="bg-zinc-900/70 border border-white/[0.08] rounded-2xl p-4 flex flex-col justify-between space-y-3">
              <div className="flex items-center justify-between">
                <h3 className="text-xs font-bold uppercase tracking-wider text-zinc-400 flex items-center gap-1.5">
                  <TrendingUp className="w-3.5 h-3.5 text-sky-400" />
                  Curva de Mana Média
                </h3>
                <span className="text-[11px] text-zinc-500">Custo (CMC)</span>
              </div>
              <div className="flex items-end justify-between gap-2 h-32 pt-4">
                {dossier.manaCurve.map((bin) => {
                  const pct = Math.max(8, Math.round((bin.count / maxCurveCount) * 100));
                  return (
                    <div
                      key={bin.cmc}
                      className="flex-1 flex flex-col items-center gap-1 h-full justify-end"
                    >
                      <span className="text-[11px] font-mono text-zinc-400">{bin.count}</span>
                      <div className="w-full flex items-end justify-center h-20">
                        <div
                          className="w-full max-w-[26px] rounded-t-md bg-gradient-to-t from-sky-600/80 to-sky-400/90"
                          style={{ height: `${pct}%` }}
                        />
                      </div>
                      <span className="text-[11px] font-semibold text-zinc-300">{bin.cmc}</span>
                    </div>
                  );
                })}
              </div>
            </div>

            {/* Collection Readiness */}
            <div className="bg-zinc-900/70 border border-white/[0.08] rounded-2xl p-4 flex flex-col justify-between space-y-3">
              <div className="flex items-center justify-between">
                <h3 className="text-xs font-bold uppercase tracking-wider text-zinc-400 flex items-center gap-1.5">
                  <CheckCircle2 className="w-3.5 h-3.5 text-emerald-400" />
                  Sua Coleção Neste Hub
                </h3>
                <span className="text-sm font-extrabold text-emerald-300">
                  {dossier.readiness.pct}%
                </span>
              </div>

              <div>
                <div className="text-2xl font-extrabold text-white">
                  {dossier.readiness.ownedCount}{' '}
                  <span className="text-sm font-normal text-zinc-400">
                    de {dossier.readiness.totalCount} recomendadas
                  </span>
                </div>
                <div className="w-full h-2.5 rounded-full bg-zinc-800 overflow-hidden mt-2">
                  <div
                    className="h-full rounded-full bg-gradient-to-r from-emerald-500 to-teal-400"
                    style={{ width: `${dossier.readiness.pct}%` }}
                  />
                </div>
              </div>

              <div className="pt-1 border-t border-white/[0.06]">
                <p className="text-[11px] text-zinc-400 mb-2">Faltam (curingas estimados):</p>
                <div className="flex items-center gap-3 flex-wrap text-xs font-semibold text-zinc-200">
                  <span className="inline-flex items-center gap-1">
                    <MtgaRarityIcon rarity="mythic" className="w-4 h-4" />
                    {dossier.readiness.missingByRarity.mythic}
                  </span>
                  <span className="inline-flex items-center gap-1">
                    <MtgaRarityIcon rarity="rare" className="w-4 h-4" />
                    {dossier.readiness.missingByRarity.rare}
                  </span>
                  <span className="inline-flex items-center gap-1">
                    <MtgaRarityIcon rarity="uncommon" className="w-4 h-4" />
                    {dossier.readiness.missingByRarity.uncommon}
                  </span>
                  <span className="inline-flex items-center gap-1">
                    <MtgaRarityIcon rarity="common" className="w-4 h-4" />
                    {dossier.readiness.missingByRarity.common}
                  </span>
                </div>
              </div>
            </div>
          </div>

          {/* Section Tabs, Ownership Filter & Sort */}
          <div className="flex flex-col gap-3 bg-zinc-900/60 border border-white/[0.08] rounded-2xl p-3">
            <div className="flex flex-wrap items-center gap-1.5">
              <button
                type="button"
                onClick={() => setActiveSection('all')}
                className={`px-3 py-1.5 rounded-xl text-xs font-semibold whitespace-nowrap transition-colors ${
                  activeSection === 'all'
                    ? 'bg-sky-500/20 text-sky-200 border border-sky-400/40'
                    : 'text-zinc-400 hover:text-white'
                }`}
              >
                Todas
              </button>
              {dossier.sections.map((sec) => (
                <button
                  key={sec.key}
                  type="button"
                  onClick={() => setActiveSection(sec.key)}
                  className={`px-3 py-1.5 rounded-xl text-xs font-semibold whitespace-nowrap transition-colors ${
                    activeSection === sec.key
                      ? 'bg-sky-500/20 text-sky-200 border border-sky-400/40'
                      : 'text-zinc-400 hover:text-white'
                  }`}
                >
                  {sec.label} ({sec.cards.length})
                </button>
              ))}
              {dossier.combos.length > 0 && (
                <button
                  type="button"
                  onClick={() => setActiveSection('combos')}
                  className={`px-3 py-1.5 rounded-xl text-xs font-semibold whitespace-nowrap transition-colors ${
                    activeSection === 'combos'
                      ? 'bg-accent-500/20 text-accent-200 border border-accent-400/40'
                      : 'text-zinc-400 hover:text-white'
                  }`}
                >
                  Combos ({dossier.combos.length})
                </button>
              )}
              {dossier.similarCommanders.length > 0 && (
                <button
                  type="button"
                  onClick={() => setActiveSection('similar')}
                  className={`px-3 py-1.5 rounded-xl text-xs font-semibold whitespace-nowrap transition-colors ${
                    activeSection === 'similar'
                      ? 'bg-accent-500/20 text-accent-200 border border-accent-400/40'
                      : 'text-zinc-400 hover:text-white'
                  }`}
                >
                  Similares ({dossier.similarCommanders.length})
                </button>
              )}
            </div>

            {activeSection !== 'similar' && activeSection !== 'combos' && (
              <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-white/[0.06]">
                <div className="flex items-center gap-1 bg-zinc-950/70 border border-white/[0.08] rounded-xl p-1">
                  <Filter className="w-3.5 h-3.5 text-zinc-500 ml-1.5 mr-1" />
                  {(
                    [
                      { id: 'all', label: 'Todas' },
                      { id: 'owned', label: 'Já Tenho' },
                      { id: 'missing', label: 'Faltam' },
                    ] as const
                  ).map((opt) => (
                    <button
                      key={opt.id}
                      type="button"
                      onClick={() => setOwnershipFilter(opt.id)}
                      className={`px-2.5 py-1 rounded-lg text-[11px] font-semibold transition-colors ${
                        ownershipFilter === opt.id
                          ? 'bg-accent-600/30 text-white'
                          : 'text-zinc-400 hover:text-zinc-200'
                      }`}
                    >
                      {opt.label}
                    </button>
                  ))}
                </div>

                <CustomSelect
                  value={sortMode}
                  onChange={(v) => setSortMode(v as SortMode)}
                  prefix="Ordenar"
                  className="min-w-[190px]"
                  options={[
                    { value: 'synergy', label: 'Maior Sinergia' },
                    { value: 'inclusion', label: 'Mais Usadas (%)' },
                    { value: 'cmc', label: 'Menor Custo (CMC)' },
                  ]}
                />
              </div>
            )}
          </div>

          {/* Arena Filter Notice */}
          {hubArenaFilter && dossier.hiddenByArenaCount > 0 && (
            <div className="flex flex-wrap items-center justify-between gap-2 px-3.5 py-2 rounded-xl bg-accent-500/10 border border-accent-400/25 text-xs text-accent-200">
              <span>
                Modo <strong>Só Arena</strong> ativo: <strong>{dossier.hiddenByArenaCount}</strong> cartas exclusivas de Commander (Papel) estão ocultas.
              </span>
              <button
                type="button"
                onClick={() => setHubArenaFilter(false)}
                className="font-bold text-white underline underline-offset-2 hover:text-accent-100"
              >
                Mostrar lista completa do EDHREC
              </button>
            </div>
          )}

          {/* Combos View */}
          {activeSection === 'combos' && (
            <div className="space-y-3">
              <h3 className="text-sm font-bold text-white flex items-center gap-2">
                <Zap className="w-4 h-4 text-accent-400" />
                Combos Populares com {dossier.commanderName}
              </h3>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                {dossier.combos.map((combo, idx) => (
                  <div
                    key={`${combo.title}-${idx}`}
                    className="bg-zinc-900/75 border border-white/[0.08] hover:border-accent-400/40 rounded-xl p-3.5 flex items-center justify-between gap-3 transition-colors"
                  >
                    <div className="space-y-1.5 min-w-0">
                      <span className="text-[11px] font-semibold uppercase tracking-wider text-zinc-500 block">
                        Combo de {combo.cards.length} cartas
                      </span>
                      <div className="flex flex-wrap gap-1.5">
                        {combo.cards.map((piece) => (
                          <button
                            key={piece}
                            type="button"
                            onClick={() =>
                              onInspectCard({
                                id: piece,
                                name: piece,
                                mana_cost: '',
                                cmc: 0,
                                type_line: '',
                                colors: [],
                                color_identity: [],
                                set: '',
                                collector_number: '',
                                rarity: 'rare',
                              })
                            }
                            className="px-2.5 py-1 rounded-lg text-xs font-semibold bg-accent-500/15 hover:bg-accent-500/30 border border-accent-400/30 text-accent-100 transition-colors"
                            title={`Ver carta ${piece}`}
                          >
                            {piece}
                          </button>
                        ))}
                      </div>
                    </div>
                    {combo.href && (
                      <a
                        href={combo.href}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="px-2.5 py-1.5 rounded-lg bg-white/[0.06] hover:bg-white/[0.12] text-zinc-200 hover:text-white text-[11px] font-semibold inline-flex items-center gap-1 shrink-0 transition-colors"
                        title="Ver combo no EDHREC"
                      >
                        <span>EDHREC</span>
                        <ExternalLink className="w-3 h-3" />
                      </a>
                    )}
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* Similar Commanders Grid */}
          {activeSection === 'similar' && (
            <div className="space-y-3">
              <h3 className="text-sm font-bold text-white flex items-center gap-2">
                <Flame className="w-4 h-4 text-accent-400" />
                Comandantes Similares
              </h3>
              <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-3.5">
                {dossier.similarCommanders.map((sim) => (
                  <button
                    key={sim.name}
                    type="button"
                    onClick={() => openCommander(sim.name)}
                    className="group text-left bg-zinc-900/75 border border-white/[0.08] hover:border-sky-400/50 rounded-2xl overflow-hidden transition-all flex flex-col"
                  >
                    <div className="relative aspect-[16/10] w-full overflow-hidden bg-zinc-950">
                      <CardImage
                        card={sim.card}
                        cardName={sim.name}
                        src={sim.artCropUrl}
                        version="art_crop"
                        alt={sim.name}
                        className="w-full h-full object-cover object-[50%_20%] group-hover:scale-105 transition-transform duration-300"
                      />
                      <div className="absolute inset-0 bg-gradient-to-t from-zinc-950 via-zinc-950/20 to-transparent" />
                      {sim.ownedCount > 0 && (
                        <span className="absolute top-2 left-2 px-2 py-0.5 rounded-md text-[11px] font-bold bg-emerald-600/90 text-white shadow">
                          Na Coleção
                        </span>
                      )}
                    </div>
                    <div className="p-3 space-y-1 w-full">
                      <div className="flex items-start justify-between gap-2">
                        <span className="text-xs sm:text-sm font-bold text-zinc-100 group-hover:text-sky-200 truncate">
                          {sim.name.split(' // ')[0]}
                        </span>
                        <div className="shrink-0 pt-0.5">
                          <ColorIdentityDots colors={sim.colorIdentity} />
                        </div>
                      </div>
                      {sim.typeLine && (
                        <p className="text-[11px] text-zinc-400 truncate">{sim.typeLine}</p>
                      )}
                    </div>
                  </button>
                ))}
              </div>
            </div>
          )}

          {/* Card Sections */}
          {activeSection !== 'similar' && activeSection !== 'combos' && filteredSections.length === 0 && (
            <div className="py-10 text-center text-xs text-zinc-400 bg-zinc-900/40 border border-white/[0.06] rounded-2xl">
              Nenhuma carta encontrada com os filtros selecionados.
            </div>
          )}

          {activeSection !== 'similar' &&
            activeSection !== 'combos' &&
            filteredSections.map((sec) => {
              const visibleCards = activeSection === 'all' ? sec.cards.slice(0, 12) : sec.cards;
              return (
              <div key={sec.key} className="space-y-3">
                <div className="flex items-center justify-between">
                  <h3 className="text-sm font-bold text-white">{sec.label}</h3>
                  <div className="flex items-center gap-3">
                    <span className="text-xs text-zinc-500">{sec.cards.length} cartas</span>
                    {activeSection === 'all' && sec.cards.length > 12 && (
                      <button
                        type="button"
                        onClick={() => setActiveSection(sec.key)}
                        className="text-xs font-semibold text-sky-300 hover:text-sky-200"
                      >
                        Ver todas ({sec.cards.length})
                      </button>
                    )}
                  </div>
                </div>

                <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 xl:grid-cols-6 gap-3">
                  {visibleCards.map((item) => {
                    const inDeck = builder.getCountInActive(item.name);
                    const itemCard: Card = item.card || {
                      id: item.id,
                      name: item.name,
                      mana_cost: '',
                      cmc: item.cmc || 0,
                      type_line: '',
                      colors: [],
                      color_identity: [],
                      set: '',
                      collector_number: '',
                      rarity: item.rarity === 'unknown' ? 'rare' : item.rarity,
                      image_uris: {
                        small: item.imageUrl,
                        normal: item.imageUrl,
                        large: item.imageUrl,
                        art_crop: item.artCropUrl,
                      },
                    };
                    return (
                    <div
                      key={`${sec.key}-${item.id}`}
                      onClick={() => handleCardClick(item)}
                      role="button"
                      tabIndex={0}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter' || e.key === ' ') {
                          e.preventDefault();
                          handleCardClick(item);
                        }
                      }}
                      className="group text-left bg-zinc-900/75 border border-white/[0.08] hover:border-sky-400/50 rounded-xl overflow-hidden transition-all flex flex-col cursor-pointer"
                    >
                      <div className="relative w-full">
                        <CardImage
                          cardName={item.name}
                          src={item.imageUrl}
                          alt={item.name}
                          className="w-full h-auto block"
                        />
                        <OwnershipBadge
                          ownedCount={item.ownedCount}
                          rarity={item.rarity}
                          showMissing={Boolean(collection)}
                          className="absolute top-1.5 right-1.5"
                        />
                        {item.salt !== undefined && item.salt > 0 && (
                          <span className="absolute top-1.5 left-1.5 px-1.5 py-0.5 rounded-md text-[11px] font-bold bg-rose-600/90 text-white shadow">
                            Salt {item.salt}
                          </span>
                        )}
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            builder.addCard(itemCard);
                          }}
                          title={builder.activeDeck ? `Adicionar a "${builder.activeDeck.name}"` : 'Criar deck e adicionar'}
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

                      <div className="px-2.5 py-2 w-full bg-zinc-950/70 border-t border-white/[0.06] space-y-1.5 relative">
                        <p className="text-[11px] font-semibold text-zinc-100 truncate">
                          {item.name}
                        </p>
                        <div className="flex items-center justify-between gap-1.5 text-[11px] tabular-nums">
                          {item.inclusionPct !== undefined ? (
                            <span
                              className="inline-flex items-center gap-1 text-zinc-300"
                              title={
                                item.numDecks
                                  ? `${item.numDecks.toLocaleString(APP_LOCALE)} decks no EDHREC`
                                  : undefined
                              }
                            >
                              <span className="w-1.5 h-1.5 rounded-full bg-sky-400 shadow-[0_0_6px_rgba(56,189,248,0.8)]" />
                              <strong className="font-bold text-white">{item.inclusionPct}%</strong>
                              <span className="text-zinc-500">decks</span>
                            </span>
                          ) : (
                            <span className="text-zinc-500">—</span>
                          )}
                          {item.synergyPct !== undefined && (
                            <span
                              className={`inline-flex items-center gap-0.5 font-semibold ${
                                item.synergyPct >= 30
                                  ? 'text-accent-300'
                                  : item.synergyPct >= 0
                                    ? 'text-emerald-300/90'
                                    : 'text-zinc-500'
                              }`}
                            >
                              <Sparkles className="w-2.5 h-2.5 opacity-80" />
                              {item.synergyPct >= 0 ? `+${item.synergyPct}%` : `${item.synergyPct}%`}
                            </span>
                          )}
                        </div>
                        {item.inclusionPct !== undefined && (
                          <div className="absolute bottom-0 left-0 right-0 h-[2px] bg-white/[0.03]">
                            <div
                              className="h-full bg-gradient-to-r from-sky-400/80 via-accent-400/80 to-accent-300/80"
                              style={{ width: `${Math.min(100, Math.max(6, item.inclusionPct))}%` }}
                            />
                          </div>
                        )}
                      </div>
                    </div>
                    );
                  })}
                </div>
              </div>
              );
            })}
        </>
      )}
    </div>
  );
};
