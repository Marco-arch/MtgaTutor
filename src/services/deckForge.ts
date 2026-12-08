/**
 * Lógica da Forja de Deck (Brawl 100 montado a partir da coleção).
 * Sem React: rascunho, contagem por mecânica, metas, sugestões e conversão para Deck.
 */
import type { Deck, DeckCard, MTGARarity, PlayerInventory } from '../types';
import {
  BRAWL_COMPETITIVE_TARGETS,
  type CardMechanic,
  type MechanicId,
  type MechanicTarget,
} from './cardMechanics';
import { isColorlessOnlyLand, isPointlessMonoColorLand, isWithinColorIdentity, type LegalCard } from './deckLegality';
import { createBasicLandCard, distributeBasicLandsByPips } from './deckValidator';
import { poolKey, type PoolEntry } from './collectionCardPool';

export const FORGE_DECK_SIZE = 100;
export const BASIC_COLORS = ['W', 'U', 'B', 'R', 'G', 'C'] as const;
export type BasicColor = (typeof BASIC_COLORS)[number];

export interface ForgeDraft {
  version: 1;
  name: string;
  commander: LegalCard | null;
  cards: LegalCard[];
  basics: Partial<Record<BasicColor, number>>;
  updatedAt: number;
}

export type Classifier = (card: LegalCard) => CardMechanic[];

const DRAFT_KEY = 'mtgatutor_deck_forge_draft_v1';

export function emptyDraft(): ForgeDraft {
  return { version: 1, name: '', commander: null, cards: [], basics: {}, updatedAt: Date.now() };
}

export function loadForgeDraft(): ForgeDraft {
  try {
    const raw = localStorage.getItem(DRAFT_KEY);
    if (!raw) return emptyDraft();
    const parsed = JSON.parse(raw) as ForgeDraft;
    if (parsed?.version !== 1 || !Array.isArray(parsed.cards)) return emptyDraft();
    return { ...emptyDraft(), ...parsed };
  } catch {
    return emptyDraft();
  }
}

export function saveForgeDraft(draft: ForgeDraft): void {
  try {
    localStorage.setItem(DRAFT_KEY, JSON.stringify(draft));
  } catch {
    // cota cheia: o rascunho só não persiste
  }
}

export function commanderColors(draft: ForgeDraft): string[] {
  return (draft.commander?.color_identity || []).map((c) => c.toUpperCase());
}

export function basicsTotal(draft: ForgeDraft): number {
  return Object.values(draft.basics).reduce((a, b) => a + (b || 0), 0);
}

export function draftTotal(draft: ForgeDraft): number {
  return (draft.commander ? 1 : 0) + draft.cards.length + basicsTotal(draft);
}

export function draftHas(draft: ForgeDraft, card: LegalCard): boolean {
  const k = poolKey(card.name);
  return draft.cards.some((c) => poolKey(c.name) === k) || (draft.commander ? poolKey(draft.commander.name) === k : false);
}

/** Pode entrar no deck: identidade de cor e singleton. */
export function canAddToDraft(draft: ForgeDraft, card: LegalCard): { ok: boolean; reason?: string } {
  if (!draft.commander) return { ok: false, reason: 'Escolha um comandante primeiro' };
  if (draftHas(draft, card)) return { ok: false, reason: 'Já está no deck (singleton)' };
  if (!isWithinColorIdentity(card.color_identity, commanderColors(draft))) return { ok: false, reason: 'Fora da identidade de cor' };
  if (draftTotal(draft) >= FORGE_DECK_SIZE) return { ok: false, reason: 'Deck já tem 100 cartas' };
  return { ok: true };
}

export function isLandCard(card: LegalCard): boolean {
  const front = (card.card_faces?.[0]?.type_line || card.type_line || '').split('//')[0].toLowerCase();
  return /\bland\b/.test(front);
}

export function targetsForColors(colors: string[]): MechanicTarget[] {
  return BRAWL_COMPETITIVE_TARGETS.filter((t) => !t.colors || t.colors.some((c) => colors.includes(c)));
}

