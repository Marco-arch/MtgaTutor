import React from 'react';
import { App as CapApp } from '@capacitor/app';
import type { Deck, Card, PlayerCollection, DeckCraftingReport } from './types';
import { loadSavedDecks, saveDeck, deleteDeck } from './services/deckStorage';
import {
  getPlayerCollection,
  resolveCollectionCardNames,
  compareDeckWithCollection,
} from './services/collectionStorage';
import { autoSyncOnStartup, scheduleCloudPush } from './services/cloudSync';
import {
  searchMoxfieldDecks,
  fetchFullMoxfieldDeck,
  searchMoxfieldCardId,
  moxfieldCooldownRemainingMs,
  MOXFIELD_STALE_NOTICE,
  type MoxfieldDeckSummary,
} from './services/moxfieldSearch';
import {
  parseScryfallQuery,
  filterDecksWithScryfallEngine,
  type ScryfallFilterCriteria,
} from './services/scryfallQueryEngine';
import {
  getCollectionFingerprint,
  loadCachedCraftReports,
  saveCachedCraftReports,
  startBackgroundCraftScan,
} from './services/backgroundCraftScanner';
import { Header } from './components/Header';
import { ScryfallFilterBar } from './components/ScryfallFilterBar';
import { MyDecksFilterBar, type MyDecksFilterCriteria } from './components/MyDecksFilterBar';
import { DeckCardItem, type MyDecksViewMode } from './components/DeckCardItem';
import { MoxfieldDeckCard } from './components/MoxfieldDeckCard';
import { DeckView } from './components/DeckView';
import { ImportModal } from './components/ImportModal';
import { PlaytestModal } from './components/PlaytestModal';
import { ExportModal } from './components/ExportModal';
import { CardDetailModal } from './components/CardDetailModal';
import { CollectionModal } from './components/CollectionModal';
import { OnboardingModal, isOnboardingDone } from './components/OnboardingModal';
import { CollectionView } from './components/CollectionView';
import { BrawlRecommenderView } from './components/BrawlRecommenderView';
import { VaultOptimizerModal } from './components/VaultOptimizerModal';
import { LifeCounterModal } from './components/LifeCounterModal';
import { AccountDashboardView } from './components/AccountDashboardView';
import {
  startLiveQuickPairSync,
  pullFromQuickPairCode,
  getSavedQuickPairCode,
  isQuickAutoSyncEnabled,
} from './services/quickPairSync';
import { CardCatalogView } from './components/CardCatalogView';
import { FavoritesView } from './components/FavoritesView';
import { SearchSyntaxGuideView } from './components/SearchSyntaxGuideView';
import { WildcardPlannerView } from './components/WildcardPlannerView';
import { DeckGuidesView } from './components/DeckGuidesView';
import { CommanderHubView } from './components/CommanderHubView';
import { LoreView } from './components/LoreView';
import { SidebarNav, type AppTabId } from './components/SidebarNav';
import { consumeLangSwitchTab, rememberActiveTab } from './i18n/lang';

const RESTORABLE_TABS = new Set<AppTabId>([
  'explore', 'my_decks', 'cards', 'favorites', 'collection', 'recommend', 'deck_guides',
  'commanders_hub', 'deck_forge', 'lore', 'wildcard_planner', 'account_dashboard',
  'life_counter', 'syntax', 'sync_offline', 'support',
]);
import { DeckForgeView } from './components/deckForge/DeckForgeView';
import { loadDeckIntoStoredDraft } from './services/deckForge';
import { loadCollectionPool } from './services/collectionCardPool';
import { MobileTabBar } from './components/MobileTabBar';
import { CardHoverPreviewOverlay } from './components/CardHoverPreview';
import { useDeckBuilder, BUILDER_EVENTS } from './services/deckBuilderStore';
import { Loader2, RefreshCw, Crown, Layers, Copy, X, Newspaper, HandHeart } from 'lucide-react';
import { SupportView } from './components/SupportView';
import { markSupportNudgeDone, shouldShowSupportNudge } from './services/support';
import { SetImpactModal } from './components/SetImpactModal';

