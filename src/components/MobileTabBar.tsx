import React from 'react';
import {
  Globe,
  Folder,
  Library,
  BookOpen,
  Menu,
  Compass,
  Crown,
  GraduationCap,
  Layers,
  Hammer,
  Heart,
  TrendingUp,
  BarChart3,
  HeartPulse,
  Search,
  Cloud,
  X,
  ArrowUp,
  ArrowDown,
  Plus,
  Minus,
} from 'lucide-react';
import type { AppTabId } from './SidebarNav';
import { useModalScrollLock } from '../hooks/useModalScrollLock';

interface MobileTabBarProps {
  activeTab: AppTabId;
  hasActiveDeck: boolean;
  onSelectTab: (tab: AppTabId) => void;
  onOpenMore: () => void;
}

type TabDef = { id: AppTabId; label: string; Icon: React.FC<{ className?: string }> };

/** Tudo que pode ir na barra (rótulos curtos; o "Tour" fica só no menu). */
const ALL_TABS: TabDef[] = [
  { id: 'explore', label: 'Explorar', Icon: Globe },
  { id: 'my_decks', label: 'Decks', Icon: Folder },
  { id: 'deck_forge', label: 'Forja', Icon: Hammer },
  { id: 'collection', label: 'Coleção', Icon: Library },
  { id: 'cards', label: 'Cartas', Icon: Layers },
  { id: 'commanders_hub', label: 'Comandantes', Icon: Compass },
  { id: 'recommend', label: 'Recomendar', Icon: Crown },
  { id: 'deck_guides', label: 'Guias', Icon: GraduationCap },
  { id: 'favorites', label: 'Favoritas', Icon: Heart },
  { id: 'lore', label: 'Lore', Icon: BookOpen },
  { id: 'wildcard_planner', label: 'Curingas', Icon: TrendingUp },
  { id: 'account_dashboard', label: 'Painel', Icon: BarChart3 },
  { id: 'life_counter', label: 'Vida', Icon: HeartPulse },
  { id: 'syntax', label: 'Pesquisa', Icon: Search },
  { id: 'sync_offline', label: 'Sync', Icon: Cloud },
];
const BY_ID = new Map(ALL_TABS.map((t) => [t.id, t]));

const DEFAULT_TABS: AppTabId[] = ['explore', 'my_decks', 'collection', 'lore'];
const MAX_TABS = 4;
const STORAGE_KEY = 'mtgatutor_mobile_tabbar_v1';
/** Evento para abrir o editor da barra a partir de outro lugar (menu lateral). */
export const EDIT_TABBAR_EVENT = 'mtgatutor:edit-tabbar';

function loadTabs(): AppTabId[] {
  try {
    const raw = JSON.parse(localStorage.getItem(STORAGE_KEY) || 'null');
    if (Array.isArray(raw)) {
      const ids = raw.filter((id): id is AppTabId => BY_ID.has(id)).slice(0, MAX_TABS);
      if (ids.length) return Array.from(new Set(ids));
    }
  } catch {
    // preferência corrompida: volta ao padrão
  }
  return DEFAULT_TABS;
}

/**
 * Barra de abas inferior (só mobile): até 4 atalhos escolhidos pelo usuário
 * (segurar a barra ou "Personalizar barra inferior" no menu para editar);
 * "Mais" abre o menu lateral completo.
 */
export const MobileTabBar: React.FC<MobileTabBarProps> = ({ activeTab, hasActiveDeck, onSelectTab, onOpenMore }) => {
  const [tabIds, setTabIds] = React.useState<AppTabId[]>(loadTabs);
  const [editing, setEditing] = React.useState(false);
  const tabs = tabIds.map((id) => BY_ID.get(id)!);
  const isPrimary = tabIds.includes(activeTab);
  const deckTabShown = tabIds.includes('my_decks');

  React.useEffect(() => {
    const open = () => setEditing(true);
    window.addEventListener(EDIT_TABBAR_EVENT, open);
    return () => window.removeEventListener(EDIT_TABBAR_EVENT, open);
  }, []);

  const save = (ids: AppTabId[]) => {
    setTabIds(ids);
    localStorage.setItem(STORAGE_KEY, JSON.stringify(ids));
  };

  // Segurar a barra abre o editor.
  const pressTimer = React.useRef<number | null>(null);
  const longPressed = React.useRef(false);
  const startPress = () => {
    longPressed.current = false;
    pressTimer.current = window.setTimeout(() => {
      longPressed.current = true;
      setEditing(true);
    }, 550);
  };
  const cancelPress = () => {
    if (pressTimer.current) window.clearTimeout(pressTimer.current);
    pressTimer.current = null;
  };
  const guard = (fn: () => void) => () => {
    if (longPressed.current) {
      longPressed.current = false;
      return;
    }
    fn();
  };

  const moreActive = !isPrimary && !(hasActiveDeck && deckTabShown);

  return (
    <>
      <nav
        aria-label="Navegação principal"
        onTouchStart={startPress}
        onTouchEnd={cancelPress}
        onTouchMove={cancelPress}
        onContextMenu={(e) => {
          e.preventDefault();
          setEditing(true);
        }}
        className="md:hidden fixed bottom-0 inset-x-0 z-30 bg-canvas/95 backdrop-blur-md border-t border-white/[0.08] pb-[env(safe-area-inset-bottom)] select-none"
      >
        <div className="grid" style={{ gridTemplateColumns: `repeat(${tabs.length + 1}, minmax(0, 1fr))` }}>
          {tabs.map(({ id, label, Icon }) => {
            const active = activeTab === id || (id === 'my_decks' && hasActiveDeck);
            return (
              <button
                key={id}
                type="button"
                onClick={guard(() => onSelectTab(id))}
                aria-current={active ? 'page' : undefined}
                className={`relative flex flex-col items-center justify-center gap-1 h-14 text-[11px] font-semibold transition-colors ${
                  active ? 'text-accent-300' : 'text-zinc-400 active:text-zinc-100'
                }`}
              >
                {active && <span className="absolute top-0 h-0.5 w-8 rounded-b-full bg-accent-400" />}
                <Icon className="w-5 h-5" />
                <span className="truncate max-w-full px-0.5">{label}</span>
              </button>
            );
          })}
          <button
            type="button"
            onClick={guard(onOpenMore)}
            className={`relative flex flex-col items-center justify-center gap-1 h-14 text-[11px] font-semibold transition-colors ${
              moreActive ? 'text-accent-300' : 'text-zinc-400 active:text-zinc-100'
            }`}
          >
            {moreActive && <span className="absolute top-0 h-0.5 w-8 rounded-b-full bg-accent-400" />}
            <Menu className="w-5 h-5" />
            Mais
          </button>
        </div>
      </nav>
      {editing && <TabBarEditor value={tabIds} onChange={save} onClose={() => setEditing(false)} />}
    </>
  );
};

