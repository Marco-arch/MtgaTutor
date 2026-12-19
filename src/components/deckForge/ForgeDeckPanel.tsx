import React from 'react';
import {
  ArrowUp,
  Download,
  Eraser,
  Minus,
  Mountain,
  Plus,
  Repeat2,
  Save,
  Sparkles,
  Target,
  Trash2,
  X,
} from 'lucide-react';
import type { PlayerInventory } from '../../types';
import { ForgeDeckVisual } from './ForgeDeckVisual';
import type { LegalCard } from '../../services/deckLegality';
import { MECHANICS_BY_ID, type MechanicId } from '../../services/cardMechanics';
import {
  BASIC_COLORS,
  FORGE_DECK_SIZE,
  averageCmc,
  basicFetchers,
  basicsTotal,
  colorBalance,
  commanderColors,
  countMechanics,
  draftTotal,
  isLandCard,
  idealLandCount,
  manaCurve,
  targetsForColors,
  wildcardNeeds,
  wildcardShortfall,
  type BasicColor,
  BASIC_LABEL,
  type Classifier,
  type ForgeDraft,
} from '../../services/deckForge';
import { CardImage } from '../CardImage';
import { ManaIcon } from '../ManaSymbols';
import { MtgaRarityIcon } from '../MtgaCurrencyIcons';

/** Fontes de mana por cor dos terrenos atuais, ao lado do que as mágicas pedem. */
function ColorBalanceBars({ draft }: { draft: ForgeDraft }) {
  const rows = colorBalance(draft);
  if (!rows.length) return null;
  const totalSources = rows.reduce((a, r) => a + r.sources, 0) || 1;
  return (
    <div className="rounded-lg border border-white/[0.06] bg-zinc-950/60 px-2.5 py-2 space-y-1.5" title="Terrenos que geram cada cor (fontes) comparados com a fatia de símbolos de mana das mágicas.">
      <div className="flex items-center justify-between text-[10px] text-zinc-500 font-semibold uppercase tracking-wide">
        <span>Cores dos terrenos</span>
        <span>fontes · mágicas</span>
      </div>
      {rows.map((r) => {
        const srcPct = Math.round((r.sources / totalSources) * 100);
        const spellPct = Math.round(r.share * 100);
        const low = r.share > 0 && r.sources / totalSources < r.share - 0.12;
        return (
          <div key={r.color} className="flex items-center gap-2">
            <ManaIcon color={r.color} size="xs" />
            <div className="flex-1 h-1.5 rounded-full bg-white/[0.06] overflow-hidden">
              <div className={`h-full rounded-full ${low ? 'bg-amber-400' : 'bg-accent-400'}`} style={{ width: `${srcPct}%` }} />
            </div>
            <span className={`text-[11px] tabular-nums w-20 text-right ${low ? 'text-amber-300' : 'text-zinc-300'}`}>
              {r.sources} · {spellPct}%
            </span>
          </div>
        );
      })}
    </div>
  );
}

interface ForgeDeckPanelProps {
  draft: ForgeDraft;
  classify: Classifier;
  ownedOf: (card: LegalCard) => number;
  inventory?: PlayerInventory;
  activeMechanic: MechanicId | null;
  onSelectMechanic: (id: MechanicId) => void;
  onRename: (name: string) => void;
  onRemoveCard: (card: LegalCard) => void;
  onInspectCard: (card: LegalCard) => void;
  onChangeCommander: () => void;
  onSetBasic: (color: BasicColor, count: number) => void;
  onAutoBasics: () => void;
  onSetAutoLands: (on: boolean) => void;
  onSetKeepLandCount: (on: boolean) => void;
  onSuggest: () => void;
  onSave: () => void;
  onExport: () => void;
  onClear: () => void;
  onClose?: () => void;
}

const TYPE_GROUPS: { id: string; label: string; test: (t: string) => boolean }[] = [
  { id: 'creature', label: 'Criaturas', test: (t) => t.includes('creature') },
  { id: 'planeswalker', label: 'Planeswalkers', test: (t) => t.includes('planeswalker') },
  { id: 'instant', label: 'Instantâneas', test: (t) => t.includes('instant') },
  { id: 'sorcery', label: 'Feitiços', test: (t) => t.includes('sorcery') },
  { id: 'artifact', label: 'Artefatos', test: (t) => t.includes('artifact') },
  { id: 'enchantment', label: 'Encantamentos', test: (t) => t.includes('enchantment') },
  { id: 'land', label: 'Terrenos', test: (t) => /\bland\b/.test(t) },
  { id: 'other', label: 'Outras', test: () => true },
];


