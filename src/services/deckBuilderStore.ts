import React from 'react';
import type { Card, Deck, DeckCard, MTGAFormat } from '../types';
import { loadSavedDecks, saveDeck } from './deckStorage';

const BUILDER_DECK_ID_KEY = 'mtga_active_builder_deck_id';
const BUILDER_EVENT = 'mtga:builder_updated';
const DECKS_EVENT = 'mtga_decks_updated';
const EXPORT_EVENT = 'mtga:request_export_deck';
const OPEN_DECK_EVENT = 'mtga:request_open_deck';

function normName(name: string): string {
  return (name || '').split(' // ')[0].trim().toLowerCase();
}

export function getActiveBuilderDeckId(): string | null {
  try {
    return localStorage.getItem(BUILDER_DECK_ID_KEY) || null;
  } catch {
    return null;
  }
}

export function setActiveBuilderDeckId(id: string | null): void {
  try {
    if (id) localStorage.setItem(BUILDER_DECK_ID_KEY, id);
    else localStorage.removeItem(BUILDER_DECK_ID_KEY);
  } catch {}
  window.dispatchEvent(new CustomEvent(BUILDER_EVENT, { detail: { deckId: id } }));
}

function notifyDecksUpdated(updatedDecks: Deck[], toast?: string) {
  window.dispatchEvent(new CustomEvent(DECKS_EVENT, { detail: updatedDecks }));
  window.dispatchEvent(new CustomEvent(BUILDER_EVENT, { detail: { toast } }));
}

export function createBuilderDeck(
  name?: string,
  format: MTGAFormat = 'brawl',
  commander?: Card
): Deck {
  const existing = loadSavedDecks();
  const defaultName =
    name?.trim() ||
    (commander ? `${commander.name.split(' // ')[0]} (Custom)` : `Novo Deck #${existing.length + 1}`);
  const now = Date.now();
  const cards: DeckCard[] = commander
    ? [{ card: commander, count: 1, section: 'commander' }]
    : [];
  const newDeck: Deck = {
    isCustom: true,
    id: `custom_${now}_${Math.random().toString(36).slice(2, 7)}`,
    name: defaultName,
    format,
    commander,
    cards,
    createdAt: now,
    updatedAt: now,
    description: 'Criado durante exploração de cartas',
  };
  const updated = saveDeck(newDeck);
  setActiveBuilderDeckId(newDeck.id);
  notifyDecksUpdated(updated, `Deck "${newDeck.name}" criado!`);
  return newDeck;
}

export function getCardCountInDeck(deck: Deck | null | undefined, cardName: string): number {
  if (!deck) return 0;
  const target = normName(cardName);
  let total = 0;
  for (const item of deck.cards) {
    if (normName(item.card.name) === target) {
      total += item.count;
    }
  }
  return total;
}

export function addCardToBuilderDeck(
  card: Card,
  options?: { deckId?: string; asCommander?: boolean }
): { deck: Deck; count: number } {
  const decks = loadSavedDecks();
  let targetId = options?.deckId || getActiveBuilderDeckId();
  let targetDeck = decks.find((d) => d.id === targetId) || decks[0] || null;

  if (!targetDeck) {
    targetDeck = createBuilderDeck(
      options?.asCommander ? `${card.name.split(' // ')[0]} (Brawl)` : undefined,
      'brawl',
      options?.asCommander ? card : undefined
    );
    return {
      deck: targetDeck,
      count: getCardCountInDeck(targetDeck, card.name),
    };
  }

  setActiveBuilderDeckId(targetDeck.id);
  const key = normName(card.name);

  let nextCards: DeckCard[] = targetDeck.cards.map((c) => ({ ...c }));
  let nextCommander = targetDeck.commander;

  if (options?.asCommander) {
    nextCommander = card;
    nextCards = nextCards.filter((c) => c.section !== 'commander');
    nextCards.unshift({ card, count: 1, section: 'commander' });
  } else {
    const existingIdx = nextCards.findIndex(
      (c) => c.section === 'main' && normName(c.card.name) === key
    );
    if (existingIdx >= 0) {
      nextCards[existingIdx] = {
        ...nextCards[existingIdx],
        count: nextCards[existingIdx].count + 1,
      };
    } else {
      nextCards.push({ card, count: 1, section: 'main' });
    }
  }

  const updatedDeck: Deck = {
    ...targetDeck,
    commander: nextCommander,
    cards: nextCards,
    updatedAt: Date.now(),
  };

  const updatedList = saveDeck(updatedDeck);
  const label = options?.asCommander ? 'definido como Comandante' : 'adicionada ao deck';
  notifyDecksUpdated(updatedList, `${card.name.split(' // ')[0]} ${label} "${updatedDeck.name}"`);
  return {
    deck: updatedDeck,
    count: getCardCountInDeck(updatedDeck, card.name),
  };
}

