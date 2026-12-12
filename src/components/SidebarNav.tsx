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
  Search,
  CircleHelp,
  ChevronDown,
  HandHeart,
} from 'lucide-react';
import { EDIT_TABBAR_EVENT } from './MobileTabBar';

const MORE_OPEN_KEY = 'mtgatutor_sidebar_more_open';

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
  | 'tour'
  | 'support';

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
  type NavItem = { id: AppTabId; label: string; badge?: string | number; Icon: React.FC<{ className?: string }> };
  // Três grupos por intenção (achar decks / o que é meu / extras) + "Mais" recolhido com o que é pouco usado.
  const navGroups: { groupLabel: string; items: NavItem[] }[] = [
    {
      groupLabel: 'Descobrir',
      items: [
        { id: 'explore', label: 'Explorar decks', Icon: Globe },
        { id: 'recommend', label: 'Recomendados', Icon: Crown },
        { id: 'commanders_hub', label: 'Comandantes', Icon: Compass },
        { id: 'deck_guides', label: 'Guias de decks', Icon: GraduationCap },
        { id: 'cards', label: 'Buscar cartas', Icon: Layers },
      ],
    },
    {
      groupLabel: 'Meu acervo',
      items: [
        { id: 'my_decks', label: 'Meus decks', badge: decksCount || undefined, Icon: Folder },
        { id: 'deck_forge', label: 'Forja de deck', Icon: Hammer },
        { id: 'collection', label: 'Coleção', badge: collectionCount || undefined, Icon: Library },
        { id: 'favorites', label: 'Favoritas', Icon: Heart },
        { id: 'wildcard_planner', label: 'Curingas', Icon: TrendingUp },
        { id: 'account_dashboard', label: 'Painel da conta', Icon: BarChart3 },
      ],
    },
    {
      groupLabel: 'Extras',
      items: [
        { id: 'lore', label: 'Lore', Icon: BookOpen },
        { id: 'life_counter', label: 'Contador de vida', Icon: HeartPulse },
      ],
    },
  ];
  const moreItems: NavItem[] = [
    { id: 'sync_offline', label: 'Sync & offline', Icon: Cloud },
    { id: 'syntax', label: 'Guia de pesquisa', Icon: Search },
    { id: 'tour', label: 'Tour do app', Icon: CircleHelp },
    { id: 'support', label: 'Apoie o app', Icon: HandHeart },
  ];
  const [moreOpen, setMoreOpen] = React.useState(() => localStorage.getItem(MORE_OPEN_KEY) === '1');
  const showMore = moreOpen || moreItems.some((i) => i.id === activeTab);
  const toggleMore = () =>
    setMoreOpen((v) => {
      localStorage.setItem(MORE_OPEN_KEY, v ? '0' : '1');
      return !v;
    });

  const renderItem = ({ id, label, badge, Icon }: NavItem, isMobile: boolean) => {
    const isActive = activeTab === id;
    const iconOnly = collapsed && !isMobile;
    return (
      <button
        key={id}
        type="button"
        onClick={() => {
          onSelectTab(id);
          if (isMobile) onCloseMobile();
        }}
        title={iconOnly ? label : undefined}
        aria-current={isActive ? 'page' : undefined}
        className={`relative w-full rounded-lg font-medium flex items-center gap-2.5 transition-colors ${
          isMobile ? 'px-3 py-2.5 text-sm' : 'px-2.5 py-1.5 text-[13px]'
        } ${
          isActive ? 'bg-accent-400/10 text-accent-50' : 'text-zinc-400 hover:text-zinc-100 hover:bg-white/[0.04]'
        } ${iconOnly ? 'justify-center px-2' : 'justify-between'}`}
      >
        {isActive && !iconOnly && (
          <span className="absolute left-0 top-1.5 bottom-1.5 w-[3px] rounded-r-full bg-accent-400" />
        )}
        <span className="flex items-center gap-2.5 min-w-0">
          <Icon className={`${isMobile ? 'w-4 h-4' : 'w-4 h-4'} shrink-0 ${isActive ? 'text-accent-300' : 'text-zinc-500'}`} />
          {!iconOnly && <span className="truncate">{label}</span>}
        </span>
        {!iconOnly && badge !== undefined && (
          <span className="text-[11px] font-semibold text-zinc-500 tabular-nums shrink-0">{badge}</span>
        )}
      </button>
    );
  };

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
          <div key={group.groupLabel} className="space-y-0.5 pt-3 first:pt-0">
            {(!collapsed || isMobile) && (
              <div className="px-2.5 pb-1 text-[11px] font-semibold uppercase tracking-[0.1em] text-zinc-500">
                {group.groupLabel}
              </div>
            )}
            {group.items.map((item) => renderItem(item, isMobile))}
          </div>
        ))}

        <div className="space-y-0.5 pt-3">
          {collapsed && !isMobile ? (
            moreItems.map((item) => renderItem(item, isMobile))
          ) : (
            <>
              <button
                type="button"
                onClick={toggleMore}
                aria-expanded={showMore}
                className="w-full px-2.5 pb-1 flex items-center justify-between text-[11px] font-semibold uppercase tracking-[0.1em] text-zinc-500 hover:text-zinc-300"
              >
                <span>Mais</span>
                <ChevronDown className={`w-3.5 h-3.5 transition-transform ${showMore ? 'rotate-180' : ''}`} />
              </button>
              {showMore && moreItems.map((item) => renderItem(item, isMobile))}
            </>
          )}
        </div>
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
