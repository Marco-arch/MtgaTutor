import React from 'react';
import { Search, X, Sparkles, RotateCcw, Trophy, List, LayoutGrid, CreditCard } from 'lucide-react';
import type { MatchHistoryStoreData, MTGAFormat } from '../types';
import type { MyDecksViewMode } from './DeckCardItem';
import { ManaIcon } from './ManaSymbols';
import { CustomSelect } from './CustomSelect';
import { getSeasonConstructedWinrate, loadMatchHistoryStore } from '../services/matchHistoryStorage';

export interface MyDecksFilterCriteria {
  query: string;
  format: MTGAFormat | 'all';
  colors: string[];
  sortBy: 'recent' | 'name' | 'completeness';
  craftableOnly: boolean;
}

interface MyDecksFilterBarProps {
  criteria: MyDecksFilterCriteria;
  onChange: (criteria: MyDecksFilterCriteria) => void;
  resultCount: number;
  arenaOnly?: boolean;
  viewMode: MyDecksViewMode;
  onViewModeChange: (mode: MyDecksViewMode) => void;
}

const MANA_COLORS: { id: string; label: string }[] = [
  { id: 'W', label: 'Branco' },
  { id: 'U', label: 'Azul' },
  { id: 'B', label: 'Preto' },
  { id: 'R', label: 'Vermelho' },
  { id: 'G', label: 'Verde' },
  { id: 'C', label: 'Incolor' },
];

