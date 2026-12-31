import { scryfallJson } from './scryfallClient';
import { getOfflineApiCache, setOfflineApiCache } from './offlineDb';
import { LORE_QUOTE_REFS, type LoreQuoteRef } from '../data/loreQuotes';
import { APP_LANG } from '../i18n/lang';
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
  let card = await findCardByName(name);
  // "Lightning Bolt" pode cair numa carta de duas faces cuja segunda face tem o mesmo nome.
  if (card.name.includes(' // ') && card.name.toLowerCase() !== name.trim().toLowerCase()) {
    const face = card.card_faces?.find((f) => f.name.toLowerCase() === name.trim().toLowerCase());
    if (face) {
      try {
        const res = await scryfallJson<{ data: LoreCard[] }>(
          `${SCRYFALL}/cards/search?q=${encodeURIComponent(`!"${face.name}"`)}&unique=prints&order=released&dir=asc`
        );
        card = res.data.find((c) => c.name === face.name) ?? card;
      } catch {
        // mantém a carta encontrada
      }
    }
  }
  return isStorySet(card.set) ? card : (await storyPrinting(card)) ?? card;
}

/** Reimpressões (Commander, Masters...) não dizem o plano: usa a impressão mais antiga de um set de história. */
async function storyPrinting(card: LoreCard): Promise<LoreCard | null> {
  try {
    const q = encodeURIComponent(`!"${card.name}"`);
    const res = await scryfallJson<{ data: LoreCard[] }>(`${SCRYFALL}/cards/search?q=${q}&unique=prints&order=released&dir=asc`);
    // Sem set de história: usa a impressão original (a mais antiga), não a reimpressão mais recente.
    return res.data.find((c) => isStorySet(c.set)) ?? res.data.find((c) => c.name === card.name) ?? null;
  } catch {
    return null;
  }
}

async function findCardByName(name: string): Promise<LoreCard> {
  const q = name.trim();
  const named = (n: string) => scryfallJson<LoreCard>(`${SCRYFALL}/cards/named?fuzzy=${encodeURIComponent(n)}`);
  try {
    return await scryfallJson<LoreCard>(`${SCRYFALL}/cards/named?exact=${encodeURIComponent(q)}`);
  } catch {
    // nome não exato: segue para a busca fuzzy
  }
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

// ---------------------------------------------------------------------------
// Set → plano → era para qualquer set
// ---------------------------------------------------------------------------

export interface SetLoreInfo {
  plane?: LorePlane;
  /** Nome do plano quando ele não tem ficha na Lore (ex.: Thunder Junction). */
  planeName?: string;
  era?: LoreEra;
  /** Explica sets sem plano único (Core, Masters, Universes Beyond...). */
  note?: string;
  /** De onde veio o plano: mapa do app, set-pai ou infobox da MTG Wiki. */
  via?: 'mapa' | 'set-pai' | 'wiki';
}

/** Planos fora de LORE_PLANES e sets de 2024–2026 que valem pelo nome. */
const EXTRA_SET_PLANE: Record<string, { planeName: string; era?: string }> = {
  otj: { planeName: 'Thunder Junction', era: 'omenpaths_thunder_junction' },
  otc: { planeName: 'Thunder Junction', era: 'omenpaths_thunder_junction' },
  big: { planeName: 'Thunder Junction', era: 'omenpaths_thunder_junction' },
  iko: { planeName: 'Ikoria', era: 'eldraine_theros_kaldheim_strixhaven' },
  hml: { planeName: 'Ulgrotha', era: 'fallen_empires_homelands' },
  tmp: { planeName: 'Rath', era: 'weatherlight_rath_invasion' },
  sth: { planeName: 'Rath', era: 'weatherlight_rath_invasion' },
  exo: { planeName: 'Rath', era: 'weatherlight_rath_invasion' },
  mmq: { planeName: 'Mercadia', era: 'weatherlight_rath_invasion' },
  nem: { planeName: 'Mercadia', era: 'weatherlight_rath_invasion' },
  pcy: { planeName: 'Dominária', era: 'weatherlight_rath_invasion' },
  arn: { planeName: 'Rabiah' },
  mom: { planeName: 'Vários planos (invasão)', era: 'phyrexia_march_of_the_machine' },
  mat: { planeName: 'Vários planos (pós-invasão)', era: 'phyrexia_march_of_the_machine' },
};

/** Universes Beyond: propriedades de fora de Magic, sem plano do Multiverso. */
const UNIVERSES_BEYOND = new Set([
  'ltr', 'ltc', 'pip', 'who', '40k', 'acr', 'rex', 'fin', 'fic', 'spm', 'spe', 'tla', 'tle', 'bot', 'pca', 'unf',
]);

const SET_TYPE_NOTE: Record<string, string> = {
  core: 'Core Set: reúne cartas de vários planos, sem plano único',
  masters: 'Coleção Masters: reimpressões de vários planos',
  funny: 'Set de humor (Un-set), fora da história oficial',
  draft_innovation: 'Coleção especial de draft, com cartas de vários planos',
  starter: 'Produto introdutório, sem plano único',
  box: 'Coleção de caixa, com cartas de vários planos',
  from_the_vault: 'Coleção de reimpressões',
  spellbook: 'Coleção de reimpressões',
  premium_deck: 'Deck de reimpressões',
  duel_deck: 'Deck de reimpressões',
  memorabilia: 'Item de coleção, fora da história',
  token: 'Fichas',
  promo: 'Promoção, sem plano próprio',
  commander: 'Coleção Commander, com cartas de vários planos',
};

interface ScryfallSet {
  code: string;
  name: string;
  set_type: string;
  parent_set_code?: string;
}

async function scryfallSet(code: string): Promise<ScryfallSet | null> {
  const key = `scryfall:set:${code}`;
  const cached = await getOfflineApiCache<ScryfallSet>(key);
  if (cached) return cached;
  try {
    const s = await scryfallJson<ScryfallSet>(`${SCRYFALL}/sets/${code}`);
    await setOfflineApiCache(key, s);
    return s;
  } catch {
    return null;
  }
}

/** Lê a infobox da página do set na MTG Wiki: plano e menção a Universes Beyond. */
async function wikiSetInfo(setName: string): Promise<{ plane?: string; ub: boolean } | null> {
  const key = `mtgwiki:setinfo:${setName.toLowerCase()}`;
  const cached = await getOfflineApiCache<{ plane?: string; ub: boolean } | 'none'>(key);
  if (cached === 'none') return null;
  if (cached) return cached;
  for (const title of [setName, `${setName} (set)`]) {
    try {
      const url = `${WIKI_API}?action=parse&prop=wikitext&section=0&redirects=1&format=json&origin=*&page=${encodeURIComponent(title)}`;
      const res = await fetch(url);
      if (!res.ok) continue;
      const json = (await res.json()) as { parse?: { wikitext?: { '*': string } } };
      const text = json.parse?.wikitext?.['*'];
      if (!text) continue;
      const m = text.match(/\|\s*plane\s*=\s*([^\n|]+)/i);
      const plane = m?.[1].replace(/\[\[([^\]|]*\|)?([^\]]*)\]\]/g, '$2').replace(/<[^>]+>/g, '').trim() || undefined;
      const info = { plane, ub: /Universes Beyond/i.test(text) };
      await setOfflineApiCache(key, info);
      return info;
    } catch {
      // tenta o próximo título
    }
  }
  await setOfflineApiCache(key, 'none');
  return null;
}

