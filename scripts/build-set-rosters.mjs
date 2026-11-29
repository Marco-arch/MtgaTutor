// Gera src/data/setRosters.json: para cada set do Arena, as cartas da numeração principal
// (sem terrenos básicos), com os arena_ids de todas as impressões, raridade e cores.
// Uso: node scripts/build-set-rosters.mjs
import { writeFileSync } from 'node:fs';

const HEADERS = { 'User-Agent': 'MtgaTutor/1.0 (set roster builder)', Accept: 'application/json' };
const RARITY = { common: 'c', uncommon: 'u', rare: 'r', mythic: 'm' };
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

async function getJson(url) {
  for (let attempt = 0; attempt < 6; attempt++) {
    const res = await fetch(url, { headers: HEADERS });
    if (res.status === 429) {
      await sleep(30000 * (attempt + 1)); // 429: espera e tenta de novo
      continue;
    }
    if (!res.ok) throw new Error(`${res.status} ${url}`);
    return res.json();
  }
  throw new Error(`rate limited: ${url}`);
}

const setsJson = await getJson('https://api.scryfall.com/sets');
const printedSize = new Map(setsJson.data.map((s) => [s.code.toUpperCase(), s.printed_size || 0]));

const colorsOf = (c) => (Array.isArray(c.colors) ? c.colors : c.card_faces?.[0]?.colors || []).join('');

/** set -> name(lower) -> { n, ids, r, c, main, cn } */
const bySet = new Map();
let url = `https://api.scryfall.com/cards/search?q=${encodeURIComponent('game:arena -t:basic')}&unique=prints&order=set`;
let page = 0;
while (url) {
  page++;
  const json = await getJson(url);
  for (const c of json.data) {
    const set = String(c.set || '').toUpperCase();
    if (!set || !c.name) continue;
    const cnStr = String(c.collector_number || '');
    const size = printedSize.get(set) || 0;
    const main = !size || (/^\d+$/.test(cnStr) && Number(cnStr) <= size);
    const cn = parseInt(cnStr, 10) || 99999;
    if (!bySet.has(set)) bySet.set(set, new Map());
    const cards = bySet.get(set);
    const key = c.name.toLowerCase();
    const prev = cards.get(key);
    const rarity = RARITY[c.rarity] || 'c';
    if (!prev) {
      cards.set(key, { n: c.name, ids: c.arena_id ? [c.arena_id] : [], r: rarity, c: colorsOf(c), main, cn });
    } else {
      if (c.arena_id && !prev.ids.includes(c.arena_id)) prev.ids.push(c.arena_id);
      prev.main ||= main;
      if (cn < prev.cn) Object.assign(prev, { cn, r: rarity, c: colorsOf(c) });
    }
  }
  if (page % 10 === 0) process.stdout.write(`página ${page} (${json.total_cards} impressões)\n`);
  url = json.has_more ? json.next_page : null;
  await sleep(120);
}

// Formato compacto: [nome, [arena_ids], raridade(c|u|r|m), cores]
const sets = {};
let total = 0;
for (const [set, cards] of bySet) {
  const list = [...cards.values()].filter((c) => c.main).map((c) => [c.n, c.ids, c.r, c.c]);
  if (list.length === 0) continue;
  sets[set] = list;
  total += list.length;
}
// Metadados dos sets (nome, lançamento, tipo, digital, ícone): ordem e nomes funcionam sem rede.
const setInfo = new Map(setsJson.data.map((s) => [s.code.toUpperCase(), s]));
const meta = {};
for (const code of Object.keys(sets)) {
  const s = setInfo.get(code);
  if (s) meta[code] = [s.name, s.released_at || '', s.set_type || '', s.digital ? 1 : 0, s.icon_svg_uri || ''];
}
writeFileSync(
  new URL('../src/data/setRosters.json', import.meta.url),
  JSON.stringify({ generatedAt: new Date().toISOString(), meta, sets })
);
console.log(`ok: ${Object.keys(sets).length} sets, ${total} cartas, ${page} páginas`);