const TabBarEditor: React.FC<{ value: AppTabId[]; onChange: (ids: AppTabId[]) => void; onClose: () => void }> = ({
  value,
  onChange,
  onClose,
}) => {
  useModalScrollLock(true);
  const full = value.length >= MAX_TABS;
  const move = (i: number, d: -1 | 1) => {
    const j = i + d;
    if (j < 0 || j >= value.length) return;
    const next = [...value];
    [next[i], next[j]] = [next[j], next[i]];
    onChange(next);
  };
  const available = ALL_TABS.filter((t) => !value.includes(t.id));

  return (
    <div className="fixed inset-0 z-50 md:hidden flex items-end" role="dialog" aria-label="Personalizar barra inferior">
      <div className="fixed inset-0 bg-black/65 backdrop-blur-[2px] touch-none" onClick={onClose} />
      <div className="relative z-10 w-full max-h-[85vh] overflow-y-auto overscroll-contain bg-surface border-t border-white/[0.1] rounded-t-2xl p-4 pb-[max(1rem,env(safe-area-inset-bottom))] space-y-4">
        <div className="flex items-center justify-between">
          <div>
            <p className="text-sm font-bold text-zinc-100">Barra inferior</p>
            <p className="text-[11px] text-zinc-400">Escolha até {MAX_TABS} atalhos. "Mais" fica sempre no fim.</p>
          </div>
          <button type="button" onClick={onClose} className="p-2 text-zinc-400 hover:text-white rounded-xl bg-white/[0.04]" aria-label="Fechar">
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="space-y-1.5">
          {value.map((id, i) => {
            const t = BY_ID.get(id)!;
            return (
              <div key={id} className="flex items-center gap-2 px-3 py-2 rounded-xl bg-accent-500/10 border border-accent-400/30">
                <t.Icon className="w-4 h-4 text-accent-300 shrink-0" />
                <span className="flex-1 text-sm font-semibold text-zinc-100 truncate">{t.label}</span>
                <button type="button" onClick={() => move(i, -1)} disabled={i === 0} className="p-1.5 rounded-lg text-zinc-300 disabled:opacity-30" aria-label="Mover para a esquerda">
                  <ArrowUp className="w-4 h-4" />
                </button>
                <button type="button" onClick={() => move(i, 1)} disabled={i === value.length - 1} className="p-1.5 rounded-lg text-zinc-300 disabled:opacity-30" aria-label="Mover para a direita">
                  <ArrowDown className="w-4 h-4" />
                </button>
                <button
                  type="button"
                  onClick={() => onChange(value.filter((x) => x !== id))}
                  disabled={value.length <= 1}
                  className="p-1.5 rounded-lg text-rose-300 disabled:opacity-30"
                  aria-label="Tirar da barra"
                >
                  <Minus className="w-4 h-4" />
                </button>
              </div>
            );
          })}
        </div>

        <div className="space-y-1.5">
          <p className="text-[11px] font-bold uppercase tracking-[0.12em] text-zinc-500">
            {full ? `Barra cheia: tire um atalho para trocar` : 'Adicionar'}
          </p>
          <div className="grid grid-cols-2 gap-1.5">
            {available.map((t) => (
              <button
                key={t.id}
                type="button"
                disabled={full}
                onClick={() => onChange([...value, t.id])}
                className="flex items-center gap-2 px-3 py-2 rounded-xl border border-white/[0.08] text-sm text-zinc-200 disabled:opacity-40"
              >
                <Plus className="w-3.5 h-3.5 text-zinc-500 shrink-0" />
                <t.Icon className="w-4 h-4 text-zinc-400 shrink-0" />
                <span className="truncate">{t.label}</span>
              </button>
            ))}
          </div>
        </div>

        <button
          type="button"
          onClick={() => onChange(DEFAULT_TABS)}
          className="w-full px-3 py-2 rounded-xl border border-white/[0.08] text-xs font-semibold text-zinc-300"
        >
          Restaurar padrão
        </button>
      </div>
    </div>
  );
};
