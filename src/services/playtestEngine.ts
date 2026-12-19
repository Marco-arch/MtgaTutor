import type { Card, Deck } from '../types';
import { simulateOpeningHand } from './analysisEngine';

export type PlaytestZone =
  | 'library'
  | 'hand'
  | 'battlefieldLands'
  | 'battlefieldPermanents'
  | 'commandZone'
  | 'graveyard'
  | 'exile';

export interface PlaytestCardInstance {
  uid: string;
  card: Card;
  tapped: boolean;
  zone: PlaytestZone;
  counters: number;
  isCommander?: boolean;
}

export interface PlaytestState {
  turn: number;
  landDropsRemaining: number;
  commanderTax: number;
  mulliganCount: number;
  bottomPending: number;
  isBo1Smoother: boolean;
  deckLandRatio: number;
  scryCard: PlaytestCardInstance | null;
  library: PlaytestCardInstance[];
  hand: PlaytestCardInstance[];
  battlefieldLands: PlaytestCardInstance[];
  battlefieldPermanents: PlaytestCardInstance[];
  commandZone: PlaytestCardInstance[];
  graveyard: PlaytestCardInstance[];
  exile: PlaytestCardInstance[];
  log: string[];
}

let uidCounter = 1;
function nextUid(prefix = 'pt'): string {
  uidCounter += 1;
  return `${prefix}-${uidCounter}-${Math.random().toString(36).slice(2, 6)}`;
}

export function isFrontFaceLand(card: Card): boolean {
  const frontType = (card.type_line || '').split('//')[0].toLowerCase();
  return frontType.includes('land');
}

function frontOracle(card: Card): string {
  return (card.card_faces?.[0]?.oracle_text || card.oracle_text || '').toLowerCase();
}

const BASIC_TYPES = ['plains', 'island', 'swamp', 'mountain', 'forest'];

/**
 * Se um terreno entra virado, pelo texto da carta e pelo que já está em jogo (Brawl 1x1).
 * Cobre os ciclos comuns do Arena: terrenos sempre virados, "unless you control two or more
 * other lands", fastlands, checklands, "unless you control a legendary creature" e afins.
 * Shocklands e similares (pagar vida) entram desvirados: assume que o jogador paga.
 */
export function landEntersTapped(card: Card, state: PlaytestState): boolean {
  const text = frontOracle(card);
  const m = text.match(/enters(?: the battlefield)? tapped(?:\s+unless ([^.]*))?/);
  if (!m) return false;
  if (/pay \d+ life/.test(text)) return false;
  const cond = (m[1] || '').trim();
  if (!cond) return true;

  const lands = state.battlefieldLands;
  const typeLines = lands.map((l) => (l.card.type_line || '').toLowerCase());
  const nums: Record<string, number> = { one: 1, two: 2, three: 3, four: 4, a: 1, an: 1 };

  let r = cond.match(/control (\w+) or more other lands/);
  if (r) return lands.length < (nums[r[1]] ?? 2);
  r = cond.match(/control (\w+) or fewer other lands/);
  if (r) return lands.length > (nums[r[1]] ?? 2);
  r = cond.match(/control (\w+) or more basic lands/);
  if (r) return typeLines.filter((t) => t.includes('basic')).length < (nums[r[1]] ?? 2);
  if (/legendary creature/.test(cond)) {
    return !state.battlefieldPermanents.some((p) => /legendary.*creature/i.test(p.card.type_line || ''));
  }
  if (/opponents/.test(cond)) return true; // Brawl no Arena é 1x1
  const types = BASIC_TYPES.filter((t) => cond.includes(t));
  if (types.length > 0 && /control/.test(cond)) {
    return !typeLines.some((t) => types.some((ty) => t.includes(ty)));
  }
  if (types.length > 0 && /reveal/.test(cond)) {
    return !state.hand.some(
      (h) => h.card !== card && types.some((ty) => (h.card.type_line || '').toLowerCase().includes(ty))
    );
  }
  // Condição que o simulador não sabe avaliar: favorece o jogador.
  return false;
}

export function isPermanentCard(card: Card): boolean {
  const frontType = (card.type_line || '').split('//')[0].toLowerCase();
  return (
    frontType.includes('creature') ||
    frontType.includes('artifact') ||
    frontType.includes('enchantment') ||
    frontType.includes('planeswalker') ||
    frontType.includes('battle') ||
    frontType.includes('land')
  );
}

