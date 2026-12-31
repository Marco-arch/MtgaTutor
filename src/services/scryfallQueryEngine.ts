import type { Deck, PlayerCollection, MTGAFormat } from '../types';
import { compareDeckWithCollection } from './collectionStorage';

export type ColorIdentityOperator = '=' | '<=' | '>=';

export interface ScryfallFilterCriteria {
  rawQuery: string;
  format?: MTGAFormat | 'all';
  competitiveOnly?: boolean;
  colors?: string[]; // ['W', 'U', etc.]
  colorOperator?: ColorIdentityOperator; // '=', '<=', '>='
  commanderName?: string;
  commanderCardId?: string;
  commanderImageUrl?: string;
  sortType?: 'likes' | 'views' | 'updated';
  cardName?: string;
  craftableOnly?: boolean;
  substitutableOnly?: boolean;
  /** Decks em que só falta (essencialmente) o comandante. */
  commanderMissingOnly?: boolean;
  easiestToCraft?: boolean;
  tags?: string[];
  textSearch?: string;
  mechanic?: string;
  partnerOnly?: boolean;
  companionOnly?: boolean;
  partnerCompanionCardId?: string;
  partnerCompanionName?: string;
  partnerCompanionImageUrl?: string;
}

const COLOR_NAMES_MAP: Record<string, string[]> = {
  // Single colors
  white: ['W'],
  w: ['W'],
  blue: ['U'],
  u: ['U'],
  black: ['B'],
  b: ['B'],
  red: ['R'],
  r: ['R'],
  green: ['G'],
  g: ['G'],
  colorless: [],
  c: [],

  // Guilds (2 colors)
  azorius: ['W', 'U'],
  dimir: ['U', 'B'],
  rakdos: ['B', 'R'],
  gruul: ['R', 'G'],
  selesnya: ['G', 'W'],
  orzhov: ['W', 'B'],
  izzet: ['U', 'R'],
  golgari: ['B', 'G'],
  boros: ['R', 'W'],
  simic: ['G', 'U'],

  // Shards & Wedges (3 colors)
  esper: ['W', 'U', 'B'],
  grixis: ['U', 'B', 'R'],
  jund: ['B', 'R', 'G'],
  naya: ['R', 'G', 'W'],
  bant: ['G', 'W', 'U'],
  abzan: ['W', 'B', 'G'],
  jeskai: ['U', 'R', 'W'],
  sultai: ['B', 'G', 'U'],
  mardu: ['R', 'W', 'B'],
  temur: ['G', 'U', 'R'],

  // 4 Colors
  glint: ['U', 'B', 'R', 'G'],
  dune: ['W', 'B', 'R', 'G'],
  ink: ['W', 'U', 'R', 'G'],
  witch: ['W', 'U', 'B', 'G'],
  yore: ['W', 'U', 'B', 'R'],

  // 5 Colors
  wubrg: ['W', 'U', 'B', 'R', 'G'],
  domain: ['W', 'U', 'B', 'R', 'G'],
  rainbow: ['W', 'U', 'B', 'R', 'G'],
};

/**
 * Resolves color string like 'esper', 'simic', 'wu', 'grixis' into an array of uppercase letters ['W', 'U', 'B']
 */
export function resolveColors(colorStr: string): string[] {
  const clean = colorStr.toLowerCase().trim();
  if (COLOR_NAMES_MAP[clean]) {
    return [...COLOR_NAMES_MAP[clean]];
  }

  // Parse letters e.g. "wub", "rg", "w"
  const result = new Set<string>();
  for (const ch of clean) {
    if (['w', 'u', 'b', 'r', 'g'].includes(ch)) {
      result.add(ch.toUpperCase());
    }
  }
  return Array.from(result);
}

/**
 * Parses Scryfall-like search query into structured criteria
 */
