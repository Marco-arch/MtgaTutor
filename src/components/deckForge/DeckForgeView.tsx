import React from 'react';
import { createPortal } from 'react-dom';
import { useModalScrollLock } from '../../hooks/useModalScrollLock';
import {
  ArrowDownAZ,
  ArrowLeftRight,
  ArrowUp,
  ArrowUpNarrowWide,
  Ban,
  BarChart3,
  BookOpen,
  Bomb,
  Check,
  Crosshair,
  Crown,
  FolderOpen,
  Gauge,
  Gem,
  Hammer,
  Heart,
  Layers,
  Loader2,
  Mountain,
  Plus,
  RotateCcw,
  Search,
  Shield,
  Skull,
  Sparkles,
  TrendingUp,
  Users,
  WifiOff,
  X,
} from 'lucide-react';
import type { Card, Deck, PlayerCollection } from '../../types';
import { MtgaRarityIcon } from '../MtgaCurrencyIcons';
import { getOwnedCount } from '../../services/collectionStorage';
import { isWithinColorIdentity, type LegalCard } from '../../services/deckLegality';
import {
  MECHANICS,
  MECHANICS_BY_ID,
  classifyCard,
  type CardMechanic,
  type MechanicId,
} from '../../services/cardMechanics';
import {
  getTagIndexProgress,
  getTagIndexVersion,
  loadAllTags,
  otagsForMechanic,
  subscribeTagIndex,
  tagLookup,
} from '../../services/mechanicTagIndex';
import {
  isBrawlCommanderCandidate,
  loadCollectionPool,
  poolKey,
  searchCraftableByMechanic,
  type PoolEntry,
  type PoolProgress,
  type PoolResult,
} from '../../services/collectionCardPool';
import {
  FORGE_DECK_SIZE,
  recommendedBasics,
  basicsTotal,
  BASIC_LABEL,
  basicColorOf,
  applyLandRules,
  FORGE_DRAFT_EVENT,
  leastImportantLand,
  recommendedNonbasicLands,
  buildDeckFromDraft,
  canAddToDraft,
  commanderColors,
  draftFromDeck,
  draftHas,
  draftTotal,
  emptyDraft,
  isLandCard,
  loadDeckIntoStoredDraft,
  loadForgeDraft,
  saveForgeDraft,
  suggestToMeetTargets,
  type ForgeDraft,
  type ForgeSuggestion,
} from '../../services/deckForge';
import { CardImage } from '../CardImage';
import { CardDetailModal } from '../CardDetailModal';
import { DeckAnalysis } from '../DeckAnalysis';
import { DeckOptimizerModal } from '../DeckOptimizerModal';
import { ExportModal } from '../ExportModal';
import { PlaytestModal } from '../PlaytestModal';
import { findSimilarCardSubstitutions, type CardSubstitutionSuggestion } from '../../services/cardSubstitutions';
import { ManaIcon, ManaSymbols } from '../ManaSymbols';
import { CustomSelect, parseMulti, type SelectOption } from '../CustomSelect';
import { MTGA_CARD_TYPES } from '../MtgaTypeIcons';
import { OwnershipBadge } from '../OwnershipBadge';
import { resolveNaturalOrScryfallQuery } from '../../services/naturalSearch';
import { matchesScryfallCardQuery, type LocalCardEntry } from '../../services/scryfallCardFilter';
import { ForgeDeckPanel } from './ForgeDeckPanel';
import { ForgeLoadDeckModal } from './ForgeLoadDeckModal';

interface DeckForgeViewProps {
  collection: PlayerCollection | null;
  onOpenSync?: () => void;
  onSaveDeck: (deck: Deck) => void;
}

const MECHANIC_ICON: Record<MechanicId, React.FC<{ className?: string }>> = {
  board_wipe: Bomb,
  removal: Crosshair,
  counterspell: Ban,
  ramp: Gem,
  card_draw: BookOpen,
  tutor: Search,
  protection: Shield,
  blink: Sparkles,
  recursion: RotateCcw,
  tokens: Users,
  sac_outlet: Skull,
  lifegain: Heart,
  lands: Mountain,
};

type SortMode = 'edhrec' | 'cmc' | 'name';
type TypeFilter =
  | 'all'
  | 'creature'
  | 'artifact_creature'
  | 'instant'
  | 'sorcery'
  | 'artifact'
  | 'enchantment'
  | 'planeswalker'
  | 'land'
  | 'legendary'
  | 'equipment'
  | 'aura'
  | 'vehicle'
  | 'saga';

const TYPE_FILTERS: { id: TypeFilter; label: string; scryfall?: string }[] = [
  { id: 'all', label: 'Todos os tipos' },
  { id: 'creature', label: 'Criatura', scryfall: 't:creature' },
  { id: 'artifact_creature', label: 'Criatura artefato', scryfall: '(t:artifact t:creature)' },
  { id: 'instant', label: 'Instantânea', scryfall: 't:instant' },
  { id: 'sorcery', label: 'Feitiço', scryfall: 't:sorcery' },
  { id: 'artifact', label: 'Artefato', scryfall: 't:artifact' },
  { id: 'enchantment', label: 'Encantamento', scryfall: 't:enchantment' },
  { id: 'planeswalker', label: 'Planeswalker', scryfall: 't:planeswalker' },
  { id: 'land', label: 'Terreno', scryfall: 't:land' },
  { id: 'legendary', label: 'Lendária', scryfall: 't:legendary' },
  { id: 'equipment', label: 'Equipamento', scryfall: 't:equipment' },
  { id: 'aura', label: 'Aura', scryfall: 't:aura' },
  { id: 'vehicle', label: 'Veículo', scryfall: 't:vehicle' },
  { id: 'saga', label: 'Saga', scryfall: 't:saga' },
];

const CMC_FILTERS = ['all', '0-1', '2', '3', '4', '5', '6+'] as const;
type CmcFilter = (typeof CMC_FILTERS)[number];

// Mesmo seletor (com ícones) usado no resto do app, em vez do <select> nativo.
const TYPE_OPTIONS: SelectOption[] = TYPE_FILTERS.map((t) => {
  const icon = MTGA_CARD_TYPES.find((x) => x.id === (t.id === 'artifact_creature' ? 'artifact' : t.id))?.Icon;
  return {
    value: t.id,
    label: t.label,
    iconNode: icon
      ? React.createElement(icon, { className: 'w-4 h-4' })
      : t.id === 'legendary'
        ? <Crown className="w-4 h-4 text-amber-300" />
        : <Layers className="w-4 h-4 text-zinc-400" />,
  };
});

const COLOR_FILTER_DEFS: { id: string; label: string; symbol?: string }[] = [
  { id: 'W', label: 'Branca', symbol: '{W}' },
  { id: 'U', label: 'Azul', symbol: '{U}' },
  { id: 'B', label: 'Preta', symbol: '{B}' },
  { id: 'R', label: 'Vermelha', symbol: '{R}' },
  { id: 'G', label: 'Verde', symbol: '{G}' },
  { id: 'C', label: 'Incolor', symbol: '{C}' },
  { id: 'M', label: 'Multicolorida' },
];

const KEYWORD_FILTERS: { id: string; label: string }[] = [
  { id: 'all', label: 'Qualquer habilidade' },
  { id: 'flying', label: 'Voar (Flying)' },
  { id: 'first strike', label: 'Iniciativa (First strike)' },
  { id: 'double strike', label: 'Golpe duplo (Double strike)' },
  { id: 'deathtouch', label: 'Toque mortífero (Deathtouch)' },
  { id: 'haste', label: 'Ímpeto (Haste)' },
  { id: 'hexproof', label: 'Resistência à magia (Hexproof)' },
  { id: 'indestructible', label: 'Indestrutível (Indestructible)' },
  { id: 'lifelink', label: 'Vínculo com a vida (Lifelink)' },
  { id: 'menace', label: 'Ameaçar (Menace)' },
  { id: 'reach', label: 'Alcance (Reach)' },
  { id: 'trample', label: 'Atropelar (Trample)' },
  { id: 'vigilance', label: 'Vigilância (Vigilance)' },
  { id: 'flash', label: 'Lampejo (Flash)' },
  { id: 'ward', label: 'Salvaguarda (Ward)' },
  { id: 'defender', label: 'Defensor (Defender)' },
  { id: 'prowess', label: 'Destreza (Prowess)' },
];

const KEYWORD_OPTIONS: SelectOption[] = KEYWORD_FILTERS.map((k) => ({
  value: k.id,
  label: k.label,
  iconNode: <Sparkles className="w-4 h-4 text-zinc-400" />,
}));

const CMC_OPTIONS: SelectOption[] = CMC_FILTERS.map((c) => ({
  value: c,
  label: c === 'all' ? 'Qualquer custo' : c === '0-1' ? 'Custo 0–1' : c === '6+' ? 'Custo 6 ou mais' : `Custo ${c}`,
  iconNode:
    c === 'all' ? (
      <Gauge className="w-4 h-4 text-zinc-400" />
    ) : (
      <ManaSymbols manaCost={`{${c === '0-1' ? '1' : c === '6+' ? '6' : c}}`} size="sm" />
    ),
}));

const SORT_OPTIONS: SelectOption[] = [
  { value: 'edhrec', label: 'Mais jogadas', description: 'Popularidade no EDHREC', iconNode: <TrendingUp className="w-4 h-4 text-accent-400" /> },
  { value: 'cmc', label: 'Menor custo', description: 'Custo de mana crescente', iconNode: <ArrowUpNarrowWide className="w-4 h-4 text-sky-300" /> },
  { value: 'name', label: 'Nome', description: 'Ordem alfabética', iconNode: <ArrowDownAZ className="w-4 h-4 text-zinc-300" /> },
];

const PAGE = 60;

const RARITY_OPTIONS: SelectOption[] = [
  { value: 'all', label: 'Qualquer raridade', iconNode: <Layers className="w-4 h-4 text-zinc-400" /> },
  { value: 'common', label: 'Comum', iconNode: <MtgaRarityIcon rarity="common" className="w-3.5 h-4" /> },
  { value: 'uncommon', label: 'Incomum', iconNode: <MtgaRarityIcon rarity="uncommon" className="w-3.5 h-4" /> },
  { value: 'rare', label: 'Rara', iconNode: <MtgaRarityIcon rarity="rare" className="w-3.5 h-4" /> },
  { value: 'mythic', label: 'Mítica', iconNode: <MtgaRarityIcon rarity="mythic" className="w-3.5 h-4" /> },
];

/** Identidade de cor confiável: usa a do Scryfall; se faltar, deduz dos símbolos de mana do custo e do texto (todas as faces). */
function identityOf(card: LegalCard): string[] {
  if (card.color_identity) return card.color_identity;
  const faces = card.card_faces?.length ? card.card_faces : [card];
  const found = new Set<string>();
  for (const f of faces as LegalCard[]) {
    const txt = `${f.mana_cost || ''} ${f.oracle_text || ''}`;
    for (const m of txt.matchAll(/\{([^}]+)\}/g)) for (const c of m[1].split('/')) if ('WUBRG'.includes(c) && c.length === 1) found.add(c);
    (f.colors || []).forEach((c) => found.add(c.toUpperCase()));
  }
  return [...found];
}
const WUBRG = ['W', 'U', 'B', 'R', 'G'];

