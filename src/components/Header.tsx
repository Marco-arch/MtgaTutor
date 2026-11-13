import React from 'react';
import { Sparkles, Plus, Download, Upload, Search, Database } from 'lucide-react';
import type { PlayerCollection } from '../types';

interface HeaderProps {
  collection: PlayerCollection | null;
  onOpenCollection: () => void;
  onOpenImport: () => void;
  onExportBackup: () => void;
  onImportBackup: (file: File) => void;
  searchQuery: string;
  onSearchChange: (q: string) => void;
  deckCount: number;
}

export const Header: React.FC<HeaderProps> = ({
  collection,
  onOpenCollection,
  onOpenImport,
  onExportBackup,
  onImportBackup,
  searchQuery,
  onSearchChange,
  deckCount,
}) => {
  const fileInputRef = React.useRef<HTMLInputElement>(null);

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      onImportBackup(file);
    }
  };

  return (
    <header className="sticky top-0 z-30 bg-neutral-950/80 backdrop-blur-md border-b border-neutral-800">
      <div className="max-w-7xl mx-auto px-4 py-3 sm:py-4 flex flex-col sm:flex-row items-center justify-between gap-3">
        <div className="flex items-center justify-between w-full sm:w-auto">
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-xl bg-gradient-to-tr from-purple-700 via-purple-600 to-indigo-500 flex items-center justify-center shadow-lg shadow-purple-900/30 border border-purple-400/30">
              <Sparkles className="w-5 h-5 text-white" />
            </div>
            <div>
              <div className="flex items-center gap-1.5">
                <span className="text-base font-black tracking-tight text-white">
                  Mtga<span className="text-purple-400">Tutor</span>
                </span>
                <span className="px-1.5 py-0.5 rounded-sm bg-purple-950 text-purple-300 border border-purple-700 text-[10px] font-bold">
                  PRO
                </span>
              </div>
              <p className="text-[10px] text-neutral-400 font-medium">
                Decks & Análise para Magic Arena
              </p>
            </div>
          </div>

          <div className="sm:hidden flex items-center gap-2">
            <button
              onClick={onOpenCollection}
              className={`px-2.5 py-1.5 rounded-xl border text-xs font-bold flex items-center gap-1.5 transition-all active:scale-95 ${
                collection
                  ? 'bg-neutral-900 border-purple-700 text-purple-300'
                  : 'bg-neutral-900 border-amber-600/40 text-amber-300'
              }`}
              title="Meu Acervo & Curingas"
            >
              <Database className="w-3.5 h-3.5" />
              {collection ? (
                <div className="flex items-center gap-1.5 text-[11px]">
                  <span className="text-amber-400 font-black">🟠{collection.inventory.wcMythic}</span>
                  <span className="text-amber-200 font-black">🟡{collection.inventory.wcRare}</span>
                </div>
              ) : (
                <span>Log MTGA</span>
              )}
            </button>

            <button
              onClick={onOpenImport}
              className="p-2 bg-purple-600 text-white rounded-xl shadow-md active:scale-95"
              title="Novo Deck"
            >
              <Plus className="w-4 h-4" />
            </button>
          </div>
        </div>

        <div className="flex items-center gap-2.5 w-full sm:w-auto justify-end">
          <div className="relative flex-1 sm:w-64">
            <Search className="w-3.5 h-3.5 absolute left-3 top-2.5 text-neutral-500" />
            <input
              type="text"
              placeholder={`Buscar em ${deckCount} decks salvos...`}
              value={searchQuery}
              onChange={e => onSearchChange(e.target.value)}
              className="w-full pl-8 pr-3 py-1.5 bg-neutral-900 border border-neutral-800 rounded-xl text-xs text-white placeholder-neutral-500 focus:outline-hidden focus:border-purple-500 transition-colors"
            />
          </div>

          <button
            onClick={onOpenCollection}
            className={`hidden sm:flex items-center gap-2 px-3 py-1.5 rounded-xl border text-xs font-bold transition-all active:scale-95 ${
              collection
                ? 'bg-neutral-900 hover:bg-neutral-800 border-purple-700 text-purple-200 shadow-sm'
                : 'bg-neutral-900 hover:bg-neutral-800 border-amber-500/40 text-amber-300'
            }`}
            title="Meu Acervo & Curingas MTGA"
          >
            <Database className="w-3.5 h-3.5 text-purple-400" />
            {collection ? (
              <div className="flex items-center gap-2">
                <span className="text-neutral-400 font-normal">Curingas:</span>
                <span className="text-amber-400 font-black">🟠 {collection.inventory.wcMythic}</span>
                <span className="text-amber-200 font-black">🟡 {collection.inventory.wcRare}</span>
                <span className="text-sky-400 font-black">🔷 {collection.inventory.wcUncommon}</span>
              </div>
            ) : (
              <span>Sincronizar Acervo MTGA</span>
            )}
          </button>

          <button
            onClick={onExportBackup}
            className="p-2 bg-neutral-900 hover:bg-neutral-800 text-neutral-400 hover:text-neutral-200 border border-neutral-800 rounded-xl transition-colors hidden sm:flex items-center gap-1 text-xs font-semibold"
            title="Exportar backup de todos os decks (JSON)"
          >
            <Download className="w-3.5 h-3.5" />
            <span className="hidden md:inline">Backup</span>
          </button>

          <input
            type="file"
            ref={fileInputRef}
            onChange={handleFileChange}
            accept=".json"
            className="hidden"
          />

          <button
            onClick={() => fileInputRef.current?.click()}
            className="p-2 bg-neutral-900 hover:bg-neutral-800 text-neutral-400 hover:text-neutral-200 border border-neutral-800 rounded-xl transition-colors hidden sm:flex items-center gap-1 text-xs font-semibold"
            title="Restaurar backup de decks"
          >
            <Upload className="w-3.5 h-3.5" />
            <span className="hidden md:inline">Restaurar</span>
          </button>

          <button
            onClick={onOpenImport}
            className="hidden sm:flex items-center gap-1.5 px-3.5 py-1.5 bg-purple-600 hover:bg-purple-500 text-white rounded-xl text-xs font-bold shadow-md shadow-purple-900/20 transition-all active:scale-95"
          >
            <Plus className="w-4 h-4" />
            <span>Novo / Importar Deck</span>
          </button>
        </div>
      </div>
    </header>
  );
};
