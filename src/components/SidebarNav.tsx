import React from 'react';
import { useModalScrollLock } from '../hooks/useModalScrollLock';
import {
  Globe,
  Folder,
  Layers,
  Heart,
  HeartPulse,
  Crown,
  BookOpen,
  Library,
  PanelLeftClose,
  PanelLeftOpen,
  X,
  Cloud,
  TrendingUp,
  BarChart3,
  Compass,
  GraduationCap,
  Hammer,
  SlidersHorizontal,
} from 'lucide-react';
import { EDIT_TABBAR_EVENT } from './MobileTabBar';

export type AppTabId =
  | 'explore'
  | 'my_decks'
  | 'cards'
  | 'favorites'
  | 'collection'
  | 'recommend'
  | 'deck_guides'
  | 'commanders_hub'
  | 'deck_forge'
  | 'lore'
  | 'wildcard_planner'
  | 'account_dashboard'
  | 'life_counter'
  | 'syntax'
  | 'sync_offline'
  | 'tour';

interface SidebarNavProps {
  activeTab: AppTabId;
  onSelectTab: (tab: AppTabId) => void;
  decksCount: number;
  collectionCount?: number;
  arenaOnly: boolean;
  onToggleArenaOnly: () => void;
  collapsed: boolean;
  onToggleCollapse: () => void;
  mobileOpen: boolean;
  onCloseMobile: () => void;
}

