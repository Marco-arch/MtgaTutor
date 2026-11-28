import { scryfallJson } from './scryfallClient';
import { getOfflineApiCache, setOfflineApiCache } from './offlineDb';
import { LORE_ERAS, LORE_PLANES, LORE_PLANESWALKERS, type LoreEra, type LorePlane, type LorePlaneswalker } from '../data/loreData';

const SCRYFALL = 'https://api.scryfall.com';
const WIKI_API = 'https://mtg.wiki/api.php';

export interface LoreCard {
  name: string;
  type_line: string;
  flavor_text?: string;
  artist?: string;
  set: string;
  set_name: string;
  released_at: string;
  image_uris?: { art_crop?: string; normal?: string };
  card_faces?: { name: string; flavor_text?: string; image_uris?: { art_crop?: string } }[];
  scryfall_uri: string;
}

export type WikiSourceKind = 'personagem' | 'carta' | 'tipo' | 'plano';

export interface WikiExtract {
  title: string;
  extract: string;
  url: string;
  kind: WikiSourceKind;
}

/** set (código Scryfall) → plano e era dos dados de Lore. */
const SET_LORE: Record<string, { plane?: string; era?: string }> = {
  atq: { plane: 'dominaria', era: 'brothers_war' },
  fem: { plane: 'dominaria', era: 'fallen_empires_homelands' },
  hml: { era: 'fallen_empires_homelands' },
  ice: { plane: 'dominaria', era: 'ice_age_tolaria' },
  all: { plane: 'dominaria', era: 'ice_age_tolaria' },
  csp: { plane: 'dominaria', era: 'ice_age_tolaria' },
  usg: { plane: 'dominaria', era: 'ice_age_tolaria' },
  ulg: { plane: 'dominaria', era: 'ice_age_tolaria' },
  uds: { plane: 'dominaria', era: 'ice_age_tolaria' },
  mir: { plane: 'dominaria' }, vis: { plane: 'dominaria' }, wth: { plane: 'dominaria', era: 'weatherlight_rath_invasion' },
  tmp: { era: 'weatherlight_rath_invasion' }, sth: { era: 'weatherlight_rath_invasion' }, exo: { era: 'weatherlight_rath_invasion' },
  inv: { plane: 'dominaria', era: 'weatherlight_rath_invasion' },
  pls: { plane: 'dominaria', era: 'weatherlight_rath_invasion' },
  apc: { plane: 'dominaria', era: 'weatherlight_rath_invasion' },
  ody: { plane: 'dominaria', era: 'odyssey_onslaught_mirrodin' }, tor: { plane: 'dominaria', era: 'odyssey_onslaught_mirrodin' },
  jud: { plane: 'dominaria', era: 'odyssey_onslaught_mirrodin' }, ons: { plane: 'dominaria', era: 'odyssey_onslaught_mirrodin' },
  lgn: { plane: 'dominaria', era: 'odyssey_onslaught_mirrodin' }, scg: { plane: 'dominaria', era: 'odyssey_onslaught_mirrodin' },
  mrd: { plane: 'new_phyrexia', era: 'odyssey_onslaught_mirrodin' }, dst: { plane: 'new_phyrexia', era: 'odyssey_onslaught_mirrodin' },
  '5dn': { plane: 'new_phyrexia', era: 'odyssey_onslaught_mirrodin' },
  chk: { plane: 'kamigawa', era: 'odyssey_onslaught_mirrodin' }, bok: { plane: 'kamigawa', era: 'odyssey_onslaught_mirrodin' },
  sok: { plane: 'kamigawa', era: 'odyssey_onslaught_mirrodin' },
  rav: { plane: 'ravnica', era: 'ravnica_guildpact_lorwyn' }, gpt: { plane: 'ravnica', era: 'ravnica_guildpact_lorwyn' },
  dis: { plane: 'ravnica', era: 'ravnica_guildpact_lorwyn' },
  tsp: { plane: 'dominaria', era: 'time_spiral_mending' }, plc: { plane: 'dominaria', era: 'time_spiral_mending' },
  fut: { plane: 'dominaria', era: 'time_spiral_mending' },
  lrw: { plane: 'lorwyn_shadowmoor', era: 'ravnica_guildpact_lorwyn' }, mor: { plane: 'lorwyn_shadowmoor', era: 'ravnica_guildpact_lorwyn' },
  shm: { plane: 'lorwyn_shadowmoor', era: 'ravnica_guildpact_lorwyn' }, eve: { plane: 'lorwyn_shadowmoor', era: 'ravnica_guildpact_lorwyn' },
  ala: { plane: 'alara', era: 'alara_eldrazi_awakening' }, con: { plane: 'alara', era: 'alara_eldrazi_awakening' },
  arb: { plane: 'alara', era: 'alara_eldrazi_awakening' },
  zen: { plane: 'zendikar', era: 'alara_eldrazi_awakening' }, wwk: { plane: 'zendikar', era: 'alara_eldrazi_awakening' },
  roe: { plane: 'zendikar', era: 'alara_eldrazi_awakening' },
  som: { plane: 'new_phyrexia', era: 'new_phyrexia_birth' }, mbs: { plane: 'new_phyrexia', era: 'new_phyrexia_birth' },
  nph: { plane: 'new_phyrexia', era: 'new_phyrexia_birth' },
  isd: { plane: 'innistrad', era: 'innistrad_ravnica_theros' }, dka: { plane: 'innistrad', era: 'innistrad_ravnica_theros' },
  avr: { plane: 'innistrad', era: 'innistrad_ravnica_theros' },
  rtr: { plane: 'ravnica', era: 'innistrad_ravnica_theros' }, gtc: { plane: 'ravnica', era: 'innistrad_ravnica_theros' },
  dgm: { plane: 'ravnica', era: 'innistrad_ravnica_theros' },
  ths: { plane: 'theros', era: 'innistrad_ravnica_theros' }, bng: { plane: 'theros', era: 'innistrad_ravnica_theros' },
  jou: { plane: 'theros', era: 'innistrad_ravnica_theros' },
  ktk: { plane: 'tarkir', era: 'tarkir_gatewatch' }, frf: { plane: 'tarkir', era: 'tarkir_gatewatch' },
  dtk: { plane: 'tarkir', era: 'tarkir_gatewatch' }, ori: { era: 'tarkir_gatewatch' },
  bfz: { plane: 'zendikar', era: 'tarkir_gatewatch' }, ogw: { plane: 'zendikar', era: 'tarkir_gatewatch' },
  soi: { plane: 'innistrad', era: 'shadows_kaladesh_amonkhet' }, emn: { plane: 'innistrad', era: 'shadows_kaladesh_amonkhet' },
  kld: { plane: 'avishkar', era: 'shadows_kaladesh_amonkhet' }, aer: { plane: 'avishkar', era: 'shadows_kaladesh_amonkhet' },
  akh: { plane: 'amonkhet', era: 'shadows_kaladesh_amonkhet' }, hou: { plane: 'amonkhet', era: 'shadows_kaladesh_amonkhet' },
  xln: { plane: 'ixalan', era: 'ixalan_dominaria_war_of_the_spark' }, rix: { plane: 'ixalan', era: 'ixalan_dominaria_war_of_the_spark' },
  dom: { plane: 'dominaria', era: 'ixalan_dominaria_war_of_the_spark' },
  grn: { plane: 'ravnica', era: 'ixalan_dominaria_war_of_the_spark' }, rna: { plane: 'ravnica', era: 'ixalan_dominaria_war_of_the_spark' },
  war: { plane: 'ravnica', era: 'ixalan_dominaria_war_of_the_spark' },
  eld: { plane: 'eldraine', era: 'eldraine_theros_kaldheim_strixhaven' }, thb: { plane: 'theros', era: 'eldraine_theros_kaldheim_strixhaven' },
  iko: { era: 'eldraine_theros_kaldheim_strixhaven' }, znr: { plane: 'zendikar', era: 'eldraine_theros_kaldheim_strixhaven' },
  khm: { plane: 'kaldheim', era: 'eldraine_theros_kaldheim_strixhaven' }, stx: { plane: 'arcavios', era: 'eldraine_theros_kaldheim_strixhaven' },
  mid: { plane: 'innistrad', era: 'innistrad_midnight_crimson' }, vow: { plane: 'innistrad', era: 'innistrad_midnight_crimson' },
  neo: { plane: 'kamigawa', era: 'kamigawa_capenna_dominaria_united' }, snc: { plane: 'new_capenna', era: 'kamigawa_capenna_dominaria_united' },
  dmu: { plane: 'dominaria', era: 'kamigawa_capenna_dominaria_united' }, bro: { plane: 'dominaria', era: 'kamigawa_capenna_dominaria_united' },
  one: { plane: 'new_phyrexia', era: 'phyrexia_march_of_the_machine' }, mom: { era: 'phyrexia_march_of_the_machine' },
  mat: { era: 'phyrexia_march_of_the_machine' },
  woe: { plane: 'eldraine', era: 'omenpaths_thunder_junction' }, lci: { plane: 'ixalan', era: 'omenpaths_thunder_junction' },
  mkm: { plane: 'ravnica', era: 'omenpaths_thunder_junction' }, otj: { era: 'omenpaths_thunder_junction' },
  blb: { plane: 'bloomburrow', era: 'bloomburrow_duskmourn' }, dsk: { plane: 'duskmourn', era: 'bloomburrow_duskmourn' },
  dft: { plane: 'avishkar', era: 'aetherdrift_tarkir_dragonstorm' }, tdm: { plane: 'tarkir', era: 'aetherdrift_tarkir_dragonstorm' },
  eoe: { plane: 'the_edge', era: 'edge_of_eternities' },
  ecl: { plane: 'lorwyn_shadowmoor', era: 'lorwyn_eclipsed' },
};

