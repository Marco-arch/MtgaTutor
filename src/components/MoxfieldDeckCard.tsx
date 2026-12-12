import React from 'react';
import type { MoxfieldDeckSummary } from '../services/moxfieldSearch';
import type { DeckCraftingReport } from '../types';
import { ColorIdentityDots } from './ManaSymbols';
import { MtgaRarityIcon } from './MtgaCurrencyIcons';
import { Heart, Eye, Loader2, CheckCircle2 } from 'lucide-react';

interface MoxfieldDeckCardProps {
  deck: MoxfieldDeckSummary;
  isLoading?: boolean;
  craftingReport?: DeckCraftingReport | null;
  onSelect: (deck: MoxfieldDeckSummary) => void;
}

const FORMAT_LABELS: Record<string, string> = {
  brawl: 'Brawl',
  standard_brawl: 'Standard Brawl',
  timeless: 'Timeless',
  standard: 'Standard',
  historic: 'Histórico',
  explorer: 'Explorer',
  alchemy: 'Alchemy',
};

const formatRelativeTime = (isoDate?: string): string | null => {
  if (!isoDate) return null;
  const ts = Date.parse(isoDate);
  if (Number.isNaN(ts)) return null;
  const diffSec = Math.max(0, Math.floor((Date.now() - ts) / 1000));
  if (diffSec < 60) return 'agora';
  const diffMin = Math.floor(diffSec / 60);
  if (diffMin < 60) return `há ${diffMin}m`;
  const diffHours = Math.floor(diffMin / 60);
  if (diffHours < 24) return `há ${diffHours}h`;
  const diffDays = Math.floor(diffHours / 24);
  if (diffDays < 30) return `há ${diffDays}d`;
  const diffMonths = Math.floor(diffDays / 30);
  if (diffMonths < 12) return `há ${diffMonths} ${diffMonths > 1 ? 'meses' : 'mês'}`;
  return `há ${Math.floor(diffMonths / 12)}a`;
};

export const MoxfieldDeckCard: React.FC<MoxfieldDeckCardProps> = ({
  deck,
  isLoading,
  craftingReport,
  onSelect,
}) => {
  const [imgError, setImgError] = React.useState(false);

  return (
    <div
      onClick={() => !isLoading && onSelect(deck)}
      className="group relative flex flex-col rounded-xl overflow-hidden bg-surface hover:bg-elevated border border-white/[0.07] hover:border-white/[0.16] transition-all duration-200 cursor-pointer"
    >
      {/* Art Crop Banner */}
      <div className="relative h-28 w-full overflow-hidden bg-zinc-950">
        {deck.artCropUrl && !imgError ? (
          <img
            src={deck.artCropUrl}
            alt={deck.name}
            loading="lazy"
            onError={() => setImgError(true)}
            className="w-full h-full object-cover object-[50%_25%] filter brightness-[0.82] group-hover:scale-[1.03] transition-transform duration-300"
          />
        ) : (
          <div className="w-full h-full bg-gradient-to-br from-zinc-900 via-surface to-zinc-950" />
        )}
        <div className="absolute inset-0 bg-gradient-to-t from-surface via-surface/35 to-black/25" />

        {/* Loading indicator */}
        {isLoading && (
          <div className="absolute inset-0 bg-black/60 backdrop-blur-[2px] flex items-center justify-center">
            <Loader2 className="w-6 h-6 text-accent-400 animate-spin" />
          </div>
        )}

        {/* Top Badges */}
        <div className="absolute top-2.5 left-2.5 right-2.5 flex items-center justify-between">
          {deck.format === 'brawl' && deck.isCompetitive ? (
            <span className="px-2 py-0.5 rounded-md text-[11px] font-bold tracking-wider uppercase bg-accent-500/20 backdrop-blur-md text-accent-300 border border-accent-500/40">
              Competitive Brawl
            </span>
          ) : (
            <span className="px-2 py-0.5 rounded-md text-[11px] font-semibold tracking-wider uppercase bg-black/65 backdrop-blur-md text-zinc-200 border border-white/[0.1]">
              {FORMAT_LABELS[deck.format] || deck.format}
            </span>
          )}

          <div className="px-1.5 py-0.5 rounded-md bg-black/65 backdrop-blur-md border border-white/[0.08]">
            <ColorIdentityDots colors={deck.colorIdentity} />
          </div>
        </div>
      </div>

      {/* Body info */}
      <div className="p-3 flex-1 flex flex-col justify-between space-y-2">
        <div>
          <h3 className="text-sm font-bold text-white group-hover:text-accent-300 transition-colors line-clamp-1">
            {deck.name}
          </h3>
          <p className="text-[11px] text-zinc-400 mt-0.5 truncate">
            por <span className="text-zinc-300">{deck.authorName}</span>
            {formatRelativeTime(deck.lastUpdatedAtUtc) && (
              <span className="text-zinc-500"> • {formatRelativeTime(deck.lastUpdatedAtUtc)}</span>
            )}
          </p>
        </div>

        {/* Footer */}
        <div className="pt-2 border-t border-white/[0.05] flex items-center justify-between text-[11px] text-zinc-400">
          <div className="flex items-center gap-1.5 flex-wrap">
            <span>{deck.mainboardCount} cartas</span>
            {craftingReport?.canCraft && (
              <span className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded bg-emerald-500/15 border border-emerald-500/30 text-emerald-300 text-[11px] font-semibold">
                <CheckCircle2 className="w-2.5 h-2.5" />
                Craftável
              </span>
            )}
            {craftingReport?.missingCommanders && craftingReport.missingCommanders.length > 0 && (
              <span
                className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded bg-amber-500/15 border border-amber-500/30 text-amber-300 text-[11px] font-semibold"
                title="Você não possui o comandante deste deck"
              >
                Falta o comandante
              </span>
            )}
            {craftingReport &&
              (craftingReport.missingWildcards.mythic > 0 ||
                craftingReport.missingWildcards.rare > 0 ||
                craftingReport.missingWildcards.uncommon > 0 ||
                craftingReport.missingWildcards.common > 0) && (
                <span
                  className="inline-flex items-center gap-1.5 px-1.5 py-0.5 rounded bg-zinc-900/90 border border-white/[0.08] text-zinc-300 text-[11px] font-medium"
                  title="Coringas faltando para completar este deck"
                >
                  <span className="text-zinc-400">Faltam:</span>
                  {(['mythic', 'rare', 'uncommon', 'common'] as const).map(rar => {
                    const qty = craftingReport.missingWildcards[rar];
                    if (!qty) return null;
                    return (
                      <span key={rar} className="inline-flex items-center gap-0.5 font-semibold">
                        <MtgaRarityIcon rarity={rar} className="w-2.5 h-3" />
                        {qty}
                      </span>
                    );
                  })}
                </span>
              )}
          </div>
          <div className="flex items-center gap-2.5 text-zinc-400">
            <span className="flex items-center gap-1">
              <Heart className="w-3 h-3 text-rose-400/80" />
              {deck.likeCount}
            </span>
            <span className="flex items-center gap-1">
              <Eye className="w-3 h-3 text-zinc-500" />
              {deck.viewCount >= 1000 ? `${(deck.viewCount / 1000).toFixed(1)}k` : deck.viewCount}
            </span>
          </div>
        </div>
      </div>
    </div>
  );
};
