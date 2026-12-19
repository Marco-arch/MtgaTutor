/**
 * Lógica da Forja de Deck (Brawl 100 montado a partir da coleção).
 * Sem React: rascunho, contagem por mecânica, metas, sugestões e conversão para Deck.
 */
import type { Card, Deck, DeckCard, MTGARarity, PlayerInventory } from '../types';
import {
  BRAWL_COMPETITIVE_TARGETS,
  type CardMechanic,
  type MechanicId,
  type MechanicTarget,
} from './cardMechanics';
import {
  batchFetchScryfallCards,
  getLandProducedColors,
  isColorlessOnlyLand,
  isPointlessMonoColorLand,
  isWithinColorIdentity,
  normalizeDeckCardKey,
  type LegalCard,
} from './deckLegality';
import { createBasicLandCard, distributeBasicLandsByPips } from './deckValidator';
import { poolKey, type PoolEntry } from './collectionCardPool';

export const FORGE_DECK_SIZE = 100;
export const BASIC_COLORS = ['W', 'U', 'B', 'R', 'G', 'C'] as const;
export type BasicColor = (typeof BASIC_COLORS)[number];

/** Nome em pt-BR do terreno básico de cada cor. */
export const BASIC_LABEL: Record<BasicColor, string> = {
  W: 'Planície',
  U: 'Ilha',
  B: 'Pântano',
  R: 'Montanha',
  G: 'Floresta',
  C: 'Ermo',
};

export interface ForgeDraft {
  version: 1;
  name: string;
  commander: LegalCard | null;
  cards: LegalCard[];
  basics: Partial<Record<BasicColor, number>>;
  updatedAt: number;
  /** Terrenos recomendados: quantidade ideal e básicos recalculados a cada mudança. */
  autoLands?: boolean;
  /** Ao incluir um terreno, sai o terreno menos importante (o total de terrenos não muda). */
  keepLandCount?: boolean;
  /** Terrenos não básicos que o toggle "Terrenos recomendados" adicionou (saem ao desligar). */
  autoLandNames?: string[];
}

export type Classifier = (card: LegalCard) => CardMechanic[];

const DRAFT_KEY = 'mtgatutor_deck_forge_draft_v1';

