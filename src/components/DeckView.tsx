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
  Check,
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

      deck.cards.forEach(c => {
        if (c.section === 'commander') {
          categorized['Commander'].push(c);
          return;
        }

        const typeLine = (c.card.type_line || '').toLowerCase();
        if (typeLine.includes('planeswalker')) categorized['Planeswalker'].push(c);
        else if (typeLine.includes('creature')) categorized['Creature'].push(c);
        else if (typeLine.includes('instant')) categorized['Instant'].push(c);
        else if (typeLine.includes('sorcery')) categorized['Sorcery'].push(c);
        else if (typeLine.includes('artifact')) categorized['Artifact'].push(c);
        else if (typeLine.includes('enchantment')) categorized['Enchantment'].push(c);
        else if (typeLine.includes('battle')) categorized['Battle'].push(c);
        else if (typeLine.includes('land')) categorized['Land'].push(c);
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
      deck.cards.forEach(c => {
        const isLand = (c.card.type_line || '').toLowerCase().includes('land');
        const key = isLand ? 'Terrenos' : `Custo ${c.card.cmc >= 7 ? '7+' : c.card.cmc}`;
        if (!byCmc[key]) byCmc[key] = [];
        byCmc[key].push(c);
      });

      Object.keys(byCmc).forEach(title => {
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

      deck.cards.forEach(c => {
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
  }, [deck.cards, groupBy]);

  return (
    <div className="space-y-4">
      {/* Hero Header */}
      <div className="relative rounded-2xl overflow-hidden bg-[#15171e] border border-white/[0.07] shadow-sm">
        {bannerArt && (
          <div className="absolute inset-0 h-40 w-full overflow-hidden">
            <img
              src={bannerArt}
              alt=""
              className="w-full h-full object-cover filter brightness-[0.45] blur-[1px]"
            />
            <div className="absolute inset-0 bg-gradient-to-b from-transparent via-[#15171e]/70 to-[#15171e]" />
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
                  className="px-3 py-1.5 bg-black/60 border border-violet-500 rounded-xl text-lg font-bold text-white w-full focus:outline-hidden"
                />
                <button
                  onClick={handleSaveName}
                  className="px-3 py-1.5 bg-violet-600 text-white rounded-xl text-xs font-semibold"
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
                  className="opacity-0 group-hover:opacity-100 p-1 text-zinc-400 hover:text-white transition-opacity"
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
          </div>

          {/* Action Tabs & Buttons */}
          <div className="flex flex-wrap items-center justify-between gap-2.5 pt-2 border-t border-white/[0.06]">
            {/* View Tab Switcher */}
            <div className="flex bg-black/40 p-1 rounded-xl border border-white/[0.06] text-xs font-medium">
              <button
                onClick={() => setActiveTab('cards')}
                className={`px-3 py-1.5 rounded-lg transition-all ${
                  activeTab === 'cards'
                    ? 'bg-zinc-800 text-white shadow-xs'
                    : 'text-zinc-400 hover:text-zinc-200'
                }`}
              >
                Cartas ({totalCardCount})
              </button>
              <button
                onClick={() => setActiveTab('analysis')}
                className={`px-3 py-1.5 rounded-lg flex items-center gap-1.5 transition-all ${
                  activeTab === 'analysis'
                    ? 'bg-zinc-800 text-white shadow-xs'
                    : 'text-zinc-400 hover:text-zinc-200'
                }`}
              >
                <BarChart2 className="w-3.5 h-3.5" />
                <span>Análise</span>
              </button>
            </div>

            {/* Actions */}
            <div className="flex items-center gap-2">
              <button
                onClick={() => setShowPlaytest(true)}
                className="px-3 py-1.5 bg-zinc-800/80 hover:bg-zinc-700 text-zinc-200 rounded-xl text-xs font-medium flex items-center gap-1.5 border border-white/[0.06] transition-colors"
                title="Simulador de Mão Bo1"
              >
                <Dice6 className="w-3.5 h-3.5 text-violet-400" />
                <span>Playtest</span>
              </button>

              <button
                onClick={() => setShowExport(true)}
                className="px-3 py-1.5 bg-violet-600 hover:bg-violet-500 text-white rounded-xl text-xs font-semibold flex items-center gap-1.5 shadow-xs transition-colors"
                title="Copiar para MTGA"
              >
                <Share2 className="w-3.5 h-3.5" />
                <span>Exportar</span>
              </button>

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
            </div>
          </div>
        </div>
      </div>

      {/* Main Tab Body */}
      {activeTab === 'analysis' ? (
        <DeckAnalysis
          deck={deck}
          collection={collection}
          onOpenCollection={onOpenCollection}
        />
      ) : (
        <div className="space-y-4">
          {/* Controls Bar */}
          <div className="flex flex-wrap items-center justify-between gap-2 bg-[#15171e] border border-white/[0.06] rounded-xl p-2.5">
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
                  {mode === 'type' ? 'Por Tipo' : mode === 'cmc' ? 'Por CMC' : 'Por Raridade'}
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

              <button
                onClick={() => setShowSearch(true)}
                className="flex items-center gap-1.5 px-3 py-1.5 bg-zinc-800 hover:bg-zinc-700 text-zinc-200 border border-white/[0.08] rounded-xl text-xs font-medium transition-all active:scale-95"
              >
                <Plus className="w-3.5 h-3.5 text-violet-400" />
                <span>Adicionar Cartas</span>
              </button>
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
                          className="group flex items-center justify-between p-2 rounded-xl bg-[#15171e]/90 hover:bg-[#1a1c25] border border-white/[0.05] hover:border-white/[0.1] transition-all"
                        >
                          <div
                            className="flex items-center gap-2.5 flex-1 min-w-0 cursor-pointer"
                            onClick={() => setSelectedCard(item.card)}
                          >
                            <span className="w-5 text-center text-xs font-bold text-zinc-300 shrink-0">
                              {item.count}×
                            </span>

                            <span className="text-xs font-medium text-white group-hover:text-violet-300 transition-colors truncate">
                              {item.card.name}
                            </span>

                            {collection && !isBasic && (
                              <span
                                className={`px-1.5 py-0.5 rounded text-[10px] font-semibold shrink-0 flex items-center gap-1 ${
                                  isComplete
                                    ? 'bg-emerald-950/60 text-emerald-300 border border-emerald-500/20'
                                    : 'bg-zinc-800 text-amber-300 border border-amber-500/20'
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

                            <ManaSymbols manaCost={item.card.mana_cost} size="sm" />
                          </div>

                          <div className="flex items-center gap-1 shrink-0 ml-2">
                            <span className="text-[10px] text-zinc-500 font-mono hidden sm:inline mr-2">
                              {item.card.set} #{item.card.collector_number}
                            </span>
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
                          className="group relative flex flex-col rounded-xl overflow-hidden border border-white/[0.08] bg-zinc-950 hover:border-violet-500 transition-all cursor-pointer shadow-sm"
                          onClick={() => setSelectedCard(item.card)}
                        >
                          <div className="aspect-[5/7] relative overflow-hidden bg-zinc-900">
                            {img ? (
                              <img src={img} alt={item.card.name} className="w-full h-full object-cover" />
                            ) : (
                              <div className="p-2 text-center text-xs flex items-center justify-center h-full">
                                {item.card.name}
                              </div>
                            )}

                            <div className="absolute top-1 left-1 px-1.5 py-0.5 rounded-md bg-black/80 backdrop-blur-md text-[11px] font-bold text-white border border-white/[0.1]">
                              {item.count}×
                            </div>

                            {collection && !isBasic && (
                              <div
                                className={`absolute top-1 right-1 px-1.5 py-0.5 rounded-md text-[10px] font-semibold backdrop-blur-md border ${
                                  isComplete
                                    ? 'bg-emerald-950/90 text-emerald-300 border-emerald-500/30'
                                    : 'bg-zinc-900/90 text-amber-300 border-amber-500/30'
                                }`}
                              >
                                {isComplete ? '✓' : `Falta ${item.count - owned}`}
                              </div>
                            )}
                          </div>

                          <div className="p-2 bg-[#15171e] flex items-center justify-between text-xs">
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

      {/* Search Cards Modal */}
      {showSearch && (
        <CardSearchModal
          onClose={() => setShowSearch(false)}
          onAddCard={handleAddCard}
          onSelectCard={card => setSelectedCard(card)}
        />
      )}

      {/* Card Details Modal */}
      {selectedCard && (
        <CardDetailModal
          card={selectedCard}
          onClose={() => setSelectedCard(null)}
        />
      )}
    </div>
  );
};
