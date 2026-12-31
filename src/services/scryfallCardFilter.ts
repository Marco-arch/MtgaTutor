import type { CachedCardMeta } from './scryfallImageCache';

export interface LocalCardEntry {
  key: string;
  grpId?: string;
  name: string;
  qty: number;
  meta?: CachedCardMeta;
  /** Opcional: verifica se a carta tem uma tag `otag:` (usado pela Forja). */
  hasOtag?: (otag: string) => boolean;
}

const COLOR_ALIASES: Record<string, string[]> = {
  w: ['W'], white: ['W'],
  u: ['U'], blue: ['U'],
  b: ['B'], black: ['B'],
  r: ['R'], red: ['R'],
  g: ['G'], green: ['G'],
  c: [], colorless: [],
  azorius: ['W', 'U'], dimir: ['U', 'B'], rakdos: ['B', 'R'], gruul: ['R', 'G'], selesnya: ['G', 'W'],
  orzhov: ['W', 'B'], izzet: ['U', 'R'], golgari: ['B', 'G'], boros: ['R', 'W'], simic: ['G', 'U'],
  esper: ['W', 'U', 'B'], grixis: ['U', 'B', 'R'], jund: ['B', 'R', 'G'], naya: ['R', 'G', 'W'], bant: ['G', 'W', 'U'],
  abzan: ['W', 'B', 'G'], jeskai: ['U', 'R', 'W'], sultai: ['B', 'G', 'U'], mardu: ['R', 'W', 'B'], temur: ['G', 'U', 'R'],
  wubrg: ['W', 'U', 'B', 'R', 'G'],
};

const RARITY_ORDER: Record<string, number> = {
  common: 1,
  uncommon: 2,
  rare: 3,
  mythic: 4,
};

function parseColorValue(val: string): string[] {
  const clean = val.toLowerCase().trim();
  if (COLOR_ALIASES[clean]) return COLOR_ALIASES[clean];
  const out = new Set<string>();
  for (const ch of clean) {
    if (['w', 'u', 'b', 'r', 'g'].includes(ch)) out.add(ch.toUpperCase());
  }
  return Array.from(out);
}

function compareNum(actual: number, op: string, target: number): boolean {
  if (op === '=' || op === ':') return actual === target;
  if (op === '>=') return actual >= target;
  if (op === '<=') return actual <= target;
  if (op === '>') return actual > target;
  if (op === '<') return actual < target;
  return actual === target;
}

function compareColors(actualColors: string[], op: string, targetColors: string[]): boolean {
  const actual = new Set(actualColors.map((c) => c.toUpperCase()));
  if (targetColors.length === 0) {
    // colorless
    return actual.size === 0;
  }
  if (op === '=') {
    if (actual.size !== targetColors.length) return false;
    return targetColors.every((c) => actual.has(c));
  }
  if (op === '<=') {
    return Array.from(actual).every((c) => targetColors.includes(c));
  }
  // ':' or '>=' -> contains at least targetColors
  return targetColors.every((c) => actual.has(c));
}

