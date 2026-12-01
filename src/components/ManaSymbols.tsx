import React from 'react';

interface ManaSymbolsProps {
  manaCost?: string;
  size?: 'sm' | 'md' | 'lg';
}

const COLOR_MAP: Record<
  string,
  { bg: string; border: string; iconColor: string; label: string }
> = {
  W: {
    bg: 'bg-[#F8F6D8]',
    border: 'border-[#E6DFB5]',
    iconColor: '#1E1A14',
    label: 'Branco (W)',
  },
  U: {
    bg: 'bg-[#0E68AB]',
    border: 'border-[#4FA2E0]',
    iconColor: '#FFFFFF',
    label: 'Azul (U)',
  },
  B: {
    bg: 'bg-[#2B262B]',
    border: 'border-[#6B626B]',
    iconColor: '#EAE4EA',
    label: 'Preto (B)',
  },
  R: {
    bg: 'bg-[#D3202A]',
    border: 'border-[#F26A6F]',
    iconColor: '#FFFFFF',
    label: 'Vermelho (R)',
  },
  G: {
    bg: 'bg-[#00733E]',
    border: 'border-[#33A86E]',
    iconColor: '#FFFFFF',
    label: 'Verde (G)',
  },
  C: {
    bg: 'bg-[#8F8D8B]',
    border: 'border-[#BCB9B6]',
    iconColor: '#18181B',
    label: 'Incolor (C)',
  },
  M: {
    bg: 'bg-gradient-to-br from-[#D4AF37] via-[#B8860B] to-[#8B6508]',
    border: 'border-[#F5D061]',
    iconColor: '#1E1605',
    label: 'Multicolorido (Dourado)',
  },
};

const WUBRG_ORDER: Record<string, number> = {
  W: 0,
  U: 1,
  B: 2,
  R: 3,
  G: 4,
  C: 5,
  M: 6,
};

const ManaGlyph: React.FC<{ color: string; strokeColor: string }> = ({ color, strokeColor }) => {
  switch (color) {
    case 'W':
      // Plains Sun
      return (
        <svg viewBox="0 0 24 24" className="w-[68%] h-[68%]" fill={strokeColor}>
          <circle cx="12" cy="12" r="4.5" />
          <path d="M12 2.2l1.2 3.3h-2.4L12 2.2zm0 19.6l-1.2-3.3h2.4L12 21.8zM2.2 12l3.3-1.2v2.4L2.2 12zm19.6 0l-3.3 1.2v-2.4L21.8 12zM5.07 5.07l3.18 1.5-1.68 1.68-1.5-3.18zm13.86 13.86l-3.18-1.5 1.68-1.68 1.5 3.18zm0-13.86l-1.5 3.18-1.68-1.68 3.18-1.5zM5.07 18.93l1.5-3.18 1.68 1.68-3.18 1.5z" />
        </svg>
      );
    case 'U':
      // Island Water Droplet
      return (
        <svg viewBox="0 0 24 24" className="w-[66%] h-[66%]" fill={strokeColor}>
          <path d="M12 2.5C12 2.5 6 9.8 6 14.5C6 18.1 8.7 21 12 21C15.3 21 18 18.1 18 14.5C18 9.8 12 2.5 12 2.5ZM10.2 17.5C9.1 16.9 8.5 15.7 8.7 14.4C8.8 13.8 9.3 13.5 9.8 13.7C10.1 13.9 10.2 14.3 10.1 14.7C10 15.4 10.3 16 10.9 16.4C11.3 16.6 11.4 17.1 11.1 17.4C10.9 17.7 10.5 17.7 10.2 17.5Z" />
        </svg>
      );
    case 'B':
      // Swamp Skull
      return (
        <svg viewBox="0 0 24 24" className="w-[68%] h-[68%]" fill={strokeColor}>
          <path d="M12 3C7.6 3 4.5 6.1 4.5 10.2C4.5 12.6 5.6 14.5 7.2 15.7V19C7.2 19.6 7.7 20 8.2 20H9.5V17.5H11V20H13V17.5H14.5V20H15.8C16.3 20 16.8 19.6 16.8 19V15.7C18.4 14.5 19.5 12.6 19.5 10.2C19.5 6.1 16.4 3 12 3ZM9.2 12.8C8.1 12.8 7.3 11.9 7.3 10.8C7.3 9.7 8.1 8.8 9.2 8.8C10.3 8.8 11.1 9.7 11.1 10.8C11.1 11.9 10.3 12.8 9.2 12.8ZM12 15L11 13.4H13L12 15ZM14.8 12.8C13.7 12.8 12.9 11.9 12.9 10.8C12.9 9.7 13.7 8.8 14.8 8.8C15.9 8.8 16.7 9.7 16.7 10.8C16.7 11.9 15.9 12.8 14.8 12.8Z" />
        </svg>
      );
    case 'R':
      // Mountain Flame
      return (
        <svg viewBox="0 0 24 24" className="w-[68%] h-[68%]" fill={strokeColor}>
          <path d="M13.5 2.5C13.5 2.5 14.8 5.8 12.8 8.6C11.7 10.1 10.5 10.7 10.5 10.7C10.5 10.7 10.9 8.4 9.5 6.8C9.5 6.8 6 10.2 6 14.5C6 18.2 8.7 21 12.3 21C16.2 21 18.8 18.1 18.8 14.2C18.8 9.6 15.6 5.2 13.5 2.5ZM12.2 18.5C10.4 18.5 9.2 17.2 9.2 15.4C9.2 14.1 10 12.9 11.2 12.1C11.1 13.2 11.7 14 12.6 14.3C12.6 13.2 13.2 12.2 14.1 11.6C14.8 12.5 15.2 13.7 15.2 15C15.2 17.1 13.9 18.5 12.2 18.5Z" />
        </svg>
      );
    case 'G':
      // Forest Tree
      return (
        <svg viewBox="0 0 24 24" className="w-[68%] h-[68%]" fill={strokeColor}>
          <path d="M12 2.5C9.2 2.5 7 4.7 7 7.4C7 8 7.1 8.6 7.3 9.1C5.4 9.6 4 11.3 4 13.3C4 15.7 5.9 17.6 8.3 17.6H10.7V21H13.3V17.6H15.7C18.1 17.6 20 15.7 20 13.3C20 11.3 18.6 9.6 16.7 9.1C16.9 8.6 17 8 17 7.4C17 4.7 14.8 2.5 12 2.5Z" />
        </svg>
      );
    case 'M':
      // Multicolor / Gold Ring
      return (
        <svg viewBox="0 0 24 24" className="w-[74%] h-[74%]" fill="none" stroke={strokeColor} strokeWidth="2.8">
          <circle cx="12" cy="12" r="7.2" />
        </svg>
      );
    case 'C':
    default:
      // Colorless Diamond
      return (
        <svg viewBox="0 0 24 24" className="w-[64%] h-[64%]" fill={strokeColor}>
          <path d="M12 2.5L21 12L12 21.5L3 12L12 2.5ZM12 6.8L7.3 12L12 17.2L16.7 12L12 6.8Z" />
        </svg>
      );
  }
};

