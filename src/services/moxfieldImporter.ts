import { fetchFullMoxfieldDeck } from './moxfieldSearch';
import type { Deck } from '../types';

export function extractMoxfieldDeckId(urlOrText: string): string | null {
  const match = urlOrText.match(/moxfield\.com\/decks\/([a-zA-Z0-9_-]+)/);
  return match ? match[1] : null;
}

export async function importFromMoxfieldUrl(
  url: string,
  onProgress?: (current: number, total: number) => void
): Promise<Deck> {
  const deckId = extractMoxfieldDeckId(url);
  if (!deckId) {
    throw new Error('URL do Moxfield inválida. Exemplo: https://www.moxfield.com/decks/x1Y2z3...');
  }

  onProgress?.(1, 2);
  const deck = await fetchFullMoxfieldDeck(deckId);
  onProgress?.(2, 2);

  return {
    ...deck,
    id: `mox-imp-${deckId}-${Date.now().toString(36)}`,
    sourceUrl: url,
  };
}
