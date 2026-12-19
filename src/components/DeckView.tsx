import React from 'react';
import type { Card, Deck, DeckCard, DeckSection, PlayerCollection } from '../types';
import { ManaSymbols, ColorIdentityDots } from './ManaSymbols';
import { MtgaRarityIcon } from './MtgaCurrencyIcons';
import { DeckAnalysis } from './DeckAnalysis';
import { DeckMatchHistoryPanel } from './DeckMatchHistoryPanel';
import { getDeckMatchStats, loadMatchHistoryStore } from '../services/matchHistoryStorage';
import { PlaytestModal } from './PlaytestModal';
import { ExportModal } from './ExportModal';
import { DeckOptimizerModal } from './DeckOptimizerModal';
import { useFullDeckCards } from '../hooks/useFullDeckCards';
import { deckTargetSize, mainCount } from '../services/deckTrimmer';
import { CardSearchModal } from './CardSearchModal';
import { CardDetailModal } from './CardDetailModal';
import { CardImage } from './CardImage';
import { FORMAT_OPTIONS } from './FormatPills';
import { getPlayerCollection, getOwnedCount } from '../services/collectionStorage';
import {
  findSimilarCardSubstitutions,
  type CardSubstitutionSuggestion,
} from '../services/cardSubstitutions';
import {
  fetchDeckEdhrecSuggestions,
  type DeckEdhrecSuggestion,
  type DeckSuggestionCategory,
} from '../services/synergyService';
import type { RecommenderFormat } from '../services/deckLegality';
import {
  ArrowLeft,
  ArrowLeftRight,
  Share2,
  BarChart2,
  Dice6,
  Plus,
  Trash2,
  Minus,
  LayoutGrid,
  Scissors,
  Sparkles,
  List,
  Edit2,
  Check,
  Loader2,
  X,
  Bookmark,
  Copy,
  Swords,
  Compass,
  Hammer,
} from 'lucide-react';
import { draftTotal, loadForgeDraft } from '../services/deckForge';

interface DeckViewProps {
  deck: Deck;
  isSaved?: boolean;
  collection?: PlayerCollection | null;
  onOpenCollection?: () => void;
  onBack: () => void;
  onUpdateDeck: (updated: Deck) => void;
  onDeleteDeck: (id: string) => void;
  onOpenCommanderHub?: (commanderName: string) => void;
  onOpenInForge?: (deck: Deck) => Promise<void> | void;
}

type GroupByMode = 'type' | 'cmc' | 'rarity';
type ViewMode = 'list' | 'grid';