/** Título da página do plano na MTG Wiki (inglês). */
const PLANE_WIKI: Record<string, string> = {
  dominaria: 'Dominaria', ravnica: 'Ravnica', innistrad: 'Innistrad', zendikar: 'Zendikar', new_phyrexia: 'New Phyrexia',
  kamigawa: 'Kamigawa', tarkir: 'Tarkir', avishkar: 'Avishkar', amonkhet: 'Amonkhet', ixalan: 'Ixalan', eldraine: 'Eldraine',
  theros: 'Theros', kaldheim: 'Kaldheim', arcavios: 'Arcavios', new_capenna: 'New Capenna', alara: 'Alara',
  lorwyn_shadowmoor: 'Lorwyn-Shadowmoor', bloomburrow: 'Bloomburrow', duskmourn: 'Duskmourn', the_edge: 'The Edge',
};

export async function autocompleteCards(q: string): Promise<string[]> {
  if (q.trim().length < 2) return [];
  const res = await scryfallJson<{ data: string[] }>(`${SCRYFALL}/cards/autocomplete?q=${encodeURIComponent(q.trim())}`);
  return res.data ?? [];
}

function editDistance(a: string, b: string): number {
  const dp = Array.from({ length: b.length + 1 }, (_, i) => i);
  for (let i = 1; i <= a.length; i++) {
    let prev = dp[0];
    dp[0] = i;
    for (let j = 1; j <= b.length; j++) {
      const tmp = dp[j];
      dp[j] = Math.min(dp[j] + 1, dp[j - 1] + 1, prev + (a[i - 1] === b[j - 1] ? 0 : 1));
      prev = tmp;
    }
  }
  return dp[b.length];
}

