import React, { useEffect, useRef, useState } from 'react';
import { ChevronDown, Check, Search, X, Info } from 'lucide-react';

export interface SelectOption {
  value: string;
  label: string;
  description?: string;
  iconUrl?: string;
  iconNode?: React.ReactNode;
}

interface CustomSelectProps {
  value: string;
  onChange: (value: string) => void;
  options: SelectOption[];
  placeholder?: string;
  prefix?: string;
  searchable?: boolean;
  className?: string;
  title?: string;
  /** Multisseleção: `value` vira lista separada por vírgula; a opção '' / 'all' limpa tudo. */
  multiple?: boolean;
}

const ALL_VALUES = new Set(['', 'all', 'any']);

/** Converte o valor de um CustomSelect `multiple` em lista (vazia = todos). */
export function parseMulti(value: string): string[] {
  return value.split(',').filter((v) => !ALL_VALUES.has(v));
}

export const CustomSelect: React.FC<CustomSelectProps> = ({
  value,
  onChange,
  options,
  placeholder = 'Selecionar...',
  prefix,
  searchable = false,
  className = '',
  title,
  multiple = false,
}) => {
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState('');
  const [infoText, setInfoText] = useState<string | null>(null);
  const containerRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const handleClickOutside = (e: MouseEvent) => {
      if (containerRef.current && !containerRef.current.contains(e.target as Node)) {
        setOpen(false);
      }
    };
    if (open) {
      document.addEventListener('mousedown', handleClickOutside);
      if (typeof window !== 'undefined' && window.innerWidth < 640) {
        document.body.style.overflow = 'hidden';
      }
    }
    return () => {
      document.removeEventListener('mousedown', handleClickOutside);
      document.body.style.overflow = '';
    };
  }, [open]);

  const allOption = options.find((o) => ALL_VALUES.has(o.value));
  const selectedValues = multiple ? parseMulti(value) : [value];
  const selectedOption = multiple
    ? selectedValues.length
      ? options.find((o) => o.value === selectedValues[0])
      : allOption
    : options.find((o) => o.value === value);
  const hasDescriptions = options.some((o) => Boolean(o.description));
  const extra = multiple && selectedValues.length > 1 ? ` +${selectedValues.length - 1}` : '';
  const triggerLabel = selectedOption ? selectedOption.label + extra : placeholder;
  const isOptSelected = (v: string) =>
    multiple ? (ALL_VALUES.has(v) ? selectedValues.length === 0 : selectedValues.includes(v)) : v === value;
  const pick = (v: string) => {
    if (!multiple) {
      onChange(v);
      setOpen(false);
      return;
    }
    const clear = allOption?.value ?? '';
    if (ALL_VALUES.has(v)) {
      onChange(clear);
      return;
    }
    const next = selectedValues.includes(v)
      ? selectedValues.filter((x) => x !== v)
      : [...selectedValues, v];
    onChange(next.length ? next.join(',') : clear);
  };
  const displayTrigger = prefix ? `${prefix}: ${triggerLabel}` : triggerLabel;
  const filteredOptions =
    searchable && query.trim()
      ? options.filter((o) =>
          o.label.toLowerCase().includes(query.trim().toLowerCase())
        )
      : options;

  const renderIcon = (opt?: SelectOption) => {
    if (!opt) return null;
    if (opt.iconNode) return <span className="shrink-0 flex items-center">{opt.iconNode}</span>;
    if (opt.iconUrl) {
      return (
        <img
          src={opt.iconUrl}
          alt=""
          className="w-4 h-4 shrink-0 invert opacity-85"
          loading="lazy"
        />
      );
    }
    return null;
  };

  return (
    <div ref={containerRef} className={`relative ${className}`}>
      <button
        type="button"
        title={title}
        onClick={() => {
          setOpen((prev) => !prev);
          setQuery('');
        }}
        className="w-full min-w-0 px-3 py-2 bg-[#161923]/95 hover:bg-[#1d212e] border border-white/[0.1] hover:border-accent-500/40 rounded-xl text-xs font-medium text-zinc-100 flex items-center justify-between gap-2 shadow-sm transition-all cursor-pointer"
      >
        <span className="flex items-center gap-1.5 min-w-0 flex-1">
          {renderIcon(selectedOption)}
          <span className="truncate">{displayTrigger}</span>
        </span>
        <ChevronDown
          className={`w-3.5 h-3.5 text-zinc-400 shrink-0 transition-transform duration-150 ${
            open ? 'rotate-180 text-accent-400' : ''
          }`}
        />
      </button>

      {open && (
        <>
          {/* Mobile backdrop */}
          <div
            className="fixed inset-0 z-40 bg-black/60 backdrop-blur-[2px] sm:hidden touch-none"
            onClick={() => setOpen(false)}
          />

          <div className="fixed inset-x-3 bottom-3 z-50 sm:absolute sm:inset-x-auto sm:bottom-auto sm:top-full sm:left-0 sm:mt-1.5 sm:w-[300px] bg-surface/98 backdrop-blur-md border border-white/[0.12] rounded-2xl sm:rounded-xl shadow-[0_12px_36px_rgba(0,0,0,0.75)] ring-1 ring-black/40 overflow-hidden flex flex-col max-h-[50vh] sm:max-h-72">
            <div className="flex items-center justify-between px-3 py-2 border-b border-white/[0.08] sm:hidden">
              <span className="text-xs font-semibold text-zinc-300">
                {title || 'Selecionar opção'}
              </span>
              <button
                type="button"
                onClick={() => setOpen(false)}
                className="p-1 rounded-lg text-zinc-400 hover:text-white"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {searchable && (
              <div className="p-2 border-b border-white/[0.08] shrink-0">
                <div className="relative">
                  <Search className="w-3.5 h-3.5 text-zinc-500 absolute left-2.5 top-1/2 -translate-y-1/2" />
                  <input
                    type="text"
                    value={query}
                    onChange={(e) => setQuery(e.target.value)}
                    placeholder="Buscar..."
                    autoFocus
                    className="w-full pl-8 pr-2.5 py-1.5 bg-zinc-950 border border-white/[0.08] rounded-lg text-xs text-zinc-100 placeholder-zinc-500 focus:outline-none focus:border-accent-500/60"
                  />
                </div>
              </div>
            )}

            <div
              className="overflow-y-auto overscroll-contain py-1 flex-1"
              onMouseLeave={() => setInfoText(null)}
            >
              {filteredOptions.length === 0 ? (
                <div className="px-3 py-3 text-xs text-zinc-500 text-center">
                  Nenhuma opção encontrada
                </div>
              ) : (
                filteredOptions.map((opt) => {
                  const isSelected = isOptSelected(opt.value);
                  return (
                    <div
                      key={opt.value}
                      className={`w-full px-3 py-2 text-left text-xs flex items-center justify-between gap-2 transition-colors ${
                        isSelected
                          ? 'bg-accent-600/20 text-accent-200 font-semibold'
                          : 'text-zinc-300 hover:bg-white/[0.06] hover:text-white'
                      }`}
                    >
                      <button
                        type="button"
                        onClick={() => {
                          pick(opt.value);
                          setInfoText(null);
                        }}
                        className="flex items-center gap-2 min-w-0 flex-1 text-left cursor-pointer"
                      >
                        {renderIcon(opt)}
                        <span className="truncate">{opt.label}</span>
                      </button>

                      <span className="flex items-center gap-1.5 shrink-0">
                        {opt.description && (
                          <button
                            type="button"
                            onMouseEnter={() => setInfoText(opt.description!)}
                            onTouchStart={(e) => {
                              e.stopPropagation();
                              setInfoText((prev) =>
                                prev === opt.description ? null : opt.description!
                              );
                            }}
                            onClick={(e) => {
                              e.stopPropagation();
                              setInfoText((prev) =>
                                prev === opt.description ? null : opt.description!
                              );
                            }}
                            className="p-0.5 rounded-full text-zinc-400 hover:text-sky-300 hover:bg-sky-500/15 transition-colors"
                          >
                            <Info className="w-3.5 h-3.5" />
                          </button>
                        )}
                        {isSelected && (
                          <Check className="w-3.5 h-3.5 text-accent-400 shrink-0" />
                        )}
                      </span>
                    </div>
                  );
                })
              )}
            </div>

            {multiple && (
              <div className="px-2 py-2 border-t border-white/[0.08] flex items-center justify-between gap-2 shrink-0">
                <span className="text-[11px] text-zinc-400 pl-1">
                  {selectedValues.length ? `${selectedValues.length} selecionado(s)` : 'Escolha um ou mais'}
                </span>
                <button
                  type="button"
                  onClick={() => setOpen(false)}
                  className="px-3 py-1.5 rounded-lg bg-accent-600 hover:bg-accent-500 text-white text-xs font-semibold"
                >
                  Concluir
                </button>
              </div>
            )}

            {hasDescriptions && (
              <div className="px-3 py-2 h-[60px] flex items-center bg-sky-950/90 border-t border-sky-500/30 text-[11px] leading-snug shrink-0 overflow-hidden">
                {infoText ? (
                  <span className="text-sky-100 line-clamp-2">{infoText}</span>
                ) : (
                  <span className="text-sky-300/60">Passe o mouse ou toque em (i) para ver a descrição</span>
                )}
              </div>
            )}
          </div>
        </>
      )}
    </div>
  );
};
