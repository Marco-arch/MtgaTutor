import React, { useEffect, useMemo, useRef, useState } from 'react';
import type { Card, Deck, DeckCraftingReport, PlayerCollection } from '../types';
import {
  computeReportMetrics,
  formatDeckToMtgaText,
  recommendDecksForCard,
  recommendDecksFromCollection,
  type CardSearchContext,
  type DeckRecommendationItem,
  type PlayStyle,
  type RecommenderFormat,
} from '../services/brawlRecommender';
import { getFormatDeckSpec } from '../services/deckLegality';
import { fetchAllMtgMechanics, MTG_MECHANICS } from '../services/mtgMechanics';
import { getCachedCardImage, resolveCardImagesBatch } from '../services/scryfallImageCache';
import { CardImage } from './CardImage';
import { CustomSelect, type SelectOption } from './CustomSelect';
import { ColorIdentityDots, ManaIcon } from './ManaSymbols';
import { MtgaBrawlIcon } from './MtgaTypeIcons';
import {
  AlertTriangle,
  ArrowLeftRight,
  Check,
  Copy,
  Crown,
  ExternalLink,
  Eye,
  Layers,
  Loader2,
  RotateCcw,
  Search,
  Sparkles,
  Users,
  Wand2,
  X,
} from 'lucide-react';
import { scryfallFetch } from '../services/scryfallClient';

