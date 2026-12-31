import React from 'react';
import { HelpCircle, RotateCcw, Search, SlidersHorizontal, X } from 'lucide-react';
import { ManaIcon } from './ManaSymbols';
import { MtgaRarityIcon } from './MtgaCurrencyIcons';
import { MTGA_CARD_TYPES } from './MtgaTypeIcons';
import type { SelectOption } from './CustomSelect';

/** Peças comuns das telas com filtro: mesma ordem, mesmo destaque e mesmos nomes em todo o app. */

const COLOR_CHOICES = [
  { id: 'W', label: 'Branco' },
  { id: 'U', label: 'Azul' },
  { id: 'B', label: 'Preto' },
  { id: 'R', label: 'Vermelho' },
  { id: 'G', label: 'Verde' },
  { id: 'C', label: 'Incolor' },
  { id: 'M', label: 'Multicolorido' },
];

const MANA_COSTS = ['0', '1', '2', '3', '4', '5', '6', '7+', 'X'];

export const RARITY_OPTIONS: SelectOption[] = [
  { value: '', label: 'Todas' },
  ...(
    [
      ['common', 'Comum'],
      ['uncommon', 'Incomum'],
      ['rare', 'Rara'],
      ['mythic', 'Mítica'],
    ] as const
  ).map(([value, label]) => ({
    value,
    label,
    iconNode: <MtgaRarityIcon rarity={value} className="w-3.5 h-4" />,
  })),
];

const toggleIn = (list: string[], id: string) =>
  list.includes(id) ? list.filter((x) => x !== id) : [...list, id];

export const SearchField: React.FC<{
  value: string;
  onChange: (value: string) => void;
  placeholder: string;
  icon?: React.ReactNode;
  className?: string;
}> = ({ value, onChange, placeholder, icon, className = '' }) => (
  <div className={`relative flex items-center min-w-0 ${className}`}>
    <span className="absolute left-3 pointer-events-none text-zinc-500">
      {icon ?? <Search className="w-4 h-4" />}
    </span>
    <input
      type="text"
      value={value}
      onChange={(e) => onChange(e.target.value)}
      placeholder={placeholder}
      className="w-full bg-elevated border border-white/[0.08] rounded-xl pl-9 pr-8 py-2 text-xs text-zinc-100 placeholder-zinc-500 focus:outline-hidden focus:border-accent-500/60 transition-colors"
    />
    {value && (
      <button
        type="button"
        onClick={() => onChange('')}
        aria-label="Limpar busca"
        className="absolute right-2 p-1 text-zinc-500 hover:text-zinc-300 rounded"
      >
        <X className="w-3.5 h-3.5" />
      </button>
    )}
  </div>
);

export const FilterGroup: React.FC<{ label: string; children: React.ReactNode }> = ({ label, children }) => (
  <div className="flex flex-wrap items-center gap-1.5">
    <span className="text-[11px] font-medium text-zinc-400 mr-0.5">{label}:</span>
    {children}
  </div>
);

/** Cores: sempre "exatamente estas". Incolor não combina com as outras. */
export const ColorFilter: React.FC<{
  value: string[];
  onChange: (value: string[]) => void;
  /** Mostra também Multicolorido (listas de cartas). */
  withMulti?: boolean;
}> = ({ value, onChange, withMulti = false }) => (
  <FilterGroup label="Cores">
    {COLOR_CHOICES.filter((c) => withMulti || c.id !== 'M').map((c) => {
      const active = value.includes(c.id);
      return (
        <button
          key={c.id}
          type="button"
          aria-pressed={active}
          title={c.label}
          onClick={() =>
            onChange(
              c.id === 'C' ? (active ? [] : ['C']) : toggleIn(value.filter((x) => x !== 'C'), c.id)
            )
          }
          className={`inline-flex rounded-full p-0.5 transition-all ${
            active ? 'ring-2 ring-accent-400 scale-110 shadow-md' : 'opacity-45 hover:opacity-90'
          }`}
        >
          <ManaIcon color={c.id} size="md" />
        </button>
      );
    })}
  </FilterGroup>
);

export const CostFilter: React.FC<{ value: string[]; onChange: (value: string[]) => void }> = ({
  value,
  onChange,
}) => (
  <FilterGroup label="Custo">
    {MANA_COSTS.map((cost) => {
      const active = value.includes(cost);
      return (
        <button
          key={cost}
          type="button"
          aria-pressed={active}
          title={`Custo de Mana ${cost}`}
          onClick={() => onChange(toggleIn(value, cost))}
          className={`w-6 h-6 rounded-full text-[11px] font-bold border flex items-center justify-center transition-all ${
            active
              ? 'bg-accent-500 text-zinc-950 border-accent-300 scale-110 shadow'
              : 'bg-zinc-900 border-white/[0.12] text-zinc-300 hover:border-accent-400/50'
          }`}
        >
          {cost}
        </button>
      );
    })}
  </FilterGroup>
);

export const FilterChip: React.FC<{
  active: boolean;
  onClick: () => void;
  title?: string;
  children: React.ReactNode;
}> = ({ active, onClick, title, children }) => (
  <button
    type="button"
    aria-pressed={active}
    title={title}
    onClick={onClick}
    className={`px-2.5 py-1.5 rounded-lg text-xs font-medium border inline-flex items-center gap-1.5 whitespace-nowrap transition-colors ${
      active
        ? 'bg-accent-500/20 border-accent-500/45 text-accent-200'
        : 'bg-zinc-900/70 border-white/[0.08] text-zinc-400 hover:text-zinc-200'
    }`}
  >
    {children}
  </button>
);