export function removeCardFromBuilderDeck(
  card: Card,
  deckId?: string
): { deck: Deck | null; count: number } {
  const decks = loadSavedDecks();
  const targetId = deckId || getActiveBuilderDeckId();
  const targetDeck = decks.find((d) => d.id === targetId);
  if (!targetDeck) return { deck: null, count: 0 };

  const key = normName(card.name);
  let removed = false;
  const nextCards: DeckCard[] = [];

  for (const item of targetDeck.cards) {
    if (!removed && item.section === 'main' && normName(item.card.name) === key) {
      removed = true;
      if (item.count > 1) {
        nextCards.push({ ...item, count: item.count - 1 });
      }
      continue;
    }
    nextCards.push(item);
  }

  if (!removed) return { deck: targetDeck, count: getCardCountInDeck(targetDeck, card.name) };

  const updatedDeck: Deck = {
    ...targetDeck,
    cards: nextCards,
    updatedAt: Date.now(),
  };

  const updatedList = saveDeck(updatedDeck);
  notifyDecksUpdated(updatedList, `${card.name.split(' // ')[0]} removida de "${updatedDeck.name}"`);
  return {
    deck: updatedDeck,
    count: getCardCountInDeck(updatedDeck, card.name),
  };
}

export function requestExportDeck(deck: Deck): void {
  window.dispatchEvent(new CustomEvent(EXPORT_EVENT, { detail: deck }));
}

export function requestOpenDeck(deck: Deck): void {
  window.dispatchEvent(new CustomEvent(OPEN_DECK_EVENT, { detail: deck }));
}

export const BUILDER_EVENTS = {
  BUILDER_EVENT,
  EXPORT_EVENT,
  OPEN_DECK_EVENT,
};

export function useDeckBuilder() {
  const [decks, setDecks] = React.useState<Deck[]>(() => loadSavedDecks());
  const [activeDeckId, setActiveIdState] = React.useState<string | null>(() => getActiveBuilderDeckId());
  const [lastToast, setLastToast] = React.useState<string | null>(null);

  React.useEffect(() => {
    let toastTimer: ReturnType<typeof setTimeout> | null = null;
    const sync = (e?: Event) => {
      setDecks(loadSavedDecks());
      setActiveIdState(getActiveBuilderDeckId());
      const detail = (e as CustomEvent | undefined)?.detail;
      if (detail?.toast) {
        setLastToast(detail.toast);
        if (toastTimer) clearTimeout(toastTimer);
        toastTimer = setTimeout(() => setLastToast(null), 2600);
      }
    };
    window.addEventListener(BUILDER_EVENT, sync);
    window.addEventListener(DECKS_EVENT, sync);
    return () => {
      if (toastTimer) clearTimeout(toastTimer);
      window.removeEventListener(BUILDER_EVENT, sync);
      window.removeEventListener(DECKS_EVENT, sync);
    };
  }, []);

  const activeDeck = React.useMemo(
    () => decks.find((d) => d.id === activeDeckId) || null,
    [decks, activeDeckId]
  );

  return {
    decks,
    activeDeck,
    activeDeckId,
    lastToast,
    setActiveDeckId: (id: string | null) => setActiveBuilderDeckId(id),
    createDeck: createBuilderDeck,
    addCard: addCardToBuilderDeck,
    removeCard: removeCardFromBuilderDeck,
    getCountInActive: (cardName: string) => getCardCountInDeck(activeDeck, cardName),
    exportDeck: requestExportDeck,
    openDeck: requestOpenDeck,
  };
}