export function emptyDraft(): ForgeDraft {
  return { version: 1, name: '', commander: null, cards: [], basics: {}, updatedAt: Date.now(), autoLands: true, keepLandCount: true };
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

/** Disparado quando o rascunho da Forja muda fora da tela da Forja (ex.: modal de carta). */
export const FORGE_DRAFT_EVENT = 'mtgatutor:forgeDraftUpdated';

const BASIC_BY_NAME: Record<string, BasicColor> = {
  plains: 'W',
  island: 'U',
  swamp: 'B',
  mountain: 'R',
  forest: 'G',
  wastes: 'C',
};

/** Cor do terreno básico (Floresta → G...), ou null se não for básico. A Forja conta básicos à parte. */
export function basicColorOf(card: LegalCard): BasicColor | null {
  const tl = (card.type_line || '').toLowerCase();
  if (!tl.includes('basic') || !tl.includes('land')) return null;
  const name = card.name.toLowerCase().replace(/^snow-covered\s+/, '');
  return BASIC_BY_NAME[name] ?? null;
}

function commitStoredDraft(next: ForgeDraft): void {
  saveForgeDraft(applyLandRules({ ...next, updatedAt: Date.now() }));
  window.dispatchEvent(new Event(FORGE_DRAFT_EVENT));
}

/**
 * Adiciona uma carta ao deck da Forja a partir de qualquer tela (mesmas regras da Forja:
 * identidade de cor, singleton, legalidade no Brawl e troca de terreno ao manter a quantidade).
 */
export function addCardToStoredDraft(card: LegalCard): { ok: boolean; message: string } {
  const draft = loadForgeDraft();
  const name = card.name.split(' // ')[0];
  const brawl = card.legalities?.brawl;
  if (brawl && brawl !== 'legal' && brawl !== 'restricted') return { ok: false, message: 'Não é legal no Brawl' };
  const basic = basicColorOf(card);
  if (basic) {
    if (!draft.commander) return { ok: false, message: 'Escolha um comandante primeiro' };
    if (basic !== 'C' && !commanderColors(draft).includes(basic)) return { ok: false, message: 'Fora da identidade de cor' };
    // Ajuste manual de básico desliga os recomendados (igual na Forja), senão o recálculo desfaria.
    const wasAuto = Boolean(draft.autoLands);
    commitStoredDraft({ ...draft, autoLands: false, basics: { ...draft.basics, [basic]: (draft.basics[basic] || 0) + 1 } });
    return { ok: true, message: `+1 ${BASIC_LABEL[basic]}${wasAuto ? ' (terrenos recomendados desligados: ajuste manual)' : ''}` };
  }
  const check = canAddToDraft(draft, card);
  if (!check.ok) return { ok: false, message: check.reason || 'Não dá para adicionar' };
  let next: ForgeDraft = { ...draft, cards: [...draft.cards, card] };
  let message = `${name} entrou no deck da Forja`;
  if (isLandCard(card) && draft.keepLandCount && !draft.autoLands) {
    const out = leastImportantLand(next, card);
    if (out?.kind === 'basic') {
      next = { ...next, basics: { ...next.basics, [out.color]: (next.basics[out.color] || 0) - 1 } };
      message = `${name} entrou; saiu 1 ${BASIC_LABEL[out.color]}`;
    } else if (out?.kind === 'card') {
      const k = poolKey(out.card.name);
      next = { ...next, cards: next.cards.filter((c) => poolKey(c.name) !== k) };
      message = `${name} entrou; saiu ${out.card.name.split(' // ')[0]}`;
    }
  }
  commitStoredDraft(next);
  return { ok: true, message };
}

/** Remove uma carta do deck da Forja a partir de qualquer tela. */
export function removeCardFromStoredDraft(card: LegalCard): void {
  const draft = loadForgeDraft();
  const basic = basicColorOf(card);
  if (basic) {
    const n = Math.max(0, (draft.basics[basic] || 0) - 1);
    commitStoredDraft({ ...draft, autoLands: false, basics: { ...draft.basics, [basic]: n } });
    return;
  }
  const k = poolKey(card.name);
  commitStoredDraft({
    ...draft,
    cards: draft.cards.filter((c) => poolKey(c.name) !== k),
    autoLandNames: draft.autoLandNames?.filter((n) => n !== k),
  });
}

const WUBRG = ['W', 'U', 'B', 'R', 'G'];

/** Símbolos coloridos de um texto de custo/regras, sem o texto de lembrete entre parênteses. */
function coloredSymbols(text: string): string[] {
  const out = new Set<string>();
  for (const m of text.replace(/\([^)]*\)/g, '').matchAll(/\{([^}]+)\}/g)) {
    for (const c of m[1].toUpperCase().split('/')) if (WUBRG.includes(c)) out.add(c);
  }
  return Array.from(out);
}

/**
 * Identidade de cor do comandante pela regra oficial: cores + símbolos de mana no custo e no
 * texto. Ex.: Tam, the Possibility é azul e verde, mas a habilidade custa {W}{U}{B}{R}{G},
 * então a identidade é as cinco cores (mesmo se o dado vier só com as cores da carta).
 */
