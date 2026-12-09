import type { Card } from '../types';
import { getCardByName } from './scryfall';
import { batchFetchScryfallCards, normalizeDeckCardKey, normalizeScryfallRaw } from './deckLegality';
import { scryfallFetch } from './scryfallClient';

export type RelatedCardCategory = 'spellbook' | 'conjure' | 'token' | 'meld' | 'specialize' | 'dungeon' | 'mentioned';

export interface RelatedCardItem {
  name: string;
  category: RelatedCardCategory;
  typeLine?: string;
  card?: Card;
  /** Id Scryfall da impressão (vem do all_parts): tokens não resolvem por nome. */
  scryfallId?: string;
}

const RELATED_CACHE = new Map<string, RelatedCardItem[]>();

/**
 * Cópia persistente (localStorage) das relações já consultadas, para funcionarem sem internet.
 * Guarda só o necessário para listar e abrir a carta (o modal completa o resto ao abrir).
 */
const PERSIST_KEY = 'mtgatutor_related_cards_v2';
const PERSIST_MAX_ENTRIES = 150;
let persisted: Record<string, { t: number; items: RelatedCardItem[] }> | null = null;

function loadPersisted() {
  if (persisted) return persisted;
  try {
    persisted = JSON.parse(localStorage.getItem(PERSIST_KEY) || '{}') || {};
  } catch {
    persisted = {};
  }
  return persisted!;
}

function slimCard(c?: Card): Card | undefined {
  if (!c) return undefined;
  return {
    id: c.id,
    arena_id: c.arena_id,
    name: c.name,
    mana_cost: c.mana_cost,
    cmc: c.cmc,
    type_line: c.type_line,
    colors: c.colors || [],
    color_identity: c.color_identity || [],
    rarity: c.rarity,
    set: c.set,
    collector_number: c.collector_number,
    image_uris: c.image_uris,
    card_faces: c.card_faces?.map((f) => ({
      name: f.name,
      mana_cost: f.mana_cost,
      type_line: f.type_line,
      image_uris: f.image_uris,
    })),
  };
}

function savePersisted(key: string, items: RelatedCardItem[]) {
  const store = loadPersisted();
  store[key] = { t: Date.now(), items: items.map((i) => ({ ...i, card: slimCard(i.card) })) };
  const keys = Object.keys(store);
  if (keys.length > PERSIST_MAX_ENTRIES) {
    keys
      .sort((a, b) => store[a].t - store[b].t)
      .slice(0, keys.length - PERSIST_MAX_ENTRIES)
      .forEach((k) => delete store[k]);
  }
  try {
    localStorage.setItem(PERSIST_KEY, JSON.stringify(store));
  } catch {
    // Sem espaço: descarta metade das entradas mais antigas e segue sem persistir desta vez.
    keys
      .sort((a, b) => store[a].t - store[b].t)
      .slice(0, Math.floor(keys.length / 2))
      .forEach((k) => delete store[k]);
  }
}

function remember(key: string, items: RelatedCardItem[]) {
  RELATED_CACHE.set(key, items);
  savePersisted(key, items);
}

const SPECIAL_CONJURE_SETS: Record<string, string[]> = {
  'oracle of the alpha': [
    'Black Lotus',
    'Ancestral Recall',
    'Time Walk',
    'Timetwister',
    'Mox Pearl',
    'Mox Sapphire',
    'Mox Jet',
    'Mox Ruby',
    'Mox Emerald',
  ],
  'garth one-eye': [
    'Disenchant',
    'Braingeyser',
    'Terror',
    'Shivan Dragon',
    'Regrowth',
    'Black Lotus',
  ],
};

function getFullOracleText(card: Card): string {
  const parts: string[] = [];
  if (card.oracle_text) parts.push(card.oracle_text);
  if (Array.isArray(card.card_faces)) {
    for (const f of card.card_faces) {
      if (f.oracle_text) parts.push(f.oracle_text);
    }
  }
  return parts.join('\n');
}

