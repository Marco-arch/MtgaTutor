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
import { Plus, Layers, Database } from 'lucide-react';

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
    } catch (err: any) {
      alert(`Erro ao restaurar backup: ${err?.message}`);
    }
  };

  return (
    <div className="min-h-screen bg-[#0e1015] text-zinc-100 flex flex-col font-sans selection:bg-violet-900/50 selection:text-white">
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

      <main className="flex-1 max-w-6xl w-full mx-auto px-4 py-4 sm:py-6">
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
          <div className="space-y-4">
            {/* Collection Quick Bar */}
            {collection ? (
              <div
                onClick={() => setShowCollection(true)}
                className="flex items-center justify-between p-3 rounded-xl bg-zinc-900/60 hover:bg-zinc-900/90 border border-white/[0.06] cursor-pointer transition-colors text-xs"
              >
                <div className="flex items-center gap-2.5">
                  <span className="w-2 h-2 rounded-full bg-emerald-400" />
                  <span className="font-medium text-zinc-200">
                    {collection.accountName || 'Acervo Conectado'}
                  </span>
                  <span className="text-zinc-500">•</span>
                  <span className="text-zinc-400">
                    {collection.totalUniqueCards.toLocaleString('pt-BR')} cartas
                  </span>
                </div>

                <div className="flex items-center gap-2.5 text-zinc-400 font-medium">
                  <span className="text-amber-300">🟠 {collection.inventory.wcMythic}</span>
                  <span className="text-amber-200">🟡 {collection.inventory.wcRare}</span>
                  <span className="text-zinc-500 hidden sm:inline">• Toque para gerenciar</span>
                </div>
              </div>
            ) : (
              <div
                onClick={() => setShowCollection(true)}
                className="flex items-center justify-between p-3 rounded-xl bg-zinc-900/40 hover:bg-zinc-900/70 border border-dashed border-zinc-800 cursor-pointer transition-colors text-xs"
              >
                <div className="flex items-center gap-2 text-zinc-400">
                  <Database className="w-3.5 h-3.5 text-violet-400" />
                  <span>Sincronize seu Player.log para saber quais decks você pode craftar</span>
                </div>
                <span className="text-violet-400 font-semibold hover:underline">
                  Conectar Acervo &rarr;
                </span>
              </div>
            )}

            {/* Formats Navigation */}
            <div className="pt-1">
              <FormatPills
                selectedFormat={selectedFormat}
                onSelectFormat={setSelectedFormat}
              />
            </div>

            {/* Decks Grid */}
            {filteredDecks.length > 0 ? (
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3.5 pt-1">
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
              <div className="text-center py-16 bg-zinc-900/30 border border-white/[0.05] rounded-2xl p-8 space-y-3">
                <div className="w-10 h-10 rounded-xl bg-zinc-800/80 flex items-center justify-center mx-auto text-zinc-400">
                  <Layers className="w-5 h-5" />
                </div>
                <div>
                  <h3 className="text-sm font-semibold text-zinc-200">Nenhum deck encontrado</h3>
                  <p className="text-xs text-zinc-500 mt-0.5 max-w-sm mx-auto">
                    {searchQuery
                      ? `Nenhum deck corresponde à busca "${searchQuery}".`
                      : 'Nenhum deck cadastrado neste formato ainda.'}
                  </p>
                </div>
                <button
                  onClick={() => setShowImport(true)}
                  className="px-3.5 py-1.5 bg-violet-600 hover:bg-violet-500 text-white rounded-xl text-xs font-semibold inline-flex items-center gap-1.5 shadow-xs"
                >
                  <Plus className="w-3.5 h-3.5" />
                  Importar Deck
                </button>
              </div>
            )}
          </div>
        )}
      </main>

      {/* Modals */}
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
