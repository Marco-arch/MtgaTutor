import React from 'react';

interface ManaSymbolsProps {
  manaCost?: string;
  size?: 'sm' | 'md' | 'lg';
}

const COLOR_MAP: Record<string, { bg: string; text: string; label: string }> = {
  W: { bg: 'bg-amber-100 border-amber-300', text: 'text-amber-900', label: 'W' },
  U: { bg: 'bg-blue-600 border-blue-400', text: 'text-white', label: 'U' },
  B: { bg: 'bg-neutral-800 border-neutral-600', text: 'text-neutral-200', label: 'B' },
  R: { bg: 'bg-red-600 border-red-400', text: 'text-white', label: 'R' },
  G: { bg: 'bg-emerald-700 border-emerald-500', text: 'text-white', label: 'G' },
  C: { bg: 'bg-stone-500 border-stone-400', text: 'text-stone-100', label: 'C' },
};

export const ManaSymbols: React.FC<ManaSymbolsProps> = ({ manaCost, size = 'sm' }) => {
  if (!manaCost) return null;

  const symbols = manaCost.match(/\{([^\}]+)\}/g) || [];
  if (symbols.length === 0) return null;

  const sizeClass = {
    sm: 'w-4 h-4 text-[10px]',
    md: 'w-5 h-5 text-xs',
    lg: 'w-6 h-6 text-sm',
  }[size];

  return (
    <span className="inline-flex items-center gap-0.5 align-middle select-none">
      {symbols.map((sym, idx) => {
        const clean = sym.replace(/[\{\}]/g, '');
        const isNum = !isNaN(Number(clean));
        const colorConfig = COLOR_MAP[clean.toUpperCase()];

        if (colorConfig) {
          return (
            <span
              key={idx}
              className={`inline-flex items-center justify-center font-bold rounded-full border shadow-xs ${colorConfig.bg} ${colorConfig.text} ${sizeClass}`}
              title={clean}
            >
              {clean}
            </span>
          );
        }

        return (
          <span
            key={idx}
            className={`inline-flex items-center justify-center font-bold rounded-full border border-neutral-600 bg-neutral-700 text-neutral-100 shadow-xs ${sizeClass} ${isNum ? 'text-[11px]' : ''}`}
            title={clean}
          >
            {clean}
          </span>
        );
      })}
    </span>
  );
};

export const ColorIdentityDots: React.FC<{ colors: string[] }> = ({ colors }) => {
  if (!colors || colors.length === 0) {
    return (
      <span className="w-2.5 h-2.5 rounded-full bg-stone-500 border border-stone-400" title="Incolor" />
    );
  }

  return (
    <div className="inline-flex items-center gap-1">
      {colors.map((c, i) => {
        const conf = COLOR_MAP[c.toUpperCase()];
        if (!conf) return null;
        return (
          <span
            key={i}
            className={`w-2.5 h-2.5 rounded-full border ${conf.bg}`}
            title={`Cor: ${c}`}
          />
        );
      })}
    </div>
  );
};