function groupOf(card: LegalCard): string {
  if (isLandCard(card)) return 'land';
  const t = (card.card_faces?.[0]?.type_line || card.type_line || '').split('//')[0].toLowerCase();
  return TYPE_GROUPS.find((g) => g.test(t))!.id;
}

const DECK_VIEW_KEY = 'mtgatutor_forge_deck_view';

export const ForgeDeckPanel: React.FC<ForgeDeckPanelProps> = ({
  draft,
  classify,
  ownedOf,
  inventory,
  activeMechanic,
  onSelectMechanic,
  onRename,
  onRemoveCard,
  onInspectCard,
  onChangeCommander,
  onSetBasic,
  onAutoBasics,
  onSetAutoLands,
  onSetKeepLandCount,
  onSuggest,
  onSave,
  onExport,
  onClear,
  onClose,
}) => {
  const [deckView, setDeckView] = React.useState<'images' | 'list'>(() =>
    localStorage.getItem(DECK_VIEW_KEY) === 'list' ? 'list' : 'images'
  );
  const [quickRemove, setQuickRemove] = React.useState(false);
  const topRef = React.useRef<HTMLDivElement>(null);
  const targetsRef = React.useRef<HTMLDivElement>(null);
  const curveRef = React.useRef<HTMLDivElement>(null);
  const landsRef = React.useRef<HTMLDivElement>(null);
  const cardsRef = React.useRef<HTMLDivElement>(null);
  const jumpTo = (ref: React.RefObject<HTMLDivElement | null>) =>
    ref.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  const changeDeckView = (v: 'images' | 'list') => {
    setDeckView(v);
    if (v === 'list') setQuickRemove(false);
    localStorage.setItem(DECK_VIEW_KEY, v);
  };
  const total = draftTotal(draft);
  const colors = commanderColors(draft);
  const counts = React.useMemo(() => countMechanics(draft, classify), [draft, classify]);
  const targets = targetsForColors(colors);
  const curve = React.useMemo(() => manaCurve(draft), [draft]);
  const curveMax = Math.max(1, ...curve);
  const avg = averageCmc(draft);
  const need = wildcardNeeds(draft, ownedOf);
  const short = wildcardShortfall(need, inventory);
  const needTotal = need.common + need.uncommon + need.rare + need.mythic;
  const free = FORGE_DECK_SIZE - total;

  const groups = React.useMemo(() => {
    const map = new Map<string, LegalCard[]>();
    for (const c of draft.cards) {
      const g = groupOf(c);
      map.set(g, [...(map.get(g) || []), c]);
    }
    for (const list of map.values()) list.sort((a, b) => (a.cmc || 0) - (b.cmc || 0) || a.name.localeCompare(b.name));
    return TYPE_GROUPS.filter((g) => map.has(g.id)).map((g) => ({ ...g, cards: map.get(g.id)! }));
  }, [draft.cards]);

  const basicColors = BASIC_COLORS.filter((c) => (c === 'C' ? colors.length === 0 : colors.includes(c)));

  return (
    <div ref={topRef} className="flex flex-col gap-3 scroll-mt-4">
      {/* Comandante + nome */}
      <div className="flex items-start gap-3">
        {draft.commander ? (
          <button
            type="button"
            onClick={() => onInspectCard(draft.commander!)}
            className="shrink-0 w-16 rounded-lg overflow-hidden ring-1 ring-accent-400/40"
            title="Ver comandante"
          >
            <CardImage card={draft.commander} alt={draft.commander.name} version="small" className="w-full aspect-[488/680] object-cover" />
          </button>
        ) : null}
        <div className="flex-1 min-w-0 space-y-1.5">
          <input
            value={draft.name}
            onChange={(e) => onRename(e.target.value)}
            placeholder={draft.commander ? `${draft.commander.name.split(' // ')[0]} (Forja)` : 'Nome do deck'}
            className="w-full bg-zinc-950/70 border border-white/[0.08] rounded-lg px-2.5 py-1.5 text-sm text-white placeholder:text-zinc-500 focus:outline-none focus:border-accent-400/60"
          />
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={onChangeCommander}
              className="inline-flex items-center gap-1 text-[11px] font-semibold text-zinc-400 hover:text-accent-300"
            >
              <Repeat2 className="w-3.5 h-3.5" /> Trocar comandante
            </button>
            <span className="flex gap-0.5">
              {colors.map((c) => (
                <ManaIcon key={c} color={c} size="xs" />
              ))}
            </span>
          </div>
        </div>
        {onClose && (
          <button type="button" onClick={onClose} className="p-1.5 rounded-lg text-zinc-400 hover:text-white hover:bg-white/5" aria-label="Fechar painel">
            <X className="w-5 h-5" />
          </button>
        )}
      </div>

      {/* Ações */}
      <div className="flex gap-2">
        <button
          type="button"
          onClick={onSave}
          disabled={!draft.commander}
          className="flex-1 inline-flex items-center justify-center gap-1.5 px-2 py-2 rounded-xl bg-accent-400 hover:bg-accent-300 text-zinc-950 text-xs font-bold disabled:opacity-40"
        >
          <Save className="w-4 h-4" /> Salvar
        </button>
        <button
          type="button"
          onClick={onExport}
          disabled={!draft.commander}
          className="flex-1 inline-flex items-center justify-center gap-1.5 px-2 py-2 rounded-xl bg-elevated border border-white/[0.08] hover:border-accent-400/40 text-zinc-100 text-xs font-bold disabled:opacity-40"
        >
          <Download className="w-4 h-4" /> Exportar
        </button>
        <button
          type="button"
          onClick={onClear}
          className="flex-1 inline-flex items-center justify-center gap-1.5 px-2 py-2 rounded-xl border border-white/[0.08] text-zinc-400 hover:text-rose-300 hover:border-rose-400/40 text-xs font-bold"
          title="Recomeçar do zero"
        >
          {draft.cards.length ? <Trash2 className="w-4 h-4" /> : <Eraser className="w-4 h-4" />} Recomeçar
        </button>
      </div>

      {/* Contador fixo ao rolar o deck + atalhos de seção */}
      <div className="sticky top-0 z-20 -mx-4 px-4 lg:-mx-3.5 lg:px-3.5 py-2 bg-surface/95 backdrop-blur-md border-b border-white/[0.07] space-y-1.5">
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2 min-w-0">
            <span className="text-xs font-semibold text-zinc-400">Cartas</span>
            <span
              className={`px-1.5 py-0.5 rounded-md text-[10px] font-bold ${
                total === FORGE_DECK_SIZE
                  ? 'bg-emerald-500/15 text-emerald-300'
                  : free < 0
                    ? 'bg-red-500/15 text-red-300'
                    : 'bg-white/[0.06] text-zinc-400'
              }`}
            >
              {total === FORGE_DECK_SIZE ? 'No limite' : free < 0 ? `${-free} acima` : `Faltam ${free}`}
            </span>
          </div>
          <span className={`text-lg font-bold tabular-nums leading-none ${total === FORGE_DECK_SIZE ? 'text-emerald-400' : free < 0 ? 'text-red-400' : 'text-white'}`}>
            {total}
            <span className="text-zinc-500 text-sm">/{FORGE_DECK_SIZE}</span>
          </span>
        </div>
        {free < 0 && <p className="text-[11px] text-red-300">{-free} carta(s) acima do limite: remova para fechar em {FORGE_DECK_SIZE}.</p>}
        <div className="h-1.5 rounded-full bg-zinc-800 overflow-hidden">
          <div
            className={`h-full transition-all ${total === FORGE_DECK_SIZE ? 'bg-emerald-400' : free < 0 ? 'bg-red-400' : 'bg-accent-400'}`}
            style={{ width: `${Math.min(100, (total / FORGE_DECK_SIZE) * 100)}%` }}
          />
        </div>
        <div className="flex items-center gap-1 overflow-x-auto no-scrollbar pt-0.5">
          <button
            type="button"
            onClick={() => jumpTo(topRef)}
            className="shrink-0 inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-white/[0.04] hover:bg-white/[0.09] text-[10px] font-semibold text-zinc-400 hover:text-white"
            title="Voltar ao topo do deck"
          >
            <ArrowUp className="w-2.5 h-2.5" /> Topo
          </button>
          {(
            [
              ['Metas', targetsRef],
              ['Curva', curveRef],
              ['Terrenos', landsRef],
              ['Cartas', cardsRef],
            ] as const
          ).map(([label, ref]) => (
            <button
              key={label}
              type="button"
              onClick={() => jumpTo(ref)}
              className="shrink-0 px-2 py-0.5 rounded-md bg-white/[0.04] hover:bg-accent-400/15 text-[10px] font-semibold text-zinc-400 hover:text-accent-200 transition-colors"
            >
              {label}
            </button>
          ))}
        </div>
      </div>

      {/* Metas por função */}
      <div ref={targetsRef} className="space-y-1.5 scroll-mt-28">
        <div className="flex items-center justify-between">
          <span className="text-xs font-semibold text-zinc-400 inline-flex items-center gap-1">
            <Target className="w-3.5 h-3.5" /> Metas competitivas
          </span>
          <button
            type="button"
            onClick={onSuggest}
            disabled={!draft.commander || free <= 0}
            className="inline-flex items-center gap-1 text-[11px] font-bold text-accent-300 hover:text-accent-200 disabled:opacity-40"
          >
            <Sparkles className="w-3.5 h-3.5" /> Sugerir da coleção
          </button>
        </div>
        {targets.map((t) => {
          const n = counts[t.id] || 0;
          const state = n < t.min ? 'low' : n > t.max ? 'high' : 'ok';
          const color = state === 'low' ? 'bg-amber-400' : state === 'high' ? 'bg-sky-400' : 'bg-emerald-400';
          const text = state === 'low' ? 'text-amber-300' : state === 'high' ? 'text-sky-300' : 'text-emerald-300';
          return (
            <button
              key={t.id}
              type="button"
              onClick={() => onSelectMechanic(t.id)}
              className={`w-full text-left rounded-lg px-2 py-1 transition-colors ${
                activeMechanic === t.id ? 'bg-accent-400/10 ring-1 ring-accent-400/30' : 'hover:bg-white/[0.04]'
              }`}
              title={`Meta: ${t.min}–${t.max}. Toque para filtrar por ${MECHANICS_BY_ID[t.id].label}.`}
            >
              <div className="flex items-center justify-between text-[11px]">
                <span className="text-zinc-300 font-medium">{MECHANICS_BY_ID[t.id].label}</span>
                <span className={`font-bold tabular-nums ${text}`}>
                  {n} <span className="text-zinc-500 font-normal">/ {t.min}–{t.max}</span>
                </span>
              </div>
              <div className="mt-0.5 h-1 rounded-full bg-zinc-800 overflow-hidden">
                <div className={`h-full ${color}`} style={{ width: `${Math.min(100, (n / Math.max(1, t.max)) * 100)}%` }} />
              </div>
            </button>
          );
        })}
      </div>

      {/* Curva */}
      <div ref={curveRef} className="scroll-mt-28">
        <div className="flex items-center justify-between text-xs mb-1">
          <span className="font-semibold text-zinc-400">Curva de mana</span>
          <span className="text-zinc-500 tabular-nums">média {avg.toFixed(2)}</span>
        </div>
        <div className="flex items-end gap-1 h-14">
          {curve.map((n, i) => (
            <div key={i} className="flex-1 flex flex-col items-center gap-0.5">
              <span className="text-[10px] text-zinc-400 tabular-nums">{n || ''}</span>
              <div className="w-full rounded-t bg-accent-400/70" style={{ height: `${(n / curveMax) * 36}px` }} />
              <span className="text-[10px] text-zinc-500">{i === 7 ? '7+' : i}</span>
            </div>
          ))}
        </div>
      </div>

      {/* Terrenos */}
      <div ref={landsRef} className="space-y-1.5 scroll-mt-28">
        {draft.commander && (
          <div className="space-y-1">
            <LandToggle
              checked={!!draft.autoLands}
              onChange={onSetAutoLands}
              label={`Terrenos recomendados (${idealLandCount(draft)})`}
              hint={`Quantidade ideal pela curva; básicos divididos pelas cores das suas mágicas. Agora: ${draft.cards.filter(isLandCard).length + basicsTotal(draft)} terrenos.`}
            />
            <LandToggle
              checked={!!draft.autoLands || !!draft.keepLandCount}
              disabled={!!draft.autoLands}
              onChange={onSetKeepLandCount}
              label="Manter quantidade de terrenos"
              hint={
                draft.autoLands
                  ? 'Já garantido pelos terrenos recomendados: cada terreno incluído tira um básico.'
                  : 'Ao incluir um terreno, sai o menos importante (básico com mais sobra ou o pior não básico).'
              }
            />
          </div>
        )}
        {draft.commander && <ColorBalanceBars draft={draft} />}
        {draft.commander && basicFetchers(draft) > 0 && basicsTotal(draft) === 0 && (
          <p className="text-[11px] text-amber-300 bg-amber-400/10 border border-amber-400/20 rounded-lg px-2 py-1.5">
            Você tem {basicFetchers(draft)} carta(s) que buscam terreno básico (Cultivate...), mas o deck está sem básicos. Adicione alguns.
          </p>
        )}
        <div className="flex items-center justify-between">
          <span className="text-xs font-semibold text-zinc-400 inline-flex items-center gap-1">
            <Mountain className="w-3.5 h-3.5" /> Terrenos básicos ({basicsTotal(draft)})
          </span>
          {!draft.autoLands && <button
            type="button"
            onClick={onAutoBasics}
            disabled={!draft.commander}
            className="text-[11px] font-bold text-accent-300 hover:text-accent-200 disabled:opacity-40"
          >
            Redistribuir básicos
          </button>}
        </div>
        <div className="grid grid-cols-2 gap-1.5">
          {basicColors.map((c) => {
            const n = draft.basics[c] || 0;
            return (
              <div key={c} className="flex items-center gap-1 bg-zinc-950/60 border border-white/[0.06] rounded-lg px-2 py-1">
                <ManaIcon color={c} size="xs" />
                <span className="text-[11px] text-zinc-300 flex-1 truncate">{BASIC_LABEL[c]}</span>
                <button
                  type="button"
                  onClick={() => onSetBasic(c, Math.max(0, n - 1))}
                  className="w-7 h-7 inline-flex items-center justify-center rounded-md bg-white/[0.04] hover:bg-white/10 text-zinc-300 hover:text-white shrink-0"
                  aria-label={`Tirar ${BASIC_LABEL[c]}`}
                >
                  <Minus className="w-3.5 h-3.5" />
                </button>
                <input
                  type="number"
                  min={0}
                  max={99}
                  inputMode="numeric"
                  value={n}
                  onChange={(e) => {
                    const v = parseInt(e.target.value, 10);
                    onSetBasic(c, Number.isNaN(v) ? 0 : Math.max(0, Math.min(99, v)));
                  }}
                  aria-label={`Quantidade de ${BASIC_LABEL[c]}`}
                  className="w-8 text-center text-xs font-bold tabular-nums bg-transparent text-white focus:outline-none focus:bg-zinc-900 rounded py-0.5 [appearance:textfield] [&::-webkit-outer-spin-button]:appearance-none [&::-webkit-inner-spin-button]:appearance-none"
                />
                <button
                  type="button"
                  onClick={() => onSetBasic(c, Math.min(99, n + 1))}
                  className="w-7 h-7 inline-flex items-center justify-center rounded-md bg-white/[0.04] hover:bg-white/10 text-zinc-300 hover:text-white shrink-0"
                  aria-label={`Pôr ${BASIC_LABEL[c]}`}
                >
                  <Plus className="w-3.5 h-3.5" />
                </button>
              </div>
            );
          })}
        </div>
      </div>

      {/* Curingas */}
      {needTotal > 0 && (
        <div className="rounded-lg border border-white/[0.06] bg-zinc-950/60 px-2.5 py-2 text-[11px]">
          <div className="text-zinc-400 font-semibold mb-1">Faltam {needTotal} cartas — curingas necessários</div>
          <div className="flex flex-wrap gap-2.5">
            {(['mythic', 'rare', 'uncommon', 'common'] as const).map((r) =>
              need[r] > 0 ? (
                <span key={r} className={`inline-flex items-center gap-1 font-bold ${short[r] > 0 ? 'text-rose-300' : 'text-zinc-200'}`} title={short[r] > 0 ? `Faltam ${short[r]} curingas` : 'Você tem curingas suficientes'}>
                  <MtgaRarityIcon rarity={r} className="w-3 h-3.5" />
                  {need[r]}
                </span>
              ) : null
            )}
          </div>
        </div>
      )}

      {/* Cartas do deck */}
      <div ref={cardsRef} className="space-y-2 scroll-mt-28">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <span className="text-[11px] font-bold uppercase tracking-wider text-zinc-400">Cartas</span>
          <div className="flex items-center gap-1.5">
            {deckView === 'images' && draft.cards.length > 0 && (
              <button
                type="button"
                aria-pressed={quickRemove}
                onClick={() => setQuickRemove((v) => !v)}
                className={`inline-flex items-center gap-1 px-2 py-1 rounded-lg text-[11px] font-bold border transition-colors ${
                  quickRemove
                    ? 'bg-rose-500/20 border-rose-400/50 text-rose-200'
                    : 'bg-zinc-950/70 border-white/[0.07] text-zinc-400 hover:text-rose-200'
                }`}
                title="Ativar remoção rápida com 1 toque na carta"
              >
                <Trash2 className="w-3 h-3" /> Remover rápido
              </button>
            )}
            <div className="flex p-0.5 rounded-lg bg-zinc-950/70 border border-white/[0.07]" role="group" aria-label="Visualização do deck">
              {(
                [
                  ['images', 'Imagens'],
                  ['list', 'Lista'],
                ] as const
              ).map(([id, label]) => (
                <button
                  key={id}
                  type="button"
                  aria-pressed={deckView === id}
                  onClick={() => changeDeckView(id)}
                  className={`px-2.5 py-1 rounded-md text-[11px] font-bold transition-colors ${deckView === id ? 'bg-accent-400 text-zinc-950' : 'text-zinc-400 hover:text-white'}`}
                >
                  {label}
                </button>
              ))}
            </div>
          </div>
        </div>

        {quickRemove && deckView === 'images' && draft.cards.length > 0 && (
          <p className="text-[11px] text-rose-200 bg-rose-500/10 border border-rose-400/25 rounded-lg px-2.5 py-1.5">
            Modo remoção rápida ativo: toque em qualquer carta abaixo para remover do deck.
          </p>
        )}

        {deckView === 'images' && (
          <ForgeDeckVisual
            draft={draft}
            ownedOf={ownedOf}
            onInspect={onInspectCard}
            onRemove={onRemoveCard}
            onSetBasic={onSetBasic}
            quickRemove={quickRemove}
            gridClassName="grid-cols-3 sm:grid-cols-4 lg:grid-cols-2"
          />
        )}

        {deckView === 'list' && groups.length === 0 && (
          <p className="text-[11px] text-zinc-500 text-center py-3">Adicione cartas pelo filtro de mecânicas.</p>
        )}
        {deckView === 'list' && groups.map((g) => (
          <div key={g.id}>
            <div className="text-[11px] font-bold uppercase tracking-wider text-zinc-500 mb-0.5">
              {g.label} ({g.cards.length})
            </div>
            <ul className="divide-y divide-white/[0.04]">
              {g.cards.map((c) => {
                const owned = ownedOf(c) > 0;
                return (
                  <li key={c.name} className="flex items-center gap-2 py-1">
                    <button type="button" onClick={() => onInspectCard(c)} className="flex-1 min-w-0 text-left">
                      <span className={`text-xs truncate block ${owned ? 'text-zinc-200' : 'text-rose-300'}`} title={owned ? c.name : `${c.name} — precisa craftar`}>
                        {c.name.split(' // ')[0]}
                      </span>
                    </button>
                    <span className="text-[10px] text-zinc-500 tabular-nums">{c.cmc || 0}</span>
                    <button type="button" onClick={() => onRemoveCard(c)} className="p-1.5 rounded-lg text-zinc-400 hover:text-rose-300 hover:bg-rose-500/15" aria-label={`Remover ${c.name}`}>
                      <Minus className="w-3.5 h-3.5" />
                    </button>
                  </li>
                );
              })}
            </ul>
          </div>
        ))}
      </div>
    </div>
  );
};

function LandToggle({ checked, disabled, onChange, label, hint }: { checked: boolean; disabled?: boolean; onChange: (on: boolean) => void; label: string; hint: string }) {
  return (
    <label className={`flex items-start gap-2 rounded-lg bg-zinc-950/60 border border-white/[0.06] px-2 py-1.5 ${disabled ? 'opacity-60' : 'cursor-pointer'}`}>
      <input
        type="checkbox"
        checked={checked}
        disabled={disabled}
        onChange={(e) => onChange(e.target.checked)}
        className="mt-0.5 w-4 h-4 accent-accent-500 shrink-0"
      />
      <span className="min-w-0">
        <span className="block text-xs font-semibold text-zinc-200">{label}</span>
        <span className="block text-[10px] text-zinc-500 leading-snug">{hint}</span>
      </span>
    </label>
  );
}
