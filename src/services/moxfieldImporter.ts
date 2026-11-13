import type { MTGAFormat } from '../types';
import { parseAndBuildDeck } from './deckParser';

export function extractMoxfieldDeckId(urlOrText: string): string | null {
  const match = urlOrText.match(/moxfield\.com\/decks\/([a-zA-Z0-9_\-]+)/);
  return match ? match[1] : null;
}

export async function importFromMoxfieldUrl(
  url: string,
  onProgress?: (current: number, total: number) => void
) {
  const deckId = extractMoxfieldDeckId(url);
  if (!deckId) {
    throw new Error('URL do Moxfield inválida. Exemplo: https://www.moxfield.com/decks/x1Y2z3...');
  }

  // Attempt direct fetch, then fallback to public CORS proxies if needed
  const endpoints = [
    `https://api2.moxfield.com/v2/decks/all/${deckId}`,
    `https://corsproxy.io/?https://api2.moxfield.com/v2/decks/all/${deckId}`,
  ];

  let deckData: any = null;
  let lastError = '';

  for (const ep of endpoints) {
    try {
      const res = await fetch(ep, {
        headers: {
          'Accept': 'application/json',
        },
      });
      if (res.ok) {
        deckData = await res.json();
        break;
      }
    } catch (err: any) {
      lastError = err?.message || 'CORS/Network error';
    }
  }

  if (!deckData) {
    throw new Error(
      `Não foi possível carregar diretamente da API do Moxfield (${lastError}). Dica: No Moxfield, clique em Export > MTG Arena e cole o texto aqui!`
    );
  }

  // Parse Moxfield JSON structure
  const deckName = deckData.name || 'Deck Importado do Moxfield';
  let format: MTGAFormat = 'brawl';
  const moxFormat = (deckData.format || '').toLowerCase();
  if (moxFormat.includes('historicbrawl') || moxFormat.includes('brawl')) {
    format = 'brawl';
  } else if (moxFormat.includes('timeless')) {
    format = 'timeless';
  } else if (moxFormat.includes('historic')) {
    format = 'historic';
  } else if (moxFormat.includes('standard')) {
    format = 'standard';
  } else if (moxFormat.includes('pioneer') || moxFormat.includes('explorer')) {
    format = 'explorer';
  }

  // Assemble MTGA text format from Moxfield boards
  const textLines: string[] = [];

  if (deckData.commanders && Object.keys(deckData.commanders).length > 0) {
    textLines.push('Commander');
    for (const [, item] of Object.entries<any>(deckData.commanders)) {
      const card = item.card;
      textLines.push(`${item.quantity || 1} ${card.name} (${card.set?.toUpperCase()}) ${card.cn}`);
    }
    textLines.push('');
  }

  if (deckData.companions && Object.keys(deckData.companions).length > 0) {
    textLines.push('Companion');
    for (const [, item] of Object.entries<any>(deckData.companions)) {
      const card = item.card;
      textLines.push(`${item.quantity || 1} ${card.name} (${card.set?.toUpperCase()}) ${card.cn}`);
    }
    textLines.push('');
  }

  textLines.push('Deck');
  if (deckData.mainboard) {
    for (const [, item] of Object.entries<any>(deckData.mainboard)) {
      const card = item.card;
      textLines.push(`${item.quantity || 1} ${card.name} (${card.set?.toUpperCase()}) ${card.cn}`);
    }
  }

  if (deckData.sideboard && Object.keys(deckData.sideboard).length > 0) {
    textLines.push('');
    textLines.push('Sideboard');
    for (const [, item] of Object.entries<any>(deckData.sideboard)) {
      const card = item.card;
      textLines.push(`${item.quantity || 1} ${card.name} (${card.set?.toUpperCase()}) ${card.cn}`);
    }
  }

  const rawMTGAText = textLines.join('\n');
  const deck = await parseAndBuildDeck(deckName, rawMTGAText, format, onProgress);
  deck.sourceUrl = url;
  if (deckData.description) {
    deck.description = deckData.description;
  }
  return deck;
}