export function commanderColors(draft: ForgeDraft): string[] {
  const cmd = draft.commander;
  if (!cmd) return [];
  const ids = new Set((cmd.color_identity || []).map((c) => c.toUpperCase()));
  const faces = cmd.card_faces?.length ? cmd.card_faces : [cmd];
  for (const f of faces) for (const c of coloredSymbols(`${f.mana_cost || ''} ${f.oracle_text || ''}`)) ids.add(c);
  return WUBRG.filter((c) => ids.has(c));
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
  // Sem teto de 100: dá para passar e ir cortando depois (o contador mostra o excesso).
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

const isLeanCard = (card: Card) => !card.oracle_text && !card.card_faces?.length;

/**
 * Completa em memória cartas sem texto de regras (ex.: decks sincronizados do Arena)
 * para que mecânicas, curva e filtros da Forja funcionem corretamente.
 */
export async function enrichDeckForForge(deck: Deck): Promise<Deck> {
  const missing = new Set<string>();
  if (deck.commander && isLeanCard(deck.commander)) missing.add(deck.commander.name);
  for (const dc of deck.cards) {
    if (isLeanCard(dc.card)) missing.add(dc.card.name);
  }
  if (missing.size === 0) return deck;

  let map: Map<string, Card>;
  try {
    map = await batchFetchScryfallCards([...missing]);
  } catch {
    return deck;
  }

  const enrich = (card: Card): Card => {
    if (!isLeanCard(card)) return card;
    const front = card.name.split(' // ')[0].trim();
    const found = map.get(normalizeDeckCardKey(front)) || map.get(front.toLowerCase());
    if (!found) return card;
    return {
      ...found,
      id: card.id,
      arena_id: card.arena_id ?? found.arena_id,
      set: card.set || found.set,
      collector_number: card.collector_number || found.collector_number,
      image_uris: card.image_uris || found.image_uris,
    };
  };

  return {
    ...deck,
    commander: deck.commander ? enrich(deck.commander) : deck.commander,
    cards: deck.cards.map((dc) => (isLeanCard(dc.card) ? { ...dc, card: enrich(dc.card) } : dc)),
  };
}

export interface LoadedDeckResult {
  draft: ForgeDraft;
  droppedDuplicates: number;
  hadCommander: boolean;
}

/**
 * Converte qualquer Deck (salvo, Moxfield, guia, meta, etc.) em um rascunho da Forja.
 * Mantém os terrenos básicos exatos do deck (autoLands desligado) e deduplica não-básicos (singleton).
 */
export function draftFromDeck(deck: Deck): LoadedDeckResult {
  const commanderEntry = deck.cards.find((dc) => dc.section === 'commander');
  const commander: LegalCard | null = deck.commander || commanderEntry?.card || null;
  const commanderKey = commander ? poolKey(commander.name) : null;

  const cards: LegalCard[] = [];
  const seen = new Set<string>();
  const basics: Partial<Record<BasicColor, number>> = {};
  let droppedDuplicates = 0;

  for (const dc of deck.cards) {
    if (dc.section === 'commander' || dc.section === 'sideboard') continue;
    const basic = basicColorOf(dc.card);
    if (basic) {
      basics[basic] = (basics[basic] || 0) + (dc.count || 1);
      continue;
    }
    const k = poolKey(dc.card.name);
    if ((commanderKey && k === commanderKey) || seen.has(k)) {
      droppedDuplicates += dc.count || 1;
      continue;
    }
    seen.add(k);
    cards.push(dc.card);
    if ((dc.count || 1) > 1) {
      droppedDuplicates += (dc.count || 1) - 1;
    }
  }

  const draft: ForgeDraft = {
    version: 1,
    name: deck.name || '',
    commander,
    cards,
    basics,
    updatedAt: Date.now(),
    autoLands: false,
    keepLandCount: true,
  };

  return { draft, droppedDuplicates, hadCommander: Boolean(commander) };
}

/**
 * Enriquece um Deck e grava como rascunho ativo da Forja, notificando a tela da Forja.
 */
export async function loadDeckIntoStoredDraft(deck: Deck): Promise<LoadedDeckResult> {
  const enriched = await enrichDeckForForge(deck);
  const result = draftFromDeck(enriched);
  saveForgeDraft(result.draft);
  window.dispatchEvent(new Event(FORGE_DRAFT_EVENT));
  return result;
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
      .filter((e) => landSources(e.card, colors).length >= 2)
      .sort((a, b) => rank(a.card) - rank(b.card));
    for (const e of lands) {
      if (landSlots <= 0) break;
      add(e, 'lands');
      landSlots--;
    }
  }
  return out;
}


