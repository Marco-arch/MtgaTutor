import type { Deck, MatchHistoryStoreData, PlayerCollection } from '../types';
import { getPlayerCollection, savePlayerCollection } from './collectionStorage';
import { loadSavedDecks, saveAllDecks } from './deckStorage';
import { loadMatchHistoryStore, mergeIncomingMatchHistory } from './matchHistoryStorage';

export interface FullBackupPayload {
  app: 'MtgaTutor';
  version: 1;
  exportedAt: number;
  collection: PlayerCollection | null;
  decks: Deck[];
  matchHistory: MatchHistoryStoreData;
  deckNotes: Record<string, unknown>;
  favorites: unknown[];
}

export function buildFullBackupPayload(): FullBackupPayload {
  let deckNotes: Record<string, unknown> = {};
  let favorites: unknown[] = [];
  try {
    const rawNotes = localStorage.getItem('mtgatutor_deck_notes_v1');
    if (rawNotes) deckNotes = JSON.parse(rawNotes);
  } catch { /* ignore */ }
  try {
    const rawFavs = localStorage.getItem('mtga_favorite_cards_v1');
    if (rawFavs) favorites = JSON.parse(rawFavs);
  } catch { /* ignore */ }

  return {
    app: 'MtgaTutor',
    version: 1,
    exportedAt: Date.now(),
    collection: getPlayerCollection(),
    decks: loadSavedDecks(),
    matchHistory: loadMatchHistoryStore(),
    deckNotes,
    favorites,
  };
}

export function downloadFullBackupJson(): void {
  const payload = buildFullBackupPayload();
  const blob = new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  const dateStr = new Date().toISOString().slice(0, 10);
  a.href = url;
  a.download = `mtgatutor-backup-${dateStr}.json`;
  a.click();
  URL.revokeObjectURL(url);
}

export async function restoreFullBackupFromText(rawJson: string): Promise<{
  decksCount: number;
  collectionCards: number;
}> {
  const parsed = JSON.parse(rawJson) as Partial<FullBackupPayload>;
  if (!parsed || typeof parsed !== 'object' || (!parsed.decks && !parsed.collection)) {
    throw new Error('Arquivo de backup inválido.');
  }

  if (parsed.collection) {
    savePlayerCollection(parsed.collection);
  }
  if (Array.isArray(parsed.decks)) {
    saveAllDecks(parsed.decks);
    window.dispatchEvent(new CustomEvent('mtga_decks_updated', { detail: parsed.decks }));
  }
  if (parsed.matchHistory) {
    mergeIncomingMatchHistory(parsed.matchHistory);
  }
  if (parsed.deckNotes && typeof parsed.deckNotes === 'object') {
    localStorage.setItem('mtgatutor_deck_notes_v1', JSON.stringify(parsed.deckNotes));
  }
  if (Array.isArray(parsed.favorites)) {
    localStorage.setItem('mtga_favorite_cards_v1', JSON.stringify(parsed.favorites));
  }

  return {
    decksCount: Array.isArray(parsed.decks) ? parsed.decks.length : 0,
    collectionCards: parsed.collection?.totalUniqueCards || 0,
  };
}
