import { scryfallFetch } from './scryfallClient';
export interface ScryfallSetInfo {
  code: string;
  name: string;
  set_type: string;
  card_count: number;
  printed_size?: number;
  icon_svg_uri?: string;
  released_at?: string;
  digital?: boolean;
}

const SETS_META_CACHE_KEY = 'mtgatutor_scryfall_sets_v4';
let memorySets: ScryfallSetInfo[] | null = null;

export async function fetchScryfallSets(): Promise<ScryfallSetInfo[]> {
  if (memorySets) return memorySets;

  try {
    const raw = localStorage.getItem(SETS_META_CACHE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw);
      if (Date.now() - parsed.ts < 24 * 60 * 60 * 1000 && Array.isArray(parsed.sets)) {
        memorySets = parsed.sets;
        return parsed.sets;
      }
    }
  } catch {
    // ignore cache errors
  }

  try {
    const res = await scryfallFetch('https://api.scryfall.com/sets');
    if (!res.ok) return [];
    const json = await res.json();
    const list: ScryfallSetInfo[] = (json.data || [])
      .filter((s: any) => s.set_type !== 'token' && s.set_type !== 'memorabilia' && (s.card_count || 0) > 0)
      .map((s: any) => ({
        code: (s.code || '').toUpperCase(),
        name: s.name || s.code,
        set_type: s.set_type || '',
        card_count: s.card_count || 0,
        printed_size: s.printed_size || undefined,
        icon_svg_uri: s.icon_svg_uri,
        released_at: s.released_at,
        digital: Boolean(s.digital),
      }));

    memorySets = list;
    try {
      localStorage.setItem(SETS_META_CACHE_KEY, JSON.stringify({ ts: Date.now(), sets: list }));
    } catch {
      // ignore quota errors
    }
    return list;
  } catch {
    return [];
  }
}