export function countMechanics(draft: ForgeDraft, classify: Classifier): Record<MechanicId, number> {
  const counts = {} as Record<MechanicId, number>;
  for (const card of draft.cards) {
    for (const m of classify(card)) counts[m.id] = (counts[m.id] || 0) + 1;
  }
  counts.lands = draft.cards.filter(isLandCard).length + basicsTotal(draft);
  return counts;
}

export function manaCurve(draft: ForgeDraft): number[] {
  const buckets = new Array(8).fill(0) as number[];
  for (const card of draft.cards) {
    if (isLandCard(card)) continue;
    buckets[Math.min(7, Math.max(0, Math.round(card.cmc || 0)))]++;
  }
  return buckets;
}

export function averageCmc(draft: ForgeDraft): number {
  const spells = draft.cards.filter((c) => !isLandCard(c));
  if (!spells.length) return 0;
  return spells.reduce((a, c) => a + (c.cmc || 0), 0) / spells.length;
}

export interface WildcardNeed {
  common: number;
  uncommon: number;
  rare: number;
  mythic: number;
}

export function wildcardNeeds(draft: ForgeDraft, ownedOf: (card: LegalCard) => number): WildcardNeed {
  const need: WildcardNeed = { common: 0, uncommon: 0, rare: 0, mythic: 0 };
  const all = draft.commander ? [draft.commander, ...draft.cards] : draft.cards;
  for (const card of all) {
    if (ownedOf(card) > 0) continue;
    const r = (card.rarity || 'common') as MTGARarity;
    if (r === 'mythic') need.mythic++;
    else if (r === 'rare') need.rare++;
    else if (r === 'uncommon') need.uncommon++;
    else need.common++;
  }
  return need;
}

export function wildcardShortfall(need: WildcardNeed, inv?: PlayerInventory): WildcardNeed {
  if (!inv) return need;
  return {
    common: Math.max(0, need.common - inv.wcCommon),
    uncommon: Math.max(0, need.uncommon - inv.wcUncommon),
    rare: Math.max(0, need.rare - inv.wcRare),
    mythic: Math.max(0, need.mythic - inv.wcMythic),
  };
}

function toDeckCards(cards: LegalCard[]): DeckCard[] {
  return cards.map((card) => ({ card, count: 1, section: 'main' as const }));
}

export const FORGE_LAND_GOAL = 36;

/**
 * Básicos que faltam para o deck chegar a FORGE_LAND_GOAL terrenos (sem passar de 100),
 * proporcional aos símbolos de mana das mágicas.
 */
export function autoBasics(draft: ForgeDraft): Partial<Record<BasicColor, number>> {
  const lands = draft.cards.filter(isLandCard).length + basicsTotal(draft);
  const slots = Math.min(FORGE_DECK_SIZE - draftTotal(draft), FORGE_LAND_GOAL - lands);
  if (slots <= 0) return {};
  const colors = commanderColors(draft);
  const spread = distributeBasicLandsByPips(toDeckCards(draft.cards), slots, colors);
  const out: Partial<Record<BasicColor, number>> = {};
  for (const dc of spread) {
    const c = (dc.card.color_identity?.[0]?.toUpperCase() || 'C') as BasicColor;
    out[c] = (out[c] || 0) + dc.count;
  }
  return out;
}

export function buildDeckFromDraft(draft: ForgeDraft): Deck {
  const now = Date.now();
  const cards: DeckCard[] = [];
  if (draft.commander) cards.push({ card: draft.commander, count: 1, section: 'commander' });
  cards.push(...toDeckCards(draft.cards));
  for (const color of BASIC_COLORS) {
    const n = draft.basics[color] || 0;
    if (n > 0) cards.push({ card: createBasicLandCard(color), count: n, section: 'main' });
  }
  const cmdName = draft.commander?.name.split(' // ')[0] || 'Sem comandante';
  return {
    isCustom: true,
    id: `forge_${now}_${Math.random().toString(36).slice(2, 7)}`,
    name: draft.name.trim() || `${cmdName} (Forja)`,
    format: 'brawl',
    isCompetitive: true,
    commander: draft.commander || undefined,
    cards,
    createdAt: now,
    updatedAt: now,
    description: 'Montado na Forja de Deck a partir da coleção',
  };
}