export function hasBackFaceLand(card: Card): boolean {
  if (!card.card_faces || card.card_faces.length < 2) return false;
  return (card.card_faces[1].type_line || '').toLowerCase().includes('land');
}

export function getAvailableMana(state: PlaytestState): number {
  return state.battlefieldLands.filter((l) => !l.tapped).length;
}

function shuffleArray<T>(items: T[]): T[] {
  const arr = [...items];
  for (let i = arr.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [arr[i], arr[j]] = [arr[j], arr[i]];
  }
  return arr;
}

function buildLibraryInstances(deck: Deck, drawnHand: Card[]): PlaytestCardInstance[] {
  const pool: Card[] = [];
  for (const entry of deck.cards) {
    if (entry.section !== 'main') continue;
    for (let i = 0; i < entry.count; i++) {
      pool.push(entry.card);
    }
  }

  for (const hCard of drawnHand) {
    const idx = pool.findIndex((p) => p.id === hCard.id && p.name === hCard.name);
    if (idx !== -1) pool.splice(idx, 1);
  }

  return shuffleArray(pool).map((card) => ({
    uid: nextUid('lib'),
    card,
    tapped: false,
    zone: 'library',
    counters: 0,
  }));
}

function buildCommandZoneInstances(deck: Deck): PlaytestCardInstance[] {
  const cmdEntries = deck.cards.filter((c) => c.section === 'commander');
  const cards =
    cmdEntries.length > 0
      ? cmdEntries.map((c) => c.card)
      : deck.commander
      ? [deck.commander]
      : [];

  return cards.map((card) => ({
    uid: nextUid('cmd'),
    card,
    tapped: false,
    zone: 'commandZone',
    counters: 0,
    isCommander: true,
  }));
}

function appendLog(log: string[], entry: string): string[] {
  return [entry, ...log].slice(0, 25);
}

/**
 * Initializes a fresh Goldfish playtest session with Turn 1 and a 7-card opening hand.
 */
export function initPlaytest(deck: Deck, isBo1Smoother: boolean): PlaytestState {
  const opening = simulateOpeningHand(deck, isBo1Smoother);
  const hand: PlaytestCardInstance[] = opening.hand.map((card) => ({
    uid: nextUid('hand'),
    card,
    tapped: false,
    zone: 'hand',
    counters: 0,
  }));

  return {
    turn: 1,
    landDropsRemaining: 1,
    commanderTax: 0,
    mulliganCount: 0,
    bottomPending: 0,
    isBo1Smoother,
    deckLandRatio: opening.deckLandRatio,
    scryCard: null,
    library: buildLibraryInstances(deck, opening.hand),
    hand,
    battlefieldLands: [],
    battlefieldPermanents: [],
    commandZone: buildCommandZoneInstances(deck),
    graveyard: [],
    exile: [],
    log: ['Partida iniciada — Turno 1 (7 cartas na mão).'],
  };
}

/**
 * Applies a London Mulligan: draws 7 fresh cards and sets `bottomPending` to `mulliganCount`.
 */
export function applyMulligan(deck: Deck, prev: PlaytestState): PlaytestState {
  const nextMulligan = Math.min(prev.mulliganCount + 1, 6);
  const opening = simulateOpeningHand(deck, prev.isBo1Smoother);
  const hand: PlaytestCardInstance[] = opening.hand.map((card) => ({
    uid: nextUid('hand'),
    card,
    tapped: false,
    zone: 'hand',
    counters: 0,
  }));

  return {
    ...prev,
    turn: 1,
    landDropsRemaining: 1,
    commanderTax: 0,
    mulliganCount: nextMulligan,
    bottomPending: nextMulligan,
    scryCard: null,
    library: buildLibraryInstances(deck, opening.hand),
    hand,
    battlefieldLands: [],
    battlefieldPermanents: [],
    commandZone: buildCommandZoneInstances(deck),
    graveyard: [],
    exile: [],
    log: appendLog(
      prev.log,
      `London Mulligan #${nextMulligan}: devolva ${nextMulligan} carta(s) ao fundo do grimório.`
    ),
  };
}

/**
 * Returns a card from hand to the bottom of the library (used after London Mulligan).
 */