const firstWord = (s: string) => s.toLowerCase().split(/[ ,]/)[0];

/**
 * Busca tolerante a erro de digitação. A busca fuzzy da Scryfall não cobre
 * erros no meio da palavra (ex.: "xenogos"), então há dois reforços:
 * nomes de personagens da Lore e autocomplete com prefixos menores.
 */
export async function fetchLoreCard(name: string): Promise<LoreCard> {
  const card = await findCardByName(name);
  return SET_LORE[card.set] ? card : (await storyPrinting(card)) ?? card;
}

/** Reimpressões (Commander, Masters...) não dizem o plano: usa a impressão mais antiga de um set de história. */
async function storyPrinting(card: LoreCard): Promise<LoreCard | null> {
  try {
    const q = encodeURIComponent(`!"${card.name}"`);
    const res = await scryfallJson<{ data: LoreCard[] }>(`${SCRYFALL}/cards/search?q=${q}&unique=prints&order=released&dir=asc`);
    return res.data.find((c) => SET_LORE[c.set]) ?? null;
  } catch {
    return null;
  }
}

async function findCardByName(name: string): Promise<LoreCard> {
  const q = name.trim();
  const named = (n: string) => scryfallJson<LoreCard>(`${SCRYFALL}/cards/named?fuzzy=${encodeURIComponent(n)}`);
  try {
    return await named(q);
  } catch {
    // segue para os reforços
  }
  const qWord = firstWord(q);
  const maxDist = qWord.length >= 6 ? 2 : 1;
  const loreHit = LORE_PLANESWALKERS.filter((pw) => pw.signatureCards[0])
    .map((pw) => ({ card: pw.signatureCards[0], d: editDistance(qWord, firstWord(pw.name)) }))
    .sort((a, b) => a.d - b.d)[0];
  if (loreHit && loreHit.d <= maxDist) return named(loreHit.card);

  for (let len = q.length - 1; len >= 3; len--) {
    const options = await autocompleteCards(q.slice(0, len)).catch(() => [] as string[]);
    const best = options
      .map((o) => ({ o, d: Math.min(editDistance(q.toLowerCase(), o.toLowerCase()), editDistance(qWord, firstWord(o))) }))
      .sort((a, b) => a.d - b.d)[0];
    if (best && best.d <= maxDist) return named(best.o);
    if (options.length >= 20) break;
  }
  throw new Error(`Nenhuma carta para "${q}"`);
}

