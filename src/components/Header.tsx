import React from 'react';
import { Plus, Download, Upload, Search, Database } from 'lucide-react';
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
  const [isSearchOpen, setIsSearchOpen] = React.useState(false);

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      onImportBackup(file);
    }
  };

  return (
    <header className="sticky top-0 z-30 bg-[#101218]/90 backdrop-blur-md border-b border-white/[0.06]">
      <div className="max-w-6xl mx-auto px-4 py-3 flex items-center justify-between gap-3">
        {/* Brand */}
        <div className="flex items-center gap-2.5 shrink-0">
          <div className="w-8 h-8 rounded-xl bg-gradient-to-br from-indigo-500 to-violet-700 flex items-center justify-center shadow-xs">
            <span className="text-white text-xs font-black tracking-tight font-serif">M</span>
          </div>
          <div>
            <h1 className="text-sm font-bold tracking-tight text-white flex items-center gap-1">
              Mtga<span className="text-violet-400">Tutor</span>
            </h1>
          </div>
        </div>

        {/* Center / Search Bar */}
        <div className="hidden sm:flex relative flex-1 max-w-sm mx-4">
          <Search className="w-3.5 h-3.5 absolute left-3 top-2.5 text-zinc-500" />
          <input
            type="text"
            placeholder={`Buscar em ${deckCount} decks...`}
            value={searchQuery}
            onChange={e => onSearchChange(e.target.value)}
            className="w-full pl-8 pr-3 py-1.5 bg-zinc-900/90 border border-white/[0.08] rounded-xl text-xs text-zinc-100 placeholder-zinc-500 focus:outline-hidden focus:border-violet-500 focus:bg-zinc-900 transition-colors"
          />
        </div>

        {/* Right actions */}
        <div className="flex items-center gap-2">
          {/* Mobile Search Toggle */}
          <button
            onClick={() => setIsSearchOpen(!isSearchOpen)}
            className="sm:hidden p-2 text-zinc-400 hover:text-zinc-200 rounded-lg hover:bg-zinc-800/60"
            title="Buscar"
          >
            <Search className="w-4 h-4" />
          </button>

          {/* Collection Pill */}
          <button
            onClick={onOpenCollection}
            className={`px-3 py-1.5 rounded-xl border text-xs font-medium transition-all active:scale-95 flex items-center gap-2 ${
              collection
                ? 'bg-zinc-900/90 hover:bg-zinc-800/90 border-white/[0.1] text-zinc-200'
                : 'bg-zinc-900/60 hover:bg-zinc-800 border-dashed border-zinc-700 text-zinc-400 hover:text-zinc-200'
            }`}
            title="Meu Acervo & Curingas"
          >
            <Database className="w-3.5 h-3.5 text-violet-400 shrink-0" />
            {collection ? (
              <div className="flex items-center gap-2 text-xs">
                <span className="flex items-center gap-1 font-semibold text-amber-300">
                  <span className="w-2 h-2 rounded-full bg-amber-400 inline-block" />
                  {collection.inventory.wcMythic}
                </span>
                <span className="flex items-center gap-1 font-semibold text-amber-200">
                  <span className="w-2 h-2 rounded-full bg-amber-300 inline-block" />
                  {collection.inventory.wcRare}
                </span>
              </div>
            ) : (
              <span className="text-[11px]">Sincronizar Log</span>
            )}
          </button>

          {/* Desktop Backup tools */}
          <button
            onClick={onExportBackup}
            className="p-2 bg-zinc-900 hover:bg-zinc-800 text-zinc-400 hover:text-zinc-200 border border-white/[0.06] rounded-xl transition-colors hidden md:flex items-center"
            title="Exportar backup dos decks (JSON)"
          >
            <Download className="w-3.5 h-3.5" />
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
            className="p-2 bg-zinc-900 hover:bg-zinc-800 text-zinc-400 hover:text-zinc-200 border border-white/[0.06] rounded-xl transition-colors hidden md:flex items-center"
            title="Restaurar backup"
          >
            <Upload className="w-3.5 h-3.5" />
          </button>

          {/* New Deck / Import CTA */}
          <button
            onClick={onOpenImport}
            className="flex items-center gap-1.5 px-3.5 py-1.5 bg-violet-600 hover:bg-violet-500 text-white rounded-xl text-xs font-semibold shadow-xs transition-all active:scale-95 shrink-0"
          >
            <Plus className="w-4 h-4" />
            <span className="hidden sm:inline">Importar Deck</span>
            <span className="sm:hidden">Novo</span>
          </button>
        </div>
      </div>

      {/* Mobile search expanded */}
      {isSearchOpen && (
        <div className="sm:hidden px-4 pb-3 pt-1 border-t border-white/[0.04]">
          <div className="relative w-full">
            <Search className="w-3.5 h-3.5 absolute left-3 top-2.5 text-zinc-500" />
            <input
              type="text"
              autoFocus
              placeholder={`Buscar em ${deckCount} decks...`}
              value={searchQuery}
              onChange={e => onSearchChange(e.target.value)}
              className="w-full pl-8 pr-3 py-1.5 bg-zinc-900 border border-white/[0.08] rounded-xl text-xs text-white placeholder-zinc-500 focus:outline-hidden"
            />
          </div>
        </div>
      )}
    </header>
  );
};