interface BrawlRecommenderViewProps {
  collection: PlayerCollection;
  arenaOnly?: boolean;
  initialCard?: Card | null;
  onClearInitialCard?: () => void;
  onOpenDeck?: (deck: Deck) => void;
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

const FORMAT_LABELS: Record<RecommenderFormat, string> = {
  brawl: 'Competitive Brawl',
  standard_brawl: 'Standard Brawl',
  standard: 'Standard',
  historic: 'Historic',
  explorer: 'Pioneer / Explorer',
  timeless: 'Timeless',
  alchemy: 'Alchemy',
  commander: 'Commander',
  modern: 'Modern',
};

const PLAY_STYLE_OPTIONS: SelectOption[] = [
  { value: 'all', label: 'Qualquer Plano' },
  { value: 'aggro', label: 'Aggro (Rápido)' },
  { value: 'midrange', label: 'Midrange (Valor)' },
  { value: 'control', label: 'Control (Controle)' },
  { value: 'combo', label: 'Combo / Sinergia' },
];

type BudgetFilter = 'all' | 'craftable' | 'zero_wc';
type DeckVariantMode = 'adapted' | 'original';

interface RecCardTileProps {
  item: DeckRecommendationItem;
  variant: DeckVariantMode;
  imgTick: number;
  onToggleVariant: () => void;
  onOpenDeck?: (deck: Deck) => void;
  onCopyDeck: (deck: Deck, report: DeckCraftingReport) => void;
}

const RecommendationCardTile: React.FC<RecCardTileProps> = ({
  item,
  variant,
  imgTick,
  onToggleVariant,
  onOpenDeck,
  onCopyDeck,
}) => {
  const [showDiffs, setShowDiffs] = useState(false);

  const hasAdaptation = item.substitutions.length > 0;
  const useAdapted = variant === 'adapted' && hasAdaptation;
  const activeDeck = useAdapted ? item.adaptedDeck : item.originalDeck;
  const activeReport = useAdapted ? item.adaptedReport : item.originalReport;
  const { ownedPct, totalMissingWc } = computeReportMetrics(activeReport);
  const m = activeReport.missingByRarity;
  const rareMythicSaved = item.wildcardsSaved.rare + item.wildcardsSaved.mythic;

  return (
    <div className="bg-zinc-900/80 border border-white/[0.08] hover:border-accent-500/45 rounded-2xl p-3.5 flex flex-col justify-between gap-3 transition-colors shadow-lg">
      <div className="space-y-3">
        {/* Header: Cover Art + Title + Badges */}
        <div className="flex items-start gap-3">
          <div className="relative shrink-0">
            <CardImage
              card={item.coverCard}
              alt={item.coverCard.name}
              className="w-24 aspect-[488/680] rounded-xl object-cover bg-zinc-950 ring-1 ring-accent-400/35 shadow-md"
            />
            {item.roleInDeck === 'commander' && (
              <div
                className="absolute -top-1.5 -left-1.5 p-1 rounded-full bg-accent-500 text-zinc-950 shadow"
                title="Comandante"
              >
                <Crown className="w-3 h-3" />
              </div>
            )}
          </div>

          <div className="min-w-0 flex-1 space-y-1.5">
            <div className="flex items-center justify-between gap-1.5 flex-wrap">
              <div className="flex items-center gap-1.5">
                <span className="px-2 py-0.5 rounded-md bg-accent-500/15 border border-accent-500/30 text-[11px] font-bold text-accent-300">
                  Score {item.score}
                </span>
                <span className="px-1.5 py-0.5 rounded-md bg-zinc-800 border border-white/[0.08] text-[11px] font-medium text-zinc-300">
                  {item.sourceLabel}
                </span>
              </div>
              <ColorIdentityDots colors={item.coverCard.color_identity || []} />
            </div>

            <h4 className="text-sm font-extrabold text-white leading-snug line-clamp-2" title={item.title}>
              {item.title}
            </h4>

            <div className="flex flex-wrap items-center gap-1.5">
              <span className="inline-flex items-center px-2 py-0.5 rounded-md bg-accent-500/15 border border-accent-500/30 text-[11px] font-semibold text-accent-200">
                {item.health.archetypeLabel}
              </span>
              {useAdapted && (
                <button
                  type="button"
                  onClick={() => setShowDiffs((s) => !s)}
                  className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-emerald-500/15 border border-emerald-500/35 text-[11px] font-semibold text-emerald-300 hover:bg-emerald-500/25 transition-colors"
                  title="Clique para ver as substituições feitas pela sua coleção"
                >
                  <Sparkles className="w-2.5 h-2.5" />
                  <span>
                    {rareMythicSaved > 0
                      ? `Adaptado (-${rareMythicSaved} R/M)`
                      : `Adaptado (${item.substitutions.length} trocas)`}
                  </span>
                </button>
              )}
            </div>

            {/* Real Report Stats (exact match with DeckView) */}
            <div className="space-y-0.5 pt-0.5 text-[11px]">
              <div className="flex flex-wrap items-center gap-1.5">
                <span className="text-emerald-400 font-semibold">{ownedPct}% na coleção</span>
                {totalMissingWc === 0 ? (
                  <span className="text-sky-300 font-semibold">• 100% Completo</span>
                ) : activeReport.canCraft ? (
                  <span className="text-emerald-300 font-medium">• Craftável agora</span>
                ) : (
                  <span className="text-accent-300">• Faltam {totalMissingWc}</span>
                )}
              </div>
              {totalMissingWc > 0 && (
                <div className="text-[11px] text-zinc-400">
                  Coringas: <span className="text-zinc-200 font-semibold">{m.mythic}M • {m.rare}R • {m.uncommon}U • {m.common}C</span>
                </div>
              )}
            </div>
          </div>
        </div>

        {/* Deck Health Strip */}
        <div className="flex flex-wrap items-center justify-between gap-1.5 px-2.5 py-1.5 rounded-xl bg-zinc-950/75 border border-white/[0.06] text-[11px] text-zinc-400">
          <span>
            <strong className="text-zinc-200">{item.health.lands}</strong> Terr.
          </span>
          <span>•</span>
          <span>
            <strong className="text-zinc-200">{item.health.ramp}</strong> Ramp
          </span>
          <span>•</span>
          <span>
            <strong className="text-zinc-200">{item.health.draw}</strong> Compra
          </span>
          <span>•</span>
          <span>
            <strong className="text-zinc-200">{item.health.removal + item.health.counters + item.health.wipes}</strong> Inter.
          </span>
          <span>•</span>
          <span>
            CMC <strong className="text-zinc-200">{item.health.avgCmc}</strong>
          </span>
        </div>

        {/* Optional expandable substitution list & Future Upgrade Priority */}
        {showDiffs && item.substitutions.length > 0 && (
          <div className="bg-zinc-950/90 border border-emerald-500/25 rounded-xl p-2 space-y-1 max-h-40 overflow-y-auto text-[11px]">
            <div className="font-semibold text-emerald-300 mb-1 flex items-center justify-between">
              <span>Substituições aplicadas (Ordem de Upgrade Futuro):</span>
            </div>
            {[...item.substitutions]
              .sort((a, b) => {
                const aIsLand = a.reason.toLowerCase().includes('terreno');
                const bIsLand = b.reason.toLowerCase().includes('terreno');
                if (aIsLand !== bIsLand) return aIsLand ? 1 : -1;
                const rarScore = { mythic: 4, rare: 3, uncommon: 2, common: 1 };
                return (rarScore[b.originalRarity] || 1) - (rarScore[a.originalRarity] || 1);
              })
              .map((sub, i) => {
                const isLandSub = sub.reason.toLowerCase().includes('terreno');
                const upgLabel = isLandSub
                  ? '3º Mana'
                  : sub.originalRarity === 'mythic' || sub.originalRarity === 'rare'
                    ? '1º Alta'
                    : '2º Média';
                return (
                  <div key={`${sub.originalName}-${i}`} className="flex items-center justify-between gap-2 text-zinc-300">
                    <span className="truncate">
                      {sub.count}× <span className="text-zinc-500 line-through">{sub.originalName}</span> →{' '}
                      <span className="text-emerald-300 font-medium">{sub.replacementName}</span>
                    </span>
                    <span
                      className={`shrink-0 px-1.5 py-0.2 rounded text-[11px] font-bold ${
                        upgLabel === '1º Alta'
                          ? 'bg-accent-500/20 text-accent-300'
                          : upgLabel === '2º Média'
                            ? 'bg-accent-500/20 text-accent-300'
                            : 'bg-zinc-800 text-zinc-400'
                      }`}
                      title={`Prioridade para voltar a carta original (${sub.reason})`}
                    >
                      {upgLabel}
                    </span>
                  </div>
                );
              })}
          </div>
        )}

        {/* Key Cards Miniatures */}
        {item.highlights.length > 0 && (
          <div className="bg-zinc-950/70 border border-white/[0.06] rounded-xl p-2 space-y-1.5">
            <div className="text-[11px] font-semibold uppercase tracking-wider text-zinc-500">
              Cartas-Chave ({useAdapted ? 'Adaptado' : 'Original'})
            </div>
            <div className="grid grid-cols-5 gap-1.5">
              {item.highlights.map((kc) => {
                const thumbUrl = getCachedCardImage(kc.name, undefined, 'small');
                return (
                  <div
                    key={`${kc.name}-${imgTick}`}
                    className={`relative aspect-[488/680] rounded-md overflow-hidden bg-zinc-900 ring-1 ${
                      kc.owned ? 'ring-emerald-500/60' : 'ring-accent-500/40'
                    }`}
                    title={`${kc.name} (${kc.owned ? 'Na coleção' : 'Faltando'})`}
                  >
                    <CardImage
                      src={thumbUrl}
                      cardName={kc.name}
                      alt={kc.name}
                      version="small"
                      deferNameLookup
                      className="w-full h-full object-cover"
                    />
                  </div>
                );
              })}
            </div>
          </div>
        )}
      </div>

      {/* Actions */}
      <div className="flex items-center gap-1.5">
        {onOpenDeck && (
          <button
            type="button"
            onClick={() => onOpenDeck(activeDeck)}
            className="flex-1 py-2 rounded-xl bg-accent-600/25 hover:bg-accent-600/35 border border-accent-500/45 text-accent-100 text-xs font-bold flex items-center justify-center gap-1.5 transition-colors"
          >
            <Eye className="w-3.5 h-3.5" />
            <span>Abrir Deck ({item.health.totalCards})</span>
          </button>
        )}

        {hasAdaptation && (
          <button
            type="button"
            onClick={onToggleVariant}
            className="px-2.5 py-2 rounded-xl bg-zinc-800/90 hover:bg-zinc-700 border border-white/[0.1] text-zinc-200 text-[11px] font-semibold flex items-center gap-1 transition-colors"
            title={useAdapted ? 'Ver lista Meta Original' : 'Ver versão Adaptada à Coleção'}
          >
            <ArrowLeftRight className="w-3.5 h-3.5 text-emerald-400" />
            <span>{useAdapted ? 'Orig.' : 'Adapt.'}</span>
          </button>
        )}

        <button
          type="button"
          onClick={() => onCopyDeck(activeDeck, activeReport)}
          className="px-2.5 py-2 rounded-xl bg-zinc-800/90 hover:bg-zinc-700 border border-white/[0.1] text-zinc-200 text-xs font-semibold flex items-center justify-center gap-1 transition-colors"
          title="Copiar texto para o MTGA"
        >
          <Copy className="w-3.5 h-3.5" />
        </button>

        {item.sourceUrl && (
          <a
            href={item.sourceUrl}
            target="_blank"
            rel="noreferrer"
            className="px-2.5 py-2 rounded-xl bg-zinc-800/90 hover:bg-zinc-700 border border-white/[0.1] text-zinc-400 hover:text-white transition-colors"
            title="Abrir fonte no Moxfield"
          >
            <ExternalLink className="w-3.5 h-3.5" />
          </a>
        )}
      </div>
    </div>
  );
};

export const BrawlRecommenderView: React.FC<BrawlRecommenderViewProps> = ({
  collection,
  arenaOnly = true,
  initialCard = null,
  onClearInitialCard,
  onOpenDeck,
}) => {
  const [mode, setMode] = useState<'collection' | 'by_card'>(initialCard ? 'by_card' : 'collection');
  const [format, setFormat] = useState<RecommenderFormat>('brawl');
  const [globalVariant, setGlobalVariant] = useState<DeckVariantMode>('adapted');
  const [cardVariantOverrides, setCardVariantOverrides] = useState<Record<string, DeckVariantMode>>({});

  // Mode 1: By Collection state
  const [colItems, setColItems] = useState<DeckRecommendationItem[]>([]);
  const [colNextPage, setColNextPage] = useState(1);
  const [colHasMore, setColHasMore] = useState(false);
  const [isLoadingCol, setIsLoadingCol] = useState(true);
  const [isLoadingMoreCol, setIsLoadingMoreCol] = useState(false);
  const [colError, setColError] = useState<string | null>(null);

  const [selectedColors, setSelectedColors] = useState<string[]>([]);
  const [mechanic, setMechanic] = useState('');
  const [cmdSearch, setCmdSearch] = useState('');
  const [debouncedQuery, setDebouncedQuery] = useState('');
  const [cmdCmc, setCmdCmc] = useState('');
  const [partnerFilter, setPartnerFilter] = useState('');
  const [debouncedPartner, setDebouncedPartner] = useState('');
  const [playStyle, setPlayStyle] = useState<PlayStyle>('all');
  const [budgetFilter, setBudgetFilter] = useState<BudgetFilter>('all');
  const [sortBy, setSortBy] = useState<'score' | 'owned' | 'wildcards' | 'health' | 'name'>('score');
  const [mechanicOptions, setMechanicOptions] = useState<SelectOption[]>(MTG_MECHANICS);

  // Mode 2: By Card + Match Type state
  const [cardQuery, setCardQuery] = useState(initialCard?.name || '');
  const [cardSuggestions, setCardSuggestions] = useState<string[]>([]);
  const [selectedCardName, setSelectedCardName] = useState(initialCard?.name || '');
  const [cardContext, setCardContext] = useState<CardSearchContext | null>(null);
  const [cardDeckResults, setCardDeckResults] = useState<DeckRecommendationItem[]>([]);
  const [roleFilter, setRoleFilter] = useState<'all' | 'commander' | 'mainboard'>('all');
  const [isSearchingCardDecks, setIsSearchingCardDecks] = useState(false);
  const [cardSearchError, setCardSearchError] = useState<string | null>(null);

  // Shared UI state
  const [imgTick, setImgTick] = useState(0);
  const [exportModal, setExportModal] = useState<{
    deck: Deck;
    report: DeckCraftingReport;
    mtgaText: string;
  } | null>(null);
  const [copied, setCopied] = useState(false);

  const spec = getFormatDeckSpec(format);
  // Descarta o "Carregar mais" de filtros que já mudaram.
  const colRequestRef = useRef(0);

  useEffect(() => {
    fetchAllMtgMechanics().then(setMechanicOptions);
  }, []);

  useEffect(() => {
    if (initialCard?.name) {
      setMode('by_card');
      setCardQuery(initialCard.name);
      setSelectedCardName(initialCard.name);
      onClearInitialCard?.();
    }
  }, [initialCard, onClearInitialCard]);

  // Debounce text search inputs so typing doesn't spam Scryfall / Moxfield
  useEffect(() => {
    const t = setTimeout(() => setDebouncedQuery(cmdSearch.trim()), 350);
    return () => clearTimeout(t);
  }, [cmdSearch]);

  useEffect(() => {
    const t = setTimeout(() => setDebouncedPartner(partnerFilter.trim()), 350);
    return () => clearTimeout(t);
  }, [partnerFilter]);

  const formatOptions: SelectOption[] = useMemo(() => {
    const base: SelectOption[] = [
      { value: 'brawl', label: 'Competitive Brawl (100)', iconNode: <MtgaBrawlIcon className="w-3.5 h-3.5 text-accent-400" /> },
      { value: 'standard_brawl', label: 'Standard Brawl (60)', iconNode: <MtgaBrawlIcon className="w-3.5 h-3.5 text-accent-400" /> },
      { value: 'standard', label: 'Standard (60)' },
      { value: 'historic', label: 'Historic (60)' },
      { value: 'explorer', label: 'Pioneer / Explorer (60)' },
      { value: 'timeless', label: 'Timeless (60)' },
      { value: 'alchemy', label: 'Alchemy (60)' },
    ];
    if (!arenaOnly) {
      base.push(
        { value: 'commander', label: 'Commander (100 - Papel)' },
        { value: 'modern', label: 'Modern (60 - Papel)' }
      );
    }
    return base;
  }, [arenaOnly]);

  // Mode 1 fetch: Real decks matching filters & collection
  useEffect(() => {
    if (mode !== 'collection') return;
    let cancelled = false;
    colRequestRef.current++;
    setIsLoadingMoreCol(false);
    setIsLoadingCol(true);
    setColError(null);

    recommendDecksFromCollection(collection, {
      format,
      selectedColors,
      mechanic,
      cmc: spec.hasCommander ? cmdCmc : '',
      query: debouncedQuery,
      partnerFilter: spec.hasCommander ? debouncedPartner : '',
      playStyle,
      arenaOnly,
      page: 1,
    })
      .then((res) => {
        if (!cancelled) {
          setColItems(res.items);
          setColHasMore(res.hasMore);
          setColNextPage(res.nextPage);
        }
      })
      .catch((err: any) => {
        if (!cancelled) {
          setColError(err?.message || 'Erro ao buscar recomendações para sua coleção.');
          setColItems([]);
        }
      })
      .finally(() => {
        if (!cancelled) setIsLoadingCol(false);
      });

    return () => {
      cancelled = true;
    };
  }, [
    mode,
    collection,
    format,
    spec.hasCommander,
    selectedColors,
    mechanic,
    cmdCmc,
    debouncedQuery,
    debouncedPartner,
    playStyle,
    arenaOnly,
  ]);

  const handleLoadMoreCol = async () => {
    if (isLoadingMoreCol || !colHasMore) return;
    const reqId = colRequestRef.current;
    setIsLoadingMoreCol(true);
    try {
      const res = await recommendDecksFromCollection(collection, {
        format,
        selectedColors,
        mechanic,
        cmc: spec.hasCommander ? cmdCmc : '',
        query: debouncedQuery,
        partnerFilter: spec.hasCommander ? debouncedPartner : '',
        playStyle,
        arenaOnly,
        page: colNextPage,
      });
      if (reqId !== colRequestRef.current) return;
      setColItems((prev) => {
        const seen = new Set(prev.map((x) => x.id));
        return [...prev, ...res.items.filter((x) => !seen.has(x.id))];
      });
      setColHasMore(res.hasMore);
      setColNextPage(res.nextPage);
    } finally {
      if (reqId === colRequestRef.current) setIsLoadingMoreCol(false);
    }
  };

  // Mode 2 autocomplete
  useEffect(() => {
    const q = cardQuery.trim();
    if (mode !== 'by_card' || q.length < 2 || q === selectedCardName) {
      setCardSuggestions([]);
      return;
    }
    let cancelled = false;
    const timer = setTimeout(async () => {
      try {
        const res = await scryfallFetch(
          `https://api.scryfall.com/cards/autocomplete?q=${encodeURIComponent(q)}`
        );
        if (!res.ok) return;
        const json = await res.json();
        if (!cancelled && Array.isArray(json.data)) {
          setCardSuggestions(json.data.slice(0, 8));
        }
      } catch {
        // ignore autocomplete errors
      }
    }, 180);
    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
  }, [cardQuery, mode, selectedCardName]);

  // Mode 2 fetch
  useEffect(() => {
    if (mode !== 'by_card' || !selectedCardName) return;
    let cancelled = false;
    setIsSearchingCardDecks(true);
    setCardSearchError(null);

    recommendDecksForCard(selectedCardName, format, collection, {
      arenaOnly,
      roleFilter: spec.hasCommander ? roleFilter : 'all',
      playStyle,
    })
      .then((res) => {
        if (!cancelled) {
          setCardContext(res.context);
          setCardDeckResults(res.items);
        }
      })
      .catch((err: any) => {
        if (!cancelled) {
          setCardSearchError(err?.message || 'Erro ao buscar decks para esta carta.');
          setCardDeckResults([]);
        }
      })
      .finally(() => {
        if (!cancelled) setIsSearchingCardDecks(false);
      });

    return () => {
      cancelled = true;
    };
  }, [mode, selectedCardName, format, collection, arenaOnly, roleFilter, playStyle, spec.hasCommander]);

  const handleGenerateSynergyDeck = async () => {
    if (!selectedCardName || isSearchingCardDecks) return;
    setIsSearchingCardDecks(true);
    setCardSearchError(null);
    try {
      const res = await recommendDecksForCard(selectedCardName, format, collection, {
        arenaOnly,
        roleFilter: spec.hasCommander ? roleFilter : 'all',
        playStyle,
        forceGenerateFallback: true,
      });
      setCardContext(res.context);
      setCardDeckResults((prev) => {
        const seen = new Set(prev.map((x) => x.id));
        return [...res.items.filter((x) => !seen.has(x.id)), ...prev];
      });
    } catch (err: any) {
      setCardSearchError(err?.message || 'Não foi possível gerar o deck.');
    } finally {
      setIsSearchingCardDecks(false);
    }
  };

  // Batch-resolve thumbnails for visible recommendation highlights cleanly
  const activeSourceList = mode === 'collection' ? colItems : cardDeckResults;
  useEffect(() => {
    if (activeSourceList.length === 0) return;
    let cancelled = false;
    const allHighlights = activeSourceList.flatMap((it) =>
      it.highlights.map((h) => ({ name: h.name }))
    );
    resolveCardImagesBatch(allHighlights, () => {
      if (!cancelled) setImgTick((t) => t + 1);
    }).then((updated) => {
      if (!cancelled && updated) setImgTick((t) => t + 1);
    });
    return () => {
      cancelled = true;
    };
  }, [activeSourceList]);

  const applyBudgetAndSort = (items: DeckRecommendationItem[]) => {
    const getActiveReport = (it: DeckRecommendationItem) => {
      const variant = cardVariantOverrides[it.id] || globalVariant;
      return variant === 'adapted' && it.substitutions.length > 0 ? it.adaptedReport : it.originalReport;
    };

    const filtered = items.filter((it) => {
      const rep = getActiveReport(it);
      const { totalMissingWc } = computeReportMetrics(rep);
      if (budgetFilter === 'craftable' && !rep.canCraft) return false;
      if (budgetFilter === 'zero_wc' && totalMissingWc > 0) return false;
      return true;
    });

    return [...filtered].sort((a, b) => {
      const ra = getActiveReport(a);
      const rb = getActiveReport(b);
      const ma = computeReportMetrics(ra);
      const mb = computeReportMetrics(rb);

      if (sortBy === 'owned') return mb.ownedPct - ma.ownedPct || b.score - a.score;
      if (sortBy === 'wildcards') return ma.wcWeight - mb.wcWeight || mb.ownedPct - ma.ownedPct;
      if (sortBy === 'health') return b.health.cohesionScore - a.health.cohesionScore || b.score - a.score;
      if (sortBy === 'name') return a.title.localeCompare(b.title);
      return b.score - a.score;
    });
  };

  const visibleColItems = useMemo(
    () => applyBudgetAndSort(colItems),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [colItems, budgetFilter, sortBy, globalVariant, cardVariantOverrides]
  );

  const visibleCardItems = useMemo(
    () => applyBudgetAndSort(cardDeckResults),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [cardDeckResults, budgetFilter, sortBy, globalVariant, cardVariantOverrides]
  );

  const toggleColor = (c: string) => {
    setSelectedColors((prev) => {
      if (c === 'C') return prev.includes('C') ? [] : ['C'];
      const withoutC = prev.filter((x) => x !== 'C');
      return withoutC.includes(c)
        ? withoutC.filter((x) => x !== c)
        : [...withoutC, c];
    });
  };

  const handleCopy = async (text: string) => {
    try {
      await navigator.clipboard.writeText(text);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      // ignore clipboard errors
    }
  };

  const openCopyModal = (deck: Deck, report: DeckCraftingReport) => {
    setExportModal({
      deck,
      report,
      mtgaText: formatDeckToMtgaText(deck),
    });
    setCopied(false);
  };

  const toggleItemVariant = (id: string) => {
    setCardVariantOverrides((prev) => {
      const current = prev[id] || globalVariant;
      return { ...prev, [id]: current === 'adapted' ? 'original' : 'adapted' };
    });
  };

  return (
    <div className="space-y-4">
      {/* Top Mode & Adaptation Mode Switcher */}
      <div className="flex flex-wrap items-center justify-between gap-2 bg-surface border border-white/[0.06] rounded-2xl p-3">
        <div className="flex items-center gap-1.5 bg-zinc-950/70 p-1 rounded-xl border border-white/[0.06]">
          <button
            type="button"
            onClick={() => setMode('collection')}
            className={`px-3 py-1.5 rounded-lg text-xs font-semibold flex items-center gap-1.5 transition-colors ${
              mode === 'collection'
                ? 'bg-accent-500/20 text-accent-200 border border-accent-500/40'
                : 'text-zinc-400 hover:text-zinc-200'
            }`}
          >
            <Crown className="w-3.5 h-3.5 text-accent-400" />
            <span>Por Coleção</span>
          </button>
          <button
            type="button"
            onClick={() => setMode('by_card')}
            className={`px-3 py-1.5 rounded-lg text-xs font-semibold flex items-center gap-1.5 transition-colors ${
              mode === 'by_card'
                ? 'bg-accent-500/20 text-accent-200 border border-accent-500/40'
                : 'text-zinc-400 hover:text-zinc-200'
            }`}
          >
            <Search className="w-3.5 h-3.5 text-accent-400" />
            <span>Por Carta + Partida</span>
          </button>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="flex items-center gap-1 bg-zinc-950/70 p-1 rounded-xl border border-white/[0.06] text-[11px]">
            <button
              type="button"
              onClick={() => {
                setGlobalVariant('adapted');
                setCardVariantOverrides({});
              }}
              className={`px-2.5 py-1 rounded-lg font-semibold flex items-center gap-1 transition-colors ${
                globalVariant === 'adapted'
                  ? 'bg-emerald-500/20 text-emerald-200 border border-emerald-500/35'
                  : 'text-zinc-400 hover:text-zinc-200'
              }`}
              title="Substitui terrenos e slots flexíveis que faltam por equivalentes da sua coleção"
            >
              <Sparkles className="w-3 h-3 text-emerald-400" />
              <span>Adaptado à Coleção</span>
            </button>
            <button
              type="button"
              onClick={() => {
                setGlobalVariant('original');
                setCardVariantOverrides({});
              }}
              className={`px-2.5 py-1 rounded-lg font-semibold transition-colors ${
                globalVariant === 'original'
                  ? 'bg-zinc-800 text-white border border-white/[0.12]'
                  : 'text-zinc-400 hover:text-zinc-200'
              }`}
              title="Mostra a lista meta original sem substituições"
            >
              Meta Original
            </button>
          </div>
        </div>
      </div>

      {/* Mode Filters */}
      {mode === 'collection' ? (
        <div className="bg-surface border border-white/[0.06] rounded-2xl p-3 space-y-2.5">
          {/* Row 1 */}
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-2">
            <div className="relative">
              <Search className="w-4 h-4 text-zinc-500 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                type="text"
                value={cmdSearch}
                onChange={(e) => setCmdSearch(e.target.value)}
                placeholder={spec.hasCommander ? 'Buscar comandante...' : 'Buscar deck ou carta...'}
                className="w-full pl-9 pr-7 py-2 bg-elevated border border-white/[0.08] rounded-xl text-xs text-zinc-100 placeholder-zinc-500 focus:outline-none focus:border-accent-500/50"
              />
              {cmdSearch && (
                <button
                  type="button"
                  onClick={() => setCmdSearch('')}
                  className="absolute right-2 top-1/2 -translate-y-1/2 p-1 text-zinc-500 hover:text-zinc-300"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              )}
            </div>

            <CustomSelect
              value={format}
              onChange={(val) => setFormat(val as RecommenderFormat)}
              prefix="Formato"
              options={formatOptions}
              className="w-full"
              title="Formato"
            />

            <CustomSelect
              value={mechanic}
              onChange={setMechanic}
              prefix="Tema"
              options={mechanicOptions}
              searchable
              className="w-full"
              title="Tema"
            />

            <CustomSelect
              value={playStyle}
              onChange={(val) => setPlayStyle(val as PlayStyle)}
              prefix="Plano"
              options={PLAY_STYLE_OPTIONS}
              className="w-full"
              title="Estilo do deck"
            />

            <CustomSelect
              value={sortBy}
              onChange={(val) => setSortBy(val as any)}
              prefix="Ordenar"
              options={[
                { value: 'score', label: 'Melhor Score' },
                { value: 'owned', label: 'Mais Completo (%)' },
                { value: 'wildcards', label: 'Menos Coringas' },
                { value: 'health', label: 'Maior Coesão' },
                { value: 'name', label: 'Nome (A–Z)' },
              ]}
              className="w-full"
              title="Ordenar recomendações"
            />
          </div>

          {/* Row 2 */}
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
                      className={`rounded-full p-0.5 transition-all ${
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

              {spec.hasCommander && (
                <div className="flex items-center gap-1">
                  <span className="text-[11px] font-medium text-zinc-400 mr-0.5">Custo:</span>
                  {['0', '1', '2', '3', '4', '5', '6', '7+', 'X'].map((cost) => {
                    const active = cmdCmc === cost;
                    return (
                      <button
                        key={cost}
                        type="button"
                        onClick={() => setCmdCmc(active ? '' : cost)}
                        className={`w-6 h-6 rounded-full text-[11px] font-bold border flex items-center justify-center transition-all ${
                          active
                            ? 'bg-accent-500 text-zinc-950 border-accent-300 scale-110 shadow'
                            : 'bg-zinc-900 border-white/[0.12] text-zinc-300 hover:border-accent-400/50'
                        }`}
                        title={`Custo do Comandante ${cost}`}
                      >
                        {cost}
                      </button>
                    );
                  })}
                </div>
              )}
            </div>

            <div className="flex flex-wrap items-center gap-2 text-xs">
              {spec.hasCommander && (
                <div className="relative w-full sm:w-44">
                  <Users className="w-3.5 h-3.5 text-accent-400/80 absolute left-2.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                  <input
                    type="text"
                    value={partnerFilter}
                    onChange={(e) => setPartnerFilter(e.target.value)}
                    placeholder="Companion / Partner..."
                    className="w-full pl-8 pr-6 py-1.5 bg-elevated border border-white/[0.08] rounded-xl text-xs text-zinc-100 placeholder-zinc-500 focus:outline-none focus:border-accent-500/60"
                  />
                  {partnerFilter && (
                    <button
                      type="button"
                      onClick={() => setPartnerFilter('')}
                      className="absolute right-2 top-1/2 -translate-y-1/2 p-0.5 text-zinc-500 hover:text-zinc-300"
                    >
                      <X className="w-3 h-3" />
                    </button>
                  )}
                </div>
              )}

              <div className="flex items-center gap-1 bg-zinc-950/60 p-0.5 rounded-lg border border-white/[0.06] text-[11px]">
                {(
                  [
                    { id: 'all', label: 'Todos' },
                    { id: 'craftable', label: 'Craftáveis' },
                    { id: 'zero_wc', label: '0 Coringas' },
                  ] as const
                ).map((b) => (
                  <button
                    key={b.id}
                    type="button"
                    onClick={() => setBudgetFilter(b.id)}
                    className={`px-2 py-1 rounded-md font-medium transition-colors ${
                      budgetFilter === b.id
                        ? 'bg-emerald-500/20 text-emerald-200 border border-emerald-500/35'
                        : 'text-zinc-400 hover:text-zinc-200'
                    }`}
                  >
                    {b.label}
                  </button>
                ))}
              </div>

              <span className="text-[11px] text-zinc-400">
                <strong className="text-zinc-200">{visibleColItems.length}</strong> decks
              </span>

              {(selectedColors.length > 0 ||
                mechanic ||
                format !== 'brawl' ||
                cmdSearch ||
                cmdCmc ||
                partnerFilter ||
                playStyle !== 'all' ||
                budgetFilter !== 'all' ||
                sortBy !== 'score') && (
                <button
                  type="button"
                  onClick={() => {
                    setFormat('brawl');
                    setMechanic('');
                    setSelectedColors([]);
                    setCmdSearch('');
                    setCmdCmc('');
                    setPartnerFilter('');
                    setPlayStyle('all');
                    setBudgetFilter('all');
                    setSortBy('score');
                  }}
                  className="px-2.5 py-1 rounded-lg bg-zinc-900 hover:bg-zinc-800 border border-white/[0.08] text-accent-300 hover:text-accent-200 text-[11px] font-semibold flex items-center gap-1 transition-colors"
                >
                  <RotateCcw className="w-3 h-3" />
                  <span>Resetar</span>
                </button>
              )}
            </div>
          </div>
        </div>
      ) : (
        <div className="bg-surface border border-white/[0.06] rounded-2xl p-3 space-y-2.5">
          <div className="grid grid-cols-1 sm:grid-cols-12 gap-2">
            <div className="relative sm:col-span-5">
              <Search className="w-4 h-4 text-zinc-500 absolute left-3 top-2.5 pointer-events-none" />
              <input
                type="text"
                value={cardQuery}
                onChange={(e) => setCardQuery(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' && cardQuery.trim()) {
                    e.preventDefault();
                    setCardSuggestions([]);
                    setSelectedCardName(cardQuery.trim());
                  }
                }}
                placeholder="Digite o nome de uma carta (ex: Delney, Sheoldred)..."
                className="w-full bg-elevated border border-white/[0.08] rounded-xl pl-9 pr-20 py-2 text-xs text-zinc-100 placeholder-zinc-500 focus:outline-hidden focus:border-accent-500/60"
              />
              {cardQuery && (
                <button
                  type="button"
                  onClick={() => {
                    setCardQuery('');
                    setSelectedCardName('');
                    setCardContext(null);
                    setCardDeckResults([]);
                    setCardSuggestions([]);
                  }}
                  className="absolute right-16 top-1.5 p-1 text-zinc-500 hover:text-zinc-300"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              )}
              <button
                type="button"
                onClick={() => {
                  if (cardQuery.trim()) {
                    setCardSuggestions([]);
                    setSelectedCardName(cardQuery.trim());
                  }
                }}
                className="absolute right-1.5 top-1 px-2.5 py-1 rounded-lg bg-accent-400 hover:bg-accent-300 text-zinc-950 text-[11px] font-semibold"
              >
                Buscar
              </button>

              {cardSuggestions.length > 0 && (
                <div className="absolute left-0 right-0 mt-1 bg-elevated border border-white/[0.12] rounded-xl shadow-2xl overflow-hidden z-40 max-h-56 overflow-y-auto">
                  {cardSuggestions.map((name) => (
                    <button
                      key={name}
                      type="button"
                      onClick={() => {
                        setCardQuery(name);
                        setSelectedCardName(name);
                        setCardSuggestions([]);
                      }}
                      className="w-full px-3 py-2 text-left text-xs text-zinc-200 hover:bg-zinc-800/80 border-b border-white/[0.04] last:border-b-0"
                    >
                      {name}
                    </button>
                  ))}
                </div>
              )}
            </div>

            <div className="sm:col-span-4">
              <CustomSelect
                value={format}
                onChange={(val) => setFormat(val as RecommenderFormat)}
                prefix="Partida"
                options={formatOptions}
                className="w-full"
                title="Tipo de partida"
              />
            </div>

            <div className="sm:col-span-3">
              <CustomSelect
                value={playStyle}
                onChange={(val) => setPlayStyle(val as PlayStyle)}
                prefix="Plano"
                options={PLAY_STYLE_OPTIONS}
                className="w-full"
                title="Plano de jogo"
              />
            </div>
          </div>

          {/* Card Search Sub-filters + Card Context */}
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex flex-wrap items-center gap-2 text-[11px]">
              {spec.hasCommander && (
                <div className="flex items-center gap-1 bg-zinc-950/60 p-0.5 rounded-lg border border-white/[0.06]">
                  {(
                    [
                      { id: 'all', label: 'Comandante + Nas 99' },
                      { id: 'commander', label: 'Só Comandante' },
                      { id: 'mainboard', label: 'Nas 99' },
                    ] as const
                  ).map((r) => (
                    <button
                      key={r.id}
                      type="button"
                      onClick={() => setRoleFilter(r.id)}
                      className={`px-2 py-1 rounded-md font-medium transition-colors ${
                        roleFilter === r.id
                          ? 'bg-accent-500/25 text-accent-200 border border-accent-500/40'
                          : 'text-zinc-400 hover:text-zinc-200'
                      }`}
                    >
                      {r.label}
                    </button>
                  ))}
                </div>
              )}

              <div className="flex items-center gap-1 bg-zinc-950/60 p-0.5 rounded-lg border border-white/[0.06]">
                {(
                  [
                    { id: 'all', label: 'Todos' },
                    { id: 'craftable', label: 'Craftáveis' },
                    { id: 'zero_wc', label: '0 Coringas' },
                  ] as const
                ).map((b) => (
                  <button
                    key={b.id}
                    type="button"
                    onClick={() => setBudgetFilter(b.id)}
                    className={`px-2 py-1 rounded-md font-medium transition-colors ${
                      budgetFilter === b.id
                        ? 'bg-emerald-500/20 text-emerald-200 border border-emerald-500/35'
                        : 'text-zinc-400 hover:text-zinc-200'
                    }`}
                  >
                    {b.label}
                  </button>
                ))}
              </div>
            </div>

            {selectedCardName && cardContext?.isLegalInFormat && (
              <button
                type="button"
                onClick={handleGenerateSynergyDeck}
                disabled={isSearchingCardDecks}
                className="px-3 py-1.5 rounded-xl bg-accent-500/15 hover:bg-accent-500/25 border border-accent-500/35 text-accent-200 text-[11px] font-semibold flex items-center gap-1.5 transition-colors disabled:opacity-50"
              >
                <Wand2 className="w-3.5 h-3.5 text-accent-400" />
                <span>Gerar Deck Sinérgico p/ Coleção</span>
              </button>
            )}
          </div>

          {/* Searched Card Legality Banner */}
          {cardContext?.card && (
            <div className="flex flex-wrap items-center justify-between gap-2 bg-zinc-950/75 border border-white/[0.06] rounded-xl p-2.5 text-xs">
              <div className="flex items-center gap-2.5 min-w-0">
                <CardImage
                  card={cardContext.card}
                  alt={cardContext.card.name}
                  version="small"
                  className="w-9 h-12 rounded-md object-cover shrink-0"
                />
                <div className="min-w-0">
                  <div className="font-bold text-white truncate">{cardContext.card.name}</div>
                  <div className="text-[11px] text-zinc-400 truncate">
                    {cardContext.card.type_line}
                  </div>
                </div>
              </div>

              {cardContext.isLegalInFormat ? (
                <span className="px-2.5 py-1 rounded-lg bg-emerald-500/15 border border-emerald-500/35 text-emerald-300 text-[11px] font-semibold">
                  Válida em {FORMAT_LABELS[format]}
                </span>
              ) : (
                <div className="flex flex-wrap items-center gap-1.5">
                  <span className="inline-flex items-center gap-1 px-2 py-1 rounded-lg bg-red-500/15 border border-red-500/35 text-red-300 text-[11px] font-semibold">
                    <AlertTriangle className="w-3.5 h-3.5" />
                    <span>Ilegal em {FORMAT_LABELS[format]}</span>
                  </span>
                  {cardContext.legalFormats.slice(0, 4).map((validFmt) => (
                    <button
                      key={validFmt}
                      type="button"
                      onClick={() => setFormat(validFmt)}
                      className="px-2 py-1 rounded-lg bg-accent-500/20 hover:bg-accent-500/30 border border-accent-500/40 text-accent-200 text-[11px] font-semibold transition-colors"
                    >
                      Ir para {FORMAT_LABELS[validFmt]}
                    </button>
                  ))}
                </div>
              )}
            </div>
          )}
        </div>
      )}

      {/* Results Grid */}
      {mode === 'collection' ? (
        isLoadingCol ? (
          <div className="py-16 flex flex-col items-center justify-center gap-2 text-xs text-zinc-400">
            <Loader2 className="w-6 h-6 animate-spin text-accent-400" />
            <span>Montando & validando decks reais compatíveis com sua coleção...</span>
          </div>
        ) : colError ? (
          <div className="py-10 text-center text-xs text-red-300">{colError}</div>
        ) : (
          <>
            {visibleColItems.length === 0 && (
              <div className="py-14 text-center text-xs text-zinc-400">
                Nenhum deck válido encontrado com esses filtros. Tente aliviar cor, orçamento ou carregar mais.
              </div>
            )}
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3.5">
              {visibleColItems.map((item) => (
                <RecommendationCardTile
                  key={item.id}
                  item={item}
                  variant={cardVariantOverrides[item.id] || globalVariant}
                  imgTick={imgTick}
                  onToggleVariant={() => toggleItemVariant(item.id)}
                  onOpenDeck={onOpenDeck}
                  onCopyDeck={openCopyModal}
                />
              ))}
            </div>

            {colHasMore && (
              <div className="flex justify-center pt-2">
                <button
                  type="button"
                  onClick={handleLoadMoreCol}
                  disabled={isLoadingMoreCol}
                  className="px-5 py-2.5 rounded-xl bg-zinc-900 hover:bg-zinc-800 border border-white/[0.1] text-xs font-semibold text-zinc-200 flex items-center gap-2 transition-colors disabled:opacity-50"
                >
                  {isLoadingMoreCol && <Loader2 className="w-3.5 h-3.5 animate-spin text-accent-400" />}
                  <span>{isLoadingMoreCol ? 'Carregando mais decks...' : 'Carregar mais recomendações'}</span>
                </button>
              </div>
            )}
          </>
        )
      ) : !selectedCardName ? (
        <div className="py-14 px-4 bg-surface border border-white/[0.06] rounded-2xl text-center space-y-2">
          <Layers className="w-8 h-8 text-accent-400 mx-auto" />
          <p className="text-sm font-semibold text-zinc-200">
            Pesquise uma carta para encontrar ou gerar decks coesos
          </p>
          <p className="text-xs text-zinc-400 max-w-md mx-auto">
            Digite qualquer carta, escolha o formato da partida e veja listas reais (ou adaptadas automaticamente para economizar seus coringas).
          </p>
        </div>
      ) : isSearchingCardDecks ? (
        <div className="py-16 flex flex-col items-center justify-center gap-2 text-xs text-zinc-400">
          <Loader2 className="w-6 h-6 animate-spin text-accent-400" />
          <span>Analisando decks reais & adaptações para "{selectedCardName}"...</span>
        </div>
      ) : cardSearchError ? (
        <div className="py-10 text-center text-xs text-red-300">{cardSearchError}</div>
      ) : visibleCardItems.length === 0 ? (
        <div className="py-12 text-center space-y-3 bg-zinc-900/50 border border-white/[0.06] rounded-2xl p-6">
          <p className="text-xs text-zinc-400">
            Nenhum deck pronto atende a esses filtros para "{selectedCardName}" em {FORMAT_LABELS[format]}.
          </p>
          {cardContext?.isLegalInFormat && (
            <button
              type="button"
              onClick={handleGenerateSynergyDeck}
              className="px-4 py-2 rounded-xl bg-accent-600/25 hover:bg-accent-600/35 border border-accent-500/45 text-accent-100 text-xs font-bold inline-flex items-center gap-1.5 transition-colors"
            >
              <Wand2 className="w-3.5 h-3.5" />
              <span>Gerar Deck Sinérgico Agora</span>
            </button>
          )}
        </div>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3.5">
          {visibleCardItems.map((item) => (
            <RecommendationCardTile
              key={item.id}
              item={item}
              variant={cardVariantOverrides[item.id] || globalVariant}
              imgTick={imgTick}
              onToggleVariant={() => toggleItemVariant(item.id)}
              onOpenDeck={onOpenDeck}
              onCopyDeck={openCopyModal}
            />
          ))}
        </div>
      )}

      {/* Copy / Export Modal */}
      {exportModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 backdrop-blur-xs p-4">
          <div className="bg-surface border border-white/[0.1] rounded-2xl w-full max-w-xl max-h-[85vh] flex flex-col shadow-2xl overflow-hidden">
            <div className="flex items-center justify-between px-5 py-4 border-b border-white/[0.08]">
              <div className="flex items-center gap-2 min-w-0">
                <Sparkles className="w-4 h-4 text-accent-400 shrink-0" />
                <h3 className="text-sm font-bold text-white truncate">
                  {exportModal.deck.name}
                </h3>
              </div>
              <button
                onClick={() => setExportModal(null)}
                className="p-1.5 rounded-lg text-zinc-400 hover:text-white hover:bg-zinc-800"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="p-4 overflow-y-auto flex-1 space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-zinc-400 bg-zinc-900/70 px-3 py-2 rounded-xl border border-white/[0.06]">
                <span>
                  {Math.round(
                    (exportModal.report.ownedDeckCards / Math.max(1, exportModal.report.totalDeckCards)) *
                      100
                  )}
                  % já está na sua coleção
                </span>
                <span>
                  Coringas necessários:{' '}
                  <strong className="text-accent-300">
                    {exportModal.report.missingByRarity.mythic}M •{' '}
                    {exportModal.report.missingByRarity.rare}R •{' '}
                    {exportModal.report.missingByRarity.uncommon}U •{' '}
                    {exportModal.report.missingByRarity.common}C
                  </strong>
                </span>
              </div>

              <pre className="p-3.5 bg-zinc-950 border border-white/[0.08] rounded-xl text-[11px] text-zinc-200 font-mono whitespace-pre-wrap max-h-80 overflow-y-auto">
                {exportModal.mtgaText}
              </pre>
            </div>

            <div className="px-5 py-3 border-t border-white/[0.08] flex justify-end gap-2">
              <button
                onClick={() => handleCopy(exportModal.mtgaText)}
                className="px-4 py-2 rounded-xl bg-accent-400 hover:bg-accent-300 text-zinc-950 text-xs font-bold flex items-center gap-1.5 transition-colors"
              >
                {copied ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
                <span>{copied ? 'Copiado para o MTGA!' : 'Copiar para MTGA'}</span>
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
