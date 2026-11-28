export interface DeckChangeEntry {
  at: number;
  summary: string;
}

export interface DeckNotesRecord {
  notes: string;
  changes: DeckChangeEntry[];
  updatedAt: number;
}

const NOTES_STORAGE_KEY = 'mtgatutor_deck_notes_v1';

function loadAllNotes(): Record<string, DeckNotesRecord> {
  try {
    const raw = localStorage.getItem(NOTES_STORAGE_KEY);
    return raw ? JSON.parse(raw) : {};
  } catch {
    return {};
  }
}

function saveAllNotes(map: Record<string, DeckNotesRecord>): void {
  localStorage.setItem(NOTES_STORAGE_KEY, JSON.stringify(map));
  window.dispatchEvent(new CustomEvent('mtga_deck_notes_updated'));
}

export function getDeckNotes(deckId: string): DeckNotesRecord {
  const all = loadAllNotes();
  return all[deckId] || { notes: '', changes: [], updatedAt: 0 };
}

export function saveDeckNotesText(deckId: string, notes: string): DeckNotesRecord {
  const all = loadAllNotes();
  const cur = all[deckId] || { notes: '', changes: [], updatedAt: 0 };
  const next: DeckNotesRecord = {
    ...cur,
    notes,
    updatedAt: Date.now(),
  };
  all[deckId] = next;
  saveAllNotes(all);
  return next;
}

export function appendDeckChangelog(deckId: string, summary: string): DeckNotesRecord {
  const clean = summary.trim();
  const all = loadAllNotes();
  const cur = all[deckId] || { notes: '', changes: [], updatedAt: 0 };
  if (!clean) return cur;
  const next: DeckNotesRecord = {
    ...cur,
    changes: [{ at: Date.now(), summary: clean }, ...cur.changes].slice(0, 30),
    updatedAt: Date.now(),
  };
  all[deckId] = next;
  saveAllNotes(all);
  return next;
}