export const DeckView: React.FC<DeckViewProps> = ({
  deck,
  isSaved = true,
  collection: propCollection,
  onOpenCollection,
  onBack,
  onUpdateDeck,
  onDeleteDeck,
  onOpenCommanderHub,
  onOpenInForge,
}) => {
  const [confirmForgeOpen, setConfirmForgeOpen] = React.useState(false);
  const [openingForge, setOpeningForge] = React.useState(false);
  const [activeTab, setActiveTab] = React.useState<'cards' | 'analysis' | 'suggestions' | 'matches'>('cards');
  const [matchTick, setMatchTick] = React.useState(0);
  React.useEffect(() => {
    const onMatches = () => setMatchTick((t) => t + 1);
    window.addEventListener('mtga_matches_updated', onMatches);
    return () => window.removeEventListener('mtga_matches_updated', onMatches);
  }, []);
  const deckMatchStats = React.useMemo(
    () => getDeckMatchStats(deck, loadMatchHistoryStore()),
    [deck, matchTick]
  );
  const [groupBy, setGroupBy] = React.useState<GroupByMode>('type');
  const [viewMode, setViewMode] = React.useState<ViewMode>('grid');
  const [showPlaytest, setShowPlaytest] = React.useState(false);
  const [showExport, setShowExport] = React.useState(false);
  const [optimizerMode, setOptimizerMode] = React.useState<'trim_brawl' | 'improve_deck' | null>(null);
  // Decks do Arena vêm sem texto de regras: análise e corte usam as cartas completas.
  const { deck: fullDeck, ready: fullCardsReady } = useFullDeckCards(deck);
  const [showSearch, setShowSearch] = React.useState(false);
  const [subTarget, setSubTarget] = React.useState<DeckCard | null>(null);
  const [subSuggestions, setSubSuggestions] = React.useState<CardSubstitutionSuggestion[]>([]);
  const [isLoadingSubs, setIsLoadingSubs] = React.useState(false);

  // EDHREC Suggestions tab state
  const [edhSuggestions, setEdhSuggestions] = React.useState<DeckEdhrecSuggestion[]>([]);
  const [isLoadingEdhSuggestions, setIsLoadingEdhSuggestions] = React.useState(false);
  const [edhCat, setEdhCat] = React.useState<'all' | DeckSuggestionCategory>('all');
  const [edhOwnedOnly, setEdhOwnedOnly] = React.useState(false);

  const openSubstitutions = (item: DeckCard) => {
    setSubTarget(item);
    setSubSuggestions([]);
    setIsLoadingSubs(true);
    findSimilarCardSubstitutions(item.card, deck, collection)
      .then(res => setSubSuggestions(res))
      .finally(() => setIsLoadingSubs(false));
  };

  const handleReplaceCard = (replacement: Card) => {
    if (!subTarget) return;
    const updatedCards = deck.cards.map(c =>
      c.card.id === subTarget.card.id && c.section === subTarget.section
        ? { ...c, card: replacement }
        : c
    );
    onUpdateDeck({ ...deck, cards: updatedCards, updatedAt: Date.now() });
    setSubTarget(null);
  };
  const [selectedCard, setSelectedCard] = React.useState<Card | null>(null);
  const [isEditingName, setIsEditingName] = React.useState(false);
  const [deckName, setDeckName] = React.useState(deck.name);

  const [collection, setCollection] = React.useState<PlayerCollection | null>(() => {
    return propCollection !== undefined ? propCollection : getPlayerCollection();
  });

  const missingWildcards = React.useMemo(() => {
    if (!collection) return null;
    const missing = { mythic: 0, rare: 0, uncommon: 0, common: 0 };
    for (const item of deck.cards) {
      const tl = (item.card.type_line || '').toLowerCase();
      if (tl.includes('basic')) continue;
      const owned = getOwnedCount(item.card, collection);
      const deficit = Math.max(0, item.count - owned);
      if (deficit === 0) continue;
      const rar = item.card.rarity;
      if (rar === 'mythic') missing.mythic += deficit;
      else if (rar === 'rare') missing.rare += deficit;
      else if (rar === 'uncommon') missing.uncommon += deficit;
      else missing.common += deficit;
    }
    const total = missing.mythic + missing.rare + missing.uncommon + missing.common;
    return { ...missing, total };
  }, [deck.cards, collection]);

  React.useEffect(() => {
    if (propCollection !== undefined) {
      setCollection(propCollection);
    }
  }, [propCollection]);

  React.useEffect(() => {
    const handler = (e: any) => {
      setCollection(e.detail);
    };
    window.addEventListener('mtga_collection_updated', handler);
    return () => window.removeEventListener('mtga_collection_updated', handler);
  }, []);

  React.useEffect(() => {
    if (activeTab !== 'suggestions') return;
    let cancelled = false;
    setIsLoadingEdhSuggestions(true);
    fetchDeckEdhrecSuggestions({
      deck,
      collection,
      format: (deck.format || 'brawl') as RecommenderFormat,
      arenaOnly: true,
    })
      .then((res) => {
        if (!cancelled) setEdhSuggestions(res);
      })
      .finally(() => {
        if (!cancelled) setIsLoadingEdhSuggestions(false);
      });
    return () => {
      cancelled = true;
    };
  }, [activeTab, deck, collection]);

  const formatConfig = FORMAT_OPTIONS.find(f => f.id === deck.format) || FORMAT_OPTIONS[1];

  const totalCardCount = React.useMemo(() => {
    return deck.cards.reduce((sum, c) => sum + c.count, 0);
  }, [deck.cards]);

  const commanderCard = fullDeck.commander || fullDeck.cards.find(c => c.section === 'commander')?.card;
  const heroCard = commanderCard || fullDeck.cards[0]?.card;
  const bannerArt = heroCard?.image_uris?.art_crop;

  const deckColors = React.useMemo(() => {
    const set = new Set<string>();
    deck.cards.forEach(c => {
      (c.card.color_identity || []).forEach(col => set.add(col));
    });
    return Array.from(set);
  }, [deck.cards]);

  const handleUpdateCardCount = (cardId: string, section: DeckSection, delta: number) => {
    const existingIndex = deck.cards.findIndex(c => c.card.id === cardId && c.section === section);
    if (existingIndex < 0) return;

    const current = deck.cards[existingIndex];
    const newCount = current.count + delta;

    let updatedCards: DeckCard[];
    if (newCount <= 0) {
      updatedCards = deck.cards.filter((_, i) => i !== existingIndex);
    } else {
      updatedCards = [...deck.cards];
      updatedCards[existingIndex] = { ...current, count: newCount };
    }

    onUpdateDeck({ ...deck, cards: updatedCards, updatedAt: Date.now() });
  };

  const handleAddCard = (card: Card, section: DeckSection) => {
    const existingIndex = deck.cards.findIndex(c => c.card.name === card.name && c.section === section);
    let updatedCards: DeckCard[];

    if (existingIndex >= 0) {
      updatedCards = [...deck.cards];
      updatedCards[existingIndex] = {
        ...updatedCards[existingIndex],
        count: updatedCards[existingIndex].count + 1,
      };
    } else {
      updatedCards = [...deck.cards, { count: 1, card, section }];
    }

    let updatedCommander = deck.commander;
    if (section === 'commander') {
      updatedCommander = card;
    }

    onUpdateDeck({
      ...deck,
      commander: updatedCommander,
      cards: updatedCards,
      updatedAt: Date.now(),
    });
  };

  const handleSaveName = () => {
    if (deckName.trim() && deckName !== deck.name) {
      onUpdateDeck({ ...deck, name: deckName.trim(), updatedAt: Date.now() });
    }
    setIsEditingName(false);
  };

  const groupedCards = React.useMemo(() => {
    const groups: { title: string; count: number; cards: DeckCard[] }[] = [];

    if (groupBy === 'type') {
      const order = [
        'Commander',
        'Planeswalker',
        'Creature',
        'Instant',
        'Sorcery',
        'Artifact',
        'Enchantment',
        'Battle',
        'Land',
        'Other',
      ];

      const categorized: Record<string, DeckCard[]> = {};
      order.forEach(t => (categorized[t] = []));

      fullDeck.cards.forEach(c => {
        if (c.section === 'commander') {
          categorized['Commander'].push(c);
          return;
        }

        const frontTypeLine = (c.card.type_line || '').split('//')[0].toLowerCase();
        if (frontTypeLine.includes('land')) categorized['Land'].push(c);
        else if (frontTypeLine.includes('planeswalker')) categorized['Planeswalker'].push(c);
        else if (frontTypeLine.includes('creature')) categorized['Creature'].push(c);
        else if (frontTypeLine.includes('instant')) categorized['Instant'].push(c);
        else if (frontTypeLine.includes('sorcery')) categorized['Sorcery'].push(c);
        else if (frontTypeLine.includes('artifact')) categorized['Artifact'].push(c);
        else if (frontTypeLine.includes('enchantment')) categorized['Enchantment'].push(c);
        else if (frontTypeLine.includes('battle')) categorized['Battle'].push(c);
        else categorized['Other'].push(c);
      });

      order.forEach(title => {
        const cards = categorized[title];
        if (cards && cards.length > 0) {
          cards.sort((a, b) => a.card.name.localeCompare(b.card.name));
          groups.push({
            title,
            count: cards.reduce((sum, c) => sum + c.count, 0),
            cards,
          });
        }
      });
    } else if (groupBy === 'cmc') {
      const byCmc: Record<string, DeckCard[]> = {};
      fullDeck.cards.forEach(c => {
        const isLand = (c.card.type_line || '').toLowerCase().includes('land');
        const key = isLand ? 'Terrenos' : `Custo ${c.card.cmc >= 7 ? '7+' : c.card.cmc}`;
        if (!byCmc[key]) byCmc[key] = [];
        byCmc[key].push(c);
      });

      const sortedTitles = Object.keys(byCmc).sort((a, b) => {
        if (a === 'Terrenos') return 1;
        if (b === 'Terrenos') return -1;
        const numA = a === 'Custo 7+' ? 7 : Number(a.replace('Custo ', ''));
        const numB = b === 'Custo 7+' ? 7 : Number(b.replace('Custo ', ''));
        return numA - numB;
      });

      sortedTitles.forEach(title => {
        const cards = byCmc[title];
        cards.sort((a, b) => a.card.name.localeCompare(b.card.name));
        groups.push({
          title,
          count: cards.reduce((sum, c) => sum + c.count, 0),
          cards,
        });
      });
    } else if (groupBy === 'rarity') {
      const rarities: Record<string, string> = {
        mythic: 'Míticas',
        rare: 'Raras',
        uncommon: 'Incomuns',
        common: 'Comuns',
      };
      const byRarity: Record<string, DeckCard[]> = {
        Míticas: [],
        Raras: [],
        Incomuns: [],
        Comuns: [],
      };

      fullDeck.cards.forEach(c => {
        const isBasic = (c.card.type_line || '').toLowerCase().includes('basic');
        if (isBasic) {
          if (!byRarity['Terrenos Básicos']) byRarity['Terrenos Básicos'] = [];
          byRarity['Terrenos Básicos'].push(c);
          return;
        }

        const label = rarities[c.card.rarity] || 'Comuns';
        byRarity[label].push(c);
      });

      Object.keys(byRarity).forEach(title => {
        const cards = byRarity[title];
        if (cards && cards.length > 0) {
          cards.sort((a, b) => a.card.name.localeCompare(b.card.name));
          groups.push({
            title,
            count: cards.reduce((sum, c) => sum + c.count, 0),
            cards,
          });
        }
      });
    }

    return groups;
  }, [fullDeck.cards, groupBy]);

  return (
    <div className="space-y-4">
      {/* Hero Header */}
      <div className="relative rounded-2xl overflow-hidden bg-surface border border-white/[0.07] shadow-sm">
        {heroCard && (
          <div className="absolute inset-0 h-40 w-full overflow-hidden">
            <CardImage
              card={heroCard}
              src={bannerArt}
              alt=""
              version="art_crop"
              className="w-full h-full object-cover filter brightness-[0.45] blur-[1px]"
              fallback={null}
            />
            <div className="absolute inset-0 bg-gradient-to-b from-transparent via-surface/70 to-surface" />
          </div>
        )}

        <div className="relative p-4 sm:p-5 space-y-4">
          <div className="flex items-center justify-between">
            <button
              onClick={onBack}
              className="px-2.5 py-1.5 rounded-lg bg-black/40 hover:bg-black/60 backdrop-blur-md border border-white/[0.08] text-zinc-300 hover:text-white text-xs font-medium flex items-center gap-1.5 transition-colors"
            >
              <ArrowLeft className="w-3.5 h-3.5" />
              <span>Decks</span>
            </button>

            <div className="flex items-center gap-2">
              <span className="px-2.5 py-1 rounded-md text-[11px] font-semibold bg-black/50 backdrop-blur-md border border-white/[0.1] text-zinc-200">
                {formatConfig.badge}
              </span>
              <div className="px-2 py-1 rounded-md bg-black/50 backdrop-blur-md border border-white/[0.1]">
                <ColorIdentityDots colors={deckColors} />
              </div>
            </div>
          </div>

          <div className="pt-2">
            {isEditingName ? (
              <div className="flex items-center gap-2 max-w-md">
                <input
                  type="text"
                  value={deckName}
                  onChange={e => setDeckName(e.target.value)}
                  onBlur={handleSaveName}
                  onKeyDown={e => e.key === 'Enter' && handleSaveName()}
                  autoFocus
                  className="px-3 py-1.5 bg-black/60 border border-accent-500 rounded-xl text-lg font-bold text-white w-full focus:outline-hidden"
                />
                <button
                  onClick={handleSaveName}
                  className="px-3 py-1.5 bg-accent-400 text-zinc-950 rounded-xl text-xs font-semibold"
                >
                  Salvar
                </button>
              </div>
            ) : (
              <div className="flex items-center gap-2 group">
                <h1 className="text-xl sm:text-2xl font-bold text-white tracking-tight">
                  {deck.name}
                </h1>
                <button
                  onClick={() => setIsEditingName(true)}
                  className="opacity-70 hover:opacity-100 p-1 text-zinc-400 hover:text-white transition-opacity"
                  title="Editar nome"
                >
                  <Edit2 className="w-3.5 h-3.5" />
                </button>
              </div>
            )}

            {commanderCard && (
              <p className="text-xs text-zinc-300 mt-1 flex items-center gap-1.5">
                <span className="text-zinc-500">Comandante:</span>
                <span className="font-medium text-zinc-200">{commanderCard.name}</span>
              </p>
            )}

            {missingWildcards && (
              <div className="mt-2 inline-flex flex-wrap items-center gap-2 px-2.5 py-1 rounded-lg bg-black/45 border border-white/[0.08] text-xs">
                {missingWildcards.total === 0 ? (
                  <span className="text-emerald-300 font-semibold flex items-center gap-1">
                    <Check className="w-3.5 h-3.5" />
                    100% na sua coleção
                  </span>
                ) : (
                  <>
                    <span className="text-zinc-400">Faltam para completar:</span>
                    {(['mythic', 'rare', 'uncommon', 'common'] as const).map(rar => {
                      const qty = missingWildcards[rar];
                      if (!qty) return null;
                      return (
                        <span key={rar} className="inline-flex items-center gap-1 font-semibold text-zinc-100">
                          <MtgaRarityIcon rarity={rar} className="w-3 h-3.5" />
                          {qty}
                        </span>
                      );
                    })}
                  </>
                )}
              </div>
            )}
          </div>

          {/* Action Tabs & Buttons */}
          <div className="flex flex-wrap items-center justify-between gap-2.5 pt-2 border-t border-white/[0.06]">
            {/* View Tab Switcher */}
            <div className="flex items-center gap-1 bg-black/40 p-1 rounded-xl border border-white/[0.06] text-xs font-medium max-w-full overflow-x-auto whitespace-nowrap">
              <button
                onClick={() => setActiveTab('cards')}
                className={`px-3 py-1.5 rounded-lg transition-all shrink-0 whitespace-nowrap ${
                  activeTab === 'cards'
                    ? 'bg-zinc-800 text-white shadow-xs'
                    : 'text-zinc-400 hover:text-zinc-200'
                }`}
              >
                Cartas ({totalCardCount})
              </button>
              <button
                onClick={() => setActiveTab('analysis')}
                className={`px-3 py-1.5 rounded-lg flex items-center gap-1.5 transition-all shrink-0 whitespace-nowrap ${
                  activeTab === 'analysis'
                    ? 'bg-zinc-800 text-white shadow-xs'
                    : 'text-zinc-400 hover:text-zinc-200'
                }`}
              >
                <BarChart2 className="w-3.5 h-3.5" />
                <span>Análise</span>
              </button>
              <button
                onClick={() => setActiveTab('suggestions')}
                className={`px-3 py-1.5 rounded-lg flex items-center gap-1.5 transition-all shrink-0 whitespace-nowrap ${
                  activeTab === 'suggestions'
                    ? 'bg-accent-500/20 text-accent-200 border border-accent-500/35 shadow-xs'
                    : 'text-zinc-400 hover:text-zinc-200'
                }`}
                title="Cartas com maior sinergia no EDHREC válidas para este deck no Arena"
              >
                <Sparkles className="w-3.5 h-3.5 text-accent-400" />
                <span>Sugestões (EDHREC)</span>
              </button>
              <button
                onClick={() => setActiveTab('matches')}
                className={`px-3 py-1.5 rounded-lg flex items-center gap-1.5 transition-all shrink-0 whitespace-nowrap ${
                  activeTab === 'matches'
                    ? 'bg-emerald-500/20 text-emerald-200 border border-emerald-500/35 shadow-xs'
                    : 'text-zinc-400 hover:text-zinc-200'
                }`}
                title="Histórico de partidas e Winrate deste deck"
              >
                <Swords className="w-3.5 h-3.5 text-emerald-400" />
                <span>
                  Partidas
                  {deckMatchStats.winratePct !== null
                    ? ` (${deckMatchStats.winratePct}%)`
                    : deckMatchStats.total > 0
                      ? ` (${deckMatchStats.total})`
                      : ''}
                </span>
              </button>
            </div>

            {/* Actions */}
            <div className="flex flex-wrap items-center gap-2">
              {!isSaved && (
                <button
                  onClick={() => onUpdateDeck(deck)}
                  className="px-3 py-1.5 bg-accent-500 hover:bg-accent-400 text-zinc-950 rounded-xl text-xs font-bold flex items-center gap-1.5 shadow-xs transition-colors"
                  title="Salvar em Meus Decks"
                >
                  <Bookmark className="w-3.5 h-3.5" />
                  <span>Salvar Deck</span>
                </button>
              )}

              <button
                onClick={() => {
                  const copy: Deck = {
                    ...deck,
                    id: `custom-${Date.now()}`,
                    name: `${deck.name} (Cópia)`,
                    isCustom: true,
                    createdAt: Date.now(),
                    updatedAt: Date.now(),
                  };
                  onUpdateDeck(copy);
                }}
                className="px-3 py-1.5 bg-zinc-800/80 hover:bg-zinc-700 text-zinc-200 rounded-xl text-xs font-medium flex items-center gap-1.5 border border-white/[0.06] transition-colors"
                title="Criar uma cópia editável deste deck"
              >
                <Copy className="w-3.5 h-3.5 text-emerald-400" />
                <span>Duplicar</span>
              </button>

              {deck.commander && onOpenCommanderHub && (
                <button
                  onClick={() => onOpenCommanderHub(deck.commander!.name)}
                  className="px-3 py-1.5 bg-sky-500/15 hover:bg-sky-500/25 text-sky-200 rounded-xl text-xs font-medium flex items-center gap-1.5 border border-sky-400/30 transition-colors"
                  title="Abrir dossiê EDHREC deste comandante"
                >
                  <Compass className="w-3.5 h-3.5 text-sky-400" />
                  <span>Hub EDHREC</span>
                </button>
              )}

              {onOpenInForge && (
                <button
                  onClick={() => {
                    if (draftTotal(loadForgeDraft()) > 0) {
                      setConfirmForgeOpen(true);
                    } else {
                      setOpeningForge(true);
                      Promise.resolve(onOpenInForge(fullDeck)).finally(() => setOpeningForge(false));
                    }
                  }}
                  disabled={openingForge}
                  className="px-3 py-1.5 bg-accent-400/15 hover:bg-accent-400/25 text-accent-200 rounded-xl text-xs font-semibold flex items-center gap-1.5 border border-accent-400/35 transition-colors disabled:opacity-50"
                  title="Carregar este deck no modo Forja de Deck"
                >
                  {openingForge ? (
                    <Loader2 className="w-3.5 h-3.5 animate-spin text-accent-300" />
                  ) : (
                    <Hammer className="w-3.5 h-3.5 text-accent-400" />
                  )}
                  <span>Abrir na Forja</span>
                </button>
              )}

              <button
                onClick={() => setShowPlaytest(true)}
                className="px-3 py-1.5 bg-zinc-800/80 hover:bg-zinc-700 text-zinc-200 rounded-xl text-xs font-medium flex items-center gap-1.5 border border-white/[0.06] transition-colors"
                title="Simulador de Mão Bo1"
              >
                <Dice6 className="w-3.5 h-3.5 text-accent-400" />
                <span>Playtest</span>
              </button>

              {isSaved && mainCount(deck) > deckTargetSize(deck.format) && (
                <button
                  onClick={() => setOptimizerMode('trim_brawl')}
                  className="px-3 py-1.5 bg-accent-600/20 hover:bg-accent-600/30 text-accent-300 border border-accent-500/40 rounded-xl text-xs font-semibold flex items-center gap-1.5 transition-colors"
                  title="Cortar as cartas que menos contribuem, com motivo de cada corte"
                >
                  <Scissors className="w-3.5 h-3.5" />
                  <span>Cortar p/ {deckTargetSize(deck.format)}</span>
                </button>
              )}

              {isSaved && (
                <button
                  onClick={() => setOptimizerMode('improve_deck')}
                  className="px-3 py-1.5 bg-emerald-600/20 hover:bg-emerald-600/30 text-emerald-300 border border-emerald-500/40 rounded-xl text-xs font-semibold flex items-center gap-1.5 transition-colors"
                  title="Melhorar deck com substituições de cartas"
                >
                  <Sparkles className="w-3.5 h-3.5" />
                  <span>Melhorar Deck</span>
                </button>
              )}

              <button
                onClick={() => setShowExport(true)}
                className="px-3 py-1.5 bg-accent-400 hover:bg-accent-300 text-zinc-950 rounded-xl text-xs font-semibold flex items-center gap-1.5 shadow-xs transition-colors"
                title="Copiar para MTGA"
              >
                <Share2 className="w-3.5 h-3.5" />
                <span>Exportar</span>
              </button>

              {isSaved && (
                <button
                  onClick={() => {
                    if (confirm('Tem certeza que deseja excluir este deck?')) {
                      onDeleteDeck(deck.id);
                    }
                  }}
                  className="p-2 bg-zinc-800/60 hover:bg-red-950/40 text-zinc-400 hover:text-red-400 border border-white/[0.06] hover:border-red-800/40 rounded-xl transition-colors"
                  title="Excluir deck"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                </button>
              )}
            </div>
          </div>
        </div>
      </div>

      {/* Main Tab Body */}
      {activeTab === 'matches' ? (
        <DeckMatchHistoryPanel deck={deck} />
      ) : activeTab === 'analysis' && !fullCardsReady ? (
        <div className="flex items-center justify-center gap-2 py-10 text-xs text-zinc-400">
          <Loader2 className="w-4 h-4 animate-spin" /> Carregando os dados das cartas...
        </div>
      ) : activeTab === 'analysis' ? (
        <DeckAnalysis
          deck={fullDeck}
          collection={collection}
          isSaved={isSaved}
          onOpenCollection={onOpenCollection}
          onAddCard={(c) => handleAddCard(c, 'main')}
        />
      ) : activeTab === 'suggestions' ? (
        <div className="space-y-4">
          <div className="bg-surface border border-white/[0.06] rounded-2xl p-3.5 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <h3 className="text-xs font-bold text-white flex items-center gap-1.5">
                  <Sparkles className="w-4 h-4 text-accent-400" />
                  <span>Cartas Legais para Este Deck (EDHREC + Arena)</span>
                </h3>
                <p className="text-[11px] text-zinc-400 mt-0.5">
                  Filtradas por identidade de cor, formato e disponibilidade no MTG Arena.
                </p>
              </div>
              {collection && (
                <button
                  type="button"
                  onClick={() => setEdhOwnedOnly((p) => !p)}
                  className={`px-2.5 py-1.5 rounded-xl text-xs font-semibold border transition-colors ${
                    edhOwnedOnly
                      ? 'bg-emerald-500/20 border-emerald-500/45 text-emerald-200'
                      : 'bg-zinc-900 border-white/[0.08] text-zinc-300 hover:text-white'
                  }`}
                >
                  Só que já tenho ({edhSuggestions.filter((s) => s.ownedCount > 0).length})
                </button>
              )}
            </div>

            <div className="flex flex-wrap items-center gap-1.5 text-[11px]">
              {(
                [
                  { id: 'all', label: 'Todas' },
                  { id: 'synergy', label: 'Alta Sinergia' },
                  { id: 'budget', label: 'Budget / Econômicas' },
                  { id: 'ramp', label: 'Ramp & Mana' },
                  { id: 'interaction', label: 'Interação & Compra' },
                  { id: 'creatures', label: 'Criaturas' },
                  { id: 'lands', label: 'Terrenos' },
                ] as const
              ).map((cat) => (
                <button
                  key={cat.id}
                  type="button"
                  onClick={() => setEdhCat(cat.id)}
                  className={`px-2.5 py-1 rounded-lg border font-medium transition-colors ${
                    edhCat === cat.id
                      ? 'bg-accent-600/25 border-accent-500/45 text-accent-200'
                      : 'bg-zinc-900/70 border-white/[0.06] text-zinc-400 hover:text-zinc-200'
                  }`}
                >
                  {cat.label}
                </button>
              ))}
            </div>
          </div>

          {isLoadingEdhSuggestions ? (
            <div className="py-14 flex flex-col items-center justify-center gap-2 text-xs text-zinc-400">
              <Loader2 className="w-6 h-6 animate-spin text-accent-400" />
              <span>Consultando EDHREC e validando legalidade no Arena...</span>
            </div>
          ) : (() => {
            const filtered = edhSuggestions.filter((s) => {
              if (edhCat !== 'all' && s.category !== edhCat) return false;
              if (edhOwnedOnly && s.ownedCount <= 0) return false;
              return true;
            });
            if (filtered.length === 0) {
              return (
                <div className="py-12 text-center text-xs text-zinc-400 bg-surface border border-white/[0.06] rounded-2xl">
                  Nenhuma sugestão encontrada com esses filtros para este deck.
                </div>
              );
            }
            return (
              <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 gap-3">
                {filtered.slice(0, 60).map((s) => (
                  <div
                    key={s.card.id}
                    className="group bg-zinc-900/80 border border-white/[0.08] hover:border-accent-500/45 rounded-xl overflow-hidden flex flex-col justify-between transition-colors"
                  >
                    <button
                      type="button"
                      onClick={() => setSelectedCard(s.card)}
                      className="text-left w-full"
                    >
                      <div className="relative aspect-[5/7] bg-zinc-950 overflow-hidden">
                        <CardImage
                          card={s.card}
                          alt={s.card.name}
                          version="normal"
                          loading="lazy"
                          className="w-full h-full object-cover group-hover:scale-[1.03] transition-transform"
                        />
                        {s.ownedCount > 0 && (
                          <div className="absolute top-1.5 right-1.5 px-1.5 py-0.5 rounded bg-emerald-600/90 text-white text-[11px] font-bold shadow">
                            {s.ownedCount}× posse
                          </div>
                        )}
                        <div className="absolute bottom-1.5 left-1.5 px-1.5 py-0.5 rounded bg-black/80 border border-white/15 text-[11px] font-semibold text-zinc-200">
                          {s.categoryLabel}
                        </div>
                      </div>
                      <div className="p-2 space-y-1">
                        <div className="text-xs font-semibold text-white truncate" title={s.card.name}>
                          {s.card.name}
                        </div>
                        <div className="flex flex-wrap items-center gap-1 text-[11px] text-zinc-400">
                          {s.synergyPct !== undefined && s.synergyPct > 0 && (
                            <span className="text-accent-300 font-semibold">+{s.synergyPct}% sin.</span>
                          )}
                          {s.inclusionPct !== undefined && (
                            <span>• {s.inclusionPct}% decks</span>
                          )}
                        </div>
                      </div>
                    </button>

                    <div className="px-2 pb-2">
                      <button
                        type="button"
                        onClick={() => handleAddCard(s.card, 'main')}
                        className="w-full py-1.5 rounded-lg bg-accent-600/25 hover:bg-accent-600/40 border border-accent-500/40 text-accent-100 text-[11px] font-semibold flex items-center justify-center gap-1 transition-colors"
                      >
                        <Plus className="w-3 h-3" />
                        <span>Adicionar</span>
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            );
          })()}
        </div>
      ) : (
        <div className="space-y-4">
          {/* Controls Bar */}
          <div className="flex flex-wrap items-center justify-between gap-2 bg-surface border border-white/[0.06] rounded-xl p-2.5">
            <div className="flex items-center gap-1 text-xs">
              {(['type', 'cmc', 'rarity'] as GroupByMode[]).map(mode => (
                <button
                  key={mode}
                  onClick={() => setGroupBy(mode)}
                  className={`px-2.5 py-1 rounded-lg text-xs font-medium transition-all ${
                    groupBy === mode
                      ? 'bg-zinc-800 text-white'
                      : 'text-zinc-400 hover:text-zinc-200'
                  }`}
                >
                  {mode === 'type' ? 'Por Tipo' : mode === 'cmc' ? 'Por Custo' : 'Por Raridade'}
                </button>
              ))}
            </div>

            <div className="flex items-center gap-2">
              <div className="flex items-center bg-black/40 p-0.5 rounded-lg border border-white/[0.06]">
                <button
                  onClick={() => setViewMode('list')}
                  className={`p-1.5 rounded-md ${
                    viewMode === 'list' ? 'bg-zinc-800 text-white' : 'text-zinc-500 hover:text-zinc-300'
                  }`}
                  title="Visão em Lista"
                >
                  <List className="w-3.5 h-3.5" />
                </button>
                <button
                  onClick={() => setViewMode('grid')}
                  className={`p-1.5 rounded-md ${
                    viewMode === 'grid' ? 'bg-zinc-800 text-white' : 'text-zinc-500 hover:text-zinc-300'
                  }`}
                  title="Visão em Grid Visual"
                >
                  <LayoutGrid className="w-3.5 h-3.5" />
                </button>
              </div>

              {(!isSaved || deck.isCustom) && (
                <button
                  onClick={() => setShowSearch(true)}
                  className="flex items-center gap-1.5 px-3 py-1.5 bg-zinc-800 hover:bg-zinc-700 text-zinc-200 border border-white/[0.08] rounded-xl text-xs font-medium transition-all active:scale-95"
                >
                  <Plus className="w-3.5 h-3.5 text-accent-400" />
                  <span>Adicionar Cartas</span>
                </button>
              )}
            </div>
          </div>

          {/* Groups list */}
          <div className="space-y-4">
            {groupedCards.map(group => (
              <div key={group.title} className="space-y-1.5">
                <div className="flex items-center justify-between px-1 border-b border-white/[0.05] pb-1">
                  <h3 className="text-xs font-semibold text-zinc-400 uppercase tracking-wider flex items-center gap-1.5">
                    <span>{group.title}</span>
                    <span className="text-zinc-500 font-normal">({group.count})</span>
                  </h3>
                </div>

                {viewMode === 'list' ? (
                  <div className="space-y-1">
                    {group.cards.map((item, idx) => {
                      const isBasic = item.card.type_line?.toLowerCase().includes('basic');
                      const owned = collection ? getOwnedCount(item.card, collection) : 0;
                      const isComplete = collection && !isBasic && owned >= item.count;

                      return (
                        <div
                          key={`${item.card.id}-${idx}`}
                          className="group flex items-center justify-between p-2 rounded-xl bg-surface/90 hover:bg-elevated border border-white/[0.05] hover:border-white/[0.1] transition-all"
                        >
                          <div
                            className="flex items-center gap-2.5 flex-1 min-w-0 cursor-pointer"
                            onClick={() => setSelectedCard(item.card)}
                          >
                            <span className="w-5 text-center text-xs font-bold text-zinc-300 shrink-0">
                              {item.count}×
                            </span>

                            <span className="text-xs font-medium text-white group-hover:text-accent-300 transition-colors truncate">
                              {item.card.name}
                            </span>

                            {collection && !isBasic && (
                              <span
                                className={`px-1.5 py-0.5 rounded text-[11px] font-semibold shrink-0 flex items-center gap-1 ${
                                  isComplete
                                    ? 'bg-emerald-950/60 text-emerald-300 border border-emerald-500/20'
                                    : 'bg-zinc-800 text-accent-300 border border-accent-500/20'
                                }`}
                                title={
                                  isComplete
                                    ? `Você possui ${owned} no acervo`
                                    : `Você possui ${owned}/${item.count} (Falta ${item.count - owned})`
                                }
                              >
                                {isComplete ? (
                                  <>
                                    <Check className="w-2.5 h-2.5 text-emerald-400" />
                                    <span className="hidden sm:inline">Acervo</span>
                                  </>
                                ) : (
                                  <span>Falta {item.count - owned}</span>
                                )}
                              </span>
                            )}

                            {collection && !isBasic && !isComplete && (
                              <button
                                type="button"
                                onClick={e => {
                                  e.stopPropagation();
                                  openSubstitutions(item);
                                }}
                                className="px-1.5 py-0.5 rounded bg-accent-500/15 hover:bg-accent-500/25 border border-accent-500/30 text-accent-300 text-[11px] font-medium flex items-center gap-1 shrink-0 transition-colors"
                                title="Ver sugestões de cartas parecidas"
                              >
                                <ArrowLeftRight className="w-2.5 h-2.5" />
                                <span>Trocar</span>
                              </button>
                            )}

                            <ManaSymbols manaCost={item.card.mana_cost} size="sm" />
                          </div>

                          <div className="flex items-center gap-1 shrink-0 ml-2">
                            <span className="text-[11px] text-zinc-500 font-mono hidden sm:inline mr-2">
                              {item.card.set} #{item.card.collector_number}
                            </span>
                            {(!isSaved || deck.isCustom) && (
                              <>
                                <button
                                  onClick={() => handleUpdateCardCount(item.card.id, item.section, -1)}
                                  className="p-1 rounded-md bg-zinc-800/80 hover:bg-zinc-700 text-zinc-300 transition-colors"
                                  title="Diminuir"
                                >
                                  <Minus className="w-3 h-3" />
                                </button>
                                <button
                                  onClick={() => handleUpdateCardCount(item.card.id, item.section, 1)}
                                  className="p-1 rounded-md bg-zinc-800/80 hover:bg-zinc-700 text-zinc-300 transition-colors"
                                  title="Aumentar"
                                >
                                  <Plus className="w-3 h-3" />
                                </button>
                              </>
                            )}
                          </div>
                        </div>
                      );
                    })}
                  </div>
                ) : (
                  <div className="grid grid-cols-2 sm:grid-cols-4 md:grid-cols-6 gap-2.5">
                    {group.cards.map((item, idx) => {
                      const img = item.card.image_uris?.normal || item.card.image_uris?.small;
                      const isBasic = item.card.type_line?.toLowerCase().includes('basic');
                      const owned = collection ? getOwnedCount(item.card, collection) : 0;
                      const isComplete = collection && !isBasic && owned >= item.count;

                      return (
                        <div
                          key={`${item.card.id}-${idx}`}
                          className="group relative flex flex-col rounded-xl overflow-hidden border border-white/[0.08] bg-zinc-950 hover:border-accent-500 transition-all cursor-pointer shadow-sm"
                          onClick={() => setSelectedCard(item.card)}
                        >
                          <div className="aspect-[5/7] relative overflow-hidden bg-zinc-900">
                            <CardImage
                              card={item.card}
                              src={img}
                              alt={item.card.name}
                              version="normal"
                              className="w-full h-full object-cover"
                            />

                            <div className="absolute top-1 left-1 px-1.5 py-0.5 rounded-md bg-black/80 backdrop-blur-md text-[11px] font-bold text-white border border-white/[0.1]">
                              {item.count}×
                            </div>

                            {collection && !isBasic && (
                              <div
                                className={`absolute top-1 right-1 px-1.5 py-0.5 rounded-md text-[11px] font-semibold backdrop-blur-md border ${
                                  isComplete
                                    ? 'bg-emerald-950/90 text-emerald-300 border-emerald-500/30'
                                    : 'bg-zinc-900/90 text-accent-300 border-accent-500/30'
                                }`}
                              >
                                {isComplete ? '✓' : `Falta ${item.count - owned}`}
                              </div>
                            )}

                            {collection && !isBasic && !isComplete && (
                              <button
                                type="button"
                                onClick={e => {
                                  e.stopPropagation();
                                  openSubstitutions(item);
                                }}
                                className="absolute bottom-1.5 right-1.5 px-1.5 py-0.5 rounded-md bg-accent-600/90 hover:bg-accent-400 text-zinc-950 text-[11px] font-semibold flex items-center gap-1 shadow-md transition-colors"
                                title="Substituir carta por alternativa similar"
                              >
                                <ArrowLeftRight className="w-2.5 h-2.5" />
                                <span>Trocar</span>
                              </button>
                            )}
                          </div>

                          <div className="p-2 bg-surface flex items-center justify-between text-xs">
                            <span className="font-medium text-zinc-200 truncate max-w-[70%]">
                              {item.card.name}
                            </span>
                            <ManaSymbols manaCost={item.card.mana_cost} size="sm" />
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Playtest Modal */}
      {showPlaytest && (
        <PlaytestModal
          deck={deck}
          onClose={() => setShowPlaytest(false)}
          onSelectCard={card => setSelectedCard(card)}
        />
      )}

      {/* Export Modal */}
      {showExport && (
        <ExportModal
          deck={deck}
          onClose={() => setShowExport(false)}
        />
      )}

      {/* Deck Optimizer Modal */}
      {optimizerMode && !fullCardsReady && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 backdrop-blur-xs">
          <div className="flex items-center gap-2 rounded-xl bg-surface border border-white/[0.1] px-4 py-3 text-xs text-zinc-300">
            <Loader2 className="w-4 h-4 animate-spin" /> Carregando os dados das cartas...
          </div>
        </div>
      )}
      {optimizerMode && fullCardsReady && (
        <DeckOptimizerModal
          deck={fullDeck}
          collection={collection}
          mode={optimizerMode}
          onClose={() => setOptimizerMode(null)}
          onSaveDeck={(updated) => onUpdateDeck(updated)}
        />
      )}

      {/* Search Cards Modal */}
      {showSearch && (
        <CardSearchModal
          onClose={() => setShowSearch(false)}
          onAddCard={handleAddCard}
          onSelectCard={card => setSelectedCard(card)}
        />
      )}

      {/* Card Details Modal */}
      {selectedCard && (() => {
        const navigableCards: Card[] = [
          ...(deck.commander ? [deck.commander] : []),
          ...(deck.companion ? [deck.companion] : []),
          ...groupedCards.flatMap(g => g.cards.map(c => c.card)),
        ];
        const currentIdx = navigableCards.findIndex(c => c.id === selectedCard.id && c.name === selectedCard.name);
        return (
          <CardDetailModal
            card={selectedCard}
            onClose={() => setSelectedCard(null)}
            cardIndex={currentIdx >= 0 ? currentIdx : undefined}
            totalCards={navigableCards.length}
            onPrevCard={currentIdx > 0 ? () => setSelectedCard(navigableCards[currentIdx - 1]) : undefined}
            onNextCard={currentIdx >= 0 && currentIdx < navigableCards.length - 1 ? () => setSelectedCard(navigableCards[currentIdx + 1]) : undefined}
            onFindSubstitutions={
              selectedCard.name !== deck.commander?.name
                ? (card) => {
                    setSelectedCard(null);
                    setSubTarget({ card, section: 'main', count: 1 });
                  }
                : undefined
            }
          />
        );
      })()}

      {/* Card Substitutions Modal */}
      {subTarget && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 backdrop-blur-sm p-4"
          onClick={() => setSubTarget(null)}
        >
          <div
            className="bg-surface border border-white/[0.1] rounded-2xl w-full max-w-lg max-h-[85vh] overflow-hidden flex flex-col shadow-2xl"
            onClick={e => e.stopPropagation()}
          >
            <div className="px-4 py-3 border-b border-white/[0.08] flex items-center justify-between">
              <div className="min-w-0">
                <h3 className="text-sm font-bold text-white flex items-center gap-2">
                  <ArrowLeftRight className="w-4 h-4 text-accent-400 shrink-0" />
                  <span>Substituir: {subTarget.card.name}</span>
                </h3>
                <p className="text-[11px] text-zinc-400 mt-0.5">
                  Cartas parecidas na mesma função e identidade de cor (priorizando seu acervo)
                </p>
              </div>
              <button
                type="button"
                onClick={() => setSubTarget(null)}
                className="p-1.5 text-zinc-400 hover:text-white rounded-lg hover:bg-zinc-800"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="p-4 overflow-y-auto space-y-2.5">
              {isLoadingSubs ? (
                <div className="py-10 flex flex-col items-center justify-center gap-2 text-zinc-400 text-xs">
                  <Loader2 className="w-5 h-5 animate-spin text-accent-400" />
                  <span>Analisando função da carta e buscando substitutas no Arena...</span>
                </div>
              ) : subSuggestions.length > 0 ? (
                subSuggestions.map(sug => {
                  const img = sug.card.image_uris?.small || sug.card.image_uris?.normal;
                  return (
                    <div
                      key={sug.card.id}
                      className="flex items-center justify-between gap-3 p-2.5 rounded-xl bg-zinc-900/70 border border-white/[0.07] hover:border-accent-500/40 transition-colors"
                    >
                      <div
                        className="flex items-center gap-3 min-w-0 flex-1 cursor-pointer"
                        onClick={() => setSelectedCard(sug.card)}
                      >
                        <div className="w-10 h-14 rounded overflow-hidden bg-zinc-950 shrink-0">
                          <CardImage
                            card={sug.card}
                            src={img}
                            alt={sug.card.name}
                            version="normal"
                            className="w-full h-full object-cover"
                          />
                        </div>
                        <div className="min-w-0">
                          <div className="flex items-center gap-1.5">
                            <span className="text-xs font-bold text-white truncate">
                              {sug.card.name}
                            </span>
                            <ManaSymbols manaCost={sug.card.mana_cost} size="sm" />
                          </div>
                          <span className="text-[11px] text-zinc-400 block truncate mt-0.5">
                            {sug.card.type_line}
                          </span>
                          <span
                            className={`inline-block mt-1 px-1.5 py-0.5 rounded text-[11px] font-semibold ${
                              sug.ownedCount > 0
                                ? 'bg-emerald-500/15 text-emerald-300 border border-emerald-500/30'
                                : 'bg-accent-500/15 text-accent-300 border border-accent-500/30'
                            }`}
                          >
                            {sug.reason}
                          </span>
                        </div>
                      </div>
                      <button
                        type="button"
                        onClick={() => handleReplaceCard(sug.card)}
                        className="px-3 py-1.5 bg-accent-400 hover:bg-accent-300 text-zinc-950 rounded-lg text-xs font-semibold shrink-0 transition-colors"
                      >
                        Trocar
                      </button>
                    </div>
                  );
                })
              ) : (
                <div className="py-8 text-center text-xs text-zinc-400">
                  Não encontramos substitutas automáticas para esta carta neste formato.
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      {confirmForgeOpen && onOpenInForge && (
        <div
          className="fixed inset-0 z-50 bg-black/75 backdrop-blur-sm flex items-center justify-center p-4"
          onClick={() => !openingForge && setConfirmForgeOpen(false)}
        >
          <div
            className="w-full max-w-sm bg-zinc-900 border border-white/[0.12] rounded-2xl p-4 space-y-3 shadow-2xl"
            onClick={e => e.stopPropagation()}
          >
            <h3 className="text-sm font-bold text-white flex items-center gap-2">
              <Hammer className="w-4 h-4 text-accent-400" />
              Substituir rascunho atual?
            </h3>
            <p className="text-xs text-zinc-400">
              O rascunho atual da Forja será substituído por <strong className="text-zinc-200">{deck.name}</strong>. Decks já salvos não são afetados.
            </p>
            <div className="flex justify-end gap-2 pt-1">
              <button
                type="button"
                disabled={openingForge}
                onClick={() => setConfirmForgeOpen(false)}
                className="px-3 py-1.5 rounded-xl bg-zinc-800 hover:bg-zinc-700 text-xs font-semibold text-zinc-200"
              >
                Cancelar
              </button>
              <button
                type="button"
                disabled={openingForge}
                onClick={() => {
                  setOpeningForge(true);
                  Promise.resolve(onOpenInForge(fullDeck)).finally(() => {
                    setOpeningForge(false);
                    setConfirmForgeOpen(false);
                  });
                }}
                className="px-3 py-1.5 rounded-xl bg-accent-400 hover:bg-accent-300 text-xs font-bold text-zinc-950 inline-flex items-center gap-1.5"
              >
                {openingForge && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
                Carregar na Forja
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