// ---------------------------------------------------------------------------
// Terrenos: quantidade ideal, básicos por cor, recomendados e o menos importante
// ---------------------------------------------------------------------------

/** Peso de cada cor pelos símbolos de mana das mágicas (comandante vale em dobro). */
export function colorWeights(draft: ForgeDraft): Record<string, number> {
  const ids = commanderColors(draft);
  const w: Record<string, number> = Object.fromEntries(ids.map((c) => [c, 0]));
  const addCost = (cost: string, mult: number) => {
    for (const m of cost.matchAll(/\{([^}]+)\}/g)) {
      const parts = m[1].toUpperCase().split('/').filter((x) => ids.includes(x));
      for (const c of parts) w[c] += mult / Math.max(1, m[1].split('/').filter((x) => x !== 'P').length);
    }
  };
  for (const card of draft.cards) {
    if (isLandCard(card)) continue;
    addCost(card.mana_cost || card.card_faces?.[0]?.mana_cost || '', 1);
  }
  if (draft.commander) {
    const faces = draft.commander.card_faces?.length ? draft.commander.card_faces : [draft.commander];
    for (const f of faces) {
      addCost(f.mana_cost || '', 2);
      // Custos de habilidade do comandante (ex.: Tam, {W}{U}{B}{R}{G}).
      addCost((f.oracle_text || '').replace(/\([^)]*\)/g, ''), 1);
    }
  }
  return w;
}

/**
 * Quantidade ideal de terrenos num Brawl de 100 cartas, pela curva das mágicas:
 * curva baixa pede menos terrenos (34), curva alta pede mais (37).
 */
export function idealLandCount(draft: ForgeDraft): number {
  const spells = draft.cards.filter((c) => !isLandCard(c));
  if (spells.length < 15) return FORGE_LAND_GOAL;
  const avg = spells.reduce((a, c) => a + (c.cmc || 0), 0) / spells.length;
  if (avg < 2.4) return 34;
  if (avg < 2.9) return 35;
  if (avg < 3.5) return 36;
  return 37;
}

/** Quantas cartas do deck buscam terreno básico no baralho (Cultivate, Kodama's Reach, Evolving Wilds...). */
export function basicFetchers(draft: ForgeDraft): number {
  return draft.cards.filter((c) =>
    /search your library for (?:a|an|up to \w+)\s+(?:\w+\s+)?basic land|search your library for up to \w+ basic land/i.test(
      [c.oracle_text, ...(c.card_faces || []).map((f) => f.oracle_text)].join(' ')
    )
  ).length;
}

/** Mínimo de básicos para as buscas funcionarem: pelo menos 1 de cada cor, e nunca menos de 4. */
function minBasicsForFetchers(colors: number): number {
  return Math.max(4, colors);
}

/** Cores que o terreno produz dentro da identidade (fetch/"qualquer cor" contam todas). */
function landSources(card: LegalCard, ids: string[]): string[] {
  const text = (card.oracle_text || '').toLowerCase();
  if (/search your library for a basic land/.test(text) && !/plains|island|swamp|mountain|forest/.test(text)) return ids;
  return getLandProducedColors(card, []).filter((c) => ids.includes(c));
}

export interface ColorBalance {
  color: string;
  /** Terrenos (básicos e não básicos) que geram esta cor. */
  sources: number;
  /** Fatia dos símbolos de mana das mágicas (0 a 1). */
  share: number;
}

/** Relação de cores: fontes de mana de cada cor do comandante versus o que as mágicas pedem. */
export function colorBalance(draft: ForgeDraft): ColorBalance[] {
  const ids = commanderColors(draft);
  const weights = colorWeights(draft);
  const total = ids.reduce((a, c) => a + (weights[c] || 0), 0) || 1;
  return ids.map((color) => {
    let sources = draft.basics[color as BasicColor] || 0;
    for (const land of draft.cards.filter(isLandCard)) if (landSources(land, ids).includes(color)) sources++;
    return { color, sources, share: (weights[color] || 0) / total };
  });
}