export function returnCardToBottom(state: PlaytestState, uid: string): PlaytestState {
  const idx = state.hand.findIndex((c) => c.uid === uid);
  if (idx === -1) return state;
  const cardInst = state.hand[idx];
  const nextHand = state.hand.filter((c) => c.uid !== uid);
  const moved: PlaytestCardInstance = {
    ...cardInst,
    zone: 'library',
    tapped: false,
  };
  return {
    ...state,
    hand: nextHand,
    library: [moved, ...state.library],
    bottomPending: Math.max(0, state.bottomPending - 1),
    log: appendLog(state.log, `${cardInst.card.name} devolvida ao fundo do grimório.`),
  };
}

/**
 * Draws `count` cards from the top of the library (end of `library` array).
 */
export function drawCard(state: PlaytestState, count = 1): PlaytestState {
  if (state.library.length === 0 || count <= 0) return state;
  const nextLib = [...state.library];
  const drawn: PlaytestCardInstance[] = [];
  for (let i = 0; i < count && nextLib.length > 0; i++) {
    const top = nextLib.pop()!;
    drawn.push({ ...top, zone: 'hand', tapped: false });
  }
  const names = drawn.map((d) => d.card.name).join(', ');
  return {
    ...state,
    library: nextLib,
    hand: [...state.hand, ...drawn],
    log: appendLog(state.log, `Comprou ${drawn.length === 1 ? names : `${drawn.length} cartas`}.`),
  };
}

/**
 * Advances to the next turn: untaps all permanents/lands, resets land drop, and draws 1 card.
 */
export function nextTurn(state: PlaytestState): PlaytestState {
  const nextTurnNum = state.turn + 1;
  const untappedLands = state.battlefieldLands.map((c) => ({ ...c, tapped: false }));
  const untappedPerms = state.battlefieldPermanents.map((c) => ({ ...c, tapped: false }));

  const nextLib = [...state.library];
  const drawn = nextLib.pop();
  const nextHand = drawn
    ? [...state.hand, { ...drawn, zone: 'hand' as const, tapped: false }]
    : state.hand;

  return {
    ...state,
    turn: nextTurnNum,
    landDropsRemaining: 1,
    battlefieldLands: untappedLands,
    battlefieldPermanents: untappedPerms,
    library: nextLib,
    hand: nextHand,
    log: appendLog(
      state.log,
      drawn
        ? `Turno ${nextTurnNum} — desvirado e comprou ${drawn.card.name}.`
        : `Turno ${nextTurnNum} — grimório vazio.`
    ),
  };
}

/**
 * Plays a card from hand onto the battlefield (lands / permanents) or graveyard (instant / sorcery).
 */
export function playCardFromHand(
  state: PlaytestState,
  uid: string,
  forceAsLand = false
): PlaytestState {
  const cardInst = state.hand.find((c) => c.uid === uid);
  if (!cardInst) return state;

  const asLand = forceAsLand || isFrontFaceLand(cardInst.card);
  const nextHand = state.hand.filter((c) => c.uid !== uid);

  if (asLand) {
    const tapped = !forceAsLand && landEntersTapped(cardInst.card, state);
    const moved: PlaytestCardInstance = {
      ...cardInst,
      zone: 'battlefieldLands',
      tapped,
    };
    const nextDrops = Math.max(0, state.landDropsRemaining - 1);
    return {
      ...state,
      hand: nextHand,
      battlefieldLands: [...state.battlefieldLands, moved],
      landDropsRemaining: nextDrops,
      log: appendLog(
        state.log,
        tapped ? `Baixou terreno virado: ${cardInst.card.name}.` : `Baixou terreno: ${cardInst.card.name}.`
      ),
    };
  }

  if (isPermanentCard(cardInst.card)) {
    const moved: PlaytestCardInstance = {
      ...cardInst,
      zone: 'battlefieldPermanents',
      tapped: false,
    };
    return {
      ...state,
      hand: nextHand,
      battlefieldPermanents: [...state.battlefieldPermanents, moved],
      log: appendLog(state.log, `Conjurou permanente: ${cardInst.card.name}.`),
    };
  }

  const moved: PlaytestCardInstance = {
    ...cardInst,
    zone: 'graveyard',
    tapped: false,
  };
  return {
    ...state,
    hand: nextHand,
    graveyard: [moved, ...state.graveyard],
    log: appendLog(state.log, `Conjurou mágica: ${cardInst.card.name} → Cemitério.`),
  };
}

/**
 * Casts a commander from the Command Zone onto the battlefield and increments commander tax by +2.
 */
