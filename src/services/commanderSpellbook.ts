import type { Card, Deck, PlayerCollection } from '../types';
import { getOwnedCount } from './collectionStorage';
import {
  batchFetchScryfallCards,
  getFormatDeckSpec,
  isCardLegalForFormat,
  normalizeDeckCardKey,
  type LegalCard,
  type RecommenderFormat,
} from './deckLegality';
import { getOfflineApiCache, setOfflineApiCache } from './offlineDb';

const SPELLBOOK_BASE = 'https://backend.commanderspellbook.com';

export interface SpellbookCombo {
  id: string;
  cards: { name: string; oracleId?: string; ownedCount: number }[];
  missingCards: { name: string; ownedCount: number; resolvedCard?: LegalCard }[];
  produces: string[];
  prerequisites: string;
  steps: string;
  identity: string;
  brawlLegal: boolean;
}

export interface DeckComboScanResult {
  included: SpellbookCombo[];
  almostIncluded: SpellbookCombo[];
}

const cardCombosCache = new Map<string, SpellbookCombo[]>();
const deckCombosCache = new Map<string, DeckComboScanResult>();

function isVariantLegalForArenaOrFormat(
  rawVariant: any,
  format: RecommenderFormat,
  arenaOnly: boolean
): boolean {
  const leg = rawVariant?.legalities || {};
  if (arenaOnly) {
    // In Commander Spellbook, legalities.brawl covers MTG Arena Brawl pool; timeless/historic may expand further
    if (format === 'brawl' || format === 'standard_brawl') {
      return Boolean(leg.brawl || leg.standard);
    }
    if (format === 'standard') return Boolean(leg.standard);
    if (format === 'explorer') return Boolean(leg.pioneer);
    if (format === 'historic' || format === 'timeless' || format === 'alchemy') {
      return Boolean(leg.brawl || leg.historic || leg.timeless || leg.pioneer || leg.standard);
    }
    return Boolean(leg.brawl);
  }
  const spec = getFormatDeckSpec(format);
  if (spec.scryfallKey === 'standardbrawl') return Boolean(leg.standard || leg.brawl);
  if (spec.scryfallKey === 'competitivebrawl') return Boolean(leg.brawl);
  return leg[spec.scryfallKey] !== undefined ? Boolean(leg[spec.scryfallKey]) : true;
}

function mapSpellbookVariant(
  raw: any,
  collection: PlayerCollection | null,
  deckCardKeys?: Set<string>
): SpellbookCombo {
  const uses = Array.isArray(raw?.uses) ? raw.uses : [];
  const cards = uses
    .map((u: any) => {
      const name = u?.card?.name || '';
      if (!name) return null;
      const ownedCount = collection ? getOwnedCount({ name } as Card, collection) : 0;
      return { name, oracleId: u?.card?.oracleId, ownedCount };
    })
    .filter(Boolean) as { name: string; oracleId?: string; ownedCount: number }[];

  const missingCards = deckCardKeys
    ? cards
        .filter((c) => !deckCardKeys.has(normalizeDeckCardKey(c.name)))
        .map((c) => ({ name: c.name, ownedCount: c.ownedCount }))
    : [];

  const produces = (Array.isArray(raw?.produces) ? raw.produces : [])
    .map((p: any) => p?.feature?.name || p?.name || '')
    .filter(Boolean);

  return {
    id: String(raw?.id || cards.map((c) => c.name).join('+')),
    cards,
    missingCards,
    produces,
    prerequisites: String(raw?.otherPrerequisites || ''),
    steps: String(raw?.description || ''),
    identity: String(raw?.identity || ''),
    brawlLegal: Boolean(raw?.legalities?.brawl),
  };
}

/**
 * Queries Commander Spellbook for combos involving a specific card, filtered for Arena/Brawl when arenaOnly=true.
 */
export async function fetchCardCombos(
  cardName: string,
  collection: PlayerCollection | null,
  format: RecommenderFormat = 'brawl',
  arenaOnly = true
): Promise<SpellbookCombo[]> {
  const frontName = (cardName || '').split(' // ')[0].trim();
  if (!frontName) return [];
  const normSearch = frontName.replace(/^a-/i, '').trim();
  const cacheKey = `${normSearch.toLowerCase()}|${format}|${arenaOnly ? 'mtga' : 'all'}`;

  if (cardCombosCache.has(cacheKey)) {
    return cardCombosCache.get(cacheKey)!;
  }

  const offlineKey = `spellbook:card:${cacheKey}`;
  if (typeof navigator !== 'undefined' && navigator.onLine === false) {
    const cached = await getOfflineApiCache<SpellbookCombo[]>(offlineKey);
    if (cached) {
      cardCombosCache.set(cacheKey, cached);
      return cached;
    }
    return [];
  }

  try {
    const query = `card:"${normSearch}"${arenaOnly ? ' legal:brawl' : ''}`;
    const res = await fetch(
      `${SPELLBOOK_BASE}/variants/?q=${encodeURIComponent(query)}&limit=12`,
      { headers: { Accept: 'application/json' } }
    );
    if (!res.ok) {
      const fallback = await getOfflineApiCache<SpellbookCombo[]>(offlineKey);
      return fallback || [];
    }
    const json = await res.json();
    const rawList = Array.isArray(json?.results) ? json.results : [];

    const mapped = rawList
      .filter((v: any) => isVariantLegalForArenaOrFormat(v, format, arenaOnly))
      .map((v: any) => mapSpellbookVariant(v, collection));

    cardCombosCache.set(cacheKey, mapped);
    setOfflineApiCache(offlineKey, mapped).catch(() => {});
    return mapped;
  } catch {
    const fallback = await getOfflineApiCache<SpellbookCombo[]>(offlineKey);
    return fallback || [];
  }
}