/**
 * Menor = melhor. Base é o rank do EDHREC; cartas confirmadas pela tag do Scryfall,
 * baratas e que cobrem mais de uma função sobem; custo 6+ desce.
 */
function suggestionScore(card: LegalCard, mechs: CardMechanic[], own: CardMechanic): number {
  let score = card.edhrec_rank ?? 30_000;
  if (own.source === 'regra') score *= 1.6;
  const cmc = card.cmc || 0;
  if (cmc >= 6) score *= 2.2;
  else if (cmc >= 5) score *= 1.4;
  else if (cmc <= 2) score *= 0.85;
  const relevant = mechs.filter((m) => m.id !== 'lifegain' && m.id !== 'tokens').length;
  score /= 1 + 0.15 * Math.max(0, relevant - 1);
  return score;
}

export interface ForgeSuggestion {
  card: LegalCard;
  mechanic: MechanicId;
  owned: number;
}

/**
 * Sugere cartas POSSUÍDAS para levar cada função ao mínimo da meta,
 * respeitando os espaços livres e reservando espaço para terrenos.
 */
export function suggestToMeetTargets(
  draft: ForgeDraft,
  pool: PoolEntry[],
  classify: Classifier
): ForgeSuggestion[] {
  if (!draft.commander) return [];
  const colors = commanderColors(draft);
  const counts = countMechanics(draft, classify);
  const targets = targetsForColors(colors);
  const landTarget = targets.find((t) => t.id === 'lands')!;

  let free = FORGE_DECK_SIZE - draftTotal(draft);
  const landsMissing = Math.max(0, landTarget.min - (counts.lands || 0));
  let spellSlots = Math.max(0, free - landsMissing);

  const taken = new Set<string>([poolKey(draft.commander.name), ...draft.cards.map((c) => poolKey(c.name))]);
  const eligible = pool.filter(
    (e) => e.owned > 0 && e.legal && !taken.has(e.key) && isWithinColorIdentity(e.card.color_identity, colors)
  );
  const rank = (c: LegalCard) => c.edhrec_rank ?? 999_999;

  const out: ForgeSuggestion[] = [];
  const add = (e: PoolEntry, mechanic: MechanicId) => {
    taken.add(e.key);
    out.push({ card: e.card, mechanic, owned: e.owned });
    for (const m of classify(e.card)) counts[m.id] = (counts[m.id] || 0) + 1;
  };

  // Funções de mágica, na ordem de importância para Brawl competitivo.
  const order: MechanicId[] = ['ramp', 'card_draw', 'removal', 'board_wipe', 'counterspell', 'protection'];
  for (const id of order) {
    const t = targets.find((x) => x.id === id);
    if (!t) continue;
    let deficit = t.min - (counts[id] || 0);
    if (deficit <= 0 || spellSlots <= 0) continue;
    const cands = eligible
      .filter((e) => !taken.has(e.key) && !isLandCard(e.card))
      .map((e) => {
        const mechs = classify(e.card);
        const own = mechs.find((m) => m.id === id);
        return { e, mechs, own, score: own ? suggestionScore(e.card, mechs, own) : Infinity };
      })
      .filter((x) => x.own)
      .sort((a, b) => a.score - b.score);
    for (const { e } of cands) {
      if (deficit <= 0 || spellSlots <= 0) break;
      add(e, id);
      deficit--;
      spellSlots--;
      free--;
    }
  }

  // Terrenos não básicos que corrigem mana (o resto vira básico depois).
  let landSlots = Math.min(free, Math.max(0, landTarget.min - (counts.lands || 0)));
  if (landSlots > 0 && colors.length > 1) {
    const lands = eligible
      .filter((e) => !taken.has(e.key) && isLandCard(e.card))
      .filter((e) => !isPointlessMonoColorLand(e.card, colors) && !isColorlessOnlyLand(e.card, colors))
      .filter((e) => classify(e.card).some((m) => m.id === 'lands' && m.subtypes.includes('fixing')))
      .sort((a, b) => rank(a.card) - rank(b.card));
    for (const e of lands) {
      if (landSlots <= 0) break;
      add(e, 'lands');
      landSlots--;
    }
  }
  return out;
}