/**
 * Básicos para completar a quantidade ideal: cada cor recebe fontes proporcionais ao seu peso,
 * descontando as fontes que os terrenos não básicos já dão. Ex.: 20 cartas pretas e 1 verde
 * dão quase tudo Pântano.
 */
export function recommendedBasics(draft: ForgeDraft): Partial<Record<BasicColor, number>> {
  if (!draft.commander) return {};
  const ids = commanderColors(draft);
  const ideal = idealLandCount(draft);
  const nonbasic = draft.cards.filter(isLandCard);
  // Básicos ficam na quantidade ideal mesmo com o deck acima de 100: o corte é decisão do usuário.
  // Cartas que buscam terreno básico (Cultivate...) exigem básicos de verdade no deck.
  const slots = Math.max(basicFetchers(draft) > 0 ? minBasicsForFetchers(ids.length) : 0, ideal - nonbasic.length);
  if (slots === 0) return {};
  if (ids.length === 0) return { C: slots };

  const weights = colorWeights(draft);
  let totalW = ids.reduce((a, c) => a + weights[c], 0);
  if (totalW === 0) {
    for (const c of ids) weights[c] = 1;
    totalW = ids.length;
  }
  const existing: Record<string, number> = Object.fromEntries(ids.map((c) => [c, 0]));
  for (const land of nonbasic) for (const c of landSources(land, ids)) existing[c] += 1;

  // Fontes desejadas por cor (sobre o total de terrenos) menos as que já existem.
  const need = ids.map((c) => ({ c, v: Math.max(0, (ideal * weights[c]) / totalW - existing[c]) }));
  let needSum = need.reduce((a, x) => a + x.v, 0);
  if (needSum === 0) {
    for (const x of need) x.v = weights[x.c];
    needSum = totalW;
  }
  const out: Record<string, number> = {};
  const rem: { c: string; r: number }[] = [];
  let given = 0;
  for (const { c, v } of need) {
    const exact = (slots * v) / needSum;
    out[c] = Math.floor(exact);
    given += out[c];
    rem.push({ c, r: exact - out[c] });
  }
  rem.sort((a, b) => b.r - a.r);
  for (let i = 0; given < slots; i = (i + 1) % rem.length) {
    out[rem[i].c] += 1;
    given++;
  }
  // Toda cor usada nas mágicas tem pelo menos uma fonte.
  for (const c of ids) {
    if (weights[c] > 0 && existing[c] + (out[c] || 0) === 0) {
      const donor = ids.filter((d) => (out[d] || 0) > 1).sort((a, b) => (out[b] || 0) - (out[a] || 0))[0];
      if (donor) {
        out[donor] -= 1;
        out[c] = 1;
      }
    }
  }
  return Object.fromEntries(Object.entries(out).filter(([, n]) => n > 0)) as Partial<Record<BasicColor, number>>;
}

/** Aplica os terrenos recomendados quando ligados (chamado a cada mudança do rascunho). */
export function applyLandRules(draft: ForgeDraft): ForgeDraft {
  if (!draft.autoLands || !draft.commander) return draft;
  return { ...draft, basics: recommendedBasics(draft) };
}

/** Quantos terrenos não básicos recomendar pela quantidade de cores do comandante. */
function nonbasicLandBudget(colors: number): number {
  return [0, 4, 8, 12, 14, 16][Math.min(5, colors)];
}

/** Terrenos de ramp que valem em deck mono-cor (a cor produzida não os define): entram se você os tem. */
const MONO_RAMP_LANDS: Record<string, string[]> = {
  '*': ['nykthos, shrine to nyx'],
  B: ['cabal coffers', 'urborg, tomb of yawgmoth', 'cabal stronghold', 'crypt of agadeem'],
  G: ["gaea's cradle", 'itlimoc, cradle of the sun'],
  U: ['mystic sanctuary'],
};
function isMonoRampLand(card: LegalCard, ids: string[]): boolean {
  if (ids.length !== 1) return false;
  const k = poolKey(card.name);
  return MONO_RAMP_LANDS['*'].includes(k) || (MONO_RAMP_LANDS[ids[0]] || []).includes(k);
}