function extractMentionedNamesFromOracle(oracle: string): { name: string; category: RelatedCardCategory }[] {
  const found: { name: string; category: RelatedCardCategory }[] = [];
  if (!oracle) return found;

  // "conjure a card named X" / "conjures a card named X" / "conjure X into"
  const conjureNamedRegex = /\bconjures?\b[^.\n]*?\bnamed\s+([A-Z][^.,;\n"]+?)(?=\s+(?:into|onto|and|or|with|from|to)\b|[.,;\n]|$)/gi;
  let match: RegExpExecArray | null;
  while ((match = conjureNamedRegex.exec(oracle)) !== null) {
    const candidate = match[1].trim();
    if (candidate.length >= 2 && candidate.length <= 45) {
      found.push({ name: candidate, category: 'conjure' });
    }
  }

  // "card named X" / "cards named X"
  const namedRegex = /\bcards?\s+named\s+([A-Z][^.,;\n"]+?)(?=\s+(?:into|onto|and|or|with|from|to|in)\b|[.,;\n]|$)/g;
  while ((match = namedRegex.exec(oracle)) !== null) {
    const candidate = match[1].trim();
    if (candidate.length >= 2 && candidate.length <= 45) {
      found.push({ name: candidate, category: 'mentioned' });
    }
  }

  // "Partner with X"
  const partnerRegex = /\bPartner with\s+([A-Z][^\n(]+)/g;
  while ((match = partnerRegex.exec(oracle)) !== null) {
    const candidate = match[1].trim();
    if (candidate.length >= 2 && candidate.length <= 45) {
      found.push({ name: candidate, category: 'mentioned' });
    }
  }

  // "Melds with X"
  const meldRegex = /\bMelds with\s+([A-Z][^.\n(]+)/g;
  while ((match = meldRegex.exec(oracle)) !== null) {
    const candidate = match[1].trim();
    if (candidate.length >= 2 && candidate.length <= 45) {
      found.push({ name: candidate, category: 'meld' });
    }
  }

  return found;
}

/** Retorna null quando a consulta falhou (rede/limite), para não cachear um resultado vazio falso. */
async function fetchScryfallSpellbook(cardName: string): Promise<Card[] | null> {
  const clean = cardName.split(' // ')[0].replace(/^A-/i, '').trim().replace(/"/g, '');
  if (!clean) return [];
  try {
    const q = encodeURIComponent(`spellbook:"${clean}"`);
    const res = await scryfallFetch(`https://api.scryfall.com/cards/search?q=${q}&unique=cards`, {
      headers: { Accept: 'application/json' },
    });
    if (res.status === 404) return [];
    if (!res.ok) return null;
    const json = await res.json();
    return Array.isArray(json?.data) ? json.data : [];
  } catch {
    return null;
  }
}

export async function fetchRelatedCardsForCard(inputCard: Card): Promise<RelatedCardItem[]> {
  const selfKey = normalizeDeckCardKey(inputCard.name);
  const cached = RELATED_CACHE.get(selfKey);
  if (cached) return cached;
  const stored = loadPersisted()[selfKey];
  if (stored) {
    RELATED_CACHE.set(selfKey, stored.items);
    return stored.items;
  }

  let card = inputCard;
  const initialOracle = getFullOracleText(card);
  const mentionsMechanic = /\b(spellbook|conjure|draft|meld|partner with|token|specialize|venture|dungeon|initiative|role)\b/i.test(initialOracle);

  if ((!card.all_parts || card.all_parts.length === 0) && (mentionsMechanic || !card.oracle_text)) {
    const full = await getCardByName(card.name).catch(() => null);
    if (full) card = full;
  }

  const oracle = getFullOracleText(card);
  const itemsByKey = new Map<string, RelatedCardItem>();
  // Sem os dados completos da Scryfall o resultado pode estar faltando relações: não guarda.
  let incomplete = card === inputCard && (!card.all_parts || card.all_parts.length === 0) && (mentionsMechanic || !card.oracle_text);

  const addCandidate = (name: string, category: RelatedCardCategory, typeLine?: string, resolvedCard?: Card, scryfallId?: string) => {
    const key = normalizeDeckCardKey(name);
    if (!key || key === selfKey) return;
    const existing = itemsByKey.get(key);
    if (!existing) {
      itemsByKey.set(key, { name, category, typeLine, card: resolvedCard, scryfallId });
    } else {
      if (resolvedCard && !existing.card) existing.card = resolvedCard;
      if (scryfallId && !existing.scryfallId) existing.scryfallId = scryfallId;
    }
  };

  // 1. Scryfall all_parts
  const isSpecialize = /\bspecialize\b/i.test(oracle);
  const baseName = card.name.replace(/^A-/i, '').split(',')[0].trim().toLowerCase();
  if (Array.isArray(card.all_parts)) {
    for (const part of card.all_parts) {
      if (!part?.name) continue;
      const comp = (part.component || '').toLowerCase();
      const tl = (part.type_line || '').toLowerCase();
      let category: RelatedCardCategory = 'mentioned';
      if (comp === 'spellbook') category = 'spellbook';
      else if (comp === 'token' || tl.includes('token')) category = 'token';
      else if (comp === 'meld_part' || comp === 'meld_result') category = 'meld';
      else if (tl.includes('dungeon')) category = 'dungeon';
      else if (isSpecialize && part.name.split(',')[0].trim().toLowerCase() === baseName)
        category = 'specialize';
      else if (/\bconjure\b/i.test(oracle)) category = 'conjure';
      addCandidate(part.name, category, part.type_line, undefined, part.id);
    }
  }

  // 2. Scryfall spellbook:"Card Name" query if card uses spellbook/draft
  if (/\b(spellbook|draft a card)\b/i.test(oracle)) {
    const spellbookCards = await fetchScryfallSpellbook(card.name);
    if (spellbookCards === null) incomplete = true;
    for (const sc of spellbookCards || []) {
      addCandidate(sc.name, 'spellbook', sc.type_line, sc);
    }
  }

  // 3. Special hardcoded conjure sets (e.g. Power Nine for Oracle of the Alpha)
  const cleanLower = card.name.replace(/^A-/i, '').toLowerCase().trim();
  if (SPECIAL_CONJURE_SETS[cleanLower]) {
    for (const cname of SPECIAL_CONJURE_SETS[cleanLower]) {
      addCandidate(cname, 'conjure');
    }
  }

  // 4. Oracle text explicit mentions
  for (const m of extractMentionedNamesFromOracle(oracle)) {
    addCandidate(m.name, m.category);
  }

  if (itemsByKey.size === 0) {
    if (!incomplete) remember(selfKey, []);
    return [];
  }

  // Batch resolve any items that don't yet have a full Card object
  const missingNames = Array.from(itemsByKey.values())
    .filter((i) => !i.card && i.category !== 'token')
    .map((i) => i.name);

  if (missingNames.length > 0) {
    const resolvedMap = await batchFetchScryfallCards(missingNames).catch(() => new Map<string, Card>());
    for (const [k, item] of itemsByKey.entries()) {
      if (!item.card) {
        const hit = resolvedMap.get(k);
        if (hit) {
          item.card = hit;
          item.typeLine = item.typeLine || hit.type_line;
        }
      }
    }
  }

  const result = Array.from(itemsByKey.values());
  if (!incomplete) remember(selfKey, result);
  return result;
}

/** Carta pelo id Scryfall (tokens e impressões que não resolvem por nome). */
export async function fetchCardByScryfallId(id: string): Promise<Card | null> {
  try {
    const res = await scryfallFetch(`https://api.scryfall.com/cards/${encodeURIComponent(id)}`, {
      headers: { Accept: 'application/json' },
    });
    return res.ok ? (normalizeScryfallRaw(await res.json()) as Card) : null;
  } catch {
    return null;
  }
}