export const MyDecksFilterBar: React.FC<MyDecksFilterBarProps> = ({
  criteria,
  onChange,
  resultCount,
  arenaOnly = true,
  viewMode,
  onViewModeChange,
}) => {
  const toggleColor = (color: string) => {
    let updated: string[];
    if (color === 'C') {
      updated = criteria.colors.includes('C') ? [] : ['C'];
    } else {
      const withoutC = criteria.colors.filter(c => c !== 'C');
      updated = withoutC.includes(color)
        ? withoutC.filter(c => c !== color)
        : [...withoutC, color];
    }
    onChange({ ...criteria, colors: updated });
  };

  const hasFilters =
    criteria.query.trim().length > 0 ||
    criteria.format !== 'all' ||
    criteria.colors.length > 0 ||
    criteria.craftableOnly;

  const [matchStore, setMatchStore] = React.useState<MatchHistoryStoreData>(() => loadMatchHistoryStore());

  React.useEffect(() => {
    const onUpdate = (e: Event) => {
      const detail = (e as CustomEvent<MatchHistoryStoreData>).detail;
      setMatchStore(detail || loadMatchHistoryStore());
    };
    window.addEventListener('mtga_matches_updated', onUpdate);
    return () => window.removeEventListener('mtga_matches_updated', onUpdate);
  }, []);

  const seasonRank = matchStore.seasonRank;
  const seasonWr = getSeasonConstructedWinrate(seasonRank);

  return (
    <div className="space-y-2.5 bg-surface border border-white/[0.06] rounded-2xl p-3">
      {seasonRank && (
        <div className="flex flex-wrap items-center justify-between gap-2 px-3 py-2 rounded-xl bg-gradient-to-r from-accent-500/15 via-accent-500/10 to-zinc-900 border border-accent-500/30">
          <div className="flex items-center gap-2 text-xs">
            <Trophy className="w-4 h-4 text-accent-400 shrink-0" />
            <span className="font-bold text-white">
              Temporada #{seasonRank.seasonOrdinal} • {seasonRank.constructedClass}
              {seasonRank.constructedPercentile
                ? ` (${seasonRank.constructedPercentile}%)`
                : seasonRank.constructedLevel
                  ? ` T${seasonRank.constructedLevel}`
                  : ''}
            </span>
          </div>
          <div className="flex flex-wrap items-center gap-3 text-xs">
            <span className="text-zinc-200 font-semibold">
              Construído:{' '}
              <span className="text-emerald-400">{seasonRank.constructedMatchesWon}V</span> -{' '}
              <span className="text-rose-400">{seasonRank.constructedMatchesLost}D</span>
              {seasonRank.constructedMatchesDrawn > 0 ? ` - ${seasonRank.constructedMatchesDrawn}E` : ''}
              {seasonWr && (
                <span className="ml-1.5 px-1.5 py-0.5 rounded bg-emerald-500/20 text-emerald-300 font-bold text-[11px]">
                  {seasonWr.winratePct}% WR
                </span>
              )}
            </span>
            {(seasonRank.limitedMatchesWon > 0 || seasonRank.limitedMatchesLost > 0) && (
              <span className="text-zinc-400 text-[11px]">
                Limited: {seasonRank.limitedMatchesWon}V - {seasonRank.limitedMatchesLost}D
              </span>
            )}
          </div>
        </div>
      )}
      <div className="grid grid-cols-1 sm:grid-cols-12 gap-2">
        <div className="relative sm:col-span-5 flex items-center">
          <Search className="w-4 h-4 text-zinc-500 absolute left-3 pointer-events-none" />
          <input
            type="text"
            value={criteria.query}
            onChange={e => onChange({ ...criteria, query: e.target.value })}
            placeholder="Buscar deck salvo, comandante ou carta..."
            className="w-full bg-elevated border border-white/[0.08] rounded-xl pl-9 pr-8 py-2 text-xs text-zinc-100 placeholder-zinc-500 focus:outline-hidden focus:border-accent-500/60 transition-colors"
          />
          {criteria.query && (
            <button
              type="button"
              onClick={() => onChange({ ...criteria, query: '' })}
              className="absolute right-2.5 p-1 text-zinc-500 hover:text-zinc-300 rounded"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          )}
        </div>

        <div className="sm:col-span-4">
          <CustomSelect
            multiple
            value={criteria.format}
            onChange={val => onChange({ ...criteria, format: val as MTGAFormat | 'all' })}
            options={[
              { value: 'all', label: 'Formato: Todos' },
              { value: 'brawl', label: 'Formato: Brawl' },
              { value: 'standard_brawl', label: 'Formato: Standard Brawl' },
              { value: 'standard', label: 'Formato: Standard' },
              { value: 'timeless', label: 'Formato: Timeless' },
              { value: 'historic', label: 'Formato: Historic' },
              { value: 'explorer', label: 'Formato: Pioneer / Explorer' },
              { value: 'alchemy', label: 'Formato: Alchemy' },
              ...(!arenaOnly
                ? [
                    { value: 'commander', label: 'Formato: Commander (Papel)' },
                    { value: 'modern', label: 'Formato: Modern (Papel)' },
                    { value: 'legacy', label: 'Formato: Legacy (Papel)' },
                    { value: 'pauper', label: 'Formato: Pauper (Papel)' },
                  ]
                : []),
            ]}
            className="w-full"
            title="Filtrar decks salvos por formato"
          />
        </div>

        <div className="sm:col-span-3">
          <CustomSelect
            value={criteria.sortBy}
            onChange={val =>
              onChange({ ...criteria, sortBy: val as 'recent' | 'name' | 'completeness' })
            }
            options={[
              { value: 'recent', label: 'Ordenar: Salvos recentemente' },
              { value: 'name', label: 'Ordenar: Nome (A–Z)' },
              { value: 'completeness', label: 'Ordenar: Mais completos' },
            ]}
            className="w-full"
            title="Ordenar meus decks"
          />
        </div>
      </div>

      <div className="flex flex-wrap items-center justify-between gap-2 pt-0.5">
        <div className="flex items-center gap-2">
          <span className="text-[11px] font-medium text-zinc-400">Cores:</span>
          <div className="flex items-center gap-1.5">
            {MANA_COLORS.map(c => {
              const isSelected = criteria.colors.includes(c.id);
              return (
                <button
                  key={c.id}
                  type="button"
                  onClick={() => toggleColor(c.id)}
                  className={`rounded-full p-0.5 transition-all ${
                    isSelected
                      ? 'ring-2 ring-accent-400 scale-110 opacity-100 shadow-md'
                      : 'opacity-45 hover:opacity-90'
                  }`}
                  title={c.label}
                >
                  <ManaIcon color={c.id} size="md" />
                </button>
              );
            })}
          </div>
          {criteria.colors.length > 0 && (
            <button
              type="button"
              onClick={() => onChange({ ...criteria, colors: [] })}
              className="text-[11px] text-zinc-400 hover:text-white ml-1"
            >
              Limpar
            </button>
          )}
        </div>

        <button
          type="button"
          onClick={() => onChange({ ...criteria, craftableOnly: !criteria.craftableOnly })}
          className={`px-2.5 py-1 rounded-lg font-medium text-xs flex items-center gap-1.5 shrink-0 transition-colors border ${
            criteria.craftableOnly
              ? 'bg-accent-500/15 border-accent-500/40 text-accent-300'
              : 'bg-zinc-900/70 border-white/[0.06] text-zinc-400 hover:text-zinc-300'
          }`}
          title="Mostra decks que você já consegue montar com suas cartas e coringas"
        >
          <Sparkles className="w-3.5 h-3.5 text-accent-400" />
          <span>Craftáveis Agora</span>
        </button>
      </div>

      <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] text-zinc-500 pt-1.5 border-t border-white/[0.05]">
        <span>
          Mostrando <strong className="text-zinc-300">{resultCount}</strong>{' '}
          {resultCount === 1 ? 'deck salvo' : 'decks salvos'}
        </span>
        <div className="flex items-center gap-2 ml-auto">
          {hasFilters && (
            <button
              type="button"
              onClick={() =>
                onChange({
                  query: '',
                  format: 'all',
                  colors: [],
                  sortBy: 'recent',
                  craftableOnly: false,
                })
              }
              className="px-2.5 py-1 rounded-lg bg-zinc-900 hover:bg-zinc-800 border border-white/[0.08] text-accent-300 hover:text-accent-200 font-semibold flex items-center gap-1 transition-colors"
            >
              <RotateCcw className="w-3 h-3" />
              <span>Resetar Filtros</span>
            </button>
          )}
          <div
            className="inline-flex items-center rounded-lg bg-zinc-900/90 border border-white/[0.08] p-0.5"
            role="group"
            aria-label="Modo de visualização"
          >
            <button
              type="button"
              onClick={() => onViewModeChange('list')}
              className={`px-2 py-1 rounded-md text-[11px] font-medium flex items-center gap-1 transition-colors ${
                viewMode === 'list'
                  ? 'bg-accent-500/20 text-accent-300 border border-accent-500/30'
                  : 'text-zinc-400 hover:text-zinc-200 border border-transparent'
              }`}
              title="Visualização em lista compacta"
            >
              <List className="w-3.5 h-3.5" />
              <span>Lista</span>
            </button>
            <button
              type="button"
              onClick={() => onViewModeChange('compact')}
              className={`px-2 py-1 rounded-md text-[11px] font-medium flex items-center gap-1 transition-colors ${
                viewMode === 'compact'
                  ? 'bg-accent-500/20 text-accent-300 border border-accent-500/30'
                  : 'text-zinc-400 hover:text-zinc-200 border border-transparent'
              }`}
              title="Grade compacta"
            >
              <LayoutGrid className="w-3.5 h-3.5" />
              <span>Compacto</span>
            </button>
            <button
              type="button"
              onClick={() => onViewModeChange('cards')}
              className={`px-2 py-1 rounded-md text-[11px] font-medium flex items-center gap-1 transition-colors ${
                viewMode === 'cards'
                  ? 'bg-accent-500/20 text-accent-300 border border-accent-500/30'
                  : 'text-zinc-400 hover:text-zinc-200 border border-transparent'
              }`}
              title="Cartões detalhados"
            >
              <CreditCard className="w-3.5 h-3.5" />
              <span>Cards</span>
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
