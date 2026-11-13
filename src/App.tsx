import React from 'react';
import type { Deck, MTGAFormat, Card, PlayerCollection } from './types';
import { loadSavedDecks, saveDeck, deleteDeck, exportAllDecksBackup, importBackupDecks } from './services/deckStorage';
import { getPlayerCollection } from './services/collectionStorage';
import { Header } from './components/Header';
import { FormatPills } from './components/FormatPills';
import { DeckCardItem } from './components/DeckCardItem';
import { DeckView } from './components/DeckView';
import { ImportModal } from './components/ImportModal';
import { PlaytestModal } from './components/PlaytestModal';
import { ExportModal } from './components/ExportModal';
import { CardDetailModal } from './components/CardDetailModal';
import { CollectionModal } from './components/CollectionModal';
import { Plus, Layers, Flame, Database, CheckCircle2 } from 'lucide-react';

export function App() {
  const [decks, setDecks] = React.useState<Deck[]>([]);
  const [activeDeckId, setActiveDeckId] = React.useState<string | null>(null);
  const [selectedFormat, setSelectedFormat] = React.useState<MTGAFormat | 'all'>('all');
  const [searchQuery, setSearchQuery] = React.useState('');

  const [collection, setCollection] = React.useState<PlayerCollection | null>(() => getPlayerCollection());
  const [showCollection, setShowCollection] = React.useState(false);

  const [showImport, setShowImport] = React.useState(false);
  const [playtestTarget, setPlaytestTarget] = React.useState<Deck | null>(null);
  const [exportTarget, setExportTarget] = React.useState<Deck | null>(null);
  const [inspectedCard, setInspectedCard] = React.useState<Card | null>(null);

  React.useEffect(() => {
    const loaded = loadSavedDecks();
    setDecks(loaded);
  }, []);

  const activeDeck = React.useMemo(() => {
    return decks.find(d => d.id === activeDeckId) || null;
  }, [decks, activeDeckId]);

  const filteredDecks = React.useMemo(() => {
    return decks.filter(d => {
      const matchesFormat = selectedFormat === 'all' || d.format === selectedFormat;
      const matchesQuery =
        !searchQuery.trim() ||
        d.name.toLowerCase().includes(searchQuery.toLowerCase()) ||
        d.commander?.name.toLowerCase().includes(searchQuery.toLowerCase());
      return matchesFormat && matchesQuery;
    });
  }, [decks, selectedFormat, searchQuery]);

  const handleUpdateDeck = (updated: Deck) => {
    const list = saveDeck(updated);
    setDecks(list);
  };

  const handleDeleteDeck = (id: string) => {
    const list = deleteDeck(id);
    setDecks(list);
    if (activeDeckId === id) {
      setActiveDeckId(null);
    }
  };

  const handleDeckCreated = (newDeck: Deck) => {
    const list = saveDeck(newDeck);
    setDecks(list);
    setActiveDeckId(newDeck.id);
  };

  const handleExportBackup = () => {
    const jsonStr = exportAllDecksBackup();
    const blob = new Blob([jsonStr], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `mtgatutor_backup_${new Date().toISOString().split('T')[0]}.json`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const handleImportBackup = async (file: File) => {
    try {
      const text = await file.text();
      const updated = importBackupDecks(text);
      setDecks(updated);
      alert('Backup restaurado com sucesso!');
    } catch (err: any) {
      alert(`Erro ao restaurar backup: ${err?.message}`);
    }
  };

  return (
    <div className="min-h-screen bg-[#0d0f15] text-slate-100 flex flex-col font-sans selection:bg-purple-900 selection:text-white">
      <Header
        collection={collection}
        onOpenCollection={() => setShowCollection(true)}
        onOpenImport={() => setShowImport(true)}
        onExportBackup={handleExportBackup}
        onImportBackup={handleImportBackup}
        searchQuery={searchQuery}
        onSearchChange={setSearchQuery}
        deckCount={decks.length}
      />

      <main className="flex-1 max-w-7xl w-full mx-auto px-4 py-4 sm:py-6">
        {activeDeck ? (
          <DeckView
            deck={activeDeck}
            collection={collection}
            onOpenCollection={() => setShowCollection(true)}
            onBack={() => setActiveDeckId(null)}
            onUpdateDeck={handleUpdateDeck}
            onDeleteDeck={handleDeleteDeck}
          />
        ) : (
          <div className="space-y-6">
            <div className="relative overflow-hidden rounded-2xl bg-gradient-to-r from-purple-950/70 via-neutral-900 to-indigo-950/70 border border-purple-900/40 p-4 sm:p-6 shadow-xl">
              <div className="relative z-10 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
                <div className="space-y-1">
                  <div className="flex items-center gap-2">
                    <span className="px-2.5 py-0.5 rounded-full bg-purple-900/60 border border-purple-500/40 text-purple-200 text-xs font-bold uppercase tracking-wider flex items-center gap-1">
                      <Flame className="w-3.5 h-3.5 text-amber-400" />
                      Foco MTGA & Moxfield
                    </span>
                    {collection && (
                      <span className="px-2.5 py-0.5 rounded-full bg-emerald-950/80 border border-emerald-500/40 text-emerald-300 text-xs font-bold flex items-center gap-1">
                        <CheckCircle2 className="w-3.5 h-3.5 text-emerald-400" />
                        Acervo Sincronizado ({collection.totalUniqueCards.toLocaleString('pt-BR')} cartas)
                      </span>
                    )}
                  </div>
                  <h2 className="text-xl sm:text-2xl font-black text-white tracking-tight">
                    Seus Decks de Competitive Brawl, Timeless & Standard
                  </h2>
                  <p className="text-xs sm:text-sm text-neutral-300 max-w-2xl">
                    Busque cartas na Scryfall, importe listas do Moxfield, analise custos de curingas (*wildcards*) e teste mãos no simulador com o algoritmo de *Hand Smoothing* do Arena.
                  </p>
                </div>

                <div className="flex items-center gap-2 shrink-0">
                  <button
                    onClick={() => setShowCollection(true)}
                    className="px-3.5 py-2.5 bg-neutral-900 hover:bg-neutral-800 text-purple-300 border border-purple-700/60 rounded-xl text-xs font-bold flex items-center gap-1.5 transition-all active:scale-95 shadow-md"
                  >
                    <Database className="w-4 h-4 text-purple-400" />
                    <span>{collection ? 'Ver Acervo' : 'Sincronizar Log'}</span>
                  </button>

                  <button
                    onClick={() => setShowImport(true)}
                    className="px-4 py-2.5 bg-purple-600 hover:bg-purple-500 text-white rounded-xl text-xs font-bold shadow-lg shadow-purple-900/30 flex items-center gap-2 transition-all active:scale-95"
                  >
                    <Plus className="w-4 h-4" />
                    Importar do Moxfield
                  </button>
                </div>
              </div>
            </div>

            <div className="space-y-2">
              <div className="flex items-center justify-between">
                <span className="text-xs font-bold text-neutral-400 uppercase tracking-wider">
                  Filtrar por Formato
                </span>
                <span className="text-xs text-neutral-500">
                  {filteredDecks.length} {filteredDecks.length === 1 ? 'deck encontrado' : 'decks encontrados'}
                </span>
              </div>
              <FormatPills
                selectedFormat={selectedFormat}
                onSelectFormat={setSelectedFormat}
              />
            </div>

            {filteredDecks.length > 0 ? (
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
                {filteredDecks.map(deck => (
                  <DeckCardItem
                    key={deck.id}
                    deck={deck}
                    collection={collection}
                    onOpenDeck={d => setActiveDeckId(d.id)}
                    onExportDeck={d => setExportTarget(d)}
                    onPlaytestDeck={d => setPlaytestTarget(d)}
                  />
                ))}
              </div>
            ) : (
              <div className="text-center py-16 bg-neutral-900/40 border border-neutral-800 rounded-2xl p-8 space-y-4">
                <div className="w-12 h-12 rounded-2xl bg-neutral-800 flex items-center justify-center mx-auto text-neutral-400">
                  <Layers className="w-6 h-6" />
                </div>
                <div>
                  <h3 className="text-sm font-bold text-white">Nenhum deck encontrado</h3>
                  <p className="text-xs text-neutral-400 mt-1 max-w-md mx-auto">
                    {searchQuery
                      ? `Nenhum deck corresponde à busca "${searchQuery}".`
                      : 'Você ainda não possui nenhum deck salvo neste formato.'}
                  </p>
                </div>
                <button
                  onClick={() => setShowImport(true)}
                  className="px-4 py-2 bg-purple-600 hover:bg-purple-500 text-white rounded-xl text-xs font-bold inline-flex items-center gap-2 shadow-md"
                >
                  <Plus className="w-4 h-4" />
                  Importar Novo Deck
                </button>
              </div>
            )}
          </div>
        )}
      </main>

      {showCollection && (
        <CollectionModal
          collection={collection}
          onClose={() => setShowCollection(false)}
          onCollectionUpdated={col => setCollection(col)}
        />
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
        />
      )}
    </div>
  );
}

export default App;
