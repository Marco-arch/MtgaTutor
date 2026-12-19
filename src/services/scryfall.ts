import type { Card, CardFace } from '../types';
import { getOfflineCardByArenaId, getOfflineCardByName } from './offlineDb';
import { scryfallFetch } from './scryfallClient';

const isOffline = () => typeof navigator !== 'undefined' && navigator.onLine === false;

const SCRYFALL_BASE = 'https://api.scryfall.com';
const memoryCache = new Map<string, Card>();

function normalizeScryfallCard(raw: any): Card {
  const isMultiFace = raw.card_faces && raw.card_faces.length > 0;

  const cardFaces: CardFace[] | undefined = isMultiFace
    ? raw.card_faces.map((f: any) => ({
        name: f.name,
        mana_cost: f.mana_cost,
        type_line: f.type_line,
        oracle_text: f.oracle_text,
        colors: f.colors || [],
        image_uris: f.image_uris,
      }))
    : undefined;

  const imageUris = raw.image_uris || (isMultiFace && raw.card_faces[0]?.image_uris);

  return {
    id: raw.id,
    arena_id: raw.arena_id,
    name: raw.name,
    mana_cost: raw.mana_cost || (isMultiFace ? raw.card_faces[0]?.mana_cost : ''),
    cmc: raw.cmc ?? 0,
    type_line: raw.type_line || '',
    oracle_text: raw.oracle_text || (isMultiFace ? raw.card_faces[0]?.oracle_text : ''),
    colors: raw.colors || (isMultiFace ? raw.card_faces[0]?.colors || [] : []),
    color_identity: raw.color_identity || [],
    rarity: raw.rarity || 'common',
    set: (raw.set || '').toUpperCase(),
    collector_number: raw.collector_number || '',
    image_uris: imageUris
      ? {
          small: imageUris.small,
          normal: imageUris.normal,
          large: imageUris.large,
          art_crop: imageUris.art_crop,
        }
      : undefined,
    card_faces: cardFaces,
    legalities: raw.legalities,
    is_alchemy: raw.name?.startsWith('A-') || raw.security_stamp === 'arena',
    power: raw.power,
    toughness: raw.toughness,
    loyalty: raw.loyalty,
    all_parts: Array.isArray(raw.all_parts) ? raw.all_parts : undefined,
    edhrec_rank: typeof raw.edhrec_rank === 'number' ? raw.edhrec_rank : undefined,
  };
}

export async function searchScryfall(query: string): Promise<Card[]> {
  const cacheKey = `search:${query}`;
  const cached = sessionStorage.getItem(cacheKey);
  if (cached) {
    try {
      return JSON.parse(cached);
    } catch {
      // ignore
    }
  }

  const url = `${SCRYFALL_BASE}/cards/search?q=${encodeURIComponent(query)}&order=name`;
  const response = await scryfallFetch(url);
  if (!response.ok) {
    if (response.status === 404) return [];
    throw new Error(`Scryfall search failed: ${response.statusText}`);
  }

  const data = await response.json();
  const cards = (data.data || []).map(normalizeScryfallCard);

  try {
    sessionStorage.setItem(cacheKey, JSON.stringify(cards.slice(0, 50)));
  } catch {
    // quota exceeded or disabled
  }

  cards.forEach((c: Card) => memoryCache.set(c.name.toLowerCase(), c));
  return cards;
}

export async function getCardBySetAndNumber(set: string, collectorNumber: string): Promise<Card | null> {
  const cleanSet = set.trim().toLowerCase();
  const cleanNum = collectorNumber.trim();
  if (!cleanSet || !cleanNum) return null;

  const cacheKey = `set:${cleanSet}:${cleanNum}`;
  if (memoryCache.has(cacheKey)) {
    return memoryCache.get(cacheKey)!;
  }
  if (isOffline()) return null;

  try {
    const response = await scryfallFetch(`${SCRYFALL_BASE}/cards/${encodeURIComponent(cleanSet)}/${encodeURIComponent(cleanNum)}`);
    if (!response.ok) return null;
    const raw = await response.json();
    const card = normalizeScryfallCard(raw);
    memoryCache.set(cacheKey, card);
    return card;
  } catch {
    return null;
  }
}

export async function getCardByName(name: string, set?: string): Promise<Card | null> {
  const cleanName = name.trim().split(' // ')[0]; // support split cards
  const cacheKey = `${cleanName.toLowerCase()}:${set ? set.toLowerCase() : ''}`;

  if (memoryCache.has(cacheKey)) {
    return memoryCache.get(cacheKey)!;
  }

  const offlineFallback = async () => {
    const off = await getOfflineCardByName(cleanName).catch(() => null);
    if (off) memoryCache.set(cacheKey, off);
    return off;
  };

  if (isOffline()) {
    return offlineFallback();
  }

  let url = `${SCRYFALL_BASE}/cards/named?fuzzy=${encodeURIComponent(cleanName)}`;
  if (set) {
    url += `&set=${encodeURIComponent(set.toLowerCase())}`;
  }

  try {
    const response = await scryfallFetch(url);
    if (!response.ok) {
      if (set) {
        const fallback = await scryfallFetch(`${SCRYFALL_BASE}/cards/named?fuzzy=${encodeURIComponent(cleanName)}`);
        if (fallback.ok) {
          const raw = await fallback.json();
          const card = normalizeScryfallCard(raw);
          memoryCache.set(cacheKey, card);
          return card;
        }
      }
      return offlineFallback();
    }

    const raw = await response.json();
    const card = normalizeScryfallCard(raw);
    memoryCache.set(cacheKey, card);
    return card;
  } catch (err) {
    console.warn(`Failed to fetch card ${name}:`, err);
    return offlineFallback();
  }
}

export async function getCardByArenaId(arenaId: number): Promise<Card | null> {
  const cacheKey = `arena:${arenaId}`;
  if (memoryCache.has(cacheKey)) {
    return memoryCache.get(cacheKey)!;
  }

  const offlineFallback = async () => {
    const off = await getOfflineCardByArenaId(arenaId).catch(() => null);
    if (off) memoryCache.set(cacheKey, off);
    return off;
  };

  if (isOffline()) {
    return offlineFallback();
  }

  try {
    const res = await scryfallFetch(`${SCRYFALL_BASE}/cards/arena/${arenaId}`);
    if (!res.ok) return offlineFallback();
    const raw = await res.json();
    const card = normalizeScryfallCard(raw);
    memoryCache.set(cacheKey, card);
    return card;
  } catch {
    return offlineFallback();
  }
}
