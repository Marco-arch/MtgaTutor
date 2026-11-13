import React from 'react';
import type { MTGAFormat } from '../types';

export interface FormatOption {
  id: MTGAFormat | 'all';
  label: string;
  badge: string;
  description: string;
  color: string;
}

export const FORMAT_OPTIONS: FormatOption[] = [
  { id: 'all', label: 'Todos', badge: 'ALL', description: 'Todos os formatos', color: 'bg-neutral-800 text-neutral-300 border-neutral-700' },
  { id: 'brawl', label: 'Competitive Brawl', badge: 'cBRAWL', description: 'Historic Brawl 100 cartas c/ Comandante', color: 'bg-purple-950/80 text-purple-300 border-purple-700/60' },
  { id: 'timeless', label: 'Timeless', badge: 'TIMELESS', description: 'Sem restrições do Arena (Fetchlands, Bowmasters)', color: 'bg-amber-950/80 text-amber-300 border-amber-700/60' },
  { id: 'historic', label: 'Historic', badge: 'HISTORIC', description: 'Coleções do Arena + Rebalanceamentos', color: 'bg-blue-950/80 text-blue-300 border-blue-700/60' },
  { id: 'standard', label: 'Standard', badge: 'STANDARD', description: 'Formato rotativo oficial (últimos 3 anos)', color: 'bg-emerald-950/80 text-emerald-300 border-emerald-700/60' },
  { id: 'standard_brawl', label: 'Std Brawl', badge: 'STD BRAWL', description: 'Brawl 60 cartas no formato Standard', color: 'bg-indigo-950/80 text-indigo-300 border-indigo-700/60' },
  { id: 'explorer', label: 'Explorer', badge: 'EXPLORER', description: 'Pioneer verdadeiro sem cartas digitais', color: 'bg-cyan-950/80 text-cyan-300 border-cyan-700/60' },
  { id: 'alchemy', label: 'Alchemy', badge: 'ALCHEMY', description: 'Formato digital com mecânicas exclusivas', color: 'bg-rose-950/80 text-rose-300 border-rose-700/60' },
];

interface FormatPillsProps {
  selectedFormat: MTGAFormat | 'all';
  onSelectFormat: (format: MTGAFormat | 'all') => void;
}

export const FormatPills: React.FC<FormatPillsProps> = ({ selectedFormat, onSelectFormat }) => {
  return (
    <div className="flex items-center gap-1.5 overflow-x-auto pb-2 scrollbar-none no-scrollbar py-1">
      {FORMAT_OPTIONS.map(fmt => {
        const isSelected = selectedFormat === fmt.id;
        return (
          <button
            key={fmt.id}
            onClick={() => onSelectFormat(fmt.id)}
            className={`whitespace-nowrap px-3 py-1.5 rounded-full text-xs font-semibold tracking-wide border transition-all duration-150 flex items-center gap-1.5 ${
              isSelected
                ? `${fmt.color} ring-2 ring-purple-500/50 shadow-md scale-[1.02]`
                : 'bg-neutral-900/60 text-neutral-400 border-neutral-800 hover:border-neutral-700 hover:text-neutral-200'
            }`}
          >
            <span>{fmt.label}</span>
          </button>
        );
      })}
    </div>
  );
};