export function parseScryfallQuery(query: string): ScryfallFilterCriteria {
  const criteria: ScryfallFilterCriteria = {
    rawQuery: query,
  };

  if (!query || !query.trim()) {
    return criteria;
  }

  // Match tokens, supporting quoted strings like card:"sol ring" or name:"nadu"
  const regex = /(?:([a-zA-Z0-9_-]+)([:=><]=?))?(?:"([^"]+)"|(\S+))/g;
  let match: RegExpExecArray | null;
  const freeTextTokens: string[] = [];

  while ((match = regex.exec(query)) !== null) {
    const key = match[1]?.toLowerCase();
    const op = match[2];
    const val = (match[3] || match[4] || '').trim();

    if (!key && !op) {
      // Just bare word
      freeTextTokens.push(val);
      continue;
    }

    if (key === 'f' || key === 'format') {
      const f = val.toLowerCase();
      if (f === 'cbrawl' || f === 'competitive-brawl' || f === 'competitivebrawl') {
        criteria.format = 'brawl';
        criteria.competitiveOnly = true;
      } else if (f === 'brawl' || f === 'standard' || f === 'timeless' || f === 'historic' || f === 'alchemy' || f === 'explorer') {
        criteria.format = f as MTGAFormat;
      }
    } else if (key === 'is' && (val.toLowerCase() === 'competitive' || val.toLowerCase() === 'cbrawl')) {
      criteria.competitiveOnly = true;
    } else if (key === 'id' || key === 'identity' || key === 'c' || key === 'color') {
      let operator: ColorIdentityOperator = '<='; // Scryfall default for id is <=
      if (op === '=' || op === ':=') operator = '=';
      else if (op === '>=' || op === ':>') operator = '>=';
      else if (op === '<=' || op === ':<' || op === ':') operator = '<=';

      criteria.colors = resolveColors(val);
      criteria.colorOperator = operator;
    } else if (key === 'commander' || key === 'cmd') {
      criteria.commanderName = val.toLowerCase();
    } else if (key === 'card') {
      criteria.cardName = val.toLowerCase();
    } else if (key === 'craftable' || key === 'craft') {
      criteria.craftableOnly = val.toLowerCase() === 'true' || val.toLowerCase() === 'yes' || val === '1';
    } else if (key === 'tag') {
      if (!criteria.tags) criteria.tags = [];
      criteria.tags.push(val.toLowerCase());
    } else {
      freeTextTokens.push(val);
    }
  }

  if (freeTextTokens.length > 0) {
    criteria.textSearch = freeTextTokens.join(' ').toLowerCase();
  }

  return criteria;
}

/**
 * Computes the color identity of a deck from its commander or cards
 */
export function getDeckColorIdentity(deck: Deck): string[] {
  if (deck.commander) {
    if (deck.commander.color_identity && deck.commander.color_identity.length > 0) {
      return [...deck.commander.color_identity];
    }
    if (deck.commander.colors && deck.commander.colors.length > 0) {
      return [...deck.commander.colors];
    }
  }

  // Derive from all non-land cards
  const colors = new Set<string>();
  for (const item of deck.cards) {
    const card = item.card;
    if (card.color_identity) {
      for (const c of card.color_identity) colors.add(c);
    } else if (card.colors) {
      for (const c of card.colors) colors.add(c);
    }
  }
  return Array.from(colors);
}

/**
 * Evaluates color identity matching with =, <=, or >=
 */
export function matchesColorIdentity(
  deckColors: string[],
  targetColors: string[],
  operator: ColorIdentityOperator = '<='
): boolean {
  const dSet = new Set(deckColors.map(c => c.toUpperCase()));
  // 'C' é o botão Incolor: identidade vazia, não uma sexta cor.
  const tSet = new Set(targetColors.map(c => c.toUpperCase()).filter(c => c !== 'C'));

  if (operator === '=') {
    // Exact match
    if (dSet.size !== tSet.size) return false;
    for (const c of dSet) {
      if (!tSet.has(c)) return false;
    }
    return true;
  }

  if (operator === '<=') {
    // Deck colors must be a subset of target colors (at most target colors)
    for (const c of dSet) {
      if (!tSet.has(c)) return false;
    }
    return true;
  }

  if (operator === '>=') {
    // Deck must contain at least all target colors
    for (const c of tSet) {
      if (!dSet.has(c)) return false;
    }
    return true;
  }

  return true;
}

/**
 * Filtro de cor das listas de cartas: a identidade é exatamente a das cores marcadas.
 * Com 'M' (Multicolorido): ao menos duas cores no custo e todas as outras marcadas presentes.
 */
