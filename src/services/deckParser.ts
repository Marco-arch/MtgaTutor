import type { Card, Deck, DeckCard, DeckSection, MTGAFormat } from '../types';
import { getCardByName, getCardBySetAndNumber } from './scryfall';

export interface ParsedLine {
  count: number;
  name: string;
  set?: string;
  collectorNumber?: string;
  section: DeckSection;
}

export function parseRawDeckLines(rawText: string): ParsedLine[] {
  const lines = rawText.split(/\r?\n/).map(l => l.trim()).filter(Boolean);
  let currentSection: DeckSection = 'main';
  const result: ParsedLine[] = [];

  for (const line of lines) {
    const lower = line.toLowerCase();
    // cabeçalho do Arena ("About" / "Name <deck>") não é carta
    if (lower === 'about' || /^name\s+/.test(lower)) continue;
    if (lower === 'commander' || lower === '// commander') {
      currentSection = 'commander';
      continue;
    }
    if (lower === 'companion' || lower === '// companion') {
      currentSection = 'companion';
      continue;
    }
    if (lower === 'deck' || lower === '// deck' || lower === '// mainboard') {
      currentSection = 'main';
      continue;
    }
    if (lower === 'sideboard' || lower === '// sideboard') {
      currentSection = 'sideboard';
      continue;
    }

    const match = line.match(/^(\d+)[xX]?\s+(.+?)(?:\s+\(([A-Za-z0-9]+)\)\s+([A-Za-z0-9]+))?$/);
    if (match) {
      const count = parseInt(match[1], 10);
      const name = match[2].trim();
      const set = match[3]?.toUpperCase();
      const collectorNumber = match[4];
      result.push({
        count,
        name,
        set,
        collectorNumber,
        section: currentSection,
      });
    } else {
      const plainMatch = line.match(/^(.+?)(?:\s+\(([A-Za-z0-9]+)\)\s+([A-Za-z0-9]+))?$/);
      if (plainMatch && !plainMatch[1].startsWith('//')) {
        result.push({
          count: 1,
          name: plainMatch[1].trim(),
          set: plainMatch[2]?.toUpperCase(),
          collectorNumber: plainMatch[3],
          section: currentSection,
        });
      }
    }
  }

  return result;
}

export async function parseAndBuildDeck(
  name: string,
  rawText: string,
  format: MTGAFormat = 'brawl',
  onProgress?: (current: number, total: number) => void
): Promise<Deck> {
  const parsedLines = parseRawDeckLines(rawText);
  const deckCards: DeckCard[] = [];
  let commanderCard: Card | undefined;
  let companionCard: Card | undefined;

  let processed = 0;
  for (const line of parsedLines) {
    let cardData: Card | null = null;
    if (line.set && line.collectorNumber) {
      cardData = await getCardBySetAndNumber(line.set, line.collectorNumber);
    }
    if (!cardData) {
      cardData = await getCardByName(line.name, line.set);
    }
    const card: Card = cardData || {
      id: `local-${line.name.toLowerCase().replace(/\s+/g, '-')}`,
      name: line.name,
      cmc: 0,
      type_line: 'Unknown',
      colors: [],
      color_identity: [],
      rarity: 'common',
      set: line.set || 'MTGA',
      collector_number: line.collectorNumber || '1',
    };

    if (line.section === 'commander' && !commanderCard) {
      commanderCard = card;
    } else if (line.section === 'companion' && !companionCard) {
      companionCard = card;
    }

    deckCards.push({
      count: line.count,
      card,
      section: line.section,
    });

    processed++;
    if (onProgress) {
      onProgress(processed, parsedLines.length);
    }
  }

  if ((format === 'brawl' || format === 'standard_brawl') && !commanderCard && deckCards.length > 0) {
    const candidate = deckCards.find(
      c =>
        c.card.type_line.includes('Legendary') &&
        (c.card.type_line.includes('Creature') || c.card.type_line.includes('Planeswalker'))
    );
    if (candidate) {
      commanderCard = candidate.card;
      candidate.section = 'commander';
    }
  }

  return {
    id: `deck-${Date.now()}-${Math.random().toString(36).substring(2, 7)}`,
    name: name || 'Novo Deck MTGA',
    format,
    commander: commanderCard,
    companion: companionCard,
    cards: deckCards,
    updatedAt: Date.now(),
    createdAt: Date.now(),
  };
}

export function exportToMTGAFormat(deck: Deck): string {
  const chunks: string[] = [];

  const commanders = deck.cards.filter(c => c.section === 'commander');
  const companions = deck.cards.filter(c => c.section === 'companion');
  const mainCards = deck.cards.filter(c => c.section === 'main');
  const sideboardCards = deck.cards.filter(c => c.section === 'sideboard');

  function formatCardLine(cardCount: number, card: Card): string {
    // MTGA importer expects front face name for DFC/MDFC cards, and rejects paper-only set codes (cards without arena_id)
    // Exceção: cartas Room (ex.: "Unholy Annex // Ritual Chamber") exigem o nome completo no Arena
    const isRoom = /\bRoom\b/.test(card.type_line ?? '');
    const mtgaName = isRoom ? card.name.trim() : card.name.split(' // ')[0].trim();
    if (card.arena_id && card.set && card.collector_number) {
      return `${cardCount} ${mtgaName} (${card.set}) ${card.collector_number}`;
    }
    return `${cardCount} ${mtgaName}`;
  }

  // o Arena lê o nome do deck do bloco About/Name; sem ele o deck entra sem nome
  const deckName = deck.name?.trim();
  if (deckName) chunks.push('About', `Name ${deckName}`, '');

  if (commanders.length > 0) {
    chunks.push('Commander');
    commanders.forEach(c => chunks.push(formatCardLine(c.count, c.card)));
    chunks.push('');
  }

  if (companions.length > 0) {
    chunks.push('Companion');
    companions.forEach(c => chunks.push(formatCardLine(c.count, c.card)));
    chunks.push('');
  }

  chunks.push('Deck');
  mainCards.forEach(c => chunks.push(formatCardLine(c.count, c.card)));

  if (sideboardCards.length > 0) {
    chunks.push('');
    chunks.push('Sideboard');
    sideboardCards.forEach(c => chunks.push(formatCardLine(c.count, c.card)));
  }

  return chunks.join('\n');
}

export function exportToPlainText(deck: Deck): string {
  return deck.cards.map(c => `${c.count} ${(c.card.name || '').split(' // ')[0].trim()}`).join('\n');
}