async function wikiExtract(title: string): Promise<{ title: string; extract: string } | null> {
  const key = `mtgwiki:extract:${title.toLowerCase()}`;
  const cached = await getOfflineApiCache<{ title: string; extract: string } | 'none'>(key);
  if (cached === 'none') return null;
  if (cached) return cached;
  const url = `${WIKI_API}?action=query&prop=extracts&exintro=1&explaintext=1&redirects=1&format=json&origin=*&titles=${encodeURIComponent(title)}`;
  const res = await fetch(url);
  if (!res.ok) return null;
  const json = (await res.json()) as { query?: { pages?: Record<string, { title: string; extract?: string; missing?: string }> } };
  const page = Object.values(json.query?.pages ?? {})[0];
  const extract = page?.extract?.trim();
  if (!page || page.missing !== undefined || !extract || extract.length < 40 || /may refer to/i.test(extract)) {
    await setOfflineApiCache(key, 'none');
    return null;
  }
  const result = { title: page.title, extract };
  await setOfflineApiCache(key, result);
  return result;
}

export function findLoreCharacter(card: LoreCard): LorePlaneswalker | undefined {
  const lower = card.name.toLowerCase();
  const base = lower.split(',')[0].trim();
  return LORE_PLANESWALKERS.find(
    (pw) =>
      pw.signatureCards.some((c) => c.toLowerCase() === lower) ||
      pw.matchKeywords.some((k) => lower.startsWith(k)) ||
      pw.name.toLowerCase() === base ||
      pw.name.toLowerCase().split(' ')[0] === base
  );
}

/** Personagens cadastrados citados no flavor text. */
export function findMentionedCharacters(card: LoreCard, exclude?: string): LorePlaneswalker[] {
  const text = [card.flavor_text, ...(card.card_faces ?? []).map((f) => f.flavor_text)].filter(Boolean).join(' ');
  if (!text) return [];
  return LORE_PLANESWALKERS.filter((pw) => {
    if (pw.id === exclude) return false;
    const first = pw.name.split(/[ ,(]/)[0];
    return first.length > 3 && new RegExp(`\\b${first}\\b`, 'i').test(text);
  });
}

export function setLore(code: string): { plane?: LorePlane; era?: LoreEra } {
  const map = SET_LORE[code.toLowerCase()];
  return {
    plane: map?.plane ? LORE_PLANES.find((p) => p.id === map.plane) : undefined,
    era: map?.era ? LORE_ERAS.find((e) => e.id === map.era) : undefined,
  };
}

/**
 * Ordem de busca: personagem (nome antes da vírgula em lendárias), página
 * da própria carta, subtipos de criatura e, por último, o plano do set.
 */
export async function findWikiLore(card: LoreCard, planeId?: string): Promise<WikiExtract | null> {
  const candidates: { title: string; kind: WikiSourceKind }[] = [];
  if (/legendary/i.test(card.type_line) && card.name.includes(',')) {
    candidates.push({ title: card.name.split(',')[0].trim(), kind: 'personagem' });
  }
  candidates.push({ title: card.name.split(' // ')[0], kind: 'carta' });
  const subtypes = card.type_line.split('—')[1]?.split('//')[0].trim().split(/\s+/) ?? [];
  for (const t of subtypes) candidates.push({ title: t, kind: 'tipo' });
  if (planeId && PLANE_WIKI[planeId]) candidates.push({ title: PLANE_WIKI[planeId], kind: 'plano' });

  for (const c of candidates) {
    try {
      const hit = await wikiExtract(c.title);
      if (hit) {
        return { ...hit, kind: c.kind, url: `https://mtg.wiki/page/${encodeURIComponent(hit.title.replace(/ /g, '_'))}` };
      }
    } catch {
      // rede indisponível: tenta o próximo
    }
  }
  return null;
}