/**
 * Terrenos não básicos da coleção que corrigem mana para a identidade do comandante
 * (Command Tower, duplos, fetches...), mais jogados primeiro.
 */
export function recommendedNonbasicLands(draft: ForgeDraft, pool: PoolEntry[], classify: Classifier): LegalCard[] {
  if (!draft.commander) return [];
  const ids = commanderColors(draft);
  const have = draft.cards.filter(isLandCard).length;
  const budget = nonbasicLandBudget(ids.length) - have;
  if (budget <= 0) return [];
  const taken = new Set([poolKey(draft.commander.name), ...draft.cards.map((c) => poolKey(c.name))]);
  return pool
    .filter((e) => e.owned > 0 && e.legal && !taken.has(e.key) && isLandCard(e.card))
    .filter((e) => isWithinColorIdentity(e.card.color_identity, ids))
    .filter((e) => isMonoRampLand(e.card, ids) || (!isPointlessMonoColorLand(e.card, ids) && !isColorlessOnlyLand(e.card, ids)))
    .filter((e) => {
      if (isMonoRampLand(e.card, ids)) return true;
      const src = landSources(e.card, ids);
      const fixing = classify(e.card).some((m) => m.id === 'lands' && m.subtypes.includes('fixing'));
      return ids.length === 1 ? src.length > 0 && (e.card.edhrec_rank ?? 99_999) < 3000 : fixing && src.length >= 2;
    })
    .sort(
      (a, b) =>
        Number(isMonoRampLand(b.card, ids)) - Number(isMonoRampLand(a.card, ids)) ||
        (a.card.edhrec_rank ?? 999_999) - (b.card.edhrec_rank ?? 999_999)
    )
    .slice(0, budget)
    .map((e) => e.card);
}

export type LandRemoval = { kind: 'basic'; color: BasicColor } | { kind: 'card'; card: LegalCard };

/**
 * O terreno menos importante para sair quando entra outro e a quantidade deve se manter:
 * primeiro o básico da cor com mais sobra de fontes; sem básicos, o não básico que menos
 * ajuda as cores do deck e é menos jogado. Nunca o terreno que acabou de entrar.
 */
export function leastImportantLand(draft: ForgeDraft, except?: LegalCard): LandRemoval | null {
  const ids = commanderColors(draft);
  const basicColors = (Object.keys(draft.basics) as BasicColor[]).filter((c) => (draft.basics[c] || 0) > 0);
  if (basicColors.length) {
    const weights = colorWeights(draft);
    const totalW = ids.reduce((a, c) => a + (weights[c] || 0), 0) || 1;
    const lands = draft.cards.filter(isLandCard).length + basicsTotal(draft);
    const sources: Record<string, number> = {};
    for (const l of draft.cards.filter(isLandCard)) for (const c of landSources(l, ids)) sources[c] = (sources[c] || 0) + 1;
    for (const c of basicColors) sources[c] = (sources[c] || 0) + (draft.basics[c] || 0);
    const surplus = (c: string) => (sources[c] || 0) - (lands * (weights[c] || 0)) / totalW;
    const color = basicColors.sort((a, b) => surplus(b) - surplus(a))[0];
    return { kind: 'basic', color };
  }
  const exceptKey = except ? poolKey(except.name) : '';
  const candidates = draft.cards.filter((c) => isLandCard(c) && poolKey(c.name) !== exceptKey);
  if (!candidates.length) return null;
  const weights = colorWeights(draft);
  const value = (c: LegalCard) => {
    const helps = landSources(c, ids).reduce((a, col) => a + (weights[col] || 0), 0);
    return helps * 1000 - (c.edhrec_rank ?? 99_999) / 100;
  };
  return { kind: 'card', card: candidates.sort((a, b) => value(a) - value(b))[0] };
}
