import React from 'react';
import { Globe, Folder, Library, BookOpen, Menu } from 'lucide-react';
import type { AppTabId } from './SidebarNav';

interface MobileTabBarProps {
  activeTab: AppTabId;
  hasActiveDeck: boolean;
  onSelectTab: (tab: AppTabId) => void;
  onOpenMore: () => void;
}

const TABS: { id: AppTabId; label: string; Icon: React.FC<{ className?: string }> }[] = [
  { id: 'explore', label: 'Explorar', Icon: Globe },
  { id: 'my_decks', label: 'Decks', Icon: Folder },
  { id: 'collection', label: 'Coleção', Icon: Library },
  { id: 'lore', label: 'Lore', Icon: BookOpen },
];

/**
 * Barra de abas inferior (só mobile): as 4 áreas mais usadas ficam a um toque;
 * "Mais" abre o menu lateral completo com as demais ferramentas.
 */
export const MobileTabBar: React.FC<MobileTabBarProps> = ({ activeTab, hasActiveDeck, onSelectTab, onOpenMore }) => {
  const isPrimary = TABS.some((t) => t.id === activeTab);

  return (
    <nav
      aria-label="Navegação principal"
      className="md:hidden fixed bottom-0 inset-x-0 z-30 bg-canvas/95 backdrop-blur-md border-t border-white/[0.08] pb-[env(safe-area-inset-bottom)]"
    >
      <div className="grid grid-cols-5">
        {TABS.map(({ id, label, Icon }) => {
          const active = activeTab === id || (id === 'my_decks' && hasActiveDeck);
          return (
            <button
              key={id}
              type="button"
              onClick={() => onSelectTab(id)}
              aria-current={active ? 'page' : undefined}
              className={`relative flex flex-col items-center justify-center gap-1 h-14 text-[11px] font-semibold transition-colors ${
                active ? 'text-accent-300' : 'text-zinc-400 active:text-zinc-100'
              }`}
            >
              {active && <span className="absolute top-0 h-0.5 w-8 rounded-b-full bg-accent-400" />}
              <Icon className="w-5 h-5" />
              {label}
            </button>
          );
        })}
        <button
          type="button"
          onClick={onOpenMore}
          className={`relative flex flex-col items-center justify-center gap-1 h-14 text-[11px] font-semibold transition-colors ${
            !isPrimary && !hasActiveDeck ? 'text-accent-300' : 'text-zinc-400 active:text-zinc-100'
          }`}
        >
          {!isPrimary && !hasActiveDeck && <span className="absolute top-0 h-0.5 w-8 rounded-b-full bg-accent-400" />}
          <Menu className="w-5 h-5" />
          Mais
        </button>
      </div>
    </nav>
  );
};