export const ManaIcon: React.FC<{
  color: string;
  size?: 'xs' | 'sm' | 'md' | 'lg';
  className?: string;
}> = ({ color, size = 'sm', className = '' }) => {
  const [imgFailed, setImgFailed] = React.useState(false);
  const upper = color.toUpperCase();
  const conf = COLOR_MAP[upper];
  if (!conf) return null;

  const sizeClass = {
    xs: 'w-3.5 h-3.5',
    sm: 'w-4 h-4',
    md: 'w-5 h-5',
    lg: 'w-6 h-6',
  }[size];

  if (!imgFailed && ['W', 'U', 'B', 'R', 'G', 'C'].includes(upper)) {
    return (
      <img
        src={`https://svgs.scryfall.io/card-symbols/${upper}.svg`}
        alt={conf.label}
        title={conf.label}
        onError={() => setImgFailed(true)}
        className={`inline-block align-middle rounded-full shadow-xs shrink-0 ${sizeClass} ${className}`}
      />
    );
  }

  return (
    <span
      className={`inline-flex items-center justify-center align-middle rounded-full border box-border shadow-xs shrink-0 ${conf.bg} ${conf.border} ${sizeClass} ${className}`}
      title={conf.label}
    >
      <ManaGlyph color={upper} strokeColor={conf.iconColor} />
    </span>
  );
};

export const ManaSymbols: React.FC<ManaSymbolsProps> = ({ manaCost, size = 'sm' }) => {
  if (!manaCost) return null;

  const symbols = manaCost.match(/\{([^\}]+)\}/g) || [];
  if (symbols.length === 0) return null;

  const sizeClass = {
    sm: 'w-4 h-4 text-[11px]',
    md: 'w-5 h-5 text-xs',
    lg: 'w-6 h-6 text-sm',
  }[size];

  return (
    <span className="inline-flex items-center gap-0.5 align-middle select-none">
      {symbols.map((sym, idx) => {
        const clean = sym.replace(/[\{\}]/g, '').toUpperCase();
        const isNum = !isNaN(Number(clean));

        if (COLOR_MAP[clean]) {
          return <ManaIcon key={idx} color={clean} size={size} />;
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
      <div className="inline-flex items-center gap-1">
        <ManaIcon color="C" size="xs" />
      </div>
    );
  }

  const sorted = [...new Set(colors.map(c => c.toUpperCase()))]
    .filter(c => COLOR_MAP[c])
    .sort((a, b) => (WUBRG_ORDER[a] ?? 9) - (WUBRG_ORDER[b] ?? 9));

  if (sorted.length === 0) {
    return (
      <div className="inline-flex items-center gap-1">
        <ManaIcon color="C" size="xs" />
      </div>
    );
  }

  return (
    <div className="inline-flex items-center gap-0.5">
      {sorted.map(c => (
        <ManaIcon key={c} color={c} size="xs" />
      ))}
    </div>
  );
};

/** Texto com símbolos {X} renderizados como ícones de mana (ex.: texto de regras). */
export const ManaText: React.FC<{ text: string }> = ({ text }) => (
  <>
    {text.split(/(\{[^}]+\})/g).map((part, i) =>
      /^\{[^}]+\}$/.test(part) ? <ManaSymbols key={i} manaCost={part} size="sm" /> : part
    )}
  </>
);