function matchesSingleToken(entry: LocalCardEntry, rawToken: string): boolean {
  const negated = rawToken.startsWith('-') && rawToken.length > 1;
  const token = negated ? rawToken.slice(1) : rawToken;

  const opMatch = token.match(/^([a-zA-Z]+)(<=|>=|[:=<>])(.+)$/);
  const meta = entry.meta;

  let matched = false;

  if (!opMatch) {
    // Absolute free-text search across name, type, oracle text, set, keywords, layout
    const q = token.replace(/^"|"$/g, '').toLowerCase();
    const haystack = [
      entry.name,
      meta?.type_line || '',
      meta?.oracle_text || '',
      meta?.set || '',
      meta?.layout || '',
      (meta?.keywords || []).join(' '),
    ]
      .join(' ')
      .toLowerCase();
    matched = haystack.includes(q);
    return negated ? !matched : matched;
  }

  const key = opMatch[1].toLowerCase();
  const op = opMatch[2];
  const val = opMatch[3].replace(/^"|"$/g, '').toLowerCase().trim();

  switch (key) {
    case 'layout': {
      const layout = (meta?.layout || '').toLowerCase();
      matched = layout === val || layout.includes(val);
      break;
    }
    case 'is': {
      const layout = (meta?.layout || '').toLowerCase();
      const tl = (meta?.type_line || '').toLowerCase();
      const oracle = (meta?.oracle_text || '').toLowerCase();
      if (val === 'transform') matched = layout === 'transform';
      else if (val === 'mdfc' || val === 'modal') matched = layout === 'modal_dfc';
      else if (val === 'dfc') matched = layout === 'transform' || layout === 'modal_dfc' || (meta?.card_faces?.length || 0) > 1;
      else if (val === 'split') matched = layout === 'split';
      else if (val === 'adventure') matched = layout === 'adventure';
      else if (val === 'saga') matched = tl.includes('saga');
      else if (val === 'commander') {
        matched =
          oracle.includes('can be your commander') ||
          (tl.includes('legendary') && (tl.includes('creature') || tl.includes('planeswalker') || tl.includes('vehicle')));
      } else if (val === 'legendary') matched = tl.includes('legendary');
      else if (val === 'alchemy' || val === 'rebalanced') matched = /^a-/i.test(entry.name);
      else if (val === 'companion') matched = (meta?.keywords || []).some((k) => k.toLowerCase() === 'companion');
      else if (val === 'partner') {
        matched =
          (meta?.keywords || []).some((k) => /^(partner|friends forever|choose a background|doctor's companion)/i.test(k)) ||
          tl.includes('background');
      } else matched = tl.includes(val) || layout.includes(val);
      break;
    }
    case 't':
    case 'type': {
      matched = (meta?.type_line || '').toLowerCase().includes(val);
      break;
    }
    case 'o':
    case 'oracle': {
      matched = (meta?.oracle_text || '').toLowerCase().includes(val);
      break;
    }
    case 'k':
    case 'kw':
    case 'keyword': {
      matched = (meta?.keywords || []).some((k) => k.toLowerCase().includes(val)) ||
        (meta?.oracle_text || '').toLowerCase().includes(val);
      break;
    }
    case 'c':
    case 'color': {
      matched = compareColors(meta?.colors || [], op, parseColorValue(val));
      break;
    }
    case 'id':
    case 'identity':
    case 'ci': {
      matched = compareColors(meta?.color_identity || [], op === ':' ? '<=' : op, parseColorValue(val));
      break;
    }
    case 'r':
    case 'rarity': {
      const rActual = RARITY_ORDER[(meta?.rarity || 'common').toLowerCase()] || 1;
      const rTarget = RARITY_ORDER[val] || RARITY_ORDER[val.startsWith('m') ? 'mythic' : val.startsWith('r') ? 'rare' : val.startsWith('u') ? 'uncommon' : 'common'] || 1;
      matched = compareNum(rActual, op, rTarget);
      break;
    }
    case 'cmc':
    case 'mv': {
      const num = Number(val);
      matched = !Number.isNaN(num) && compareNum(meta?.cmc ?? 0, op, num);
      break;
    }
    case 'pow':
    case 'power': {
      const num = Number(val);
      const actual = Number(meta?.power);
      matched = !Number.isNaN(num) && !Number.isNaN(actual) && compareNum(actual, op, num);
      break;
    }
    case 'tou':
    case 'toughness': {
      const num = Number(val);
      const actual = Number(meta?.toughness);
      matched = !Number.isNaN(num) && !Number.isNaN(actual) && compareNum(actual, op, num);
      break;
    }
    case 'set':
    case 'e':
    case 's': {
      matched = (meta?.set || '').toLowerCase() === val;
      break;
    }
    case 'f':
    case 'format': {
      const fmtKey = val === 'standard_brawl' ? 'standardbrawl' : val === 'explorer' ? 'pioneer' : val;
      matched = meta?.legalities?.[fmtKey] === 'legal';
      break;
    }
    case 'qty':
    case 'q': {
      const num = Number(val);
      matched = !Number.isNaN(num) && compareNum(entry.qty, op, num);
      break;
    }
    case 'otag':
    case 'oracletag': {
      matched = entry.hasOtag ? entry.hasOtag(val) : false;
      break;
    }
    default: {
      const q = `${key}${op}${val}`;
      matched = entry.name.toLowerCase().includes(q) || (meta?.oracle_text || '').toLowerCase().includes(q);
    }
  }

  return negated ? !matched : matched;
}

function tokenizeQuery(query: string): string[] {
  const tokens: string[] = [];
  const regex = /-?[a-zA-Z]+(?:<=|>=|[:=<>])"[^"]+"|-?"[^"]+"|\(|\)|[^\s()]+/g;
  let m: RegExpExecArray | null;
  while ((m = regex.exec(query)) !== null) {
    tokens.push(m[0]);
  }
  return tokens;
}

function evalTokenGroup(entry: LocalCardEntry, tokens: string[]): boolean {
  if (tokens.length === 0) return true;

  // Split into OR-branches at top level of this group
  const orGroups: string[][][] = [[]];
  let depth = 0;
  let sub: string[] = [];
  for (const tok of tokens) {
    if (tok === '(') {
      if (depth > 0) sub.push(tok);
      depth++;
      continue;
    }
    if (tok === ')') {
      depth = Math.max(0, depth - 1);
      if (depth === 0) {
        if (sub.length) orGroups[orGroups.length - 1].push(sub);
        sub = [];
      } else {
        sub.push(tok);
      }
      continue;
    }
    if (depth > 0) {
      sub.push(tok);
    } else if (tok.toUpperCase() === 'OR') {
      orGroups.push([]);
    } else if (tok.toUpperCase() !== 'AND') {
      orGroups[orGroups.length - 1].push([tok]);
    }
  }
  if (sub.length) orGroups[orGroups.length - 1].push(sub);

  return orGroups.some((branch) =>
    branch.length > 0 &&
    branch.every((item) =>
      item.length === 1 ? matchesSingleToken(entry, item[0]) : evalTokenGroup(entry, item)
    )
  );
}

/**
 * Evaluates a Scryfall-style query (supporting OR groups, negations, layout:transform, etc.)
 * as well as absolute free-text search across all card fields.
 */
export function matchesScryfallCardQuery(entry: LocalCardEntry, query: string): boolean {
  const clean = query.trim();
  if (!clean) return true;
  return evalTokenGroup(entry, tokenizeQuery(clean));
}