export function App() {
  const [decks, setDecks] = React.useState<Deck[]>([]);
  const [showSetImpact, setShowSetImpact] = React.useState(false);
  const [activeDeck, setActiveDeck] = React.useState<Deck | null>(null);

  // Ao trocar o idioma o app recarrega: volta para a mesma aba em vez do Explorar.
  const [activeTab, setActiveTab] = React.useState<AppTabId>(() => {
    const restored = consumeLangSwitchTab();
    return restored && RESTORABLE_TABS.has(restored as AppTabId) ? (restored as AppTabId) : 'explore';
  });
  React.useEffect(() => {
    rememberActiveTab(activeTab);
  }, [activeTab]);
  const [hubSeedCommander, setHubSeedCommander] = React.useState<string | null>(null);
  const [loreSeedPlaneswalker, setLoreSeedPlaneswalker] = React.useState<string | null>(null);
  const [sidebarCollapsed, setSidebarCollapsed] = React.useState(false);
  const [mobileMenuOpen, setMobileMenuOpen] = React.useState(false);
  const [arenaOnly, setArenaOnly] = React.useState<boolean>(() => {
    try {
      return localStorage.getItem('mtga_arena_only') !== 'false';
    } catch {
      return true;
    }
  });
  React.useEffect(() => {
    try {
      localStorage.setItem('mtga_arena_only', String(arenaOnly));
    } catch {}
  }, [arenaOnly]);
  const [filterCriteria, setFilterCriteria] = React.useState<ScryfallFilterCriteria>({
    rawQuery: '',
    format: 'brawl',
    competitiveOnly: true,
    sortType: 'updated',
    colorOperator: '=',
  });

  // Moxfield live state with pagination
  const [moxfieldDecks, setMoxfieldDecks] = React.useState<MoxfieldDeckSummary[]>([]);
  const [pageNumber, setPageNumber] = React.useState(1);
  const [totalAvailable, setTotalAvailable] = React.useState(0);
  const [hasMore, setHasMore] = React.useState(false);
  const [isLoadingMoxfield, setIsLoadingMoxfield] = React.useState(false);
  const [isLoadingMore, setIsLoadingMore] = React.useState(false);
  const [moxfieldError, setMoxfieldError] = React.useState<string | null>(null);
  const [moxfieldFallbackNotice, setMoxfieldFallbackNotice] = React.useState<string | null>(null);
  // Resultado salvo no aparelho, mostrado porque o Moxfield limitou as buscas (429).
  const [moxfieldStale, setMoxfieldStale] = React.useState(false);
  // Segundos até a próxima tentativa automática após um 429 (null = sem tentativa agendada).
  const [moxfieldRetryIn, setMoxfieldRetryIn] = React.useState<number | null>(null);
  const moxfieldAutoRetriesRef = React.useRef(0);
  const [loadingDeckId, setLoadingDeckId] = React.useState<string | null>(null);

  // Collection & modals
  const [collection, setCollection] = React.useState<PlayerCollection | null>(() => getPlayerCollection());
  const [showCollection, setShowCollection] = React.useState(false);
  const [showVault, setShowVault] = React.useState(false);
  const [showLifeCounter, setShowLifeCounter] = React.useState(false);
  // Tour de primeira abertura: só para quem ainda não tem coleção (usuários antigos não são interrompidos).
  const [showOnboarding, setShowOnboarding] = React.useState<boolean>(
    () => !isOnboardingDone() && !localStorage.getItem('mtgatutor_player_collection_v1')
  );
  const [showImport, setShowImport] = React.useState(false);
  const [playtestTarget, setPlaytestTarget] = React.useState<Deck | null>(null);
  const [exportTarget, setExportTarget] = React.useState<Deck | null>(null);
  const [inspectedCard, setInspectedCard] = React.useState<Card | null>(null);

  // Handle Android hardware back button / swipe-back gesture
  React.useEffect(() => {
    let listenerHandle: { remove: () => Promise<void> } | null = null;
    const handleBack = (fromKeyboard = false) => {
      const backEv = new CustomEvent('app:backButton', { cancelable: true });
      if (!window.dispatchEvent(backEv)) {
        return;
      }
      if (inspectedCard) {
        setInspectedCard(null);
      } else if (playtestTarget) {
        setPlaytestTarget(null);
      } else if (exportTarget) {
        setExportTarget(null);
      } else if (showLifeCounter) {
        setShowLifeCounter(false);
      } else if (showImport) {
        setShowImport(false);
      } else if (showCollection) {
        setShowCollection(false);
      } else if (showVault) {
        setShowVault(false);
      } else if (mobileMenuOpen) {
        setMobileMenuOpen(false);
      } else if (activeDeck) {
        setActiveDeck(null);
      } else if (!fromKeyboard && activeTab !== 'explore') {
        setActiveTab('explore');
      } else if (!fromKeyboard) {
        CapApp.exitApp();
      }
    };
    CapApp.addListener('backButton', () => handleBack()).then(handle => {
      listenerHandle = handle;
    });
    // Desktop: Esc fecha a camada mais alta (modal, menu, deck aberto), igual ao voltar do Android.
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== 'Escape' || e.defaultPrevented) return;
      const t = e.target as HTMLElement | null;
      if (t && (t.tagName === 'INPUT' || t.tagName === 'TEXTAREA') && (t as HTMLInputElement).value) return;
      handleBack(true);
    };
    window.addEventListener('keydown', onKey);

    return () => {
      listenerHandle?.remove();
      window.removeEventListener('keydown', onKey);
    };
  }, [
    inspectedCard,
    playtestTarget,
    exportTarget,
    showLifeCounter,
    showImport,
    showCollection,
    showVault,
    mobileMenuOpen,
    activeDeck,
    activeTab,
  ]);
  // Só exibe a barra flutuante após interação com o construtor rápido nesta sessão.
  const [builderBarDismissed, setBuilderBarDismissed] = React.useState(true);
  // Aviso discreto de apoio: uma única vez, 180 dias após o primeiro uso.
  const [showSupportNudge, setShowSupportNudge] = React.useState(() => shouldShowSupportNudge());
  React.useEffect(() => {
    if (showSupportNudge) markSupportNudgeDone();
  }, [showSupportNudge]);
  const builder = useDeckBuilder();

  // Initial load + silent background PC Wi-Fi & Cloud Gist auto-sync if configured
  React.useEffect(() => {
    const initialDecks = loadSavedDecks();
    setDecks(initialDecks);

    const runSync = () => {
      autoSyncOnStartup(getPlayerCollection(), loadSavedDecks())
        .then((res) => {
          if (res.collection) setCollection(res.collection);
          if (res.syncedFrom === 'cloud' && res.decks) setDecks(res.decks);
        })
        .catch(() => {});
      // Agente do PC publica no código de pareamento; ao voltar ao app, pega o pacote mais novo.
      const code = getSavedQuickPairCode();
      if (code.length >= 4 && isQuickAutoSyncEnabled()) {
        pullFromQuickPairCode(code, true)
          .then((res) => {
            if (res.applied) {
              setCollection(getPlayerCollection());
              setDecks(loadSavedDecks());
            }
          })
          .catch(() => {});
      }
    };

    runSync();

    const onVisibility = () => {
      if (document.visibilityState === 'visible') runSync();
    };
    document.addEventListener('visibilitychange', onVisibility);
    let appStateHandle: { remove: () => void } | undefined;
    CapApp.addListener('appStateChange', ({ isActive }) => {
      if (isActive) runSync();
    }).then((h) => {
      appStateHandle = h;
    }).catch(() => {});

    const onCollectionUpdate = (e: any) => {
      const nextCol = e.detail || getPlayerCollection();
      setCollection(nextCol);
      scheduleCloudPush(() => nextCol, () => loadSavedDecks());
    };
    const onDecksUpdate = (e: any) => {
      const nextDecks = Array.isArray(e.detail) ? e.detail : loadSavedDecks();
      setDecks(nextDecks);
      scheduleCloudPush(() => getPlayerCollection(), () => nextDecks);
    };
    const onMatchesUpdate = () => {
      scheduleCloudPush(() => getPlayerCollection(), () => loadSavedDecks());
    };
    const onRequestExport = (e: Event) => {
      const deck = (e as CustomEvent<Deck>).detail;
      if (deck) setExportTarget(deck);
    };
    const onRequestOpenDeck = (e: Event) => {
      const deck = (e as CustomEvent<Deck>).detail;
      if (deck) setActiveDeck(deck);
    };
    const onBuilderUpdate = (e: Event) => {
      const detail = (e as CustomEvent<{ deckId?: string | null; toast?: string }>).detail;
      if (detail?.toast || detail?.deckId) {
        setBuilderBarDismissed(false);
      } else if (detail && detail.deckId === null) {
        setBuilderBarDismissed(true);
      }
    };
    window.addEventListener('mtga_collection_updated', onCollectionUpdate);
    window.addEventListener('mtga_decks_updated', onDecksUpdate);
    window.addEventListener('mtga_matches_updated', onMatchesUpdate);
    window.addEventListener(BUILDER_EVENTS.EXPORT_EVENT, onRequestExport);
    window.addEventListener(BUILDER_EVENTS.OPEN_DECK_EVENT, onRequestOpenDeck);
    window.addEventListener(BUILDER_EVENTS.BUILDER_EVENT, onBuilderUpdate);
    const stopLiveQuickSync = startLiveQuickPairSync(() => {
      setCollection(getPlayerCollection());
      setDecks(loadSavedDecks());
    });
    return () => {
      stopLiveQuickSync();
      document.removeEventListener('visibilitychange', onVisibility);
      appStateHandle?.remove();
      window.removeEventListener('mtga_collection_updated', onCollectionUpdate);
      window.removeEventListener('mtga_decks_updated', onDecksUpdate);
      window.removeEventListener('mtga_matches_updated', onMatchesUpdate);
      window.removeEventListener(BUILDER_EVENTS.EXPORT_EVENT, onRequestExport);
      window.removeEventListener(BUILDER_EVENTS.OPEN_DECK_EVENT, onRequestOpenDeck);
      window.removeEventListener(BUILDER_EVENTS.BUILDER_EVENT, onBuilderUpdate);
    };
  }, []);

  // Ensure cardNames dictionary is populated for accurate Moxfield name-based craftability matching
  React.useEffect(() => {
    if (!collection) return;
    if (collection.cardNames && Object.keys(collection.cardNames).length > 0) return;
    let cancelled = false;
    resolveCollectionCardNames(collection)
      .then(updated => {
        if (!cancelled && updated.cardNames) {
          setCollection(updated);
        }
      })
      .catch(() => {});
    return () => {
      cancelled = true;
    };
  }, [collection]);

  // Forja: monta o pool da coleção em segundo plano para a primeira entrada já abrir pronta.
  React.useEffect(() => {
    if (!collection) return;
    const t = window.setTimeout(() => {
      loadCollectionPool(collection).catch(() => {});
    }, 4000);
    return () => window.clearTimeout(t);
  }, [collection]);

  const [myDecksFilter, setMyDecksFilter] = React.useState<MyDecksFilterCriteria>({
    query: '',
    format: 'all',
    colors: [],
    sortBy: 'recent',
    craftableOnly: false,
  });
  const [myDecksViewMode, setMyDecksViewMode] = React.useState<MyDecksViewMode>(() => {
    try {
      const saved = localStorage.getItem('mtga_my_decks_view_mode');
      if (saved === 'list' || saved === 'compact' || saved === 'cards') return saved;
    } catch {
      // ignore storage errors
    }
    return 'list';
  });
  const handleMyDecksViewModeChange = React.useCallback((mode: MyDecksViewMode) => {
    setMyDecksViewMode(mode);
    try {
      localStorage.setItem('mtga_my_decks_view_mode', mode);
    } catch {
      // ignore storage errors
    }
  }, []);
  const [recommendSeedCard, setRecommendSeedCard] = React.useState<Card | null>(null);
  const [collectionSeedQuery, setCollectionSeedQuery] = React.useState<string | undefined>(undefined);
  const [catalogSeedQuery, setCatalogSeedQuery] = React.useState<string | undefined>(undefined);

  // Effective Scryfall criteria
  const effectiveCriteria = React.useMemo(() => {
    if (filterCriteria.rawQuery && filterCriteria.rawQuery.trim().length > 0) {
      const parsed = parseScryfallQuery(filterCriteria.rawQuery);
      return {
        ...parsed,
        format: filterCriteria.format !== 'all' ? filterCriteria.format : parsed.format || 'all',
        competitiveOnly: filterCriteria.competitiveOnly ?? parsed.competitiveOnly,
        commanderCardId: filterCriteria.commanderCardId,
        commanderName: filterCriteria.commanderName || parsed.commanderName,
        commanderImageUrl: filterCriteria.commanderImageUrl,
        sortType: filterCriteria.sortType || 'updated',
        colors: filterCriteria.colors !== undefined ? filterCriteria.colors : parsed.colors,
        colorOperator: filterCriteria.colorOperator || parsed.colorOperator || '<=',
        craftableOnly: filterCriteria.craftableOnly ?? parsed.craftableOnly,
        substitutableOnly: filterCriteria.substitutableOnly,
        commanderMissingOnly: filterCriteria.commanderMissingOnly,
        easiestToCraft: filterCriteria.easiestToCraft,
        mechanic: filterCriteria.mechanic || parsed.mechanic,
        partnerOnly: filterCriteria.partnerOnly,
        companionOnly: filterCriteria.companionOnly,
        partnerCompanionCardId: filterCriteria.partnerCompanionCardId,
        partnerCompanionName: filterCriteria.partnerCompanionName,
        partnerCompanionImageUrl: filterCriteria.partnerCompanionImageUrl,
      };
    }
    return filterCriteria;
  }, [filterCriteria]);

  const latestRequestRef = React.useRef(0);
  const colorsKey = (effectiveCriteria.colors || []).join(',');

  // Fetch Moxfield decks (page 1 or load more)
  const fetchExplore = React.useCallback(
    async (page = 1, append = false) => {
      const reqId = ++latestRequestRef.current;

      if (append) {
        setIsLoadingMore(true);
      } else {
        setIsLoadingMoxfield(true);
        setMoxfieldDecks([]);
        setMoxfieldFallbackNotice(null);
        setMoxfieldStale(false);
      }
      setMoxfieldError(null);
      setMoxfieldRetryIn(null);

      try {
        const baseTerm =
          (!effectiveCriteria.commanderCardId ? effectiveCriteria.commanderName : '') ||
          effectiveCriteria.textSearch ||
          effectiveCriteria.cardName ||
          '';
        const extraFlags = [
          effectiveCriteria.partnerOnly ? 'partner' : '',
          effectiveCriteria.companionOnly ? 'companion' : '',
          !effectiveCriteria.partnerCompanionCardId && effectiveCriteria.partnerCompanionName
            ? effectiveCriteria.partnerCompanionName
            : '',
        ]
          .filter(Boolean)
          .join(' ');
        const searchTerm = [baseTerm, extraFlags].filter(Boolean).join(' ').trim();

        const res = await searchMoxfieldDecks({
          format: effectiveCriteria.format || 'brawl',
          competitiveOnly: effectiveCriteria.competitiveOnly,
          commanderCardId: effectiveCriteria.commanderCardId,
          cardId: effectiveCriteria.partnerCompanionCardId,
          colors: effectiveCriteria.colors,
          query: searchTerm,
          mechanic: effectiveCriteria.mechanic,
          arenaOnly,
          sortType: effectiveCriteria.sortType || 'updated',
          pageSize: 100,
          pageNumber: page,
        });

        // Ignore stale responses from earlier filter selections
        if (reqId !== latestRequestRef.current) return;

        if (append) {
          setMoxfieldDecks(prev => {
            const existingIds = new Set(prev.map(d => d.id));
            const uniqueNew = res.decks.filter(d => !existingIds.has(d.id));
            return [...prev, ...uniqueNew];
          });
        } else {
          setMoxfieldDecks(res.decks);
        }

        setPageNumber(page);
        setTotalAvailable(res.totalResults);
        setHasMore(res.hasMore);
        if (!append) {
          setMoxfieldFallbackNotice(res.fallbackNotice || null);
          setMoxfieldStale(Boolean(res.stale));
        }
        // Resultado salvo: tenta buscar o atual quando a pausa do Moxfield acabar.
        if (res.stale && !append && moxfieldAutoRetriesRef.current < 3) {
          moxfieldAutoRetriesRef.current++;
          setMoxfieldRetryIn(Math.ceil(Math.max(moxfieldCooldownRemainingMs(), 30_000) / 1000));
        } else if (!res.stale) {
          moxfieldAutoRetriesRef.current = 0;
        }
      } catch (err: any) {
        if (reqId !== latestRequestRef.current) return;
        if (!append) {
          setMoxfieldError(err?.message || 'Erro ao carregar decks do Moxfield.');
          setMoxfieldStale(false);
          if (err?.status === 429 && moxfieldAutoRetriesRef.current < 3) {
            moxfieldAutoRetriesRef.current++;
            setMoxfieldRetryIn(Math.ceil(Math.max(moxfieldCooldownRemainingMs(), 30_000) / 1000));
          }
        }
      } finally {
        if (reqId === latestRequestRef.current) {
          setIsLoadingMoxfield(false);
          setIsLoadingMore(false);
        }
      }
    },
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [
      effectiveCriteria.format,
      effectiveCriteria.competitiveOnly,
      effectiveCriteria.commanderCardId,
      colorsKey,
      effectiveCriteria.sortType,
      effectiveCriteria.commanderName,
      effectiveCriteria.textSearch,
      effectiveCriteria.cardName,
      effectiveCriteria.mechanic,
      effectiveCriteria.partnerOnly,
      effectiveCriteria.companionOnly,
      effectiveCriteria.partnerCompanionCardId,
      effectiveCriteria.partnerCompanionName,
      arenaOnly,
    ]
  );

  // Contagem regressiva da nova tentativa automática após um 429.
  React.useEffect(() => {
    if (moxfieldRetryIn === null || activeTab !== 'explore') return;
    if (moxfieldRetryIn <= 0) {
      setMoxfieldRetryIn(null);
      fetchExplore(1, false);
      return;
    }
    const t = setTimeout(() => setMoxfieldRetryIn((s) => (s === null ? null : s - 1)), 1000);
    return () => clearTimeout(t);
  }, [moxfieldRetryIn, activeTab, fetchExplore]);

  React.useEffect(() => {
    if (activeTab !== 'explore') return;

    const hasTextTyping = Boolean(filterCriteria.rawQuery && filterCriteria.rawQuery.trim().length > 0);
    if (!hasTextTyping) {
      fetchExplore(1, false);
      return;
    }

    const timer = setTimeout(() => {
      fetchExplore(1, false);
    }, 220);
    return () => clearTimeout(timer);
  }, [activeTab, fetchExplore, filterCriteria.rawQuery]);

  // Background craftability evaluation across ALL loaded Moxfield decks
  const collectionFingerprint = getCollectionFingerprint(collection);
  const [craftReports, setCraftReports] = React.useState<Record<string, DeckCraftingReport>>(() =>
    loadCachedCraftReports(getCollectionFingerprint(getPlayerCollection()))
  );
  const [isScanningCraftable, setIsScanningCraftable] = React.useState(false);
  const [craftRateLimited, setCraftRateLimited] = React.useState(false);

  React.useEffect(() => {
    setCraftReports(loadCachedCraftReports(collectionFingerprint));
  }, [collectionFingerprint]);

  React.useEffect(() => {
    if (!collection || moxfieldDecks.length === 0) {
      setIsScanningCraftable(false);
      return;
    }

    const prioritizeFast = Boolean(
      effectiveCriteria.craftableOnly ||
        effectiveCriteria.easiestToCraft ||
        effectiveCriteria.substitutableOnly ||
        effectiveCriteria.commanderMissingOnly
    );

    const cancel = startBackgroundCraftScan(
      moxfieldDecks,
      collection,
      craftReports,
      {
        onProgress: updates => {
          setCraftReports(prev => {
            const next = { ...prev, ...updates };
            saveCachedCraftReports(collectionFingerprint, next);
            return next;
          });
        },
        onRateLimited: setCraftRateLimited,
        onStatusChange: setIsScanningCraftable,
      },
      prioritizeFast
    );

    return cancel;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [
    collectionFingerprint,
    moxfieldDecks,
    effectiveCriteria.craftableOnly,
    effectiveCriteria.easiestToCraft,
    effectiveCriteria.substitutableOnly,
    effectiveCriteria.commanderMissingOnly,
  ]);

  const checkedExploreCount = React.useMemo(() => {
    return moxfieldDecks.filter(d => Boolean(craftReports[d.publicId])).length;
  }, [moxfieldDecks, craftReports]);

  const filteredMoxfieldDecks = React.useMemo(() => {
    let list = moxfieldDecks;
    if (effectiveCriteria.craftableOnly) {
      if (!collection) return [];
      list = list.filter(d => craftReports[d.publicId]?.canCraft === true);
    }
    if (effectiveCriteria.easiestToCraft && collection) {
      const difficultyScore = (r: DeckCraftingReport | undefined) => {
        if (!r) return Number.MAX_SAFE_INTEGER;
        const m = r.missingByRarity;
        return m.mythic * 10 + m.rare * 4 + m.uncommon * 1.5 + m.common * 0.5;
      };
      list = [...list].sort((a, b) => {
        const ra = craftReports[a.publicId];
        const rb = craftReports[b.publicId];
        if (ra?.canCraft && !rb?.canCraft) return -1;
        if (!ra?.canCraft && rb?.canCraft) return 1;
        return difficultyScore(ra) - difficultyScore(rb);
      });
    }
    const isExplicitPaperFormat =
      effectiveCriteria.format === 'commander' ||
      effectiveCriteria.format === 'modern' ||
      effectiveCriteria.format === 'legacy' ||
      effectiveCriteria.format === 'pauper';
    if (arenaOnly && !moxfieldFallbackNotice && !isExplicitPaperFormat) {
      const mtgaFormats = new Set([
        'standard',
        'brawl',
        'standardbrawl',
        'standard_brawl',
        'historic',
        'timeless',
        'explorer',
        'alchemy',
      ]);
      list = list.filter((d) => mtgaFormats.has((d.format || '').toLowerCase()));
    }
    if (effectiveCriteria.substitutableOnly && collection) {
      list = list.filter((d) => {
        const rep = craftReports[d.publicId];
        if (!rep || rep.totalDeckCards === 0) return false;
        const ownedRatio = rep.ownedDeckCards / rep.totalDeckCards;
        return ownedRatio >= 0.7 || rep.missingDeckCards <= 12;
      });
    }
    if (effectiveCriteria.commanderMissingOnly && collection) {
      // Comandante não possuído; do resto do deck o jogador tem >= 80% (ou faltam <= 10 cartas).
      const othersMissing = (r: DeckCraftingReport) => r.missingDeckCards - (r.missingCommanders?.length ?? 0);
      list = list
        .filter((d) => {
          const rep = craftReports[d.publicId];
          if (!rep?.missingCommanders?.length || rep.totalDeckCards === 0) return false;
          const others = rep.totalDeckCards - rep.missingCommanders.length;
          const ownedOthers = others > 0 ? (others - othersMissing(rep)) / others : 0;
          return ownedOthers >= 0.8 || othersMissing(rep) <= 10;
        })
        .sort((a, b) => othersMissing(craftReports[a.publicId]) - othersMissing(craftReports[b.publicId]));
    }
    return list;
  }, [moxfieldDecks, arenaOnly, moxfieldFallbackNotice, effectiveCriteria.format, effectiveCriteria.craftableOnly, effectiveCriteria.substitutableOnly, effectiveCriteria.commanderMissingOnly, effectiveCriteria.easiestToCraft, collection, craftReports]);

  // Filter & sort saved local decks using dedicated MyDecksFilterCriteria
  const filteredLocalDecks = React.useMemo(() => {
    const filtered = filterDecksWithScryfallEngine(
      decks,
      {
        rawQuery: myDecksFilter.query,
        textSearch: myDecksFilter.query.trim().toLowerCase() || undefined,
        format: myDecksFilter.format,
        colors: myDecksFilter.colors.length > 0 ? myDecksFilter.colors : undefined,
        colorOperator: '=',
        craftableOnly: myDecksFilter.craftableOnly,
      },
      collection
    );

    if (myDecksFilter.sortBy === 'name') {
      return [...filtered].sort((a, b) => a.name.localeCompare(b.name));
    }
    if (myDecksFilter.sortBy === 'completeness' && collection) {
      return [...filtered].sort((a, b) => {
        const ra = compareDeckWithCollection(a, collection);
        const rb = compareDeckWithCollection(b, collection);
        const pa = ra.totalDeckCards > 0 ? ra.ownedDeckCards / ra.totalDeckCards : 0;
        const pb = rb.totalDeckCards > 0 ? rb.ownedDeckCards / rb.totalDeckCards : 0;
        return pb - pa;
      });
    }
    return [...filtered].sort((a, b) => (b.updatedAt || 0) - (a.updatedAt || 0));
  }, [decks, myDecksFilter, collection]);

  const handleOpenMoxfieldDeck = async (summary: MoxfieldDeckSummary) => {
    setLoadingDeckId(summary.publicId);
    try {
      const fullDeck = await fetchFullMoxfieldDeck(summary.publicId);
      setActiveDeck(fullDeck);
    } catch (err: any) {
      alert(err?.message || 'Erro ao carregar lista completa do deck.');
    } finally {
      setLoadingDeckId(null);
    }
  };

  const handleUpdateDeck = (updated: Deck) => {
    const list = saveDeck(updated);
    setDecks(list);
    setActiveDeck(updated);
  };

  const handleDeleteDeck = (id: string) => {
    const list = deleteDeck(id);
    setDecks(list);
    if (activeDeck?.id === id) {
      setActiveDeck(null);
    }
  };

  const handleDeckCreated = (newDeck: Deck) => {
    const list = saveDeck(newDeck);
    setDecks(list);
    setActiveDeck(newDeck);
    setActiveTab('my_decks');
  };

  const activeCount =
    activeTab === 'explore' ? filteredMoxfieldDecks.length : filteredLocalDecks.length;

  return (
    <div className="min-h-screen overflow-x-clip bg-canvas text-zinc-100 flex flex-col font-sans selection:bg-accent-500/30 selection:text-white">
      <Header
        collection={collection}
        onOpenCollection={() => setShowCollection(true)}
        onOpenVault={() => setShowVault(true)}
        onOpenImport={() => setShowImport(true)}
      />

      <div className="flex-1 flex min-w-0">
        <SidebarNav
          activeTab={activeTab}
          onSelectTab={(tab) => {
            if (tab === 'life_counter') {
              setShowLifeCounter(true);
              return;
            }
            if (tab === 'tour') {
              setShowOnboarding(true);
              setMobileMenuOpen(false);
              return;
            }
            setActiveDeck(null);
            setActiveTab(tab);
          }}
          decksCount={decks.length}
          collectionCount={collection?.totalUniqueCards}
          arenaOnly={arenaOnly}
          onToggleArenaOnly={() => setArenaOnly(prev => !prev)}
          collapsed={sidebarCollapsed}
          onToggleCollapse={() => setSidebarCollapsed(prev => !prev)}
          mobileOpen={mobileMenuOpen}
          onCloseMobile={() => setMobileMenuOpen(false)}
        />

        <main className="flex-1 min-w-0 max-w-7xl w-full mx-auto px-3 sm:px-4 py-3.5 sm:py-5 pb-[calc(4.5rem+env(safe-area-inset-bottom))] md:pb-[max(1.25rem,env(safe-area-inset-bottom))]">
          {activeDeck ? (
            <DeckView
              deck={activeDeck}
              isSaved={decks.some(d => d.id === activeDeck.id)}
              collection={collection}
              onOpenCollection={() => setShowCollection(true)}
              onBack={() => setActiveDeck(null)}
              onUpdateDeck={handleUpdateDeck}
              onDeleteDeck={handleDeleteDeck}
              onOpenCommanderHub={name => {
                setHubSeedCommander(name);
                setActiveDeck(null);
                setActiveTab('commanders_hub');
              }}
              onOpenInForge={async d => {
                await loadDeckIntoStoredDraft(d);
                setActiveDeck(null);
                setActiveTab('deck_forge');
              }}
            />
          ) : (
            <div className="space-y-3.5">
              {showSupportNudge && activeTab !== 'support' && (
                <div className="bg-surface border border-accent-400/25 rounded-2xl p-3 flex items-start gap-3">
                  <HandHeart className="w-4 h-4 text-accent-300 shrink-0 mt-0.5" />
                  <div className="min-w-0 flex-1 space-y-2">
                    <p className="text-xs text-zinc-300">
                      Gostando do MtgaTutor? Se ele é útil para você, dá para apoiar o desenvolvimento de forma voluntária. Nenhuma doação libera recursos: o app continua gratuito.
                    </p>
                    <div className="flex gap-2">
                      <button
                        type="button"
                        onClick={() => {
                          setShowSupportNudge(false);
                          setActiveTab('support');
                        }}
                        className="px-2.5 py-1.5 rounded-lg bg-accent-400 hover:bg-accent-300 text-zinc-950 text-[11px] font-semibold transition-colors"
                      >
                        Ver formas de apoio
                      </button>
                      <button
                        type="button"
                        onClick={() => setShowSupportNudge(false)}
                        className="px-2.5 py-1.5 rounded-lg text-zinc-400 hover:text-zinc-100 hover:bg-white/[0.06] text-[11px] font-semibold transition-colors"
                      >
                        Agora não
                      </button>
                    </div>
                  </div>
                </div>
              )}
              {activeTab === 'explore' && (
                <div className="flex items-center justify-between">
                  <h2 className="text-sm font-bold text-white">Explorar Moxfield</h2>
                  <button
                    onClick={() => fetchExplore(1, false)}
                    disabled={isLoadingMoxfield}
                    className="px-2.5 py-1.5 text-xs text-zinc-300 hover:text-white rounded-xl bg-zinc-900 border border-white/[0.08] hover:bg-zinc-800 flex items-center gap-1.5 transition-colors"
                    title="Atualizar lista"
                  >
                    <RefreshCw className={`w-3.5 h-3.5 ${isLoadingMoxfield ? 'animate-spin' : ''}`} />
                    <span>Atualizar</span>
                  </button>
                </div>
              )}

            {/* Tab-specific Filter Bar */}
            {activeTab === 'explore' && (
              <ScryfallFilterBar
                criteria={filterCriteria}
                onChange={setFilterCriteria}
                resultCount={activeCount}
                totalAvailable={!effectiveCriteria.craftableOnly ? totalAvailable : undefined}
                arenaOnly={arenaOnly}
              />
            )}

            {activeTab === 'my_decks' && decks.length > 0 && (
              <div className="flex justify-end">
                <button
                  onClick={() => setShowSetImpact(true)}
                  className="px-2.5 py-1.5 text-xs text-zinc-300 hover:text-white rounded-xl bg-zinc-900 border border-white/[0.08] hover:bg-zinc-800 flex items-center gap-1.5 transition-colors"
                  title="Ver quais cartas de uma coleção nova servem nos seus decks"
                >
                  <Newspaper className="w-3.5 h-3.5 text-accent-400" />
                  <span>Novidades para meus decks</span>
                </button>
              </div>
            )}

            {activeTab === 'my_decks' && (
              <MyDecksFilterBar
                criteria={myDecksFilter}
                onChange={setMyDecksFilter}
                resultCount={filteredLocalDecks.length}
                arenaOnly={arenaOnly}
                viewMode={myDecksViewMode}
                onViewModeChange={handleMyDecksViewModeChange}
              />
            )}

            {/* Content Area */}
            {activeTab === 'collection' ? (
              <CollectionView
                collection={collection}
                onOpenSync={() => setShowCollection(true)}
                initialSearch={collectionSeedQuery}
                onClearInitialSearch={() => setCollectionSeedQuery(undefined)}
                onOpenSyntaxGuide={() => setActiveTab('syntax')}
              />
            ) : activeTab === 'commanders_hub' ? (
              <CommanderHubView
                collection={collection}
                decks={decks}
                arenaOnly={arenaOnly}
                initialCommanderName={hubSeedCommander}
                onClearInitialCommander={() => setHubSeedCommander(null)}
                onInspectCard={card => setInspectedCard(card)}
                onOpenInMoxfield={commanderName => {
                  setFilterCriteria(prev => ({
                    ...prev,
                    commanderName,
                    commanderCardId: undefined,
                    rawQuery: '',
                  }));
                  setActiveTab('explore');
                  searchMoxfieldCardId(commanderName)
                    .then(cmdId => {
                      if (!cmdId) return;
                      setFilterCriteria(prev =>
                        prev.commanderName === commanderName
                          ? { ...prev, commanderCardId: cmdId }
                          : prev
                      );
                    })
                    .catch(() => {});
                }}
                onRecommendWithCommander={card => {
                  setRecommendSeedCard(card);
                  setActiveTab('recommend');
                }}
              />
            ) : activeTab === 'lore' ? (
              <LoreView
                collection={collection}
                initialPlaneswalkerId={loreSeedPlaneswalker}
                onClearInitialPlaneswalker={() => setLoreSeedPlaneswalker(null)}
                onInspectCard={card => setInspectedCard(card)}
              />
            ) : activeTab === 'account_dashboard' ? (
              <AccountDashboardView
                collection={collection}
                decks={decks}
                onSelectDeck={deck => setActiveDeck(deck)}
                onOpenSync={() => setShowCollection(true)}
              />
            ) : activeTab === 'deck_guides' ? (
              <DeckGuidesView
                collection={collection}
                decks={decks}
                arenaOnly={arenaOnly}
                onOpenDeck={deck => setActiveDeck(deck)}
                onSaveDeck={handleDeckCreated}
                onOpenSync={() => setShowCollection(true)}
              />
            ) : activeTab === 'deck_forge' ? (
              <DeckForgeView
                collection={collection}
                onOpenSync={() => setShowCollection(true)}
                onSaveDeck={handleDeckCreated}
              />
            ) : activeTab === 'wildcard_planner' ? (
              <WildcardPlannerView
                collection={collection}
                decks={decks}
                onOpenDeck={deck => setActiveDeck(deck)}
                onOpenSync={() => setShowCollection(true)}
              />
            ) : activeTab === 'sync_offline' ? (
              <CollectionModal
                inline
                collection={collection}
                onCollectionUpdated={col => setCollection(col)}
              />
            ) : activeTab === 'support' ? (
              <SupportView />
            ) : activeTab === 'syntax' ? (
              <SearchSyntaxGuideView
                onTryInCollection={q => {
                  setCollectionSeedQuery(q);
                  setActiveTab('collection');
                }}
                onTryInCatalog={q => {
                  setCatalogSeedQuery(q);
                  setActiveTab('cards');
                }}
              />
            ) : activeTab === 'recommend' ? (
              collection ? (
                <BrawlRecommenderView
                  collection={collection}
                  arenaOnly={arenaOnly}
                  initialCard={recommendSeedCard}
                  onClearInitialCard={() => setRecommendSeedCard(null)}
                  onOpenDeck={deck => setActiveDeck(deck)}
                />
              ) : (
                <div className="py-14 text-center space-y-3 bg-zinc-900/50 border border-white/[0.08] rounded-2xl p-6">
                  <Crown className="w-8 h-8 text-accent-400 mx-auto" />
                  <p className="text-sm font-semibold text-white">Sincronize sua coleção primeiro</p>
                  <p className="text-xs text-zinc-400">
                    Para recomendar decks competitivos com suas cartas, sincronize sua coleção do MTGA.
                  </p>
                  <button
                    onClick={() => setShowCollection(true)}
                    className="px-4 py-2 rounded-xl bg-accent-400 hover:bg-accent-300 text-zinc-950 text-xs font-bold transition-colors"
                  >
                    Sincronizar Coleção
                  </button>
                </div>
              )
            ) : activeTab === 'favorites' ? (
              <FavoritesView
                arenaOnly={arenaOnly}
                onSuggestDeckForCard={card => {
                  setRecommendSeedCard(card);
                  setActiveTab('recommend');
                }}
              />
            ) : activeTab === 'cards' ? (
              <CardCatalogView
                arenaOnly={arenaOnly}
                initialQuery={catalogSeedQuery}
                onClearInitialQuery={() => setCatalogSeedQuery(undefined)}
                onOpenSyntaxGuide={() => setActiveTab('syntax')}
              />
            ) : activeTab === 'explore' ? (
              isLoadingMoxfield && moxfieldDecks.length === 0 ? (
                <div className="py-16 flex flex-col items-center justify-center text-zinc-400 space-y-2.5">
                  <Loader2 className="w-6 h-6 text-accent-400 animate-spin" />
                  <span className="text-xs">Buscando decks no Moxfield...</span>
                </div>
              ) : moxfieldError ? (
                <div className="p-6 bg-zinc-900/40 border border-white/[0.06] rounded-xl text-center space-y-2.5">
                  <p className="text-xs text-red-300">{moxfieldError}</p>
                  {moxfieldRetryIn !== null && (
                    <p className="text-[11px] text-zinc-400 tabular-nums">{`Nova tentativa em ${moxfieldRetryIn}s`}</p>
                  )}
                  <button
                    onClick={() => {
                      moxfieldAutoRetriesRef.current = 0;
                      fetchExplore(1, false);
                    }}
                    className="px-3 py-1.5 bg-zinc-800 hover:bg-zinc-700 text-white rounded-lg text-xs font-medium"
                  >
                    Tentar agora
                  </button>
                </div>
              ) : effectiveCriteria.craftableOnly && !collection ? (
                <div className="py-12 px-4 bg-surface border border-white/[0.06] rounded-2xl text-center space-y-3">
                  <p className="text-sm font-semibold text-zinc-200">
                    Coleção do MTGA não conectada
                  </p>
                  <p className="text-xs text-zinc-400 max-w-md mx-auto">
                    Para filtrar decks que você já pode montar agora, conecte o MtgaTutor PC Sync ou importe seu Player.log.
                  </p>
                  <div className="flex flex-wrap items-center justify-center gap-2.5 pt-1">
                    <button
                      onClick={() => setShowCollection(true)}
                      className="px-4 py-2 bg-accent-500 hover:bg-accent-400 text-zinc-950 rounded-xl text-xs font-bold transition-colors"
                    >
                      Sincronizar / Importar Coleção
                    </button>
                    <button
                      onClick={() => setFilterCriteria(prev => ({ ...prev, craftableOnly: false }))}
                      className="px-4 py-2 bg-zinc-800 hover:bg-zinc-700 text-zinc-200 rounded-xl text-xs font-semibold transition-colors"
                    >
                      Desativar filtro
                    </button>
                  </div>
                </div>
              ) : (
                <div className="space-y-4">
                  {effectiveCriteria.craftableOnly && (isScanningCraftable || craftRateLimited) && (
                    <div className="px-3 py-2 rounded-xl bg-accent-500/10 border border-accent-500/25 flex items-center justify-between gap-2 text-xs text-accent-200">
                      <div className="flex items-center gap-2">
                        {isScanningCraftable && <Loader2 className="w-3.5 h-3.5 animate-spin text-accent-400 shrink-0" />}
                        <span>
                          {craftRateLimited
                            ? `Aguardando limite temporário do Moxfield (${checkedExploreCount}/${moxfieldDecks.length} analisados)...`
                            : `Analisando craftabilidade em segundo plano (${checkedExploreCount}/${moxfieldDecks.length} analisados)...`}
                        </span>
                      </div>
                      <span className="text-[11px] font-semibold text-accent-300 shrink-0">
                        {filteredMoxfieldDecks.length} craftáveis
                      </span>
                    </div>
                  )}

                  {moxfieldStale && (
                    <div className="px-3.5 py-2 rounded-xl bg-amber-500/10 border border-amber-400/25 text-xs text-amber-200 space-y-0.5">
                      <p>{MOXFIELD_STALE_NOTICE}</p>
                      {moxfieldRetryIn !== null && (
                        <p className="text-[11px] text-amber-300/80 tabular-nums">{`Atualizando em ${moxfieldRetryIn}s`}</p>
                      )}
                    </div>
                  )}

                  {moxfieldFallbackNotice && (
                    <div className="px-3.5 py-2 rounded-xl bg-sky-500/10 border border-sky-400/25 text-xs text-sky-200 flex items-center justify-between gap-2">
                      <span>{moxfieldFallbackNotice}</span>
                      <button
                        type="button"
                        onClick={() => setMoxfieldFallbackNotice(null)}
                        className="text-sky-300 hover:text-white p-0.5"
                        title="Dispensar"
                      >
                        <X className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  )}

                  {filteredMoxfieldDecks.length > 0 ? (
                    <>
                      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3.5 pt-1">
                        {filteredMoxfieldDecks.map(deck => (
                          <MoxfieldDeckCard
                            key={deck.id}
                            deck={deck}
                            isLoading={loadingDeckId === deck.publicId}
                            craftingReport={craftReports[deck.publicId] || null}
                            onSelect={handleOpenMoxfieldDeck}
                          />
                        ))}
                      </div>

                      {hasMore && (
                        <div className="flex justify-center pt-2 pb-4">
                          <button
                            onClick={() => fetchExplore(pageNumber + 1, true)}
                            disabled={isLoadingMore}
                            className="px-5 py-2.5 bg-zinc-900 hover:bg-zinc-800 border border-white/[0.1] text-zinc-200 rounded-xl text-xs font-semibold flex items-center gap-2 transition-colors"
                          >
                            {isLoadingMore && <Loader2 className="w-3.5 h-3.5 animate-spin text-accent-400" />}
                            <span>
                              {isLoadingMore ? 'Carregando mais decks...' : 'Carregar mais decks'}
                            </span>
                          </button>
                        </div>
                      )}
                    </>
                  ) : isScanningCraftable ? (
                    <div className="py-16 flex flex-col items-center justify-center text-zinc-400 space-y-2.5">
                      <Loader2 className="w-6 h-6 text-accent-400 animate-spin" />
                      <span className="text-xs">
                        Verificando decks craftáveis com sua coleção ({checkedExploreCount}/{moxfieldDecks.length})...
                      </span>
                    </div>
                  ) : effectiveCriteria.craftableOnly ? (
                    <div className="py-12 px-4 bg-surface border border-white/[0.06] rounded-2xl text-center space-y-3">
                      <p className="text-sm font-semibold text-zinc-200">
                        Nenhum deck 100% craftável nos {checkedExploreCount} analisados
                      </p>
                      <p className="text-xs text-zinc-400 max-w-md mx-auto">
                        Com suas cartas e coringas atuais ({collection?.inventory.wcMythic ?? 0}M, {collection?.inventory.wcRare ?? 0}R, {collection?.inventory.wcUncommon ?? 0}U, {collection?.inventory.wcCommon ?? 0}C), estes decks ainda exigem mais coringas.
                      </p>
                      <div className="flex flex-wrap items-center justify-center gap-2.5 pt-1">
                        <button
                          onClick={() => setFilterCriteria(prev => ({ ...prev, craftableOnly: false }))}
                          className="px-4 py-2 bg-zinc-800 hover:bg-zinc-700 text-zinc-200 rounded-xl text-xs font-semibold transition-colors"
                        >
                          Mostrar todos os decks
                        </button>
                      </div>
                    </div>
                  ) : (
                    <div className="py-12 text-center text-xs text-zinc-500">
                      Nenhum deck encontrado com os filtros selecionados.
                    </div>
                  )}
                </div>
              )
            ) : filteredLocalDecks.length > 0 ? (
              <div
                className={
                  myDecksViewMode === 'list'
                    ? 'flex flex-col gap-2 pt-1'
                    : myDecksViewMode === 'compact'
                      ? 'grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-2.5 pt-1'
                      : 'grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3.5 pt-1'
                }
              >
                {filteredLocalDecks.map(deck => (
                  <DeckCardItem
                    key={deck.id}
                    deck={deck}
                    collection={collection}
                    variant={myDecksViewMode}
                    onOpenDeck={d => setActiveDeck(d)}
                    onExportDeck={d => setExportTarget(d)}
                    onPlaytestDeck={d => setPlaytestTarget(d)}
                  />
                ))}
              </div>
            ) : decks.length === 0 ? (
              <div className="py-14 px-4 bg-surface border border-white/[0.06] rounded-2xl text-center space-y-3">
                <p className="text-sm font-semibold text-zinc-200">
                  Você ainda não importou nem salvou nenhum deck
                </p>
                <p className="text-xs text-zinc-400 max-w-md mx-auto">
                  Explore decks do Moxfield para salvar seus favoritos ou importe uma lista do MTG Arena.
                </p>
                <div className="flex items-center justify-center gap-2.5 pt-1">
                  <button
                    onClick={() => setActiveTab('explore')}
                    className="px-4 py-2 bg-accent-400 hover:bg-accent-300 text-zinc-950 rounded-xl text-xs font-semibold transition-colors"
                  >
                    Explorar Moxfield
                  </button>
                  <button
                    onClick={() => setShowImport(true)}
                    className="px-4 py-2 bg-zinc-800 hover:bg-zinc-700 text-zinc-200 rounded-xl text-xs font-semibold transition-colors"
                  >
                    Importar Deck
                  </button>
                </div>
              </div>
            ) : (
              <div className="py-12 text-center text-xs text-zinc-500">
                Nenhum deck salvo corresponde a esses filtros.
              </div>
            )}
          </div>
        )}
        </main>
      </div>

      {/* Floating Card Hover / Long-Press Preview */}
      <CardHoverPreviewOverlay />

      {/* Modals */}
      {showCollection && (
        <CollectionModal
          collection={collection}
          onClose={() => setShowCollection(false)}
          onCollectionUpdated={col => {
            setCollection(col);
            setDecks(loadSavedDecks());
          }}
        />
      )}

      {showSetImpact && (
        <SetImpactModal
          decks={decks}
          onClose={() => setShowSetImpact(false)}
          onOpenDeck={(d) => {
            setShowSetImpact(false);
            setActiveDeck(d);
          }}
        />
      )}

      {showVault && (
        <VaultOptimizerModal
          collection={collection}
          onClose={() => setShowVault(false)}
          onOpenCollection={() => setShowCollection(true)}
        />
      )}

      {showOnboarding && (
        <OnboardingModal
          onClose={action => {
            setShowOnboarding(false);
            if (action === 'sync' || action === 'explore') {
              setActiveDeck(null);
              setActiveTab(action === 'sync' ? 'sync_offline' : 'explore');
              window.scrollTo({ top: 0 });
            }
          }}
        />
      )}

      {showLifeCounter && (
        <LifeCounterModal onClose={() => setShowLifeCounter(false)} />
      )}

      {showImport && (
        <ImportModal
          onClose={() => setShowImport(false)}
          onDeckCreated={handleDeckCreated}
        />
      )}

      {playtestTarget && (
        <PlaytestModal
          deck={playtestTarget}
          onClose={() => setPlaytestTarget(null)}
          onSelectCard={card => setInspectedCard(card)}
        />
      )}

      {exportTarget && (
        <ExportModal
          deck={exportTarget}
          onClose={() => setExportTarget(null)}
        />
      )}

      {inspectedCard && (
        <CardDetailModal
          card={inspectedCard}
          onClose={() => setInspectedCard(null)}
          onOpenCommanderHub={name => {
            setInspectedCard(null);
            setHubSeedCommander(name);
            setActiveDeck(null);
            setActiveTab('commanders_hub');
          }}
          onOpenLore={pwId => {
            setInspectedCard(null);
            setLoreSeedPlaneswalker(pwId);
            setActiveDeck(null);
            setActiveTab('lore');
          }}
        />
      )}

      {/* Toast feedback when adding/removing cards from Quick Deck Builder */}
      {builder.lastToast && (
        <div className="fixed top-16 left-1/2 -translate-x-1/2 z-[80] px-4 py-2 rounded-full bg-accent-600/95 text-white text-xs font-semibold shadow-2xl border border-accent-400/50 backdrop-blur-md pointer-events-none whitespace-nowrap">
          {builder.lastToast}
        </div>
      )}

      {/* Floating Quick Deck Builder Bar (visible while exploring outside DeckView) */}
      {/* A Forja tem barra própria no mesmo lugar: não empilhar as duas. */}
      {!activeDeck && builder.activeDeck && !builderBarDismissed && activeTab !== 'deck_forge' && (
        <div className="fixed bottom-[calc(4rem+env(safe-area-inset-bottom))] md:bottom-3 left-1/2 -translate-x-1/2 z-40 w-[calc(100%-1.5rem)] max-w-lg bg-zinc-950/95 backdrop-blur-xl border border-accent-500/40 rounded-2xl px-3.5 py-2.5 shadow-[0_12px_40px_rgba(0,0,0,0.75)] flex items-center justify-between gap-2 pb-[calc(0.625rem+env(safe-area-inset-bottom))]">
          <div className="min-w-0 flex items-center gap-2">
            <div className="w-7 h-7 rounded-lg bg-accent-500/20 border border-accent-400/40 flex items-center justify-center shrink-0">
              <Layers className="w-3.5 h-3.5 text-accent-300" />
            </div>
            <div className="min-w-0">
              <p className="text-xs font-bold text-white truncate">{builder.activeDeck.name}</p>
              <p className="text-[11px] text-zinc-400">
                {builder.activeDeck.cards.reduce((s, c) => s + c.count, 0)} cartas no deck
              </p>
            </div>
          </div>
          <div className="flex items-center gap-1.5 shrink-0">
            <button
              type="button"
              onClick={() => setActiveDeck(builder.activeDeck)}
              className="px-2.5 py-1.5 rounded-lg bg-accent-400 hover:bg-accent-300 text-zinc-950 text-[11px] font-semibold transition-colors"
            >
              Ver Deck
            </button>
            {builder.activeDeck.cards.length > 0 && (
              <button
                type="button"
                onClick={() => setExportTarget(builder.activeDeck)}
                className="px-2.5 py-1.5 rounded-lg bg-emerald-600/20 hover:bg-emerald-600/35 border border-emerald-500/40 text-emerald-300 text-[11px] font-semibold flex items-center gap-1 transition-colors"
              >
                <Copy className="w-3 h-3" />
                <span className="hidden xs:inline">MTGA</span>
              </button>
            )}
            <button
              type="button"
              onClick={() => setBuilderBarDismissed(true)}
              className="p-1 rounded-lg text-zinc-500 hover:text-zinc-200 hover:bg-white/[0.06]"
              title="Ocultar barra"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>
      )}
      <MobileTabBar
        activeTab={activeTab}
        hasActiveDeck={Boolean(activeDeck)}
        onSelectTab={(tab) => {
          if (tab === 'life_counter') {
            setShowLifeCounter(true);
            return;
          }
          setActiveDeck(null);
          setActiveTab(tab);
          window.scrollTo({ top: 0 });
        }}
        onOpenMore={() => setMobileMenuOpen(true)}
      />
    </div>
  );
}

export default App;