interface ListItem {
  card: LegalCard;
  key: string;
  owned: number;
  mechs: CardMechanic[];
}

function rarityMatches(card: LegalCard, r: string): boolean {
  return r === 'all' || (card.rarity || 'common') === r;
}

function typeMatches(card: LegalCard, t: TypeFilter): boolean {
  if (t === 'all') return true;
  const tl = (card.type_line || '').toLowerCase();
  if (t === 'artifact_creature') return tl.includes('artifact') && tl.includes('creature');
  if (t === 'land') return isLandCard(card);
  return tl.includes(t);
}

function cardColors(card: LegalCard): string[] {
  const raw = card.colors?.length ? card.colors : (card.card_faces || []).flatMap((f) => f.colors || []);
  return [...new Set(raw.map((c) => c.toUpperCase()))];
}

function colorMatches(card: LegalCard, c: string): boolean {
  if (c === 'all') return true;
  const cols = cardColors(card);
  if (c === 'C') return cols.length === 0;
  if (c === 'M') return cols.length >= 2;
  return cols.includes(c);
}

function extractSubtypes(card: LegalCard): string[] {
  const out = new Set<string>();
  for (const part of (card.type_line || '').split('//')) {
    const idx = part.indexOf('—');
    if (idx === -1) continue;
    for (const s of part.slice(idx + 1).trim().split(/\s+/)) {
      if (s && s !== '—') out.add(s);
    }
  }
  return [...out];
}

function subtypeMatches(card: LegalCard, sub: string): boolean {
  if (sub === 'all') return true;
  const target = sub.toLowerCase();
  return extractSubtypes(card).some((s) => s.toLowerCase() === target);
}

function fullOracleText(card: LegalCard): string {
  const parts = [card.oracle_text || '', ...(card.card_faces || []).map((f) => f.oracle_text || '')].filter(Boolean);
  return parts.join('\n');
}

function keywordMatches(card: LegalCard, kw: string): boolean {
  if (kw === 'all') return true;
  const target = kw.toLowerCase();
  if ((card.keywords || []).some((k) => k.toLowerCase() === target)) return true;
  return fullOracleText(card).toLowerCase().includes(target);
}

function cmcMatches(card: LegalCard, f: CmcFilter): boolean {
  if (f === 'all') return true;
  const v = Math.round(card.cmc || 0);
  if (f === '0-1') return v <= 1;
  if (f === '6+') return v >= 6;
  return v === Number(f);
}

/** Filtro multisseleção: vazio = tudo; senão basta casar com um dos escolhidos. */
function anyMatches<T extends string>(card: LegalCard, value: string, test: (c: LegalCard, v: T) => boolean): boolean {
  const list = parseMulti(value) as T[];
  return list.length === 0 || list.some((v) => test(card, v));
}

/** Controles flutuantes de scroll da Forja (aparecem após rolar a página). */
const ForgeScrollControls: React.FC<{
  total?: number;
  onJumpFilters?: () => void;
  onJumpCraft?: () => void;
}> = ({ total, onJumpFilters, onJumpCraft }) => {
  const [visible, setVisible] = React.useState(false);
  React.useEffect(() => {
    const onScroll = () => setVisible(window.scrollY > 240);
    onScroll();
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => window.removeEventListener('scroll', onScroll);
  }, []);
  if (!visible) return null;
  const free = total !== undefined ? FORGE_DECK_SIZE - total : 0;
  return (
    <div className="fixed z-30 right-3 bottom-[calc(8.5rem+env(safe-area-inset-bottom))] md:bottom-20 lg:bottom-6 lg:right-6 flex items-center gap-1.5 px-2 py-1.5 rounded-full bg-zinc-900/95 backdrop-blur-md border border-accent-500/40 shadow-[0_8px_28px_rgba(0,0,0,0.65)]">
      {total !== undefined && (
        <span
          className={`hidden lg:inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-xs font-bold tabular-nums ${
            total === FORGE_DECK_SIZE
              ? 'bg-emerald-500/15 text-emerald-300'
              : free < 0
                ? 'bg-red-500/15 text-red-300'
                : 'bg-white/[0.06] text-accent-200'
          }`}
          title={total === FORGE_DECK_SIZE ? 'Deck no limite' : free < 0 ? `${-free} acima do limite` : `Faltam ${free}`}
        >
          {total}/{FORGE_DECK_SIZE}
        </span>
      )}
      {onJumpFilters && (
        <button
          type="button"
          onClick={onJumpFilters}
          className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[11px] font-bold text-zinc-200 hover:text-white hover:bg-white/10 transition-colors"
          title="Ir para busca e filtros"
        >
          <Search className="w-3.5 h-3.5 text-accent-300" /> Filtros
        </button>
      )}
      {onJumpCraft && (
        <button
          type="button"
          onClick={onJumpCraft}
          className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[11px] font-bold text-rose-200 hover:bg-rose-500/20 transition-colors"
          title="Ir para cartas que você não tem"
        >
          <Hammer className="w-3.5 h-3.5" /> Não tenho
        </button>
      )}
      <button
        type="button"
        onClick={() => window.scrollTo({ top: 0, behavior: 'smooth' })}
        aria-label="Voltar ao topo"
        title="Voltar ao topo"
        className="p-1.5 rounded-full bg-accent-400/15 text-accent-300 hover:text-white hover:bg-accent-600 transition-colors"
      >
        <ArrowUp className="w-4 h-4" />
      </button>
    </div>
  );
};

function toFilterEntry(card: LegalCard, owned = 0, hasOtag?: (otag: string) => boolean): LocalCardEntry {
  return {
    key: poolKey(card.name),
    name: card.name,
    qty: owned,
    hasOtag,
    meta: {
      name: card.name,
      type_line: card.type_line || '',
      oracle_text: fullOracleText(card),
      colors: cardColors(card),
      color_identity: identityOf(card),
      keywords: card.keywords || [],
      cmc: card.cmc || 0,
      rarity: card.rarity || 'common',
      legalities: card.legalities,
      card_faces: card.card_faces,
    },
  };
}

function queryMatches(card: LegalCard, resolvedQuery: string, owned = 0, hasOtag?: (otag: string) => boolean): boolean {
  if (!resolvedQuery) return true;
  return matchesScryfallCardQuery(toFilterEntry(card, owned, hasOtag), resolvedQuery);
}

function buildCraftExtraClauses(typeFilter: string, colorFilter: string, subtypeFilter: string, keywordFilter: string): string[] {
  const clauses: string[] = [];
  const orJoin = (items: string[]) => (items.length === 1 ? items[0] : items.length > 1 ? `(${items.join(' OR ')})` : '');

  const types = parseMulti(typeFilter)
    .map((id) => TYPE_FILTERS.find((t) => t.id === id)?.scryfall)
    .filter((s): s is string => Boolean(s));
  if (types.length) clauses.push(orJoin(types));

  const cols = parseMulti(colorFilter).map((c) => (c === 'C' ? 'c:c' : c === 'M' ? 'c:m' : `c:${c.toLowerCase()}`));
  if (cols.length) clauses.push(orJoin(cols));

  const subs = parseMulti(subtypeFilter).map((s) => `t:"${s}"`);
  if (subs.length) clauses.push(orJoin(subs));

  const kws = parseMulti(keywordFilter).map((k) => `kw:"${k}"`);
  if (kws.length) clauses.push(orJoin(kws));

  return clauses;
}

function sortItems(items: ListItem[], mode: SortMode): ListItem[] {
  const rank = (c: LegalCard) => c.edhrec_rank ?? 999_999;
  return [...items].sort((a, b) => {
    if (mode === 'cmc') return (a.card.cmc || 0) - (b.card.cmc || 0) || a.card.name.localeCompare(b.card.name);
    if (mode === 'name') return a.card.name.localeCompare(b.card.name);
    return rank(a.card) - rank(b.card) || a.card.name.localeCompare(b.card.name);
  });
}

function progressLabel(p: PoolProgress | null): string {
  if (!p) return 'Preparando a coleção…';
  const pct = p.total ? ` ${Math.round((p.done / p.total) * 100)}%` : '';
  switch (p.phase) {
    case 'cache':
      return 'Lendo cartas já conhecidas…';
    case 'offline':
      return `Buscando na base offline…${pct}`;
    case 'names':
      return `Baixando dados das cartas no Scryfall…${pct}`;
    case 'arena':
      return `Identificando cartas pelo ID do Arena…${pct}`;
    default:
      return 'Pronto';
  }
}

