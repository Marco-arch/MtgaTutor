import React from 'react';
import type { Card, Deck, DeckCard, DeckSection, PlayerCollection } from '../types';
import { ManaSymbols, ColorIdentityDots } from './ManaSymbols';
import { DeckAnalysis } from './DeckAnalysis';
import { PlaytestModal } from './PlaytestModal';
import { ExportModal } from './ExportModal';
import { CardSearchModal } from './CardSearchModal';
import { CardDetailModal } from './CardDetailModal';
import { FORMAT_OPTIONS } from './FormatPills';
import { getPlayerCollection, getOwnedCount } from '../services/collectionStorage';
import {
  ArrowLeft,
  Share2,
  BarChart2,
  Dice6,
  Plus,
  Trash2,
  Minus,
  LayoutGrid,
  List,
  Edit2,
  CheckCircle2,
  AlertTriangle,
} from 'lucide-react';

interface DeckViewProps {
  deck: Deck;
  collection?: PlayerCollection | null;
  onOpenCollection?: () => void;
  onBack: () => void;
  onUpdateDeck: (updated: Deck) => void;
  onDeleteDeck: (id: string) => void;
}

type GroupByMode = 'type' | 'cmc' | 'rarity';
type ViewMode = 'list' | 'grid';

export const DeckView: React.FC<DeckViewProps> = ({
  deck,
  collection: propCollection,
  onOpenCollection,
  onBack,
  onUpdateDeck,
  onDeleteDeck,
}) => {
  const [activeTab, setActiveTab] = React.useState<'cards' | 'analysis'>('cards');
  const [groupBy, setGroupBy] = React.useState<GroupByMode>('type');
  const [viewMode, setViewMode] = React.useState<ViewMode>('list');
  const [showPlaytest, setShowPlaytest] = React.useState(false);
  const [showExport, setShowExport] = React.useState(false);
  const [showSearch, setShowSearch] = React.useState(false);
  const [selectedCard, setSelectedCard] = React.useState<Card | null>(null);
  const [isEditingName, setIsEditingName] = React.useState(false);
  const [deckName, setDeckName] = React.useState(deck.name);

  const [collection, setCollection] = React.useState<PlayerCollection | null>(() => {
    return propCollection !== undefined ? propCollection : getPlayerCollection();
  });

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

  const formatConfig = FORMAT_OPTIONS.find(f => f.id === deck.format) || FORMAT_OPTIONS[1];

  const totalCardCount = React.useMemo(() => {
    return deck.cards.reduce((sum, c) => sum + c.count, 0);
  }, [deck.cards]);

  const commanderCard = deck.commander || deck.cards.find(c => c.section === 'commander')?.card;
  const bannerArt = commanderCard?.image_uris?.art_crop || deck.cards[0]?.card.image_uris?.art_crop;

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
    setIsEditingName(false);
    if (deckName.trim() && deckName !== deck.name) {
      onUpdateDeck({ ...deck, name: deckName.trim(), updatedAt: Date.now() });
    }
  };

  const groupedCards = React.useMemo(() => {
    const groups: { title: string; count: number; cards: DeckCard[] }[] = [];

    const commanders = deck.cards.filter(c => c.section === 'commander');
    const companions = deck.cards.filter(c => c.section === 'companion');
    const mainCards = deck.cards.filter(c => c.section === 'main');
    const sideboards = deck.cards.filter(c => c.section === 'sideboard');

    if (commanders.length > 0) {
      groups.push({
        title: 'Comandante',
        count: commanders.reduce((acc, c) => acc + c.count, 0),
        cards: commanders,
      });
    }

    if (companions.length > 0) {
      groups.push({
        title: 'Companheiro',
        count: companions.reduce((acc, c) => acc + c.count, 0),
        cards: companions,
      });
    }

    if (groupBy === 'type') {
      const typeOrder = [
        'Creature',
        'Planeswalker',
        'Instant',
        'Sorcery',
        'Artifact',
        'Enchantment',
        'Battle',
        'Land',
        'Other',
      ];
      const typeMap: Record<string, DeckCard[]> = {};

      mainCards.forEach(c => {
        const line = c.card.type_line || '';
        let matched = 'Other';
        for (const t of typeOrder) {
          if (line.includes(t)) {
            matched = t;
            break;
          }
        }
        if (!typeMap[matched]) typeMap[matched] = [];
        typeMap[matched].push(c);
      });

      const typeLabels: Record<string, string> = {
        Creature: 'Criaturas',
        Planeswalker: 'Planeswalkers',
        Instant: 'Mágicas Instantâneas',
        Sorcery: 'Feitiços',
        Artifact: 'Artefatos',
        Enchantment: 'Encantamentos',
        Battle: 'Batalhas',
        Land: 'Terrenos',
        Other: 'Outras Mágicas',
      };

      typeOrder.forEach(t => {
        if (typeMap[t] && typeMap[t].length > 0) {
          groups.push({
            title: typeLabels[t] || t,
            count: typeMap[t].reduce((acc, c) => acc + c.count, 0),
            cards: typeMap[t].sort((a, b) => a.card.cmc - b.card.cmc || a.card.name.localeCompare(b.card.name)),
          });
        }
      });
    } else if (groupBy === 'cmc') {
      const cmcMap: Record<number, DeckCard[]> = {};
      const landCards: DeckCard[] = [];

      mainCards.forEach(c => {
        if (c.card.type_line?.includes('Land')) {
          landCards.push(c);
        } else {
          const cmc = Math.floor(c.card.cmc || 0);
          if (!cmcMap[cmc]) cmcMap[cmc] = [];
          cmcMap[cmc].push(c);
        }
      });

      Object.keys(cmcMap)
        .map(Number)
        .sort((a, b) => a - b)
        .forEach(cmc => {
          groups.push({
            title: `Custo de Mana: ${cmc}`,
            count: cmcMap[cmc].reduce((acc, c) => acc + c.count, 0),
            cards: cmcMap[cmc].sort((a, b) => a.card.name.localeCompare(b.card.name)),
          });
        });

      if (landCards.length > 0) {
        groups.push({
          title: 'Terrenos',
          count: landCards.reduce((acc, c) => acc + c.count, 0),
          cards: landCards.sort((a, b) => a.card.name.localeCompare(b.card.name)),
        });
      }
    } else if (groupBy === 'rarity') {
      const rarityOrder = ['mythic', 'rare', 'uncommon', 'common'];
      const rarityLabels: Record<string, string> = {
        mythic: 'Míticas (Mythic)',
        rare: 'Raras (Rare)',
        uncommon: 'Incomuns (Uncommon)',
        common: 'Comuns & Básicos (Common)',
      };
      const rarityMap: Record<string, DeckCard[]> = {};

      mainCards.forEach(c => {
        const r = c.card.rarity || 'common';
        if (!rarityMap[r]) rarityMap[r] = [];
        rarityMap[r].push(c);
      });

      rarityOrder.forEach(r => {
        if (rarityMap[r] && rarityMap[r].length > 0) {
          groups.push({
            title: rarityLabels[r] || r,
            count: rarityMap[r].reduce((acc, c) => acc + c.count, 0),
            cards: rarityMap[r].sort((a, b) => a.card.name.localeCompare(b.card.name)),
          });
        }
      });
    }

    if (sideboards.length > 0) {
      groups.push({
        title: 'Sideboard',
        count: sideboards.reduce((acc, c) => acc + c.count, 0),
        cards: sideboards,
      });
    }

    return groups;
  }, [deck.cards, groupBy]);

  return (
    <div className="space-y-4 pb-20">
      <div className="relative rounded-2xl overflow-hidden border border-neutral-800 shadow-xl bg-neutral-900">
        {bannerArt && (
          <div className="absolute inset-0 h-44 sm:h-52 overflow-hidden pointer-events-none opacity-25">
            <img src={bannerArt} alt="" className="w-full h-full object-cover filter blur-xs scale-105" />
            <div className="absolute inset-0 bg-gradient-to-t from-neutral-900 via-neutral-900/80 to-transparent" />
          </div>
        )}

        <div className="relative p-4 sm:p-6 space-y-4">
          <div className="flex items-center justify-between">
            <button
              onClick={onBack}
              className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-neutral-950/70 hover:bg-neutral-850 text-neutral-300 text-xs font-semibold border border-neutral-800 transition-colors"
            >
              <ArrowLeft className="w-4 h-4" />
              <span>Voltar aos Decks</span>
            </button>

            <div className="flex items-center gap-2">
              <span className={`px-2.5 py-1 rounded-full text-[11px] font-bold border tracking-wider uppercase ${formatConfig.color}`}>
                {formatConfig.label}
              </span>
              <ColorIdentityDots colors={deckColors} />
            </div>
          </div>

          <div>
            {isEditingName ? (
              <div className="flex items-center gap-2 max-w-md">
                <input
                  type="text"
                  value={deckName}
                  onChange={e => setDeckName(e.target.value)}
                  onBlur={handleSaveName}
                  onKeyDown={e => e.key === 'Enter' && handleSaveName()}
                  autoFocus
                  className="px-3 py-1 bg-neutral-950 border border-purple-500 rounded-lg text-lg font-bold text-white focus:outline-hidden"
                />
                <button
                  onClick={handleSaveName}
                  className="px-3 py-1 bg-purple-600 text-white rounded-lg text-xs font-semibold"
                >
                  Salvar
                </button>
              </div>
            ) : (
              <div className="flex items-center gap-2">
                <h1 className="text-xl sm:text-2xl font-black text-white tracking-tight">
                  {deck.name}
                </h1>
                <button
                  onClick={() => setIsEditingName(true)}
                  className="p-1 text-neutral-400 hover:text-white transition-colors"
                  title="Editar Nome"
                >
                  <Edit2 className="w-4 h-4" />
                </button>
              </div>
            )}

            <div className="flex flex-wrap items-center gap-3 text-xs text-neutral-400 mt-1">
              <span><strong>{totalCardCount}</strong> cartas no total</span>
              <span>•</span>
              {commanderCard && (
                <>
                  <span>Comandante: <strong className="text-purple-300">{commanderCard.name}</strong></span>
                  <span>•</span>
                </>
              )}
              <span className="text-neutral-500">
                Atualizado: {new Date(deck.updatedAt).toLocaleDateString('pt-BR')}
              </span>
            </div>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-neutral-800/80">
            <div className="flex items-center gap-2">
              <button
                onClick={() => setActiveTab('cards')}
                className={`px-3.5 py-1.5 rounded-xl text-xs font-bold transition-all ${
                  activeTab === 'cards'
                    ? 'bg-purple-600 text-white shadow-sm'
                    : 'bg-neutral-800/80 text-neutral-400 hover:text-white'
                }`}
              >
                Cartas do Deck
              </button>
              <button
                onClick={() => setActiveTab('analysis')}
                className={`px-3.5 py-1.5 rounded-xl text-xs font-bold flex items-center gap-1.5 transition-all ${
                  activeTab === 'analysis'
                    ? 'bg-purple-600 text-white shadow-sm'
                    : 'bg-neutral-800/80 text-neutral-400 hover:text-white'
                }`}
              >
                <BarChart2 className="w-3.5 h-3.5" />
                Análise Detalhada
              </button>
            </div>

            <div className="flex items-center gap-1.5">
              <button
                onClick={() => setShowPlaytest(true)}
                className="px-3 py-1.5 bg-neutral-800 hover:bg-neutral-700 text-neutral-200 rounded-xl text-xs font-semibold flex items-center gap-1.5 border border-neutral-700 transition-colors"
                title="Simulador de Mão Inicial Bo1"
              >
                <Dice6 className="w-3.5 h-3.5 text-purple-400" />
                Playtest MTGA
              </button>
              <button
                onClick={() => setShowExport(true)}
                className="px-3 py-1.5 bg-purple-600/90 hover:bg-purple-500 text-white rounded-xl text-xs font-semibold flex items-center gap-1.5 shadow-xs transition-colors"
                title="Exportar para Arena"
              >
                <Share2 className="w-3.5 h-3.5" />
                Exportar
              </button>
              <button
                onClick={() => {
                  if (confirm('Tem certeza que deseja excluir este deck?')) {
                    onDeleteDeck(deck.id);
                  }
                }}
                className="p-2 bg-neutral-900 hover:bg-red-950/60 text-red-400 border border-neutral-800 hover:border-red-800 rounded-xl transition-colors"
                title="Excluir deck"
              >
                <Trash2 className="w-3.5 h-3.5" />
              </button>
            </div>
          </div>
        </div>
      </div>

      {activeTab === 'analysis' ? (
        <DeckAnalysis
          deck={deck}
          collection={collection}
          onOpenCollection={onOpenCollection}
        />
      ) : (
        <div className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2 bg-neutral-900 border border-neutral-800 rounded-2xl p-3">
            <div className="flex items-center gap-1.5 text-xs">
              <span className="text-neutral-500 font-semibold hidden sm:inline">Agrupar:</span>
              {(['type', 'cmc', 'rarity'] as GroupByMode[]).map(mode => (
                <button
                  key={mode}
                  onClick={() => setGroupBy(mode)}
                  className={`px-2.5 py-1 rounded-lg font-semibold transition-all ${
                    groupBy === mode
                      ? 'bg-purple-950/80 text-purple-300 border border-purple-700/60'
                      : 'text-neutral-400 hover:text-neutral-200'
                  }`}
                >
                  {mode === 'type' ? 'Tipo' : mode === 'cmc' ? 'Custo de Mana' : 'Raridade (MTGA)'}
                </button>
              ))}
            </div>

            <div className="flex items-center gap-2">
              <div className="flex items-center bg-neutral-950 p-0.5 rounded-lg border border-neutral-800">
                <button
                  onClick={() => setViewMode('list')}
                  className={`p-1.5 rounded-md ${viewMode === 'list' ? 'bg-neutral-800 text-white' : 'text-neutral-500 hover:text-neutral-300'}`}
                  title="Visão em Lista"
                >
                  <List className="w-4 h-4" />
                </button>
                <button
                  onClick={() => setViewMode('grid')}
                  className={`p-1.5 rounded-md ${viewMode === 'grid' ? 'bg-neutral-800 text-white' : 'text-neutral-500 hover:text-neutral-300'}`}
                  title="Visão em Grid Visual"
                >
                  <LayoutGrid className="w-4 h-4" />
                </button>
              </div>

              <button
                onClick={() => setShowSearch(true)}
                className="flex items-center gap-1.5 px-3 py-1.5 bg-purple-600 hover:bg-purple-500 text-white rounded-xl text-xs font-semibold shadow-xs transition-all active:scale-95"
              >
                <Plus className="w-4 h-4" />
                Adicionar Cartas
              </button>
            </div>
          </div>

          <div className="space-y-6">
            {groupedCards.map(group => (
              <div key={group.title} className="space-y-2">
                <div className="flex items-center justify-between border-b border-neutral-800 pb-1.5">
                  <h3 className="text-xs font-bold text-neutral-300 uppercase tracking-wider flex items-center gap-1.5">
                    <span>{group.title}</span>
                    <span className="text-purple-400 font-semibold">({group.count})</span>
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
                          className="group flex items-center justify-between p-2 rounded-xl bg-neutral-900/60 hover:bg-neutral-850 border border-neutral-800/80 hover:border-neutral-700 transition-all"
                        >
                          <div
                            className="flex items-center gap-2.5 flex-1 min-w-0 cursor-pointer"
                            onClick={() => setSelectedCard(item.card)}
                          >
                            <span className="w-6 text-center text-xs font-bold text-purple-300 shrink-0">
                              {item.count}×
                            </span>

                            <span className="text-xs font-bold text-white group-hover:text-purple-300 transition-colors truncate">
                              {item.card.name}
                            </span>

                            {collection && !isBasic && (
                              <span
                                className={`px-1.5 py-0.5 rounded text-[10px] font-bold shrink-0 flex items-center gap-0.5 ${
                                  isComplete
                                    ? 'bg-emerald-950/70 text-emerald-300 border border-emerald-700/50'
                                    : 'bg-amber-950/70 text-amber-300 border border-amber-700/50'
                                }`}
                                title={
                                  isComplete
                                    ? `Você possui ${owned} no acervo do Arena`
                                    : `Você possui ${owned}/${item.count} (Falta ${item.count - owned})`
                                }
                              >
                                {isComplete ? (
                                  <>
                                    <CheckCircle2 className="w-2.5 h-2.5 text-emerald-400" />
                                    <span className="hidden sm:inline">Acervo</span>
                                  </>
                                ) : (
                                  <>
                                    <AlertTriangle className="w-2.5 h-2.5 text-amber-400" />
                                    <span>Falta {item.count - owned}</span>
                                  </>
                                )}
                              </span>
                            )}

                            <ManaSymbols manaCost={item.card.mana_cost} size="sm" />
                          </div>

                          <div className="flex items-center gap-1 shrink-0 ml-2">
                            <span className="text-[10px] text-neutral-500 font-mono hidden sm:inline mr-2">
                              {item.card.set} #{item.card.collector_number}
                            </span>
                            <button
                              onClick={() => handleUpdateCardCount(item.card.id, item.section, -1)}
                              className="p-1 rounded-md bg-neutral-800 hover:bg-neutral-700 text-neutral-300 hover:text-red-300 transition-colors"
                              title="Diminuir"
                            >
                              <Minus className="w-3 h-3" />
                            </button>
                            <button
                              onClick={() => handleUpdateCardCount(item.card.id, item.section, 1)}
                              className="p-1 rounded-md bg-neutral-800 hover:bg-neutral-700 text-neutral-300 hover:text-emerald-300 transition-colors"
                              title="Aumentar"
                            >
                              <Plus className="w-3 h-3" />
                            </button>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                ) : (
                  <div className="grid grid-cols-2 sm:grid-cols-4 md:grid-cols-6 gap-3">
                    {group.cards.map((item, idx) => {
                      const img = item.card.image_uris?.normal || item.card.image_uris?.small;
                      const isBasic = item.card.type_line?.toLowerCase().includes('basic');
                      const owned = collection ? getOwnedCount(item.card, collection) : 0;
                      const isComplete = collection && !isBasic && owned >= item.count;

                      return (
                        <div
                          key={`${item.card.id}-${idx}`}
                          className="group relative flex flex-col rounded-xl overflow-hidden border border-neutral-800 bg-neutral-950 hover:border-purple-500 transition-all cursor-pointer shadow-md"
                          onClick={() => setSelectedCard(item.card)}
                        >
                          <div className="aspect-[5/7] relative overflow-hidden bg-neutral-900">
                            {img ? (
                              <img src={img} alt={item.card.name} className="w-full h-full object-cover" />
                            ) : (
                              <div className="p-2 text-center text-xs flex items-center justify-center h-full">
                                {item.card.name}
                              </div>
                            )}

                            <div className="absolute top-1.5 left-1.5 px-2 py-0.5 rounded-md bg-black/80 backdrop-blur-xs text-xs font-black text-white border border-neutral-700">
                              {item.count}×
                            </div>

                            {collection && !isBasic && (
                              <div
                                className={`absolute top-1.5 right-1.5 px-1.5 py-0.5 rounded-md text-[10px] font-black backdrop-blur-xs border shadow-sm ${
                                  isComplete
                                    ? 'bg-emerald-950/90 text-emerald-300 border-emerald-600/70'
                                    : 'bg-amber-950/90 text-amber-300 border-amber-600/70'
                                }`}
                              >
                                {isComplete ? '✓' : `Falta ${item.count - owned}`}
                              </div>
                            )}
                          </div>

                          <div className="p-2 bg-neutral-900 flex items-center justify-between text-xs">
                            <span className="font-bold text-white truncate max-w-[70%]">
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

      {showPlaytest && (
        <PlaytestModal
          deck={deck}
          onClose={() => setShowPlaytest(false)}
          onSelectCard={card => setSelectedCard(card)}
        />
      )}

      {showExport && (
        <ExportModal
          deck={deck}
          onClose={() => setShowExport(false)}
        />
      )}

      {showSearch && (
        <CardSearchModal
          onClose={() => setShowSearch(false)}
          onAddCard={(card, section) => handleAddCard(card, section)}
          onSelectCard={card => setSelectedCard(card)}
        />
      )}

      {selectedCard && (
        <CardDetailModal
          card={selectedCard}
          countInDeck={deck.cards.find(c => c.card.id === selectedCard.id)?.count || 0}
          onClose={() => setSelectedCard(null)}
          onAddCard={card => handleAddCard(card, 'main')}
          onRemoveCard={card => handleUpdateCardCount(card.id, 'main', -1)}
        />
      )}
    </div>
  );
};
