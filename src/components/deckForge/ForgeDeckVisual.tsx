import React from 'react';
import { Crown, Minus, Plus, X } from 'lucide-react';
import type { LegalCard } from '../../services/deckLegality';
import { createBasicLandCard } from '../../services/deckValidator';
import { BASIC_COLORS, isLandCard, type BasicColor, type ForgeDraft } from '../../services/deckForge';
import { CardImage } from '../CardImage';

/** Ordem dos grupos na visão do deck (o primeiro teste que bater vence). */
const VISUAL_GROUPS: { id: string; label: string; test: (t: string) => boolean }[] = [
  { id: 'creature', label: 'Criaturas', test: (t) => t.includes('creature') },
  { id: 'planeswalker', label: 'Planeswalkers', test: (t) => t.includes('planeswalker') },
  { id: 'battle', label: 'Batalhas', test: (t) => t.includes('battle') },
  { id: 'instant', label: 'Instantâneas', test: (t) => t.includes('instant') },
  { id: 'sorcery', label: 'Feitiços', test: (t) => t.includes('sorcery') },
  { id: 'artifact', label: 'Artefatos', test: (t) => t.includes('artifact') },
  { id: 'enchantment', label: 'Encantamentos', test: (t) => t.includes('enchantment') },
  { id: 'other', label: 'Outras', test: () => true },
];

const frontType = (card: LegalCard) => (card.card_faces?.[0]?.type_line || card.type_line || '').split('//')[0].toLowerCase();

interface Tile {
  card: LegalCard;
  count: number;
  owned: boolean;
  basic?: BasicColor;
}

interface Props {
  draft: ForgeDraft;
  ownedOf: (card: LegalCard) => number;
  onInspect: (card: LegalCard) => void;
  onRemove: (card: LegalCard) => void;
  onSetBasic?: (color: BasicColor, count: number) => void;
  onAddCards?: () => void;
  /** Colunas da grade de cartas de cada grupo. */
  gridClassName?: string;
}

/** Deck da Forja em imagens inteiras, uma grade por tipo de carta. */
export const ForgeDeckVisual: React.FC<Props> = ({ draft, ownedOf, onInspect, onRemove, onSetBasic, onAddCards, gridClassName = 'grid-cols-3 sm:grid-cols-4 md:grid-cols-5 xl:grid-cols-6' }) => {
  const sections = React.useMemo(() => {
    const byGroup = new Map<string, Tile[]>();
    const lands: Tile[] = [];
    const sorted = [...draft.cards].sort((a, b) => (a.cmc || 0) - (b.cmc || 0) || a.name.localeCompare(b.name));
    for (const card of sorted) {
      const tile = { card, count: 1, owned: ownedOf(card) > 0 };
      if (isLandCard(card)) {
        lands.push(tile);
        continue;
      }
      const g = VISUAL_GROUPS.find((x) => x.test(frontType(card)))!.id;
      byGroup.set(g, [...(byGroup.get(g) || []), tile]);
    }
    for (const c of BASIC_COLORS) {
      const n = draft.basics[c] || 0;
      if (n > 0) lands.push({ card: createBasicLandCard(c) as LegalCard, count: n, owned: true, basic: c });
    }
    const out: { id: string; label: string; tiles: Tile[]; total: number }[] = [];
    if (draft.commander) out.push({ id: 'commander', label: 'Comandante', tiles: [{ card: draft.commander, count: 1, owned: true }], total: 1 });
    for (const g of VISUAL_GROUPS) {
      const tiles = byGroup.get(g.id);
      if (tiles?.length) out.push({ id: g.id, label: g.label, tiles, total: tiles.length });
    }
    if (lands.length) out.push({ id: 'land', label: 'Terrenos', tiles: lands, total: lands.reduce((s, t) => s + t.count, 0) });
    return out;
  }, [draft.cards, draft.basics, draft.commander, ownedOf]);

  const onlyCommander = sections.length <= 1;

  return (
    <div className="space-y-3">
      <div className="space-y-4">
        {sections.map((s) => (
          <section key={s.id} className="min-w-0">
            <h3 className="flex items-center gap-1 text-[11px] font-bold uppercase tracking-wider text-zinc-400 mb-1.5 truncate">
              {s.id === 'commander' && <Crown className="w-3.5 h-3.5 text-accent-300 shrink-0" />}
              {s.label} <span className="text-zinc-500">({s.total})</span>
            </h3>
            <div className={`grid ${gridClassName} gap-2`}>
              {s.tiles.map((t) => (
                <div key={t.card.name} className="relative">
                  <button
                    type="button"
                    onClick={() => onInspect(t.card)}
                    className={`block w-full rounded-[4.5%/3.2%] overflow-hidden shadow-md ${
                      s.id === 'commander' ? 'ring-2 ring-accent-400/70' : t.owned ? '' : 'ring-2 ring-rose-500/80'
                    }`}
                    title={t.owned ? t.card.name : `${t.card.name}: precisa craftar`}
                  >
                    <CardImage card={t.card} alt={t.card.name} version="normal" className="w-full aspect-[488/680] object-cover" />
                  </button>
                  {t.basic && onSetBasic ? (
                    <div className="absolute bottom-1 right-1 flex items-center gap-0.5 rounded-full bg-zinc-950/95 border border-white/25 px-1 py-0.5 shadow">
                      <button
                        type="button"
                        onClick={() => onSetBasic(t.basic!, Math.max(0, t.count - 1))}
                        className="w-5 h-5 inline-flex items-center justify-center rounded-full text-zinc-200 hover:text-rose-300"
                        aria-label={`Tirar ${t.card.name}`}
                      >
                        <Minus className="w-3 h-3" />
                      </button>
                      <span className="text-[11px] font-bold text-white tabular-nums px-0.5">{t.count}</span>
                      <button
                        type="button"
                        onClick={() => onSetBasic(t.basic!, Math.min(99, t.count + 1))}
                        className="w-5 h-5 inline-flex items-center justify-center rounded-full text-zinc-200 hover:text-emerald-300"
                        aria-label={`Pôr ${t.card.name}`}
                      >
                        <Plus className="w-3 h-3" />
                      </button>
                    </div>
                  ) : (
                    t.count > 1 && (
                      <span className="absolute bottom-[4%] right-[4%] px-1.5 rounded bg-zinc-950/90 border border-white/20 text-[11px] font-bold text-white tabular-nums pointer-events-none">
                        ×{t.count}
                      </span>
                    )
                  )}
                  {!t.owned && (
                    <span className="absolute bottom-[4%] left-[4%] px-1 rounded bg-rose-600/90 text-[9px] font-bold text-white pointer-events-none">Craftar</span>
                  )}
                  {s.id !== 'commander' && !t.basic && (
                    <button
                      type="button"
                      onClick={() => onRemove(t.card)}
                      className="absolute bottom-1 right-1 w-6 h-6 inline-flex items-center justify-center rounded-full bg-zinc-900 border border-white/25 text-zinc-300 hover:text-rose-300 shadow"
                      aria-label={`Remover ${t.card.name}`}
                    >
                      <X className="w-3 h-3" />
                    </button>
                  )}
                </div>
              ))}
            </div>
          </section>
        ))}
      </div>

      {onlyCommander && onAddCards && (
        <button
          type="button"
          onClick={onAddCards}
          className="w-full inline-flex items-center justify-center gap-1.5 px-4 py-3 rounded-2xl border border-dashed border-accent-400/40 text-accent-200 text-sm font-bold hover:bg-accent-400/10"
        >
          <Plus className="w-4 h-4" /> Adicionar cartas da coleção
        </button>
      )}
    </div>
  );
};
