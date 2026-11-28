import React from 'react';
import { MtgaRarityIcon } from './MtgaCurrencyIcons';
import type { MTGARarity } from '../types';

interface OwnershipBadgeProps {
  ownedCount: number;
  rarity?: MTGARarity | 'unknown' | string;
  showMissing?: boolean;
  className?: string;
}

export const OwnershipBadge: React.FC<OwnershipBadgeProps> = ({
  ownedCount,
  rarity = 'unknown',
  showMissing = true,
  className = '',
}) => {
  if (ownedCount > 0) {
    return (
      <span
        className={`inline-flex items-center gap-1 px-1.5 py-0.5 rounded-md text-[11px] font-bold bg-emerald-600/95 text-white border border-emerald-400/40 shadow-sm tabular-nums ${className}`}
        title={`Você possui ${ownedCount}x na coleção`}
      >
        {ownedCount}x
      </span>
    );
  }

  if (!showMissing) return null;

  const validRarity =
    rarity === 'mythic' || rarity === 'rare' || rarity === 'uncommon' || rarity === 'common'
      ? rarity
      : null;

  return (
    <span
      className={`inline-flex items-center gap-1 px-1.5 py-0.5 rounded-md text-[11px] font-bold bg-zinc-950/90 text-rose-200 border border-rose-500/40 shadow-sm ${className}`}
      title="Carta faltando na sua coleção"
    >
      {validRarity && <MtgaRarityIcon rarity={validRarity} className="w-3 h-3 shrink-0" />}
      <span>Falta</span>
    </span>
  );
};