export const SidebarNav: React.FC<SidebarNavProps> = ({
  activeTab,
  onSelectTab,
  decksCount,
  collectionCount,
  arenaOnly,
  onToggleArenaOnly,
  collapsed,
  onToggleCollapse,
  mobileOpen,
  onCloseMobile,
}) => {
  useModalScrollLock(mobileOpen);
  const navGroups: {
    groupLabel: string;
    items: {
      id: AppTabId;
      label: string;
      badge?: string | number;
      Icon: React.FC<{ className?: string }>;
      accent: string;
      activeBg: string;
      indicator: string;
    }[];
  }[] = [
    {
      groupLabel: 'Descobrir & Meta',
      items: [
        {
          id: 'explore',
          label: 'Explorar Moxfield',
          Icon: Globe,
          accent: 'text-zinc-400',
          activeBg: 'bg-accent-400/10 border-accent-400/30 text-accent-50',
          indicator: 'bg-accent-400',
        },
        {
          id: 'commanders_hub',
          label: 'Comandantes (EDHREC)',
          Icon: Compass,
          accent: 'text-zinc-400',
          activeBg: 'bg-accent-400/10 border-accent-400/30 text-accent-50',
          indicator: 'bg-accent-400',
        },
        {
          id: 'recommend',
          label: 'Recomendar Decks',
          Icon: Crown,
          accent: 'text-zinc-400',
          activeBg: 'bg-accent-400/10 border-accent-400/30 text-accent-50',
          indicator: 'bg-accent-400',
        },
        {
          id: 'deck_guides',
          label: 'Guias de Decks',
          Icon: GraduationCap,
          accent: 'text-zinc-400',
          activeBg: 'bg-accent-400/10 border-accent-400/30 text-accent-50',
          indicator: 'bg-accent-400',
        },
        {
          id: 'cards',
          label: 'Cartas',
          Icon: Layers,
          accent: 'text-zinc-400',
          activeBg: 'bg-accent-400/10 border-accent-400/30 text-accent-50',
          indicator: 'bg-accent-400',
        },
      ],
    },
    {
      groupLabel: 'Minha Biblioteca',
      items: [
        {
          id: 'my_decks',
          label: 'Meus Decks',
          badge: decksCount,
          Icon: Folder,
          accent: 'text-zinc-400',
          activeBg: 'bg-accent-400/10 border-accent-400/30 text-accent-50',
          indicator: 'bg-accent-400',
        },
        {
          id: 'deck_forge',
          label: 'Forja de Deck',
          Icon: Hammer,
          accent: 'text-zinc-400',
          activeBg: 'bg-accent-400/10 border-accent-400/30 text-accent-50',
          indicator: 'bg-accent-400',
        },
        {
          id: 'collection',
          label: 'Minha Coleção',
          badge: collectionCount,
          Icon: Library,
          accent: 'text-zinc-400',
          activeBg: 'bg-accent-400/10 border-accent-400/30 text-accent-50',
          indicator: 'bg-accent-400',
        },
        {
          id: 'favorites',
          label: 'Cartas Favoritas',
          Icon: Heart,
          accent: 'text-zinc-400',
          activeBg: 'bg-accent-400/10 border-accent-400/30 text-accent-50',
          indicator: 'bg-accent-400',
        },
      ],
    },
    {
      groupLabel: 'Universo & Estratégia',
      items: [
        {
          id: 'lore',
          label: 'Lore & Planeswalkers',
          Icon: BookOpen,
          accent: 'text-zinc-400',
          activeBg: 'bg-accent-400/10 border-accent-400/30 text-accent-50',
          indicator: 'bg-accent-400',
        },
        {
          id: 'wildcard_planner',
          label: 'Planejador Curingas',
          Icon: TrendingUp,
          accent: 'text-zinc-400',
          activeBg: 'bg-accent-400/10 border-accent-400/30 text-accent-50',
          indicator: 'bg-accent-400',
        },
        {
          id: 'account_dashboard',
          label: 'Painel da Conta',
          Icon: BarChart3,
          accent: 'text-zinc-400',
          activeBg: 'bg-accent-400/10 border-accent-400/30 text-accent-50',
          indicator: 'bg-accent-400',
        },
      ],
    },
    {
      groupLabel: 'Ferramentas',
      items: [
        {
          id: 'life_counter',
          label: 'Contador de Vida',
          Icon: HeartPulse,
          accent: 'text-zinc-400',
          activeBg: 'bg-accent-400/10 border-accent-400/30 text-accent-50',
          indicator: 'bg-accent-400',
        },
        {
          id: 'syntax',
          label: 'Guia de Pesquisa',
          Icon: BookOpen,
          accent: 'text-zinc-400',
          activeBg: 'bg-accent-400/10 border-accent-400/30 text-accent-50',
          indicator: 'bg-accent-400',
        },
        {
          id: 'sync_offline',
          label: 'Sync & Offline',
          Icon: Cloud,
          accent: 'text-zinc-400',
          activeBg: 'bg-accent-400/10 border-accent-400/30 text-accent-50',
          indicator: 'bg-accent-400',
        },
        {
          id: 'tour',
          label: 'Tour do app',
          Icon: Compass,
          accent: 'text-zinc-400',
          activeBg: 'bg-accent-400/10 border-accent-400/30 text-accent-50',
          indicator: 'bg-accent-400',
        },
      ],
    },
  ];

  const renderNavContent = (isMobile: boolean) => (
    <div
      className={`flex flex-col h-full justify-between gap-3 ${
        isMobile
          ? 'p-3.5 pt-[max(1rem,env(safe-area-inset-top))] pb-[max(1.25rem,env(safe-area-inset-bottom))] overflow-y-auto overscroll-contain'
          : 'p-2.5'
      }`}
    >
      <div className="space-y-1.5">
        {isMobile ? (
          <div className="flex items-center justify-between px-2 py-2 mb-2 border-b border-white/[0.08]">
            <span className="text-sm font-bold text-zinc-100">Menu</span>
            <button
              type="button"
              onClick={onCloseMobile}
              className="p-2 text-zinc-400 hover:text-white rounded-xl bg-white/[0.04]"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        ) : (
          <div className="flex items-center justify-end mb-1">
            <button
              type="button"
              onClick={onToggleCollapse}
              className="p-1.5 rounded-lg text-zinc-400 hover:text-white hover:bg-white/[0.05] transition-colors"
              title={collapsed ? 'Expandir barra lateral' : 'Recolher barra lateral'}
            >
              {collapsed ? (
                <PanelLeftOpen className="w-4 h-4" />
              ) : (
                <PanelLeftClose className="w-4 h-4" />
              )}
            </button>
          </div>
        )}

        {navGroups.map((group) => (
          <div key={group.groupLabel} className="space-y-1 pt-3 first:pt-0">
            {(!collapsed || isMobile) && (
              <div className="px-2.5 pb-1 flex items-center gap-2">
                <span className="text-[11px] font-bold uppercase tracking-[0.12em] text-zinc-500 whitespace-nowrap">
                  {group.groupLabel}
                </span>
                <span className="h-px flex-1 bg-white/[0.06]" />
              </div>
            )}
            {group.items.map(({ id, label, badge, Icon, accent, activeBg, indicator }) => {
              const isActive = activeTab === id;
              return (
                <button
                  key={id}
                  type="button"
                  onClick={() => {
                    onSelectTab(id);
                    if (isMobile) onCloseMobile();
                  }}
                  title={collapsed && !isMobile ? label : undefined}
                  className={`relative w-full rounded-xl font-semibold flex items-center gap-2.5 border transition-all ${
                    isMobile ? 'px-3.5 py-2.5 text-sm' : 'px-2.5 py-2 text-xs'
                  } ${
                    isActive
                      ? activeBg
                      : 'border-transparent text-zinc-400 hover:text-zinc-100 hover:bg-white/[0.04]'
                  } ${collapsed && !isMobile ? 'justify-center px-2' : 'justify-between'}`}
                >
                  {isActive && !collapsed && (
                    <span className={`absolute left-0 top-1.5 bottom-1.5 w-[3px] rounded-r-full ${indicator}`} />
                  )}
                  <span className="flex items-center gap-2.5 min-w-0">
                    <span
                      className={`w-6 h-6 rounded-lg flex items-center justify-center shrink-0 transition-colors ${
                        isActive ? 'bg-white/[0.08]' : 'bg-white/[0.03]'
                      }`}
                    >
                      <Icon className={`${isMobile ? 'w-4 h-4' : 'w-3.5 h-3.5'} ${isActive ? 'text-accent-300' : accent}`} />
                    </span>
                    {(!collapsed || isMobile) && <span className="truncate">{label}</span>}
                  </span>
                  {(!collapsed || isMobile) && badge !== undefined && (
                    <span className="px-1.5 py-0.5 rounded-md bg-black/50 border border-white/[0.06] text-[11px] font-bold text-zinc-300 tabular-nums shrink-0">
                      {badge}
                    </span>
                  )}
                </button>
              );
            })}
          </div>
        ))}
      </div>

      {/* Global Mode Toggle */}
      <div className="pt-2 border-t border-white/[0.06] space-y-2">
        {isMobile && (
          <button
            type="button"
            onClick={() => {
              onCloseMobile();
              window.dispatchEvent(new Event(EDIT_TABBAR_EVENT));
            }}
            className="w-full px-3 py-2 rounded-xl text-xs font-bold border border-white/[0.08] bg-zinc-900 text-zinc-300 hover:text-white flex items-center gap-2"
          >
            <SlidersHorizontal className="w-3.5 h-3.5 shrink-0" />
            <span className="truncate">Personalizar barra inferior</span>
          </button>
        )}
        <button
          type="button"
          onClick={onToggleArenaOnly}
          title={
            arenaOnly
              ? 'Modo MTGA (Digital): apenas formatos e cartas do Arena'
              : 'Modo Geral (Papel + Arena): inclui Commander, Modern, Legacy e Pauper'
          }
          className={`w-full px-3 py-2 rounded-xl text-xs font-bold border transition-colors flex items-center gap-2 ${
            arenaOnly
              ? 'bg-emerald-500/15 border-emerald-500/40 text-emerald-300'
              : 'bg-zinc-900 border-white/[0.08] text-zinc-300 hover:text-white'
          } ${collapsed && !isMobile ? 'justify-center px-2' : ''}`}
        >
          <span
            className={`w-2 h-2 rounded-full shrink-0 ${
              arenaOnly ? 'bg-emerald-400' : 'bg-zinc-400'
            }`}
          />
          {(!collapsed || isMobile) && (
            <span className="truncate">
              {arenaOnly ? 'Modo MTGA (Digital)' : 'Modo Geral (Papel)'}
            </span>
          )}
        </button>
      </div>
    </div>
  );

  return (
    <>
      {/* Desktop Sticky Sidebar */}
      <aside
        className={`hidden md:block shrink-0 border-r border-white/[0.07] bg-[#0d1018]/95 transition-all duration-200 ${
          collapsed ? 'w-16' : 'w-60'
        }`}
      >
        <div className="sticky top-14 h-[calc(100vh-3.5rem)] overflow-y-auto overscroll-contain">
          {renderNavContent(false)}
        </div>
      </aside>

      {/* Mobile Slide-Over Drawer */}
      {mobileOpen && (
        <div className="fixed inset-0 z-50 md:hidden flex">
          <div
            className="fixed inset-0 bg-black/65 backdrop-blur-[2px] touch-none"
            onClick={onCloseMobile}
          />
          <aside className="relative z-10 w-72 max-w-[85vw] h-full bg-canvas border-r border-white/[0.08] shadow-2xl">
            {renderNavContent(true)}
          </aside>
        </div>
      )}
    </>
  );
};