export const TypeFilter: React.FC<{ value: string[]; onChange: (value: string[]) => void }> = ({
  value,
  onChange,
}) => (
  <FilterGroup label="Tipos">
    {MTGA_CARD_TYPES.map(({ id, label, Icon }) => (
      <FilterChip key={id} active={value.includes(id)} onClick={() => onChange(toggleIn(value, id))}>
        <Icon className="w-3.5 h-3.5 shrink-0" />
        <span>{label}</span>
      </FilterChip>
    ))}
  </FilterGroup>
);

/** Escolha única entre poucas opções. */
export function SegmentedFilter<T extends string>({
  value,
  onChange,
  options,
}: {
  value: T;
  onChange: (value: T) => void;
  options: { id: T; label: string; title?: string }[];
}) {
  return (
    <div className="flex flex-wrap items-center gap-0.5 bg-zinc-950/70 border border-white/[0.08] rounded-xl p-0.5 text-xs">
      {options.map((o) => (
        <button
          key={o.id}
          type="button"
          aria-pressed={value === o.id}
          title={o.title}
          onClick={() => onChange(o.id)}
          className={`px-2.5 py-1 rounded-lg font-medium transition-colors ${
            value === o.id ? 'bg-accent-500/20 text-accent-200' : 'text-zinc-400 hover:text-zinc-200'
          }`}
        >
          {o.label}
        </button>
      ))}
    </div>
  );
}

export const SyntaxGuideButton: React.FC<{ onClick: () => void }> = ({ onClick }) => (
  <button
    type="button"
    onClick={onClick}
    title="Guia de pesquisa"
    className="shrink-0 h-[34px] px-3 rounded-xl bg-elevated border border-white/[0.08] text-zinc-300 hover:text-white text-xs font-semibold flex items-center gap-1.5 transition-colors"
  >
    <HelpCircle className="w-3.5 h-3.5" />
    <span>Sintaxe</span>
  </button>
);

interface FilterBarProps {
  /** Campo(s) de busca: sempre visíveis. */
  search: React.ReactNode;
  /** Botões ao lado de "Filtros" (ex.: Sintaxe). */
  actions?: React.ReactNode;
  /** Quantos filtros estão diferentes do padrão (a busca não conta). */
  activeCount: number;
  /** Também há algo a limpar fora dos filtros (texto buscado, ordenação). */
  canClear?: boolean;
  onClear: () => void;
  /** Contagem de resultados. */
  summary?: React.ReactNode;
  /** À direita do rodapé (ex.: modo de visualização). */
  footerActions?: React.ReactNode;
  /** Filtros: no celular ficam atrás do botão "Filtros". */
  children: React.ReactNode;
}

export const FilterBar: React.FC<FilterBarProps> = ({
  search,
  actions,
  activeCount,
  canClear = false,
  onClear,
  summary,
  footerActions,
  children,
}) => {
  const [open, setOpen] = React.useState(false);
  const showClear = activeCount > 0 || canClear;

  return (
    <div className="space-y-2.5 bg-surface border border-white/[0.08] rounded-2xl p-3 shadow-sm">
      <div className="flex flex-wrap md:flex-nowrap items-start gap-2 relative z-20">
        {/* Com botões extras, a busca ocupa a linha inteira no celular e os botões descem juntos. */}
        <div className={actions ? 'w-full md:w-auto md:flex-1 min-w-0' : 'flex-1 min-w-0'}>{search}</div>
        {actions}
        <button
          type="button"
          onClick={() => setOpen((v) => !v)}
          aria-expanded={open}
          className={`md:hidden shrink-0 h-[34px] px-3 rounded-xl border text-xs font-semibold flex items-center gap-1.5 transition-colors ${
            open || activeCount > 0
              ? 'bg-accent-400/10 border-accent-400/40 text-accent-200'
              : 'bg-elevated border-white/[0.08] text-zinc-300'
          }`}
        >
          <SlidersHorizontal className="w-3.5 h-3.5" />
          Filtros
          {activeCount > 0 && (
            <span className="min-w-4 h-4 px-1 rounded-full bg-accent-400 text-zinc-950 text-[11px] font-bold leading-4 text-center">
              {activeCount}
            </span>
          )}
        </button>
      </div>

      <div className={`space-y-2.5 ${open ? '' : 'hidden md:block'}`}>{children}</div>

      {(summary || showClear || footerActions) && (
        <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] text-zinc-500 pt-1.5 border-t border-white/[0.05]">
          <span>{summary}</span>
          <div className="flex items-center gap-2 ml-auto">
            {showClear && (
              <button
                type="button"
                onClick={onClear}
                className="px-2.5 py-1 rounded-lg bg-zinc-900 hover:bg-zinc-800 border border-white/[0.08] text-accent-300 hover:text-accent-200 font-semibold flex items-center gap-1 transition-colors"
              >
                <RotateCcw className="w-3 h-3" />
                <span>Limpar filtros</span>
              </button>
            )}
            {footerActions}
          </div>
        </div>
      )}
    </div>
  );
};