export function matchesCardColors(identity: string[], manaCost: string | undefined, selected: string[]): boolean {
  if (selected.length === 0) return true;
  if (!selected.includes('M')) return matchesColorIdentity(identity, selected, '=');
  const costColors = new Set(
    ((manaCost || '').match(/\{([WUBRG])\}/gi) || []).map((s) => s.replace(/[{}]/g, '').toUpperCase())
  );
  return costColors.size >= 2 && selected.every((c) => c === 'M' || identity.includes(c));
}

/**
 * Filters an array of decks using Scryfall criteria & collection status
 */
export function filterDecksWithScryfallEngine(
  decks: Deck[],
  criteria: ScryfallFilterCriteria,
  collection: PlayerCollection | null
): Deck[] {
  return decks.filter(deck => {
    // 1. Format filter
    // Aceita vários formatos separados por vírgula (filtro multisseleção).
    const formats = String(criteria.format || '')
      .split(',')
      .filter((f) => f && f !== 'all');
    if (formats.length) {
      if (!formats.includes(deck.format)) {
        return false;
      }
      if (deck.format === 'brawl') {
        if (criteria.competitiveOnly === true && !deck.isCompetitive) {
          return false;
        }
        if (criteria.competitiveOnly === false && deck.isCompetitive) {
          return false;
        }
      }
    }

    // 2. Color Identity filter
    if (criteria.colors !== undefined) {
      const deckColors = getDeckColorIdentity(deck);
      if (!matchesColorIdentity(deckColors, criteria.colors, criteria.colorOperator || '<=')) {
        return false;
      }
    }

    // 3. Commander filter
    if (criteria.commanderName) {
      const cmdName = (deck.commander?.name || '').toLowerCase();
      if (!cmdName.includes(criteria.commanderName)) {
        return false;
      }
    }

    // 4. Card contained filter
    if (criteria.cardName) {
      const hasCard = deck.cards.some(c =>
        c.card.name.toLowerCase().includes(criteria.cardName!)
      );
      if (!hasCard) return false;
    }

    // 5. Craftable only filter (inclui os que já estão completos)
    if (criteria.craftableOnly) {
      const report = compareDeckWithCollection(deck, collection);
      if (!report.canCraft) {
        return false;
      }
    }

    // 5b. Substitutable / Almost-ready decks (owns >= 70% or missing <= 12 cards)
    if (criteria.substitutableOnly && collection) {
      const report = compareDeckWithCollection(deck, collection);
      const ownedRatio = report.totalDeckCards > 0
        ? report.ownedDeckCards / report.totalDeckCards
        : 0;
      if (ownedRatio < 0.7 && report.missingDeckCards > 12) {
        return false;
      }
    }

    // 6. Mechanics filter
    if (criteria.mechanic) {
      const mech = criteria.mechanic.toLowerCase();
      const matchMeta =
        deck.name.toLowerCase().includes(mech) ||
        (deck.description || '').toLowerCase().includes(mech) ||
        (deck.tags || []).some(t => t.toLowerCase().includes(mech));
      const matchCards = deck.cards.some(c =>
        (c.card.oracle_text || '').toLowerCase().includes(mech) ||
        (c.card.type_line || '').toLowerCase().includes(mech) ||
        c.card.name.toLowerCase().includes(mech)
      );
      if (!matchMeta && !matchCards) return false;
    }

    // 6. Tags filter
    if (criteria.tags && criteria.tags.length > 0) {
      const deckTags = (deck.tags || []).map(t => t.toLowerCase());
      const hasAllTags = criteria.tags.every(t => deckTags.includes(t));
      if (!hasAllTags) return false;
    }

    // 7. Free text search (name, commander, description, cards)
    if (criteria.textSearch) {
      const term = criteria.textSearch;
      const matchName = deck.name.toLowerCase().includes(term);
      const matchCmd = (deck.commander?.name || '').toLowerCase().includes(term);
      const matchDesc = (deck.description || '').toLowerCase().includes(term);
      const matchCard = () => deck.cards.some(c => c.card.name.toLowerCase().includes(term));
      if (!matchName && !matchCmd && !matchDesc && !matchCard()) {
        return false;
      }
    }

    return true;
  });
}
