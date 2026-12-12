import React from 'react';
import { Plus, Wifi, KeyRound, Menu, Languages } from 'lucide-react';
import { APP_LANG, setAppLang } from '../i18n/lang';
import type { PlayerCollection } from '../types';
import { MtgaRarityIcon } from './MtgaCurrencyIcons';
import { APP_LOCALE } from '../i18n/lang';

interface HeaderProps {
  collection: PlayerCollection | null;
  onOpenCollection: () => void;
  onOpenVault: () => void;
  onOpenImport: () => void;
  onOpenMobileMenu?: () => void;
}

export const Header: React.FC<HeaderProps> = ({
  collection,
  onOpenCollection,
  onOpenVault,
  onOpenImport,
  onOpenMobileMenu,
}) => {
  return (
    <header className="sticky top-0 z-30 bg-canvas/95 backdrop-blur-md border-b border-white/[0.08] shadow-[0_4px_20px_rgba(0,0,0,0.35)] pt-[env(safe-area-inset-top)]">
      <div className="px-2.5 sm:px-4 py-2.5 flex items-center justify-between gap-1.5 sm:gap-2">
        {/* Brand */}
        <div className="flex items-center gap-2 shrink-0">
          {onOpenMobileMenu && (
            <button
              type="button"
              onClick={onOpenMobileMenu}
              className="md:hidden p-2 rounded-xl bg-zinc-900 border border-white/[0.1] text-zinc-100 hover:text-white active:scale-95 transition-transform"
              title="Abrir menu"
            >
              <Menu className="w-5 h-5" />
            </button>
          )}
          <img
            src="/app-icon.png"
            alt="MtgaTutor"
            className="w-7 h-7 rounded-lg border border-white/[0.1] object-cover"
          />
          <h1 className="text-[15px] font-bold tracking-wide text-white">
            Mtga<span className="text-accent-400">Tutor</span>
          </h1>
        </div>

        {/* Right actions */}
        <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
          {/* Idioma */}
          <button
            type="button"
            onClick={() => setAppLang(APP_LANG === 'pt' ? 'en' : 'pt')}
            className="px-2 py-1.5 rounded-xl bg-zinc-900/80 hover:bg-zinc-800 border border-white/[0.08] text-[11px] font-bold text-zinc-300 flex items-center gap-1 transition-colors notranslate"
            translate="no"
            title={APP_LANG === 'pt' ? 'Switch to English' : 'Mudar para português'}
            aria-label={APP_LANG === 'pt' ? 'Switch to English' : 'Mudar para português'}
          >
            <Languages className="w-3.5 h-3.5 text-zinc-400 shrink-0" />
            {APP_LANG === 'pt' ? 'EN' : 'PT'}
          </button>

          {/* Vault Optimizer Button */}
          <button
            onClick={onOpenVault}
            className="px-2 py-1.5 sm:px-2.5 rounded-xl bg-zinc-900/80 hover:bg-zinc-800 border border-white/[0.08] text-[11px] sm:text-xs font-semibold text-zinc-200 flex items-center gap-1 transition-colors whitespace-nowrap"
            title="Otimizador de Vault (Cofre)"
          >
            <KeyRound className="w-3.5 h-3.5 text-accent-400 shrink-0" />
            <span className="hidden sm:inline">Vault</span>
            {collection && (
              <span className="text-[11px] font-bold text-accent-300 tabular-nums">
                {collection.inventory.vaultProgress}%
              </span>
            )}
          </button>

          {/* PC Sync Status Pill */}
          <button
            onClick={onOpenCollection}
            className={`px-2 py-1.5 sm:px-2.5 rounded-xl border text-[11px] sm:text-xs font-semibold transition-colors flex items-center gap-1.5 whitespace-nowrap ${
              collection
                ? 'bg-zinc-900/90 hover:bg-zinc-800 border-white/[0.08] text-zinc-200'
                : 'bg-zinc-900/60 hover:bg-zinc-800 border-dashed border-zinc-700 text-zinc-300'
            }`}
            title="Sincronização PC / Acervo"
          >
            <span
              className={`w-2 h-2 rounded-full shrink-0 ${
                collection ? 'bg-emerald-400' : 'bg-zinc-500'
              }`}
            />
            {collection ? (
              <div className="flex items-center gap-1.5 text-[11px] sm:text-xs tabular-nums">
                <span className="inline-flex items-center gap-0.5 text-orange-400 font-bold">
                  <MtgaRarityIcon rarity="mythic" className="w-3 h-3.5" />
                  {collection.inventory.wcMythic}
                </span>
                <span className="inline-flex items-center gap-0.5 text-accent-300 font-bold">
                  <MtgaRarityIcon rarity="rare" className="w-3 h-3.5" />
                  {collection.inventory.wcRare}
                </span>
                <span className="text-zinc-400 hidden md:inline">
                  • {collection.totalUniqueCards.toLocaleString(APP_LOCALE)}
                </span>
              </div>
            ) : (
              <span className="text-xs flex items-center gap-1">
                <Wifi className="w-3.5 h-3.5 text-zinc-400" />
                <span className="hidden xs:inline">Sync</span>
              </span>
            )}
          </button>

          {/* Import / New Deck */}
          <button
            onClick={onOpenImport}
            title="Importar Deck"
            className="flex items-center gap-1 px-2.5 py-1.5 bg-accent-400 hover:bg-accent-300 text-zinc-950 rounded-xl text-xs font-bold transition-colors shrink-0 whitespace-nowrap"
          >
            <Plus className="w-4 h-4 sm:w-3.5 sm:h-3.5" />
            <span className="hidden sm:inline">Importar</span>
          </button>
        </div>
      </div>
    </header>
  );
};
