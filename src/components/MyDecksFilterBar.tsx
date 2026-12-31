import { RESULT_LETTERS } from '../i18n/lang';
import React from 'react';
import { Trophy, List, LayoutGrid, CreditCard } from 'lucide-react';
import type { MatchHistoryStoreData, MTGAFormat } from '../types';
import type { MyDecksViewMode } from './DeckCardItem';
import { CustomSelect } from './CustomSelect';
import { ColorFilter, FilterBar, FilterChip, SearchField } from './FilterBar';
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

export const MyDecksFilterBar: React.FC<MyDecksFilterBarProps> = ({
  criteria,
  onChange,
  resultCount,
  arenaOnly = true,
  viewMode,
  onViewModeChange,
}) => {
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
    <div className="space-y-2.5">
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
              <span className="text-emerald-400">{seasonRank.constructedMatchesWon}{RESULT_LETTERS.win}</span> -{' '}
              <span className="text-rose-400">{seasonRank.constructedMatchesLost}{RESULT_LETTERS.loss}</span>
              {seasonRank.constructedMatchesDrawn > 0 ? ` - ${seasonRank.constructedMatchesDrawn}${RESULT_LETTERS.draw}` : ''}
              {seasonWr && (
                <span className="ml-1.5 px-1.5 py-0.5 rounded bg-emerald-500/20 text-emerald-300 font-bold text-[11px]">
                  {seasonWr.winratePct}% WR
                </span>
              )}
            </span>
            {(seasonRank.limitedMatchesWon > 0 || seasonRank.limitedMatchesLost > 0) && (
              <span className="text-zinc-400 text-[11px]">
                Limited: {seasonRank.limitedMatchesWon}{RESULT_LETTERS.win} - {seasonRank.limitedMatchesLost}{RESULT_LETTERS.loss}
              </span>
            )}
          </div>
        </div>
      )}
      <FilterBar
        search={
          <SearchField
            value={criteria.query}
            onChange={query => onChange({ ...criteria, query })}
            placeholder="Buscar deck salvo, comandante ou carta..."
          />
        }
        activeCount={
          [
            criteria.format !== 'all',
            criteria.colors.length > 0,
            criteria.craftableOnly,
            criteria.sortBy !== 'recent',
          ].filter(Boolean).length
        }
        canClear={criteria.query.trim().length > 0}
        onClear={() =>
          onChange({ query: '', format: 'all', colors: [], sortBy: 'recent', craftableOnly: false })
        }
        summary={
          <>
            Mostrando <strong className="text-zinc-300">{resultCount}</strong>{' '}
            {resultCount === 1 ? 'deck salvo' : 'decks salvos'}
          </>
        }
        footerActions={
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
        }
      >
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
          <CustomSelect
            multiple
            value={criteria.format}
            onChange={val => onChange({ ...criteria, format: val as MTGAFormat | 'all' })}
            prefix="Formato"
            options={[
              { value: 'all', label: 'Todos' },
              { value: 'brawl', label: 'Brawl' },
              { value: 'standard_brawl', label: 'Standard Brawl' },
              { value: 'standard', label: 'Standard' },
              { value: 'timeless', label: 'Timeless' },
              { value: 'historic', label: 'Historic' },
              { value: 'explorer', label: 'Pioneer / Explorer' },
              { value: 'alchemy', label: 'Alchemy' },
              ...(!arenaOnly
                ? [
                    { value: 'commander', label: 'Commander (Papel)' },
                    { value: 'modern', label: 'Modern (Papel)' },
                    { value: 'legacy', label: 'Legacy (Papel)' },
                    { value: 'pauper', label: 'Pauper (Papel)' },
                  ]
                : []),
            ]}
            className="w-full"
            title="Formato"
          />
          <CustomSelect
            value={criteria.sortBy}
            onChange={val =>
              onChange({ ...criteria, sortBy: val as 'recent' | 'name' | 'completeness' })
            }
            prefix="Ordenar"
            options={[
              { value: 'recent', label: 'Mais recentes' },
              { value: 'name', label: 'Nome (A–Z)' },
              { value: 'completeness', label: 'Mais completos' },
            ]}
            className="w-full"
            title="Ordenar"
          />
        </div>
        <div className="flex flex-wrap items-center justify-between gap-2.5">
          <ColorFilter value={criteria.colors} onChange={colors => onChange({ ...criteria, colors })} />
          <FilterChip
            active={criteria.craftableOnly}
            onClick={() => onChange({ ...criteria, craftableOnly: !criteria.craftableOnly })}
            title="Mostra decks que você já consegue montar com suas cartas e curingas"
          >
            Craftáveis agora
          </FilterChip>
        </div>
      </FilterBar>
    </div>
  );
};
