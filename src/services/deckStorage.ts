import type { Deck } from '../types';
import { setItemWithEviction } from './storageHygiene';

const STORAGE_KEY = 'mtgatutor_user_decks_v3';

function sanitizeCorruptedTypeLine(typeLine: string | undefined, cardName: string | undefined): string {
  const tl = (typeLine || '').trim();
  if (!tl) return '';
  // Legacy PC-Sync bug mapped Sorcery (10) -> Battle and Planeswalker (8) -> Tribal
  if (/^battle$/i.test(tl) && !/^invasion of /i.test(cardName || '')) {
    return 'Sorcery';
  }
  if (/^legendary tribal$/i.test(tl)) {
    return 'Legendary Planeswalker';
  }
  if (/^tribal\b/i.test(tl) && !/\b(instant|sorcery|enchantment|artifact|creature)\b/i.test(tl)) {
    return tl.replace(/^tribal/i, 'Planeswalker');
  }
  return tl;
}

function sanitizeLoadedDecks(decks: Deck[]): Deck[] {
  return decks.map((d) => ({
    ...d,
    commander: d.commander
      ? { ...d.commander, type_line: sanitizeCorruptedTypeLine(d.commander.type_line, d.commander.name) }
      : d.commander,
    cards: Array.isArray(d.cards)
      ? d.cards.map((c) => ({
          ...c,
          card: {
            ...c.card,
            type_line: sanitizeCorruptedTypeLine(c.card?.type_line, c.card?.name),
          },
        }))
      : [],
  }));
}

export function loadSavedDecks(): Deck[] {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw);
      return Array.isArray(parsed) ? sanitizeLoadedDecks(parsed) : [];
    }

    localStorage.setItem(STORAGE_KEY, JSON.stringify([]));
    return [];
  } catch (err) {
    console.error('Failed to load decks from localStorage:', err);
    return [];
  }
}

export function saveDeck(deck: Deck): Deck[] {
  const existing = loadSavedDecks();
  const index = existing.findIndex(d => d.id === deck.id);
  const updatedDeck = { ...deck, updatedAt: Date.now() };

  let updatedList: Deck[];
  if (index >= 0) {
    updatedList = [...existing];
    updatedList[index] = updatedDeck;
  } else {
    updatedList = [updatedDeck, ...existing];
  }

  setItemWithEviction(STORAGE_KEY, JSON.stringify(updatedList));
  return updatedList;
}

export function deleteDeck(deckId: string): Deck[] {
  const existing = loadSavedDecks();
  const filtered = existing.filter(d => d.id !== deckId);
  setItemWithEviction(STORAGE_KEY, JSON.stringify(filtered));
  return filtered;
}

/**
 * Merges decks synced from MTGA PC Sync (prefixed with `mtga_`) with locally saved decks.
 */
export function upsertSyncedMtgaDecks(syncedDecks: Deck[]): Deck[] {
  if (!Array.isArray(syncedDecks) || syncedDecks.length === 0) {
    return loadSavedDecks();
  }
  const existing = loadSavedDecks();
  const nonMtgaDecks = existing.filter(d => !d.id.startsWith('mtga_'));
  const sortedMtga = sanitizeLoadedDecks([...syncedDecks]).sort((a, b) => (b.updatedAt || 0) - (a.updatedAt || 0));

  for (const limit of [sortedMtga.length, 60, 35, 20]) {
    const candidate = [...sortedMtga.slice(0, limit), ...nonMtgaDecks].sort(
      (a, b) => (b.updatedAt || 0) - (a.updatedAt || 0)
    );
    try {
      setItemWithEviction(STORAGE_KEY, JSON.stringify(candidate));
      window.dispatchEvent(new CustomEvent('mtga_decks_updated', { detail: candidate }));
      return candidate;
    } catch {
      // QuotaExceededError: retry with fewer MTGA decks so localStorage never silently fails
    }
  }

  return existing;
}

export function exportAllDecksBackup(): string {
  const decks = loadSavedDecks();
  return JSON.stringify(decks, null, 2);
}

export function saveAllDecks(decks: Deck[]): Deck[] {
  setItemWithEviction(STORAGE_KEY, JSON.stringify(decks));
  window.dispatchEvent(new CustomEvent('mtga_decks_updated', { detail: decks }));
  return decks;
}

export function importBackupDecks(jsonString: string): Deck[] {
  const decks = JSON.parse(jsonString);
  if (!Array.isArray(decks)) {
    throw new Error('O arquivo de backup não contém uma lista válida de decks.');
  }
  setItemWithEviction(STORAGE_KEY, JSON.stringify(decks));
  return decks;
}
