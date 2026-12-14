import React from 'react';

interface IconProps {
  className?: string;
}

const BASE = import.meta.env.BASE_URL;

/** Official MTG Arena Gold Coins icon. */
export const MtgaGoldIcon: React.FC<IconProps> = ({ className = 'w-5 h-5' }) => (
  <img
    src={`${BASE}icons/mtga-gold.png`}
    alt="Ouro"
    className={`${className} shrink-0 object-contain drop-shadow-[0_1px_3px_rgba(245,158,11,0.45)]`}
    draggable={false}
  />
);

/** Official MTG Arena Gem icon. */
export const MtgaGemIcon: React.FC<IconProps> = ({ className = 'w-5 h-5' }) => (
  <img
    src={`${BASE}icons/mtga-gem.png`}
    alt="Gema"
    className={`${className} shrink-0 object-contain drop-shadow-[0_1px_4px_rgba(56,189,248,0.55)]`}
    draggable={false}
  />
);

/** Official MTG Arena Wildcard card icon (Common, Uncommon, Rare, Mythic). */
export const MtgaRarityIcon: React.FC<{ rarity: string; className?: string }> = ({
  rarity,
  className = 'w-4 h-5',
}) => {
  const key = ['common', 'uncommon', 'rare', 'mythic'].includes(rarity) ? rarity : 'common';
  return (
    <img
      src={`${BASE}icons/wc-${key}.png`}
      alt={key}
      className={`${className} shrink-0 object-contain rounded-[2px] shadow-xs`}
      draggable={false}
    />
  );
};