function fromPlaneName(name: string): { plane?: LorePlane; planeName: string } {
  const lower = name.toLowerCase();
  const id = Object.entries(PLANE_WIKI).find(([, w]) => lower.includes(w.toLowerCase()))?.[0];
  if (/multiverse/i.test(name)) return { planeName: 'Vários planos (Multiverso)' };
  return { plane: id ? LORE_PLANES.find((p) => p.id === id) : undefined, planeName: name };
}

/**
 * Resolve plano e era para qualquer set: mapa do app → set-pai (Alchemy,
 * Commander, Jumpstart) → tipo do set (Core, Masters...) / Universes Beyond →
 * infobox da página do set na MTG Wiki.
 */
export async function resolveSetLore(code: string, setName: string): Promise<SetLoreInfo> {
  const c = code.toLowerCase();
  const direct = setLore(c);
  if (direct.plane || direct.era || EXTRA_SET_PLANE[c]) {
    return { ...direct, planeName: EXTRA_SET_PLANE[c]?.planeName, era: direct.era ?? eraById(EXTRA_SET_PLANE[c]?.era), via: 'mapa' };
  }
  if (UNIVERSES_BEYOND.has(c)) return { note: 'Universes Beyond: crossover de fora de Magic, sem plano do Multiverso' };

  const info = await scryfallSet(c);
  const parent = info?.parent_set_code?.toLowerCase();
  if (parent && parent !== c) {
    if (UNIVERSES_BEYOND.has(parent)) return { note: 'Universes Beyond: crossover de fora de Magic, sem plano do Multiverso' };
    const p = setLore(parent);
    if (p.plane || p.era || EXTRA_SET_PLANE[parent]) {
      return { ...p, planeName: EXTRA_SET_PLANE[parent]?.planeName, era: p.era ?? eraById(EXTRA_SET_PLANE[parent]?.era), via: 'set-pai' };
    }
  }

  const typeNote = info ? SET_TYPE_NOTE[info.set_type] : undefined;
  if (typeNote) return { note: typeNote };
  const wiki = await wikiSetInfo(info?.name ?? setName);
  if (wiki?.ub && !wiki.plane) return { note: 'Universes Beyond: crossover de fora de Magic, sem plano do Multiverso' };
  if (wiki?.plane) return { ...fromPlaneName(wiki.plane), via: 'wiki' };
  return { note: 'Plano deste set não encontrado no app nem na MTG Wiki' };
}

const isStorySet = (code: string) => !!SET_LORE[code] || !!EXTRA_SET_PLANE[code];

const eraById = (id?: string) => (id ? LORE_ERAS.find((e) => e.id === id) : undefined);

// ---------------------------------------------------------------------------
// Tradução (MyMemory: gratuita, sem chave, CORS liberado). Só o texto público
// da wiki é enviado.
// ---------------------------------------------------------------------------

