import React from 'react';
import type { MTGAFormat } from '../types';

export interface FormatOption {
  id: MTGAFormat | 'all';
  label: string;
  badge: string;
  description: string;
}

export const FORMAT_OPTIONS: FormatOption[] = [
  { id: 'all', label: 'Todos', badge: 'TODOS', description: 'Todos os formatos' },
  { id: 'brawl', label: 'Brawl 100', badge: 'BRAWL', description: 'Historic Brawl / Competitive Brawl (100 cartas)' },
  { id: 'timeless', label: 'Timeless', badge: 'TIMELESS', description: 'Formato irrestrito do MTGA' },
  { id: 'historic', label: 'Historic', badge: 'HISTORIC', description: 'Coleções digitais e físicas do Arena' },
  { id: 'standard', label: 'Standard', badge: 'STANDARD', description: 'Formato rotativo oficial' },
  { id: 'standard_brawl', label: 'Std Brawl', badge: 'S.BRAWL', description: 'Brawl Standard (60 cartas)' },
  { id: 'explorer', label: 'Explorer', badge: 'EXPLORER', description: 'Pioneer fiel sem cartas digitais' },
  { id: 'alchemy', label: 'Alchemy', badge: 'ALCHEMY', description: 'Formato digital com rebalanceamentos' },
  { id: 'limited', label: 'Limited', badge: 'LIMITED', description: 'Draft / Selado (40+ cartas)' },
];

interface FormatPillsProps {
  selectedFormat: MTGAFormat | 'all';
  onSelectFormat: (format: MTGAFormat | 'all') => void;
}

export const FormatPills: React.FC<FormatPillsProps> = ({ selectedFormat, onSelectFormat }) => {
  return (
    <div className="flex items-center gap-2 overflow-x-auto pb-1.5 scrollbar-none no-scrollbar py-0.5">
      {FORMAT_OPTIONS.map(fmt => {
        const isSelected = selectedFormat === fmt.id;
        return (
          <button
            key={fmt.id}
            onClick={() => onSelectFormat(fmt.id)}
            className={`whitespace-nowrap px-3.5 py-1.5 rounded-full text-xs font-medium transition-all duration-150 shrink-0 ${
              isSelected
                ? 'bg-zinc-100 text-zinc-950 font-semibold shadow-xs'
                : 'bg-zinc-900/80 text-zinc-400 hover:text-zinc-200 hover:bg-zinc-800/80 border border-white/[0.06]'
            }`}
          >
            {fmt.label}
          </button>
        );
      })}
    </div>
  );
};