export const DeckForgeView: React.FC<DeckForgeViewProps> = ({ collection, onOpenSync, onSaveDeck }) => {
  // ---------------- dados ----------------
  const [pool, setPool] = React.useState<PoolResult | null>(null);
  const [progress, setProgress] = React.useState<PoolProgress | null>(null);
  const [poolError, setPoolError] = React.useState<string | null>(null);

  React.useEffect(() => {
    if (!collection) return;
    let alive = true;
    setPoolError(null);
    loadCollectionPool(collection, (p) => alive && setProgress(p))
      .then((r) => alive && setPool(r))
      .catch((e) => alive && setPoolError(e instanceof Error ? e.message : 'Falha ao carregar a coleção'));
    return () => {
      alive = false;
    };
  }, [collection]);

  const tagVersion = React.useSyncExternalStore(subscribeTagIndex, getTagIndexVersion);
  const tagProgress = getTagIndexProgress();
  const classify = React.useCallback(
    (card: LegalCard) => classifyCard(card, tagLookup, tagVersion),
    [tagVersion]
  );

  const poolByKey = React.useMemo(() => {
    const m = new Map<string, PoolEntry>();
    for (const e of pool?.entries || []) m.set(e.key, e);
    return m;
  }, [pool]);

  const ownedOf = React.useCallback(
    (card: LegalCard | Card) => {
      if (/\bbasic\b/i.test(card.type_line || '')) return 99;
      const e = poolByKey.get(poolKey(card.name));
      return e ? e.owned : getOwnedCount(card as Card, collection);
    },
    [poolByKey, collection]
  );

  // ---------------- rascunho ----------------
  const [draft, setDraft] = React.useState<ForgeDraft>(() => applyLandRules(loadForgeDraft()));
  React.useEffect(() => {
    const t = window.setTimeout(() => saveForgeDraft(draft), 250);
    return () => window.clearTimeout(t);
  }, [draft]);

  // Carta adicionada/removida pelo modal de carta em outra tela: recarrega o rascunho salvo.
  React.useEffect(() => {
    const reload = () => setDraft(applyLandRules(loadForgeDraft()));
    window.addEventListener(FORGE_DRAFT_EVENT, reload);
    return () => window.removeEventListener(FORGE_DRAFT_EVENT, reload);
  }, []);

  const colors = commanderColors(draft);
  const [toast, setToast] = React.useState<string | null>(null);
  React.useEffect(() => {
    if (!toast) return;
    const t = window.setTimeout(() => setToast(null), 2600);
    return () => window.clearTimeout(t);
  }, [toast]);

  // Toda mudança passa pelas regras de terreno (básicos recalculados quando "recomendados").
  const update = (fn: (d: ForgeDraft) => ForgeDraft) =>
    setDraft((d) => applyLandRules({ ...fn(d), updatedAt: Date.now() }));

  // ---------------- análise, trim, substituições e playtest ----------------
  const [optimizerMode, setOptimizerMode] = React.useState<'trim_brawl' | 'improve_deck' | null>(null);
  const [showAnalysis, setShowAnalysis] = React.useState(false);
  const [showPlaytest, setShowPlaytest] = React.useState(false);
  const [swapTarget, setSwapTarget] = React.useState<LegalCard | null>(null);
  const [swapSuggestions, setSwapSuggestions] = React.useState<CardSubstitutionSuggestion[]>([]);
  const [loadingSwap, setLoadingSwap] = React.useState(false);

  useModalScrollLock(showAnalysis);

  const forgeDeck = React.useMemo(
    () => (optimizerMode || showAnalysis || showPlaytest || swapTarget ? buildDeckFromDraft(draft) : null),
    [draft, optimizerMode, showAnalysis, showPlaytest, swapTarget]
  );

  const applyUpdatedDeckToDraft = (updated: Deck, preserveLandRules: boolean) => {
    const { draft: next } = draftFromDeck(updated);
    update((prev) => ({
      ...next,
      name: prev.name,
      autoLands: preserveLandRules ? prev.autoLands : false,
      keepLandCount: preserveLandRules ? prev.keepLandCount : true,
    }));
    setToast(preserveLandRules ? 'Substituições aplicadas ao rascunho' : 'Cortes aplicados ao rascunho');
  };

  const openSwapForCard = (card: LegalCard) => {
    setSwapTarget(card);
    setSwapSuggestions([]);
    setLoadingSwap(true);
    findSimilarCardSubstitutions(card, buildDeckFromDraft(draft), collection)
      .then((res) => setSwapSuggestions(res))
      .catch(() => setSwapSuggestions([]))
      .finally(() => setLoadingSwap(false));
  };

  const handleReplaceCard = (replacement: Card) => {
    if (!swapTarget) return;
    const oldKey = poolKey(swapTarget.name);
    const rep = replacement as LegalCard;
    if (draftHas(draft, rep)) {
      setToast(`${replacement.name} já está no deck`);
      return;
    }
    update((d) => {
      const idx = d.cards.findIndex((c) => poolKey(c.name) === oldKey);
      if (idx === -1) return d;
      const cards = [...d.cards];
      cards[idx] = rep;
      return { ...d, cards };
    });
    setToast(`Trocado: ${swapTarget.name.split(' // ')[0]} → ${replacement.name.split(' // ')[0]}`);
    setSwapTarget(null);
  };

  /** Texto do que saiu dos básicos entre dois estados (ex.: "1 Floresta"). */
  const basicsDropped = (before: ForgeDraft, after: ForgeDraft) =>
    (Object.keys(before.basics) as (keyof ForgeDraft['basics'])[])
      .map((c) => [c, (before.basics[c] || 0) - (after.basics[c] || 0)] as const)
      .filter(([, n]) => n > 0)
      .map(([c, n]) => `${n} ${BASIC_LABEL[c]}`)
      .join(', ');

  const addCard = (card: LegalCard) => {
    const basic = basicColorOf(card);
    if (basic) {
      if (!draft.commander) {
        setToast('Escolha um comandante primeiro');
        return;
      }
      if (basic !== 'C' && !colors.includes(basic)) {
        setToast('Fora da identidade de cor');
        return;
      }
      if (draft.autoLands) setToast('Terrenos recomendados desligados: ajuste manual');
      update((d) => ({ ...d, autoLands: false, basics: { ...d.basics, [basic]: (d.basics[basic] || 0) + 1 } }));
      return;
    }
    const check = canAddToDraft(draft, card);
    if (!check.ok) {
      setToast(check.reason || 'Não dá para adicionar');
      return;
    }
    let next: ForgeDraft = { ...draft, cards: [...draft.cards, card] };
    const name = card.name.split(' // ')[0];
    if (isLandCard(card) && draft.keepLandCount && !draft.autoLands) {
      // Manter a quantidade: sai o terreno menos importante.
      const out = leastImportantLand(next, card);
      if (out?.kind === 'basic') {
        next = { ...next, basics: { ...next.basics, [out.color]: (next.basics[out.color] || 0) - 1 } };
        setToast(`${name} entrou; saiu 1 ${BASIC_LABEL[out.color]}`);
      } else if (out?.kind === 'card') {
        const k = poolKey(out.card.name);
        next = { ...next, cards: next.cards.filter((c) => poolKey(c.name) !== k) };
        setToast(`${name} entrou; saiu ${out.card.name.split(' // ')[0]}`);
      }
    } else if (isLandCard(card) && draft.autoLands) {
      const after = applyLandRules(next);
      const fewer = basicsTotal(draft) - basicsTotal(after);
      if (fewer > 0) {
        const dropped = basicsDropped(draft, after);
        setToast(fewer === 1 && !dropped.includes(',') ? `${name} entrou; saiu ${dropped}` : `${name} entrou; ${fewer} básico(s) a menos, redistribuídos pelas cores`);
      }
    }
    update(() => next);
  };

  /** Liga/desliga os terrenos recomendados; ao ligar, puxa da coleção os terrenos que corrigem mana. */
  /** Rascunho antigo (sem registro): considera puxados pelo toggle os terrenos recomendados que já estão no deck. */
  const legacyAutoLands = (d: ForgeDraft): string[] => {
    if (d.autoLandNames !== undefined || !pool) return [];
    const inDeck = new Set(d.cards.map((c) => poolKey(c.name)));
    return recommendedNonbasicLands({ ...d, cards: d.cards.filter((c) => !isLandCard(c)) }, pool.entries, classify)
      .map((l) => poolKey(l.name))
      .filter((k) => inDeck.has(k));
  };

  const setAutoLands = (on: boolean) => {
    if (!on) {
      // Desfaz o que o toggle trouxe e deixa só básicos, redistribuídos na quantidade ideal.
      const added = new Set([...(draft.autoLandNames || []), ...legacyAutoLands(draft)]);
      const cards = draft.cards.filter((c) => !added.has(poolKey(c.name)));
      const removed = draft.cards.length - cards.length;
      const base: ForgeDraft = { ...draft, cards, autoLandNames: [] };
      const basics = recommendedBasics({ ...base, autoLands: true });
      update(() => ({ ...base, autoLands: false, basics }));
      setToast(removed ? `${removed} terreno(s) recomendados retirados; básicos redistribuídos` : 'Básicos redistribuídos');
      return;
    }
    const lands = (pool ? recommendedNonbasicLands(draft, pool.entries, classify) : []).filter((l) => !draftHas(draft, l));
    update((d) => ({
      ...d,
      autoLands: true,
      cards: [...d.cards, ...lands],
      autoLandNames: [...new Set([...(d.autoLandNames || []), ...legacyAutoLands(d), ...lands.map((l) => poolKey(l.name))])],
    }));
    if (lands.length) setToast(`${lands.length} terreno(s) da coleção adicionados para corrigir mana`);
  };
  const removeCard = (card: LegalCard) => {
    const basic = basicColorOf(card);
    if (basic) {
      if (draft.autoLands) setToast('Terrenos recomendados desligados: ajuste manual');
      update((d) => ({ ...d, autoLands: false, basics: { ...d.basics, [basic]: Math.max(0, (d.basics[basic] || 0) - 1) } }));
      return;
    }
    const k = poolKey(card.name);
    update((d) => ({ ...d, cards: d.cards.filter((c) => poolKey(c.name) !== k), autoLandNames: d.autoLandNames?.filter((n) => n !== k) }));
  };

  // ---------------- comandante ----------------
  const [showLoadDeck, setShowLoadDeck] = React.useState(false);
  const [pickingCommander, setPickingCommander] = React.useState(false);
  const showPicker = !draft.commander || pickingCommander;

  const handleLoadDeck = async (deck: Deck) => {
    const res = await loadDeckIntoStoredDraft(deck);
    setPickingCommander(false);
    setPanelOpen(false);
    if (!res.hadCommander) {
      setToast('Deck carregado — escolha um comandante para ele');
    } else if (res.droppedDuplicates > 0) {
      setToast(`«${deck.name}» carregado (${res.droppedDuplicates} cópias repetidas removidas no modo singleton)`);
    } else {
      setToast(`«${deck.name}» carregado na Forja`);
    }
  };
  const [cmdQuery, setCmdQuery] = React.useState('');
  const [cmdColors, setCmdColors] = React.useState<string[]>([]);

  const resolvedCmdQuery = React.useMemo(() => resolveNaturalOrScryfallQuery(cmdQuery, true), [cmdQuery]);

  const commanderOptions = React.useMemo(() => {
    const list = (pool?.entries || []).filter((e) => e.legal && isBrawlCommanderCandidate(e.card));
    return list
      .filter((e) => queryMatches(e.card, resolvedCmdQuery, e.owned))
      .filter((e) => {
        if (!cmdColors.length) return true;
        const ci = (e.card.color_identity || []).map((c) => c.toUpperCase());
        return cmdColors.every((c) => ci.includes(c));
      })
      .sort((a, b) => (a.card.edhrec_rank ?? 999_999) - (b.card.edhrec_rank ?? 999_999));
  }, [pool, resolvedCmdQuery, cmdColors]);

  // Comandantes que ainda não estão na coleção sincronizada (ex.: acabou de craftar): busca no Scryfall.
  const [cmdOnline, setCmdOnline] = React.useState(false);
  const [cmdText, setCmdText] = React.useState('');
  const [cmdFound, setCmdFound] = React.useState<{ loading: boolean; error: boolean; cards: LegalCard[] }>({ loading: false, error: false, cards: [] });
  React.useEffect(() => {
    const t = window.setTimeout(() => setCmdText(resolvedCmdQuery), 450);
    return () => window.clearTimeout(t);
  }, [resolvedCmdQuery]);
  React.useEffect(() => {
    if (!cmdOnline) return;
    let cancelled = false;
    setCmdFound((f) => ({ ...f, loading: true, error: false }));
    searchCraftableByMechanic(null, cmdColors, 1, cmdText, true)
      .then((r) => !cancelled && setCmdFound({ loading: false, error: false, cards: r.cards.filter(isBrawlCommanderCandidate) }))
      .catch(() => !cancelled && setCmdFound({ loading: false, error: true, cards: [] }));
    return () => {
      cancelled = true;
    };
  }, [cmdOnline, cmdText, cmdColors]);
  const cmdFoundNew = React.useMemo(() => {
    const have = new Set(commanderOptions.map((e) => e.key));
    return cmdFound.cards.filter((c) => !have.has(poolKey(c.name)));
  }, [cmdFound.cards, commanderOptions]);

  const chooseCommander = (card: LegalCard) => {
    const ci = (card.color_identity || []).map((c) => c.toUpperCase());
    const k = poolKey(card.name);
    const keep = (c: LegalCard) => poolKey(c.name) !== k && isWithinColorIdentity(c.color_identity, ci);
    const dropped = draft.cards.filter((c) => !keep(c)).length;
    update((d) => {
      const cards = d.cards.filter(keep);
      const basics = Object.fromEntries(
        Object.entries(d.basics).filter(([c]) => (c === 'C' ? ci.length === 0 : ci.includes(c)))
      );
      const next: ForgeDraft = { ...d, commander: card, cards, basics };
      if (!next.autoLands || !pool) return next;
      const lands = recommendedNonbasicLands(next, pool.entries, classify);
      return { ...next, cards: [...next.cards, ...lands], autoLandNames: lands.map((l) => poolKey(l.name)) };
    });
    setPickingCommander(false);
    setCmdQuery('');
    if (dropped) setToast(`${dropped} carta(s) fora da nova identidade de cor foram removidas`);
  };

  // ---------------- filtros ----------------
  const [mechanic, setMechanic] = React.useState<MechanicId | null>(null);
  const [subtypes, setSubtypes] = React.useState<string[]>([]);
  const [query, setQuery] = React.useState('');
  const [typeFilter, setTypeFilter] = React.useState<string>('all');
  const [colorFilter, setColorFilter] = React.useState<string>('all');
  const [subtypeFilter, setSubtypeFilter] = React.useState<string>('all');
  const [keywordFilter, setKeywordFilter] = React.useState<string>('all');
  const [cmcFilter, setCmcFilter] = React.useState<string>('all');
  const [rarityFilter, setRarityFilter] = React.useState<string>('all');
  const [sort, setSort] = React.useState<SortMode>('edhrec');
  const [hideInDeck, setHideInDeck] = React.useState(false);
  const [includeCraftable, setIncludeCraftable] = React.useState(false);
  const [limit, setLimit] = React.useState(PAGE);

  const resolvedQuery = React.useMemo(() => resolveNaturalOrScryfallQuery(query, true), [query]);
  const hasActiveFilters =
    Boolean(query.trim()) ||
    typeFilter !== 'all' ||
    colorFilter !== 'all' ||
    subtypeFilter !== 'all' ||
    keywordFilter !== 'all' ||
    cmcFilter !== 'all' ||
    rarityFilter !== 'all' ||
    hideInDeck;
  const clearFilters = () => {
    setQuery('');
    setTypeFilter('all');
    setColorFilter('all');
    setSubtypeFilter('all');
    setKeywordFilter('all');
    setCmcFilter('all');
    setRarityFilter('all');
    setHideInDeck(false);
    setLimit(PAGE);
  };

  const selectMechanic = (id: MechanicId | null) => {
    setMechanic((cur) => (cur === id ? null : id));
    setSubtypes([]);
    setLimit(PAGE);
    setPanelOpen(false);
  };

  // Tags: a mecânica aberta vai na frente; o resto baixa em segundo plano.
  React.useEffect(() => {
    if (!pool) return;
    void loadAllTags(mechanic ? otagsForMechanic(mechanic) : []);
  }, [pool, mechanic]);

  const inIdentity: ListItem[] = React.useMemo(() => {
    if (!pool || !draft.commander) return [];
    const cmdKey = poolKey(draft.commander.name);
    return pool.entries
      .filter((e) => e.legal && e.key !== cmdKey && isWithinColorIdentity(identityOf(e.card), colors))
      .map((e) => ({ card: e.card, key: e.key, owned: e.owned, mechs: classify(e.card) }));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [pool, draft.commander, classify, colors.join('')]);

  const mechanicCounts = React.useMemo(() => {
    const counts = {} as Record<MechanicId, number>;
    for (const it of inIdentity) for (const m of it.mechs) counts[m.id] = (counts[m.id] || 0) + 1;
    return counts;
  }, [inIdentity]);

  const subtypeCounts = React.useMemo(() => {
    const counts: Record<string, number> = {};
    if (!mechanic) return counts;
    for (const it of inIdentity) {
      const m = it.mechs.find((x) => x.id === mechanic);
      if (m) for (const s of m.subtypes) counts[s] = (counts[s] || 0) + 1;
    }
    return counts;
  }, [inIdentity, mechanic]);

  const colorOptions: SelectOption[] = React.useMemo(() => {
    const allowed = COLOR_FILTER_DEFS.filter(
      (d) => d.id === 'C' || (d.id === 'M' ? colors.length >= 2 : colors.includes(d.id))
    );
    return [
      { value: 'all', label: 'Qualquer cor', iconNode: <Layers className="w-4 h-4 text-zinc-400" /> },
      ...allowed.map((d) => ({
        value: d.id,
        label: d.label,
        iconNode: d.symbol ? <ManaSymbols manaCost={d.symbol} size="sm" /> : <Sparkles className="w-4 h-4 text-amber-300" />,
      })),
    ];
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [colors.join('')]);

  const cardSubtypeOptions: SelectOption[] = React.useMemo(() => {
    const counts: Record<string, number> = {};
    for (const it of inIdentity) {
      for (const s of extractSubtypes(it.card)) counts[s] = (counts[s] || 0) + 1;
    }
    const sorted = Object.entries(counts).sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]));
    return [
      { value: 'all', label: 'Qualquer subtipo', iconNode: <Users className="w-4 h-4 text-zinc-400" /> },
      ...sorted.map(([sub, count]) => ({ value: sub, label: `${sub} (${count})` })),
    ];
  }, [inIdentity]);

  const passes = React.useCallback(
    (it: ListItem) => {
      if (mechanic) {
        const m = it.mechs.find((x) => x.id === mechanic);
        if (!m) return false;
        if (subtypes.length && !subtypes.some((s) => m.subtypes.includes(s))) return false;
      }
      if (!anyMatches<TypeFilter>(it.card, typeFilter, typeMatches)) return false;
      if (!anyMatches<string>(it.card, colorFilter, colorMatches)) return false;
      if (!anyMatches<string>(it.card, subtypeFilter, subtypeMatches)) return false;
      if (!anyMatches<string>(it.card, keywordFilter, keywordMatches)) return false;
      if (!anyMatches<CmcFilter>(it.card, cmcFilter, cmcMatches)) return false;
      if (!anyMatches<string>(it.card, rarityFilter, rarityMatches)) return false;
      if (!queryMatches(it.card, resolvedQuery, it.owned, (otag) => tagLookup(otag, it.key))) return false;
      if (hideInDeck && draftHas(draft, it.card)) return false;
      return true;
    },
    [mechanic, subtypes, typeFilter, colorFilter, subtypeFilter, keywordFilter, cmcFilter, rarityFilter, resolvedQuery, hideInDeck, draft]
  );

  const visible = React.useMemo(() => sortItems(inIdentity.filter(passes), sort), [inIdentity, passes, sort]);

  // ---------------- craftáveis ----------------
  const [craft, setCraft] = React.useState<{ key: string; items: LegalCard[]; page: number; hasMore: boolean; loading: boolean; error?: string }>({
    key: '',
    items: [],
    page: 0,
    hasMore: false,
    loading: false,
  });
  // Busca por nome/consulta no Scryfall (com atraso) para achar carta que ainda não está na coleção sincronizada.
  const [craftText, setCraftText] = React.useState('');
  React.useEffect(() => {
    const t = window.setTimeout(() => setCraftText(resolvedQuery), 450);
    return () => window.clearTimeout(t);
  }, [resolvedQuery]);
  const craftExtra = React.useMemo(
    () => buildCraftExtraClauses(typeFilter, colorFilter, subtypeFilter, keywordFilter),
    [typeFilter, colorFilter, subtypeFilter, keywordFilter]
  );
  const craftKey =
    includeCraftable && draft.commander
      ? `${mechanic || ''}|${craftText.toLowerCase()}|${colors.join('')}|${rarityFilter}|${craftExtra.join(' ')}`
      : '';

  const loadCraftPage = React.useCallback(
    (key: string, page: number) => {
      if (!key) return;
      setCraft((c) => ({ ...c, key, loading: true, error: undefined, ...(page === 1 ? { items: [], page: 0 } : {}) }));
      searchCraftableByMechanic(mechanic, colors, page, craftText, false, parseMulti(rarityFilter), craftExtra)
        .then((r) =>
          setCraft((c) => (c.key !== key ? c : { key, items: page === 1 ? r.cards : [...c.items, ...r.cards], page, hasMore: r.hasMore, loading: false }))
        )
        .catch(() =>
          setCraft((c) => (c.key !== key ? c : { ...c, loading: false, error: 'Sem conexão com o Scryfall para buscar cartas craftáveis.' }))
        );
    },
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [mechanic, craftText, colors.join(''), rarityFilter, craftExtra]
  );

  React.useEffect(() => {
    if (craftKey && craft.key !== craftKey) loadCraftPage(craftKey, 1);
  }, [craftKey, craft.key, loadCraftPage]);

  const craftRef = React.useRef<HTMLDivElement>(null);
  const filtersRef = React.useRef<HTMLDivElement>(null);
  const craftSentinel = React.useRef<HTMLDivElement>(null);
  const craftMore = React.useRef<() => void>(() => {});
  craftMore.current = () => {
    if (craftKey && craft.key === craftKey && craft.hasMore && !craft.loading && !craft.error) loadCraftPage(craftKey, craft.page + 1);
  };
  const sentinelShown = craftKey && craft.hasMore && !craft.loading && !craft.error;
  React.useEffect(() => {
    const el = craftSentinel.current;
    if (!el) return;
    const io = new IntersectionObserver((en) => en.some((x) => x.isIntersecting) && craftMore.current(), { rootMargin: '600px' });
    io.observe(el);
    return () => io.disconnect();
  }, [sentinelShown, craft.page, craft.items.length]);

  const craftVisible: ListItem[] = React.useMemo(() => {
    if (!craftKey || craft.key !== craftKey) return [];
    return craft.items
      .filter((c) => !(poolByKey.get(poolKey(c.name))?.owned))
      .filter((c) => isWithinColorIdentity(identityOf(c), colors))
      .filter((c) => !draft.commander || poolKey(c.name) !== poolKey(draft.commander.name))
      .map((c) => ({ card: c, key: poolKey(c.name), owned: 0, mechs: classify(c) }))
      .filter(passes);
  }, [craft, craftKey, poolByKey, classify, passes, draft.commander, colors.join('')]);

  // ---------------- modais / painel ----------------
  const [inspected, setInspected] = React.useState<LegalCard | null>(null);
  const [exportDeck, setExportDeck] = React.useState<Deck | null>(null);
  const [suggestions, setSuggestions] = React.useState<ForgeSuggestion[] | null>(null);
  const [suggestPick, setSuggestPick] = React.useState<Set<string>>(new Set());
  const [panelOpen, setPanelOpen] = React.useState(false);
  useModalScrollLock(panelOpen || Boolean(suggestions));

  React.useEffect(() => {
    const busy = panelOpen || suggestions || pickingCommander || exportDeck;
    if (!busy) return;
    const onBack = (e: Event) => {
      if (inspected) return; // o modal da carta trata
      e.preventDefault();
      if (exportDeck) setExportDeck(null);
      else if (suggestions) setSuggestions(null);
      else if (panelOpen) setPanelOpen(false);
      else if (pickingCommander && draft.commander) setPickingCommander(false);
    };
    window.addEventListener('app:backButton', onBack);
    return () => window.removeEventListener('app:backButton', onBack);
  }, [panelOpen, suggestions, pickingCommander, inspected, exportDeck, draft.commander]);

  const openSuggestions = () => {
    if (!pool) return;
    const list = suggestToMeetTargets(draft, pool.entries, classify);
    if (!list.length) {
      setToast('Nenhuma sugestão: metas cumpridas ou sem cartas na coleção para elas');
      return;
    }
    setSuggestions(list);
    setSuggestPick(new Set(list.map((s) => poolKey(s.card.name))));
    setPanelOpen(false);
  };

  const applySuggestions = () => {
    if (!suggestions) return;
    const chosen = suggestions.filter((s) => suggestPick.has(poolKey(s.card.name))).map((s) => s.card);
    const fresh = chosen.filter((c) => !draftHas(draft, c));
    if (fresh.length) update((d) => ({ ...d, cards: [...d.cards, ...fresh.filter((c) => !draftHas(d, c))] }));
    setToast(`${fresh.length} carta(s) adicionadas`);
    setSuggestions(null);
  };

  // Confirmações no visual do app (no lugar do window.confirm do sistema).
  const [ask, setAsk] = React.useState<{ title: string; message: string; confirmLabel: string; danger?: boolean; onConfirm: () => void } | null>(null);
  React.useEffect(() => {
    if (!ask) return;
    const onBack = (e: Event) => {
      e.preventDefault();
      setAsk(null);
    };
    window.addEventListener('app:backButton', onBack);
    return () => window.removeEventListener('app:backButton', onBack);
  }, [ask]);

  const panel = (onClose?: () => void) => (
    <ForgeDeckPanel
      draft={draft}
      classify={classify}
      ownedOf={ownedOf}
      inventory={collection?.inventory}
      activeMechanic={mechanic}
      onSelectMechanic={(id) => {
        setMechanic(id);
        setSubtypes([]);
        setLimit(PAGE);
        setPanelOpen(false);
      }}
      onRename={(name) => update((d) => ({ ...d, name }))}
      onRemoveCard={removeCard}
      onSwapCard={openSwapForCard}
      onInspectCard={setInspected}
      onChangeCommander={() => {
        setPickingCommander(true);
        setPanelOpen(false);
      }}
      onSetBasic={(c, n) => {
        // Ajuste manual desliga os recomendados (senão o recálculo desfaria o ajuste).
        if (draft.autoLands) setToast('Terrenos recomendados desligados: ajuste manual');
        update((d) => ({ ...d, autoLands: false, basics: { ...d.basics, [c]: n } }));
      }}
      onSetAutoLands={setAutoLands}
      onSetKeepLandCount={(on) => update((d) => ({ ...d, keepLandCount: on }))}
      onAutoBasics={() => {
        // Redistribui os básicos pela quantidade ideal e pelas cores das mágicas.
        update((d) => ({ ...d, basics: recommendedBasics({ ...d, autoLands: true }) }));
        setToast('Básicos redistribuídos');
      }}
      onSuggest={openSuggestions}
      onTrim={() => setOptimizerMode('trim_brawl')}
      onImprove={() => setOptimizerMode('improve_deck')}
      onAnalyze={() => setShowAnalysis(true)}
      onPlaytest={() => setShowPlaytest(true)}
      onSave={() => {
        const deck = buildDeckFromDraft(draft);
        if (draftTotal(draft) !== FORGE_DECK_SIZE) {
          setAsk({
            title: 'Salvar deck incompleto?',
            message: `O deck tem ${draftTotal(draft)} de ${FORGE_DECK_SIZE} cartas. Você pode salvar assim e completar depois.`,
            confirmLabel: 'Salvar mesmo assim',
            onConfirm: () => onSaveDeck(deck),
          });
          return;
        }
        onSaveDeck(deck);
      }}
      onExport={() => setExportDeck(buildDeckFromDraft(draft))}
      onClear={() => {
        const reset = () => {
          setDraft(emptyDraft());
          setPickingCommander(false);
          setPanelOpen(false);
        };
        if (!draft.cards.length) return reset();
        setAsk({
          title: 'Recomeçar o deck?',
          message: `O rascunho atual (${draftTotal(draft)} cartas) será apagado e você escolhe um novo comandante. Isso não afeta decks já salvos.`,
          confirmLabel: 'Recomeçar',
          danger: true,
          onConfirm: reset,
        });
      }}
      onClose={onClose}
    />
  );

  // ---------------- estados vazios ----------------
  if (!collection) {
    return (
      <div className="py-14 text-center space-y-3 bg-surface border border-white/[0.08] rounded-2xl p-6">
        <Hammer className="w-8 h-8 text-accent-400 mx-auto" />
        <p className="text-sm font-semibold text-white">Sincronize sua coleção primeiro</p>
        <p className="text-xs text-zinc-400 max-w-md mx-auto">
          A Forja monta decks de Brawl só com as cartas que você tem. Importe ou conecte sua coleção do MTG Arena.
        </p>
        {onOpenSync && (
          <button type="button" onClick={onOpenSync} className="px-4 py-2 rounded-xl bg-accent-400 hover:bg-accent-300 text-zinc-950 text-xs font-bold">
            Sincronizar coleção
          </button>
        )}
      </div>
    );
  }

  if (!pool) {
    return (
      <div className="py-14 text-center space-y-3 bg-surface border border-white/[0.08] rounded-2xl p-6">
        {poolError ? (
          <>
            <WifiOff className="w-8 h-8 text-rose-400 mx-auto" />
            <p className="text-sm text-rose-300">{poolError}</p>
          </>
        ) : (
          <>
            <Loader2 className="w-8 h-8 text-accent-400 mx-auto animate-spin" />
            <p className="text-sm font-semibold text-white">{progressLabel(progress)}</p>
            <p className="text-xs text-zinc-500 max-w-md mx-auto">
              Na primeira vez a Forja baixa os dados das suas cartas; depois fica guardado no aparelho.
            </p>
          </>
        )}
      </div>
    );
  }

  // ---------------- escolha do comandante ----------------
  const loadDeckModal = showLoadDeck && (
    <ForgeLoadDeckModal
      hasCurrentDraft={draftTotal(draft) > 0}
      onClose={() => setShowLoadDeck(false)}
      onLoadDeck={handleLoadDeck}
    />
  );

  if (showPicker) {
    return (
      <div className="space-y-4">
        <ForgeScrollControls />
        <ForgeHeader
          tagProgress={tagProgress}
          unresolved={pool.unresolved}
          owned={pool.entries.length}
          onOpenLoadDeck={() => setShowLoadDeck(true)}
        />
        <div className="bg-surface border border-white/[0.07] rounded-2xl p-4 space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h3 className="text-sm font-bold text-white flex items-center gap-2">
              <Crown className="w-4 h-4 text-accent-400" /> Escolha o comandante
            </h3>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => setShowLoadDeck(true)}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-accent-400/15 hover:bg-accent-400/25 border border-accent-400/35 text-accent-200 text-xs font-semibold transition-colors"
              >
                <FolderOpen className="w-3.5 h-3.5" />
                Carregar deck (Meus Decks / Moxfield)
              </button>
              {draft.commander && (
                <button type="button" onClick={() => setPickingCommander(false)} className="text-xs text-zinc-400 hover:text-white inline-flex items-center gap-1">
                  <X className="w-4 h-4" /> Cancelar
                </button>
              )}
            </div>
          </div>
          <p className="text-xs text-zinc-400">
            {commanderOptions.length} lendárias da sua coleção podem comandar um Brawl. A identidade de cor dele define quais cartas aparecem.
          </p>
          <div className="flex flex-wrap items-center gap-2">
            <div className="relative flex-1 min-w-[12rem]">
              <Search className="w-4 h-4 text-zinc-500 absolute left-2.5 top-1/2 -translate-y-1/2" />
              <input
                value={cmdQuery}
                onChange={(e) => setCmdQuery(e.target.value)}
                placeholder="Buscar comandante por nome, tipo ou texto"
                className="w-full bg-zinc-950/70 border border-white/[0.08] rounded-xl pl-8 pr-3 py-2 text-sm text-white placeholder:text-zinc-500 focus:outline-none focus:border-accent-400/60"
              />
            </div>
            <div className="flex gap-1">
              {WUBRG.map((c) => {
                const on = cmdColors.includes(c);
                return (
                  <button
                    key={c}
                    type="button"
                    onClick={() => setCmdColors((cur) => (on ? cur.filter((x) => x !== c) : [...cur, c]))}
                    className={`p-1.5 rounded-lg border transition-colors ${on ? 'border-accent-400/60 bg-accent-400/10' : 'border-white/[0.08] opacity-50 hover:opacity-100'}`}
                    aria-pressed={on}
                    title={`Precisa ter ${c}`}
                  >
                    <ManaIcon color={c} size="sm" />
                  </button>
                );
              })}
            </div>
          </div>
          <Toggle
            on={cmdOnline}
            onClick={() => setCmdOnline((v) => !v)}
            label="+ Fora da coleção"
            title="Busca no Scryfall comandantes que não estão na coleção sincronizada (ex.: acabou de craftar)"
          />
          {commanderOptions.length === 0 && !(cmdOnline && cmdFoundNew.length) ? (
            <p className="text-xs text-zinc-500 text-center py-8">Nenhum comandante encontrado com esse filtro.</p>
          ) : (
            <div className="grid grid-cols-3 sm:grid-cols-4 md:grid-cols-5 lg:grid-cols-6 gap-2.5">
              {commanderOptions.slice(0, limit).map((e) => (
                <button
                  key={e.key}
                  type="button"
                  onClick={() => chooseCommander(e.card)}
                  className="group text-left rounded-xl overflow-hidden bg-zinc-950/60 ring-1 ring-white/[0.06] hover:ring-accent-400/60 transition-all"
                >
                  <CardImage card={e.card} alt={e.card.name} version="normal" className="w-full aspect-[488/680] object-cover" />
                  <div className="px-1.5 py-1 text-[11px] font-semibold text-zinc-200 truncate group-hover:text-accent-200">
                    {e.card.name.split(' // ')[0]}
                  </div>
                </button>
              ))}
            </div>
          )}
          {commanderOptions.length > limit && (
            <ShowMore onClick={() => setLimit((l) => l + PAGE)} rest={commanderOptions.length - limit} />
          )}
          {cmdOnline && (
            <div className="space-y-2 pt-1">
              <div className="flex items-center gap-2 text-xs text-zinc-400">
                <Hammer className="w-4 h-4 text-rose-300" />
                <span>
                  <strong className="text-zinc-200">Fora da coleção</strong> — mais jogados primeiro
                </span>
                {cmdFound.loading && <Loader2 className="w-4 h-4 animate-spin text-accent-400" />}
              </div>
              {cmdFound.error && <p className="text-xs text-rose-300">Sem conexão com o Scryfall para buscar comandantes.</p>}
              {cmdFoundNew.length > 0 && (
                <div className="grid grid-cols-3 sm:grid-cols-4 md:grid-cols-5 lg:grid-cols-6 gap-2.5">
                  {cmdFoundNew.map((c) => (
                    <button
                      key={c.id || c.name}
                      type="button"
                      onClick={() => chooseCommander(c)}
                      className="group text-left rounded-xl overflow-hidden bg-zinc-950/60 ring-1 ring-white/[0.06] hover:ring-accent-400/60 transition-all"
                    >
                      <CardImage card={c} alt={c.name} version="normal" className="w-full aspect-[488/680] object-cover" />
                      <div className="px-1.5 py-1 text-[11px] font-semibold text-zinc-200 truncate group-hover:text-accent-200">
                        {c.name.split(' // ')[0]}
                      </div>
                    </button>
                  ))}
                </div>
              )}
              {!cmdFound.loading && !cmdFound.error && cmdFoundNew.length === 0 && (
                <p className="text-xs text-zinc-500 text-center py-3">Nenhum comandante novo com esse filtro.</p>
              )}
            </div>
          )}
        </div>
        {loadDeckModal}
      </div>
    );
  }

  // ---------------- montagem ----------------
  const activeDef = mechanic ? MECHANICS_BY_ID[mechanic] : null;
  const total = draftTotal(draft);
  const free = FORGE_DECK_SIZE - total;

  return (
    <div className="space-y-4">
      {!panelOpen && (
        <ForgeScrollControls
          total={total}
          onJumpFilters={() => filtersRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' })}
          onJumpCraft={craftKey ? () => craftRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' }) : undefined}
        />
      )}
      <ForgeHeader
        tagProgress={tagProgress}
        unresolved={pool.unresolved}
        owned={pool.entries.length}
        onOpenLoadDeck={() => setShowLoadDeck(true)}
      />

      <div className={`lg:grid lg:grid-cols-[minmax(0,1fr)_20rem] lg:gap-4 items-start ${panelOpen ? 'pointer-events-none lg:pointer-events-auto' : ''}`}>
        <div className="space-y-3 min-w-0">
          {/* Mecânicas */}
          <div className="bg-surface border border-white/[0.07] rounded-2xl p-3 space-y-2.5">
            <div className="flex items-center justify-between">
              <span className="text-xs font-bold uppercase tracking-wider text-zinc-500">Filtrar por mecânica</span>
              <span className="text-[11px] text-zinc-500">{inIdentity.length} cartas suas na identidade</span>
            </div>
            <div className="flex flex-wrap gap-1.5">
              {MECHANICS.map((m) => {
                const Icon = MECHANIC_ICON[m.id];
                const on = mechanic === m.id;
                const n = mechanicCounts[m.id] || 0;
                return (
                  <button
                    key={m.id}
                    type="button"
                    onClick={() => selectMechanic(m.id)}
                    aria-pressed={on}
                    className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-xl border text-xs font-semibold transition-colors ${
                      on
                        ? 'bg-accent-400/15 border-accent-400/50 text-accent-100'
                        : 'bg-zinc-950/50 border-white/[0.07] text-zinc-300 hover:border-white/20'
                    }`}
                  >
                    <Icon className={`w-3.5 h-3.5 ${on ? 'text-accent-300' : 'text-zinc-500'}`} />
                    {m.label}
                    <span className={`tabular-nums text-[10px] ${on ? 'text-accent-200' : 'text-zinc-500'}`}>{n}</span>
                  </button>
                );
              })}
            </div>
            {activeDef && activeDef.subtypes.length > 0 && (
              <div className="flex flex-wrap gap-1.5 pt-1 border-t border-white/[0.05]">
                <span className="text-[11px] text-zinc-500 self-center mr-1">Tipo de {activeDef.short.toLowerCase()}:</span>
                {activeDef.subtypes.map((s) => {
                  const on = subtypes.includes(s.id);
                  const n = subtypeCounts[s.id] || 0;
                  if (!n && !on) return null;
                  return (
                    <button
                      key={s.id}
                      type="button"
                      onClick={() => {
                        setSubtypes((cur) => (on ? cur.filter((x) => x !== s.id) : [...cur, s.id]));
                        setLimit(PAGE);
                      }}
                      aria-pressed={on}
                      className={`px-2 py-1 rounded-lg border text-[11px] font-semibold transition-colors ${
                        on ? 'bg-sky-500/15 border-sky-400/50 text-sky-100' : 'border-white/[0.07] text-zinc-400 hover:text-zinc-100'
                      }`}
                    >
                      {s.label} <span className="tabular-nums opacity-70">{n}</span>
                    </button>
                  );
                })}
              </div>
            )}
          </div>

          {/* Filtros */}
          <div ref={filtersRef} className="bg-surface border border-white/[0.07] rounded-2xl p-3 space-y-2.5 scroll-mt-4">
            <div className="relative">
              <Search className="w-4 h-4 text-zinc-500 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                value={query}
                onChange={(e) => {
                  setQuery(e.target.value);
                  setLimit(PAGE);
                }}
                placeholder="Buscar por nome, tipo, texto, PT/EN ou Scryfall (ex.: criatura artefato ou artífice)"
                className="w-full bg-zinc-950/70 border border-white/[0.08] rounded-xl pl-9 pr-8 py-2 text-sm text-white placeholder:text-zinc-500 focus:outline-none focus:border-accent-400/60"
              />
              {query && (
                <button
                  type="button"
                  onClick={() => {
                    setQuery('');
                    setLimit(PAGE);
                  }}
                  aria-label="Limpar busca"
                  className="absolute right-2.5 top-1/2 -translate-y-1/2 text-zinc-500 hover:text-white"
                >
                  <X className="w-4 h-4" />
                </button>
              )}
            </div>
            {query.trim() && resolvedQuery && resolvedQuery !== query.trim() && (
              <p className="text-[11px] text-zinc-400 px-1">
                Interpretado como: <code className="text-accent-300 font-mono">{resolvedQuery}</code>
              </p>
            )}
            <div className="grid grid-cols-2 lg:grid-cols-4 gap-2">
              <CustomSelect multiple searchable value={typeFilter} onChange={setTypeFilter} options={TYPE_OPTIONS} title="Tipo de carta" className="w-full" />
              <CustomSelect multiple searchable value={subtypeFilter} onChange={setSubtypeFilter} options={cardSubtypeOptions} title="Subtipo" className="w-full" />
              <CustomSelect multiple value={colorFilter} onChange={setColorFilter} options={colorOptions} title="Cor da carta" className="w-full" />
              <CustomSelect multiple value={cmcFilter} onChange={setCmcFilter} options={CMC_OPTIONS} title="Custo de mana" className="w-full" />
              <CustomSelect multiple searchable value={keywordFilter} onChange={setKeywordFilter} options={KEYWORD_OPTIONS} title="Habilidade" className="w-full" />
              <CustomSelect multiple value={rarityFilter} onChange={setRarityFilter} options={RARITY_OPTIONS} title="Raridade" className="w-full" />
              <CustomSelect value={sort} onChange={(v) => setSort(v as SortMode)} options={SORT_OPTIONS} title="Ordenar" className="w-full col-span-2 lg:col-span-2" />
            </div>
            <div className="flex flex-wrap items-center justify-between gap-x-5 gap-y-2 pt-2 border-t border-white/[0.05] text-xs">
              <div className="flex flex-wrap items-center gap-x-5 gap-y-2">
                <CheckOpt on={hideInDeck} onClick={() => setHideInDeck((v) => !v)} label="Ocultar cartas do deck" />
                <CheckOpt
                  on={includeCraftable}
                  onClick={() => setIncludeCraftable((v) => !v)}
                  label="Incluir cartas que não tenho"
                  title="Lista também cartas fora da sua coleção (para craftar), respeitando os filtros"
                />
              </div>
              {hasActiveFilters && (
                <button
                  type="button"
                  onClick={clearFilters}
                  className="inline-flex items-center gap-1 text-zinc-400 hover:text-white font-medium"
                >
                  <RotateCcw className="w-3.5 h-3.5" /> Limpar filtros
                </button>
              )}
            </div>
          </div>

          {/* Grade */}
          <div className="flex items-center justify-between gap-2 text-xs text-zinc-400">
            <span>
              <strong className="text-zinc-200">{visible.length}</strong> da sua coleção
              {activeDef ? ` em ${activeDef.label}` : ''}
            </span>
            <button
              type="button"
              onClick={() => {
                setIncludeCraftable(true);
                window.setTimeout(() => craftRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' }), 80);
              }}
              className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg border border-rose-400/30 text-rose-200 font-semibold hover:bg-rose-500/10"
            >
              <Hammer className="w-3.5 h-3.5" /> Ver as que não tenho
            </button>
          </div>
          {visible.length === 0 ? (
            <p className="text-xs text-zinc-500 text-center py-8 bg-surface/50 rounded-2xl">Nenhuma carta sua com esses filtros.</p>
          ) : (
            <CardGrid
              items={visible.slice(0, limit)}
              draft={draft}
              mechanic={mechanic}
              onAdd={addCard}
              onRemove={removeCard}
              onInspect={setInspected}
            />
          )}
          {visible.length > limit && <ShowMore onClick={() => setLimit((l) => l + PAGE)} rest={visible.length - limit} />}

          {craftKey && (
            <div ref={craftRef} className="space-y-2 pt-2 scroll-mt-4">
              <div className="flex items-center gap-2 text-xs text-zinc-400">
                <Hammer className="w-4 h-4 text-rose-300" />
                <span>
                  <strong className="text-zinc-200">Cartas que você não tem</strong> — {activeDef ? `${activeDef.label} ` : 'cartas '}que você não tem{craftText ? ` (busca: ${craftText})` : ''}, mais jogadas primeiro
                </span>
              </div>
              {craft.error && <p className="text-xs text-rose-300">{craft.error}</p>}
              {craftVisible.length > 0 && (
                <CardGrid items={craftVisible} draft={draft} mechanic={mechanic} onAdd={addCard} onRemove={removeCard} onInspect={setInspected} />
              )}
              {craft.loading && (
                <div className="flex justify-center py-4">
                  <Loader2 className="w-5 h-5 animate-spin text-accent-400" />
                </div>
              )}
              {craft.hasMore && !craft.loading && !craft.error && <div ref={craftSentinel} className="h-8" aria-hidden />}
              {!craft.loading && !craft.error && craftVisible.length === 0 && (
                <p className="text-xs text-zinc-500 text-center py-4">Nada para craftar com esses filtros.</p>
              )}
            </div>
          )}
        </div>

        {/* Painel desktop */}
        <aside className="hidden lg:block sticky top-4 bg-surface border border-white/[0.07] rounded-2xl p-3.5 max-h-[calc(100vh-2rem)] overflow-y-auto scroll-smooth">
          {panel()}
        </aside>
      </div>

      {/* Barra + painel mobile */}
      <button
        type="button"
        onClick={() => setPanelOpen(true)}
        className="lg:hidden fixed z-30 left-1/2 -translate-x-1/2 bottom-[calc(4.25rem+env(safe-area-inset-bottom))] md:bottom-4 w-[calc(100%-1.5rem)] max-w-md flex items-center justify-between gap-3 px-4 py-2.5 rounded-2xl bg-zinc-950/95 backdrop-blur-xl border border-accent-500/40 shadow-[0_12px_40px_rgba(0,0,0,0.7)]"
      >
        <span className="flex items-center gap-2 min-w-0">
          {draft.commander && (
            <CardImage card={draft.commander} alt="" version="art_crop" className="w-8 h-8 rounded-lg object-cover shrink-0" />
          )}
          <span className="text-left min-w-0">
            <span className="block text-xs font-bold text-white truncate">{draft.name || draft.commander?.name.split(' // ')[0]}</span>
            <span className="block text-[11px] text-zinc-400">Ver deck e metas</span>
          </span>
        </span>
        <span className="text-right shrink-0">
          <span className={`block text-base font-bold tabular-nums leading-tight ${total === FORGE_DECK_SIZE ? 'text-emerald-400' : total > FORGE_DECK_SIZE ? 'text-red-400' : 'text-accent-300'}`}>
            {total}/{FORGE_DECK_SIZE}
          </span>
          <span className={`block text-[10px] font-semibold leading-tight ${total === FORGE_DECK_SIZE ? 'text-emerald-300' : free < 0 ? 'text-red-300' : 'text-zinc-400'}`}>
            {total === FORGE_DECK_SIZE ? 'No limite' : free < 0 ? `${-free} acima` : `Faltam ${free}`}
          </span>
        </span>
      </button>
      {panelOpen &&
        createPortal(
          <div
            className="lg:hidden fixed inset-0 z-50 flex flex-col justify-end bg-black/60 touch-none"
            onClick={() => setPanelOpen(false)}
          >
            <div
              className="bg-surface border-t border-white/[0.08] rounded-t-2xl p-4 h-[94vh] overflow-y-auto scroll-smooth overscroll-contain touch-pan-y pb-[calc(1rem+env(safe-area-inset-bottom))]"
              onClick={(e) => e.stopPropagation()}
              onPointerDown={(e) => e.stopPropagation()}
            >
              {panel(() => setPanelOpen(false))}
            </div>
          </div>,
          document.body
        )}
      {/* espaço para a barra flutuante não cobrir a grade */}
      <div className="h-16 lg:hidden" />

      {ask && createPortal(
        <div className="fixed inset-0 z-[70] flex items-center justify-center bg-black/75 backdrop-blur-sm p-4" onClick={() => setAsk(null)}>
          <div
            role="alertdialog"
            aria-label={ask.title}
            className="w-full max-w-sm bg-surface border border-white/[0.08] rounded-2xl p-5 space-y-4 shadow-[0_20px_60px_rgba(0,0,0,0.7)]"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="space-y-1.5">
              <h3 className="text-base font-bold text-white">{ask.title}</h3>
              <p className="text-sm text-zinc-400 leading-relaxed">{ask.message}</p>
            </div>
            <div className="flex gap-2">
              <button type="button" onClick={() => setAsk(null)} className="flex-1 px-4 py-2.5 rounded-xl bg-elevated border border-white/[0.08] text-sm font-semibold text-zinc-200 hover:border-accent-400/40">
                Cancelar
              </button>
              <button
                type="button"
                onClick={() => {
                  const run = ask.onConfirm;
                  setAsk(null);
                  run();
                }}
                className={`flex-1 px-4 py-2.5 rounded-xl text-sm font-bold ${ask.danger ? 'bg-rose-500 hover:bg-rose-400 text-white' : 'bg-accent-400 hover:bg-accent-300 text-zinc-950'}`}
              >
                {ask.confirmLabel}
              </button>
            </div>
          </div>
        </div>,
        document.body
      )}

      {/* Sugestões */}
      {suggestions && createPortal(
        <div className="fixed inset-0 z-[55] flex items-end sm:items-center justify-center bg-black/70 p-0 sm:p-4" onClick={() => setSuggestions(null)}>
          <div
            className="w-full sm:max-w-lg bg-surface border border-white/[0.08] rounded-t-2xl sm:rounded-2xl p-4 max-h-[88vh] flex flex-col gap-3 pb-[calc(1rem+env(safe-area-inset-bottom))]"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between">
              <h3 className="text-sm font-bold text-white flex items-center gap-2">
                <Sparkles className="w-4 h-4 text-accent-400" /> Sugestões da sua coleção
              </h3>
              <button type="button" onClick={() => setSuggestions(null)} className="p-1 text-zinc-400 hover:text-white" aria-label="Fechar">
                <X className="w-5 h-5" />
              </button>
            </div>
            <p className="text-xs text-zinc-400">
              Cartas que você já tem para chegar ao mínimo de cada meta. Desmarque o que não quiser.
            </p>
            <div className="overflow-y-auto -mx-1 px-1 space-y-3">
              {Array.from(new Set(suggestions.map((s) => s.mechanic))).map((mid) => (
                <div key={mid}>
                  <div className="text-[11px] font-bold uppercase tracking-wider text-zinc-500 mb-1">{MECHANICS_BY_ID[mid].label}</div>
                  <ul className="space-y-1">
                    {suggestions
                      .filter((s) => s.mechanic === mid)
                      .map((s) => {
                        const k = poolKey(s.card.name);
                        const on = suggestPick.has(k);
                        return (
                          <li key={k}>
                            <label className="flex items-center gap-2.5 px-2 py-1.5 rounded-lg hover:bg-white/[0.03] cursor-pointer">
                              <input
                                type="checkbox"
                                checked={on}
                                onChange={() =>
                                  setSuggestPick((cur) => {
                                    const n = new Set(cur);
                                    if (on) n.delete(k);
                                    else n.add(k);
                                    return n;
                                  })
                                }
                                className="accent-amber-400"
                              />
                              <span className="flex-1 min-w-0 text-xs text-zinc-200 truncate">{s.card.name.split(' // ')[0]}</span>
                              <ManaSymbols manaCost={s.card.mana_cost} size="sm" />
                            </label>
                          </li>
                        );
                      })}
                  </ul>
                </div>
              ))}
            </div>
            <button
              type="button"
              onClick={applySuggestions}
              disabled={suggestPick.size === 0}
              className="w-full px-4 py-2.5 rounded-xl bg-accent-400 hover:bg-accent-300 text-zinc-950 text-sm font-bold disabled:opacity-40"
            >
              Adicionar {suggestPick.size} carta(s)
            </button>
          </div>
        </div>,
        document.body
      )}

      {/* portal + z acima do painel móvel (também em portal), senão o modal fica por trás */}
      {inspected &&
        (() => {
          const basicInspected = basicColorOf(inspected);
          const countInDeck = basicInspected ? (draft.basics[basicInspected] || 0) : draftHas(draft, inspected) ? 1 : 0;
          const canRemove = basicInspected ? countInDeck > 0 : draftHas(draft, inspected);
          return createPortal(
            <div className="relative z-[55]">
              <CardDetailModal
                card={inspected}
                onClose={() => setInspected(null)}
                inForge
                countInDeck={countInDeck}
                onAddCard={draft.commander && poolKey(inspected.name) !== poolKey(draft.commander.name) ? (c) => addCard(c as LegalCard) : undefined}
                onRemoveCard={canRemove ? (c) => removeCard(c as LegalCard) : undefined}
                onFindSubstitutions={
                  draft.commander && draftHas(draft, inspected) && poolKey(inspected.name) !== poolKey(draft.commander.name)
                    ? (c) => {
                        setInspected(null);
                        openSwapForCard(c as LegalCard);
                      }
                    : undefined
                }
              />
            </div>,
            document.body
          );
        })()}
      {/* portal + z acima do painel móvel (também em portal), senão o modal fica por trás */}
      {exportDeck &&
        createPortal(
          <div className="relative z-[55]">
            <ExportModal deck={exportDeck} onClose={() => setExportDeck(null)} />
          </div>,
          document.body
        )}

      {loadDeckModal}

      {optimizerMode &&
        forgeDeck &&
        createPortal(
          <div className="relative z-[55]">
            <DeckOptimizerModal
              deck={forgeDeck}
              collection={collection}
              mode={optimizerMode}
              onClose={() => setOptimizerMode(null)}
              onSaveDeck={(updated) => applyUpdatedDeckToDraft(updated, optimizerMode === 'improve_deck')}
              applyTarget="draft"
            />
          </div>,
          document.body
        )}

      {showAnalysis &&
        forgeDeck &&
        createPortal(
          <div
            className="fixed inset-0 z-[55] flex items-center justify-center bg-black/80 backdrop-blur-sm p-2 sm:p-4"
            onClick={() => setShowAnalysis(false)}
          >
            <div
              className="bg-surface border border-white/[0.1] rounded-2xl w-full max-w-4xl max-h-[90vh] flex flex-col overflow-hidden shadow-2xl"
              onClick={(e) => e.stopPropagation()}
            >
              <div className="px-4 py-3 border-b border-white/[0.08] flex items-center justify-between shrink-0">
                <div className="flex items-center gap-2 min-w-0">
                  <BarChart3 className="w-4 h-4 text-accent-400 shrink-0" />
                  <h3 className="text-sm font-bold text-white truncate">
                    Análise do Deck — {forgeDeck.name}
                  </h3>
                </div>
                <button
                  type="button"
                  onClick={() => setShowAnalysis(false)}
                  className="p-1.5 text-zinc-400 hover:text-white rounded-lg hover:bg-zinc-800"
                  aria-label="Fechar análise"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
              <div className="flex-1 overflow-y-auto p-3 sm:p-5">
                <DeckAnalysis
                  deck={forgeDeck}
                  collection={collection}
                  onAddCard={(c) => addCard(c as LegalCard)}
                />
              </div>
            </div>
          </div>,
          document.body
        )}

      {showPlaytest &&
        forgeDeck &&
        createPortal(
          <div className="relative z-[55]">
            <PlaytestModal
              deck={forgeDeck}
              onClose={() => setShowPlaytest(false)}
              onSelectCard={(card) => setInspected(card as LegalCard)}
            />
          </div>,
          document.body
        )}

      {swapTarget &&
        createPortal(
          <div
            className="fixed inset-0 z-[55] flex items-center justify-center bg-black/80 backdrop-blur-sm p-4"
            onClick={() => setSwapTarget(null)}
          >
            <div
              className="bg-surface border border-white/[0.1] rounded-2xl w-full max-w-lg max-h-[85vh] overflow-hidden flex flex-col shadow-2xl"
              onClick={(e) => e.stopPropagation()}
            >
              <div className="px-4 py-3 border-b border-white/[0.08] flex items-center justify-between">
                <div className="min-w-0">
                  <h3 className="text-sm font-bold text-white flex items-center gap-2">
                    <ArrowLeftRight className="w-4 h-4 text-accent-400 shrink-0" />
                    <span className="truncate">Substituir: {swapTarget.name}</span>
                  </h3>
                  <p className="text-[11px] text-zinc-400 mt-0.5">
                    Cartas parecidas na mesma função e identidade de cor (priorizando seu acervo)
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setSwapTarget(null)}
                  className="p-1.5 text-zinc-400 hover:text-white rounded-lg hover:bg-zinc-800"
                  aria-label="Fechar"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
              <div className="p-4 overflow-y-auto space-y-2.5">
                {loadingSwap ? (
                  <div className="py-10 flex flex-col items-center justify-center gap-2 text-zinc-400 text-xs">
                    <Loader2 className="w-5 h-5 animate-spin text-accent-400" />
                    <span>Analisando função da carta e buscando substitutas no Arena...</span>
                  </div>
                ) : swapSuggestions.length > 0 ? (
                  swapSuggestions.map((sug) => {
                    const img = sug.card.image_uris?.small || sug.card.image_uris?.normal;
                    return (
                      <div
                        key={sug.card.id}
                        className="flex items-center justify-between gap-3 p-2.5 rounded-xl bg-zinc-900/70 border border-white/[0.07] hover:border-accent-500/40 transition-colors"
                      >
                        <div
                          className="flex items-center gap-3 min-w-0 flex-1 cursor-pointer"
                          onClick={() => setInspected(sug.card as LegalCard)}
                        >
                          <div className="w-10 h-14 rounded overflow-hidden bg-zinc-950 shrink-0">
                            <CardImage
                              card={sug.card}
                              src={img}
                              alt={sug.card.name}
                              version="normal"
                              className="w-full h-full object-cover"
                            />
                          </div>
                          <div className="min-w-0">
                            <div className="flex items-center gap-1.5">
                              <span className="text-xs font-bold text-white truncate">
                                {sug.card.name}
                              </span>
                              <ManaSymbols manaCost={sug.card.mana_cost} size="sm" />
                            </div>
                            <span className="text-[11px] text-zinc-400 block truncate mt-0.5">
                              {sug.card.type_line}
                            </span>
                            <span
                              className={`inline-block mt-1 px-1.5 py-0.5 rounded text-[11px] font-semibold ${
                                sug.ownedCount > 0
                                  ? 'bg-emerald-500/15 text-emerald-300 border border-emerald-500/30'
                                  : 'bg-accent-500/15 text-accent-300 border border-accent-500/30'
                              }`}
                            >
                              {sug.reason}
                            </span>
                          </div>
                        </div>
                        <button
                          type="button"
                          onClick={() => handleReplaceCard(sug.card)}
                          className="px-3 py-1.5 bg-accent-400 hover:bg-accent-300 text-zinc-950 rounded-lg text-xs font-semibold shrink-0 transition-colors"
                        >
                          Trocar
                        </button>
                      </div>
                    );
                  })
                ) : (
                  <div className="py-8 text-center text-xs text-zinc-400">
                    Não encontramos substitutas automáticas para esta carta neste formato.
                  </div>
                )}
              </div>
            </div>
          </div>,
          document.body
        )}

      {toast &&
        createPortal(
          <div className="fixed z-[60] left-1/2 -translate-x-1/2 top-4 px-4 py-2 rounded-xl bg-zinc-900 border border-white/10 text-xs text-zinc-100 shadow-lg" role="status">
            {toast}
          </div>,
          document.body
        )}
    </div>
  );
};

// ---------------------------------------------------------------------------

const ForgeHeader: React.FC<{
  tagProgress: { loaded: number; total: number; stalled: boolean };
  unresolved: number;
  owned: number;
  onOpenLoadDeck?: () => void;
}> = ({
  tagProgress,
  unresolved,
  owned,
  onOpenLoadDeck,
}) => (
  <div className="bg-surface border border-white/[0.07] rounded-2xl p-4 flex flex-wrap items-center justify-between gap-3">
    <div>
      <h2 className="text-base font-bold text-white flex items-center gap-2 font-display">
        <Hammer className="w-5 h-5 text-accent-400" /> Forja de Deck
      </h2>
      <p className="text-xs text-zinc-400 mt-0.5">
        Brawl competitivo de 100 cartas montado com a sua coleção ({owned} cartas identificadas).
      </p>
    </div>
    <div className="flex flex-wrap items-center gap-3">
      {onOpenLoadDeck && (
        <button
          type="button"
          onClick={onOpenLoadDeck}
          className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-zinc-800 hover:bg-zinc-700 border border-white/[0.08] text-xs font-semibold text-zinc-100 transition-colors"
          title="Carregar um deck seu, do Moxfield, do catálogo Meta ou colar uma lista"
        >
          <FolderOpen className="w-3.5 h-3.5 text-accent-400" />
          Carregar deck
        </button>
      )}
      <div className="flex flex-col items-end gap-0.5 text-[11px]">
      {tagProgress.loaded < tagProgress.total && tagProgress.stalled ? (
        <span className="inline-flex items-center gap-1 text-amber-300/80" title="Sem conexão com o Scryfall agora; nova tentativa automática em instantes">
          Classificando pelo texto das cartas ({tagProgress.loaded}/{tagProgress.total} tags)
        </span>
      ) : tagProgress.loaded < tagProgress.total ? (
        <span className="inline-flex items-center gap-1 text-zinc-400" title="Tags da comunidade do Scryfall deixam a classificação mais precisa">
          <Loader2 className="w-3 h-3 animate-spin" /> Refinando mecânicas {tagProgress.loaded}/{tagProgress.total}
        </span>
      ) : (
        <span className="inline-flex items-center gap-1 text-emerald-300/80">
          <Check className="w-3 h-3" /> Mecânicas com tags do Scryfall
        </span>
      )}
      {unresolved > 0 && (
        <span className="text-zinc-500" title="IDs do Arena que o Scryfall não reconheceu (cosméticos ou cartas removidas)">
          {unresolved} itens não identificados
        </span>
      )}
      </div>
    </div>
  </div>
);

/** Sentinela de rolagem infinita: carrega o próximo bloco ao se aproximar do fim da lista. */
const ShowMore: React.FC<{ onClick: () => void; rest: number }> = ({ onClick, rest }) => {
  const ref = React.useRef<HTMLDivElement>(null);
  const cb = React.useRef(onClick);
  cb.current = onClick;
  React.useEffect(() => {
    const el = ref.current;
    if (!el || typeof IntersectionObserver === 'undefined') return;
    const io = new IntersectionObserver(
      (entries) => {
        if (entries.some((e) => e.isIntersecting)) cb.current();
      },
      { rootMargin: '600px 0px' },
    );
    io.observe(el);
    return () => io.disconnect();
    // rest muda a cada bloco: reobserva para disparar de novo se o sentinela continuar visível
  }, [rest]);
  return <div ref={ref} aria-hidden className="h-px w-full" />;
};

const CheckOpt: React.FC<{ on: boolean; onClick: () => void; label: string; title?: string }> = ({ on, onClick, label, title }) => (
  <button type="button" role="checkbox" aria-checked={on} onClick={onClick} title={title} className="inline-flex items-center gap-1.5 text-zinc-300 hover:text-white">
    <span className={`w-4 h-4 rounded border flex items-center justify-center text-[10px] leading-none ${on ? 'bg-accent-500 border-accent-400 text-white' : 'border-white/25'}`}>{on ? '✓' : ''}</span>
    {label}
  </button>
);

const Toggle: React.FC<{ on: boolean; onClick: () => void; label: string; title?: string }> = ({ on, onClick, label, title }) => (
  <button
    type="button"
    onClick={onClick}
    aria-pressed={on}
    title={title}
    className={`px-2.5 py-2 rounded-xl border text-xs font-semibold transition-colors ${
      on ? 'bg-accent-400/15 border-accent-400/50 text-accent-100' : 'bg-zinc-950/50 border-white/[0.08] text-zinc-400 hover:text-zinc-100'
    }`}
  >
    {label}
  </button>
);

const CardGrid: React.FC<{
  items: ListItem[];
  draft: ForgeDraft;
  mechanic: MechanicId | null;
  onAdd: (c: LegalCard) => void;
  onRemove: (c: LegalCard) => void;
  onInspect: (c: LegalCard) => void;
}> = ({ items, draft, mechanic, onAdd, onRemove, onInspect }) => (
  <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 xl:grid-cols-5 gap-2.5">
    {items.map((it) => {
      const inDeck = draftHas(draft, it.card);
      const active = mechanic ? it.mechs.find((m) => m.id === mechanic) : undefined;
      const others = it.mechs.filter((m) => m.id !== mechanic).slice(0, 3);
      const subLabels = active
        ? active.subtypes
            .map((s) => MECHANICS_BY_ID[active.id].subtypes.find((x) => x.id === s)?.label)
            .filter(Boolean)
            .slice(0, 3)
        : [];
      return (
        <div
          key={it.key}
          className={`relative flex flex-col rounded-xl overflow-hidden bg-zinc-950/60 ring-1 transition-all ${
            inDeck ? 'ring-emerald-400/60' : 'ring-white/[0.06] hover:ring-white/20'
          }`}
        >
          <button type="button" onClick={() => onInspect(it.card)} className="relative block" aria-label={`Ver ${it.card.name}`}>
            <CardImage card={it.card} alt={it.card.name} version="normal" className="w-full aspect-[488/680] object-cover" />
            <span className="absolute top-1.5 left-1.5">
              <OwnershipBadge ownedCount={it.owned} rarity={it.card.rarity} />
            </span>
            {inDeck && (
              <span className="absolute top-1.5 right-1.5 p-1 rounded-full bg-emerald-500 text-white shadow">
                <Check className="w-3.5 h-3.5" />
              </span>
            )}
          </button>
          <div className="p-1.5 flex flex-col gap-1 flex-1">
            <div className="flex flex-wrap gap-1 min-h-[1.25rem]">
              {subLabels.map((l) => (
                <span key={l} className="px-1.5 py-0.5 rounded-md bg-sky-500/15 text-sky-200 text-[10px] font-semibold">
                  {l}
                </span>
              ))}
              {others.map((m) => (
                <span
                  key={m.id}
                  className="px-1.5 py-0.5 rounded-md bg-white/[0.05] text-zinc-400 text-[10px] font-semibold"
                  title={`${MECHANICS_BY_ID[m.id].label} (${m.source === 'regra' ? 'pelo texto' : 'tag Scryfall'})`}
                >
                  {MECHANICS_BY_ID[m.id].short}
                </span>
              ))}
            </div>
            <button
              type="button"
              onClick={() => (inDeck ? onRemove(it.card) : onAdd(it.card))}
              className={`mt-auto inline-flex items-center justify-center gap-1 w-full py-1.5 rounded-lg text-[11px] font-bold transition-colors ${
                inDeck
                  ? 'bg-emerald-500/15 text-emerald-200 hover:bg-rose-500/15 hover:text-rose-200'
                  : 'bg-accent-400/90 text-zinc-950 hover:bg-accent-300'
              }`}
            >
              {inDeck ? (
                <>
                  <Check className="w-3.5 h-3.5" /> No deck
                </>
              ) : (
                <>
                  <Plus className="w-3.5 h-3.5" /> Adicionar
                </>
              )}
            </button>
          </div>
        </div>
      );
    })}
  </div>
);

export default DeckForgeView;