export function castCommander(state: PlaytestState, uid: string): PlaytestState {
  const cmdInst = state.commandZone.find((c) => c.uid === uid);
  if (!cmdInst) return state;

  const nextCmdZone = state.commandZone.filter((c) => c.uid !== uid);
  const moved: PlaytestCardInstance = {
    ...cmdInst,
    zone: 'battlefieldPermanents',
    tapped: false,
  };
  const taxPaid = state.commanderTax;
  return {
    ...state,
    commandZone: nextCmdZone,
    battlefieldPermanents: [...state.battlefieldPermanents, moved],
    commanderTax: taxPaid + 2,
    log: appendLog(
      state.log,
      `Comandante ${cmdInst.card.name} conjurado (taxa paga: +${taxPaid}).`
    ),
  };
}

/**
 * Toggles tapped/untapped state for a card on the battlefield.
 */
export function toggleTap(state: PlaytestState, uid: string): PlaytestState {
  const flip = (list: PlaytestCardInstance[]) =>
    list.map((c) => (c.uid === uid ? { ...c, tapped: !c.tapped } : c));

  return {
    ...state,
    battlefieldLands: flip(state.battlefieldLands),
    battlefieldPermanents: flip(state.battlefieldPermanents),
  };
}

/**
 * Adjusts +1/+1 or loyalty counters on a permanent on the battlefield.
 */
export function adjustCounters(state: PlaytestState, uid: string, delta: number): PlaytestState {
  return {
    ...state,
    battlefieldPermanents: state.battlefieldPermanents.map((c) =>
      c.uid === uid ? { ...c, counters: Math.max(0, c.counters + delta) } : c
    ),
  };
}

/**
 * Moves a card instance from any non-library zone to a target zone.
 */
export function moveCardZone(
  state: PlaytestState,
  uid: string,
  targetZone: Exclude<PlaytestZone, 'library'>
): PlaytestState {
  const zones: (keyof Pick<
    PlaytestState,
    'hand' | 'battlefieldLands' | 'battlefieldPermanents' | 'commandZone' | 'graveyard' | 'exile'
  >)[] = [
    'hand',
    'battlefieldLands',
    'battlefieldPermanents',
    'commandZone',
    'graveyard',
    'exile',
  ];

  let found: PlaytestCardInstance | null = null;
  const nextState = { ...state };

  for (const z of zones) {
    const arr = state[z];
    const match = arr.find((c) => c.uid === uid);
    if (match) {
      found = match;
      nextState[z] = arr.filter((c) => c.uid !== uid);
      break;
    }
  }

  if (!found) return state;

  const moved: PlaytestCardInstance = {
    ...found,
    zone: targetZone,
    tapped: false,
    counters: targetZone === 'battlefieldPermanents' ? found.counters : 0,
  };

  nextState[targetZone] =
    targetZone === 'graveyard' || targetZone === 'exile'
      ? [moved, ...nextState[targetZone]]
      : [...nextState[targetZone], moved];

  const zoneLabel: Record<Exclude<PlaytestZone, 'library'>, string> = {
    hand: 'Mão',
    battlefieldLands: 'Terrenos',
    battlefieldPermanents: 'Campo',
    commandZone: 'Zona de Comando',
    graveyard: 'Cemitério',
    exile: 'Exílio',
  };

  nextState.log = appendLog(
    state.log,
    `${found.card.name} → ${zoneLabel[targetZone]}.`
  );
  return nextState;
}

/**
 * Starts Scry 1 by peeking the top card of the library.
 */
export function peekTopForScry(state: PlaytestState): PlaytestState {
  if (state.library.length === 0 || state.scryCard) return state;
  const nextLib = [...state.library];
  const top = nextLib.pop()!;
  return {
    ...state,
    library: nextLib,
    scryCard: top,
  };
}

/**
 * Resolves Scry 1: puts the peeked card back on top or on the bottom of the library.
 */
export function resolveScry(state: PlaytestState, toBottom: boolean): PlaytestState {
  if (!state.scryCard) return state;
  const cardInst = state.scryCard;
  const nextLib = toBottom ? [cardInst, ...state.library] : [...state.library, cardInst];
  return {
    ...state,
    scryCard: null,
    library: nextLib,
    log: appendLog(
      state.log,
      `Vidência 1: ${cardInst.card.name} mantida no ${toBottom ? 'fundo' : 'topo'}.`
    ),
  };
}

/**
 * Shuffles the remaining library.
 */
export function shuffleLibrary(state: PlaytestState): PlaytestState {
  return {
    ...state,
    library: shuffleArray(state.library),
    log: appendLog(state.log, 'Grimório embaralhado.'),
  };
}
