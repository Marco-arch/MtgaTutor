// Gera src/data/mechanicTags.json: para cada tag do Scryfall Tagger usada na classificação de
// mecânicas, as cartas legais em Brawl no Arena. O app parte desta cópia embutida no primeiro uso
// (corte e análise prontos na hora) e atualiza pela rede em segundo plano.
// Uso: npm run build:tags (sempre gera) ou npm run prerelease (só se a cópia tiver mais de 14 dias;
// a skill apk-telegram roda o prerelease antes de cada APK).
import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { ALL_MECHANIC_OTAGS, mechanicNameKey } from '../src/services/cardMechanics';
import { parseScryfallCsvNames } from '../src/services/mechanicTagIndex';

const OUT = fileURLToPath(new URL('../src/data/mechanicTags.json', import.meta.url));
const PAGE_SIZE = 175;
const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));
const HEADERS = { 'User-Agent': 'MtgaTutor-build/1.0', Accept: 'text/csv' };
// Mesmo prazo do app (TTL do índice de tags): depois disso o app já iria buscar na rede.
const MAX_AGE_MS = 14 * 24 * 60 * 60 * 1000;

if (process.argv.includes('--if-stale') && existsSync(OUT)) {
  const generatedAt = Date.parse(JSON.parse(readFileSync(OUT, 'utf8')).generatedAt) || 0;
  const days = Math.floor((Date.now() - generatedAt) / 86_400_000);
  if (Date.now() - generatedAt < MAX_AGE_MS) {
    console.log(`mechanicTags.json tem ${days} dia(s): ainda dentro do prazo, nada a fazer.`);
    process.exit(0);
  }
  console.log(`mechanicTags.json tem ${days} dia(s): atualizando...`);
}

async function fetchTag(otag: string): Promise<string[]> {
  const names: string[] = [];
  const q = encodeURIComponent(`otag:${otag} legal:brawl game:arena`);
  for (let page = 1; page <= 60; page++) {
    let res: Response | null = null;
    for (let attempt = 0; attempt < 4; attempt++) {
      res = await fetch(`https://api.scryfall.com/cards/search?q=${q}&format=csv&page=${page}`, { headers: HEADERS });
      if (res.status !== 429) break;
      await sleep(65000);
    }
    if (!res || res.status === 404 || res.status === 422) break;
    if (!res.ok) throw new Error(`otag:${otag} página ${page}: HTTP ${res.status}`);
    const pageNames = parseScryfallCsvNames(await res.text());
    names.push(...pageNames);
    await sleep(600);
    if (pageNames.length < PAGE_SIZE) break;
  }
  return names;
}

const keys: string[] = [];
const keyIndex = new Map<string, number>();
const tags: Record<string, number[]> = {};
for (const otag of ALL_MECHANIC_OTAGS) {
  const names = await fetchTag(otag);
  const ids = new Set<number>();
  for (const n of names) {
    const k = mechanicNameKey(n);
    let i = keyIndex.get(k);
    if (i === undefined) {
      i = keys.length;
      keys.push(k);
      keyIndex.set(k, i);
    }
    ids.add(i);
  }
  tags[otag] = [...ids].sort((a, b) => a - b);
  console.log(`${otag}: ${tags[otag].length}`);
}

writeFileSync(OUT, JSON.stringify({ generatedAt: new Date().toISOString(), names: keys, tags }));
console.log(`${ALL_MECHANIC_OTAGS.length} tags, ${keys.length} cartas -> ${OUT}`);