/**
 * Scans an entire Deck against Commander Spellbook (/find-my-combos/) to find:
 * - `included`: complete combos already inside the deck
 * - `almostIncluded`: combos missing only 1 card (legal in the deck's format & color identity),
 *   enriched with Scryfall Card metadata & player's collection ownership.
 */
export async function findDeckCombos(
  deck: Deck,
  collection: PlayerCollection | null,
  format?: RecommenderFormat,
  arenaOnly = true
): Promise<DeckComboScanResult> {
  const targetFmt = (format || deck.format || 'brawl') as RecommenderFormat;
  const commanders = deck.cards
    .filter((c) => c.section === 'commander')
    .map((c) => ({ card: c.card.name.replace(/^a-/i, '').trim(), quantity: c.count }));
  if (commanders.length === 0 && deck.commander) {
    commanders.push({ card: deck.commander.name.replace(/^a-/i, '').trim(), quantity: 1 });
  }
  const main = deck.cards
    .filter((c) => c.section === 'main' && !(c.card.type_line || '').toLowerCase().includes('basic land'))
    .map((c) => ({ card: c.card.name.replace(/^a-/i, '').trim(), quantity: c.count }));

  const sigKey = `${deck.id}|${targetFmt}|${arenaOnly}|${main.map((m) => m.card).sort().join(',')}`;
  if (deckCombosCache.has(sigKey)) {
    return deckCombosCache.get(sigKey)!;
  }

  const offlineDeckKey = `spellbook:deck:${sigKey}`;
  if (typeof navigator !== 'undefined' && navigator.onLine === false) {
    const cached = await getOfflineApiCache<DeckComboScanResult>(offlineDeckKey);
    if (cached) {
      deckCombosCache.set(sigKey, cached);
      return cached;
    }
    return { included: [], almostIncluded: [] };
  }

  const deckCardKeys = new Set<string>(
    deck.cards.map((c) => normalizeDeckCardKey(c.card.name))
  );
  const cmdColors = (
    deck.commander?.color_identity ||
    deck.cards.find((c) => c.section === 'commander')?.card.color_identity ||
    Array.from(new Set(deck.cards.flatMap((c) => c.card.color_identity || [])))
  ).map((c) => c.toUpperCase());

  try {
    const res = await fetch(`${SPELLBOOK_BASE}/find-my-combos/`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Accept: 'application/json',
      },
      body: JSON.stringify({ main, commanders }),
    });
    if (!res.ok) return { included: [], almostIncluded: [] };

    const json = await res.json();
    const rawIncluded = Array.isArray(json?.results?.included) ? json.results.included : [];
    const rawAlmost = Array.isArray(json?.results?.almostIncluded) ? json.results.almostIncluded : [];

    const included: SpellbookCombo[] = rawIncluded
      .filter((v: any) => isVariantLegalForArenaOrFormat(v, targetFmt, arenaOnly))
      .map((v: any) => mapSpellbookVariant(v, collection, deckCardKeys))
      .slice(0, 12);

    const candidateAlmost: SpellbookCombo[] = rawAlmost
      .filter((v: any) => isVariantLegalForArenaOrFormat(v, targetFmt, arenaOnly))
      .map((v: any) => mapSpellbookVariant(v, collection, deckCardKeys))
      .filter((c: SpellbookCombo) => c.missingCards.length === 1)
      .slice(0, 15);

    // Enrich missing piece cards with Scryfall so user can add directly in 1 click & verify exact format/color legality
    const missingNames = Array.from(
      new Set(candidateAlmost.flatMap((c) => c.missingCards.map((m) => m.name)))
    );
    const scryfallMap =
      missingNames.length > 0 ? await batchFetchScryfallCards(missingNames) : new Map<string, LegalCard>();

    const almostIncluded: SpellbookCombo[] = [];
    for (const combo of candidateAlmost) {
      const m = combo.missingCards[0];
      const verified = scryfallMap.get(normalizeDeckCardKey(m.name));
      if (verified) {
        if (!isCardLegalForFormat(verified, targetFmt, arenaOnly, cmdColors)) continue;
        m.resolvedCard = verified;
        if (collection) {
          m.ownedCount = getOwnedCount(verified, collection);
        }
      }
      almostIncluded.push(combo);
    }

    almostIncluded.sort((a, b) => (b.missingCards[0]?.ownedCount || 0) - (a.missingCards[0]?.ownedCount || 0));

    const result = { included, almostIncluded: almostIncluded.slice(0, 8) };
    deckCombosCache.set(sigKey, result);
    setOfflineApiCache(offlineDeckKey, result).catch(() => {});
    return result;
  } catch {
    const fallback = await getOfflineApiCache<DeckComboScanResult>(offlineDeckKey);
    return fallback || { included: [], almostIncluded: [] };
  }
}