function hashText(s: string): string {
  let h = 5381;
  for (let i = 0; i < s.length; i++) h = ((h << 5) + h + s.charCodeAt(i)) | 0;
  return (h >>> 0).toString(36) + s.length;
}

function chunkText(text: string, max = 450): string[] {
  const sentences = text.match(/[^.!?\n]+[.!?]*\s*|\n+/g) ?? [text];
  const chunks: string[] = [];
  let cur = '';
  for (const s of sentences) {
    if ((cur + s).length > max && cur) {
      chunks.push(cur);
      cur = '';
    }
    cur += s.length > max ? s.slice(0, max) : s;
  }
  if (cur.trim()) chunks.push(cur);
  return chunks;
}

/**
 * Idioma de destino. O app não tem preferência de idioma própria, então usa
 * o do sistema (no Capacitor, navigator.language reflete o idioma do Android).
 */
export function targetLanguage(): string {
  const lang = (typeof navigator !== 'undefined' && (navigator.languages?.[0] || navigator.language)) || 'pt-BR';
  return lang;
}

/** true quando o idioma de destino é inglês: o texto da wiki já está nele. */
export function needsTranslation(lang = targetLanguage()): boolean {
  return !lang.toLowerCase().startsWith('en');
}

/** Traduz do inglês para o idioma do sistema; devolve o próprio texto se ele for inglês. */
export async function translateWikiText(text: string, lang = targetLanguage()): Promise<string> {
  if (!needsTranslation(lang)) return text;
  const key = `mymemory:${lang.toLowerCase()}:${hashText(text)}`;
  const cached = await getOfflineApiCache<string>(key);
  if (cached) return cached;
  const out: string[] = [];
  for (const chunk of chunkText(text)) {
    if (!chunk.trim()) {
      out.push(chunk);
      continue;
    }
    const res = await fetch(`https://api.mymemory.translated.net/get?langpair=en|${encodeURIComponent(lang)}&q=${encodeURIComponent(chunk.trim())}`);
    const json = (await res.json()) as { responseStatus: number | string; quotaFinished?: boolean; responseData?: { translatedText?: string } };
    const t = json.responseData?.translatedText;
    if (Number(json.responseStatus) !== 200 || json.quotaFinished || !t || /MYMEMORY WARNING|QUERY LENGTH LIMIT/i.test(t)) {
      throw new Error('Tradução indisponível');
    }
    out.push(t + (/\s$/.test(chunk) ? ' ' : ''));
  }
  const result = out.join('').trim();
  await setOfflineApiCache(key, result);
  return result;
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
      // "Cloud" e afins são páginas de regras (tipo de terreno, palavra-chave), não do personagem.
      const rulesPage = /(land type|card type|creature type|keyword|ability word|mechanic|game term)/i.test(hit?.extract.split(".")[0] ?? "");
      if (hit && !(c.kind === 'personagem' && rulesPage)) {
        return { ...hit, kind: c.kind, url: `https://mtg.wiki/page/${encodeURIComponent(hit.title.replace(/ /g, '_'))}` };
      }
    } catch {
      // rede indisponível: tenta o próximo
    }
  }
  return null;
}

export interface CharacterQuote {
  text: string;
  /** Nome da carta no idioma do texto. */
  cardName: string;
  ref: LoreQuoteRef;
}

/** Separa a fala da assinatura ("—Jace Beleren") e das aspas do texto de ambientação. */
function parseSignedFlavor(flavor: string): string {
  const lines = flavor.trim().split('\n');
  if (lines.length > 1 && /^\s*[—–-]/.test(lines[lines.length - 1])) lines.pop();
  return lines
    .join(' ')
    // Algumas impressões trazem a assinatura na mesma linha, logo depois das aspas.
    .replace(/(["”»])\s*[—–-][^"“”«»]*$/, '$1')
    .replace(/^[\s"“”«]+|[\s"“”»]+$/g, '');
}

/** Citação real do personagem, lida do texto de ambientação da carta. Sem carta ou sem rede: null. */
export async function fetchCharacterQuote(characterId: string): Promise<CharacterQuote | null> {
  const ref = LORE_QUOTE_REFS[characterId];
  if (!ref) return null;
  const lang = APP_LANG === 'pt' && !ref.enOnly ? 'pt' : 'en';
  const key = `lore_quote_${ref.set}_${ref.number}_${lang}`;
  const cached = await getOfflineApiCache<CharacterQuote>(key).catch(() => null);
  if (cached?.text) return cached;

  const url = `${SCRYFALL}/cards/${ref.set}/${ref.number}`;
  const load = (u: string) => scryfallJson<LoreCard & { printed_name?: string }>(u);
  try {
    const card = lang === 'pt' ? await load(`${url}/pt`).catch(() => load(url)) : await load(url);
    if (!card.flavor_text) return null;
    const quote = { text: parseSignedFlavor(card.flavor_text), cardName: card.printed_name || card.name, ref };
    void setOfflineApiCache(key, quote).catch(() => undefined);
    return quote;
  } catch {
    return null;
  }
}
