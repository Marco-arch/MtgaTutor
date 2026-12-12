// Junta as traduções (scripts/i18n/en/*.tsv: "id \t tradução", "=" mantém o original)
// com scripts/i18n/source.tsv e grava src/i18n/en.json. Rode i18n-extract antes para ver o que falta.
import { readFileSync, writeFileSync, readdirSync, existsSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = fileURLToPath(new URL('..', import.meta.url));
const DIR = join(ROOT, 'scripts', 'i18n');
const DICT = join(ROOT, 'src', 'i18n', 'en.json');

const unesc = s => s.replace(/\\n/g, '\n');
const source = new Map();
for (const line of readFileSync(join(DIR, 'source.tsv'), 'utf8').split('\n')) {
  if (!line) continue;
  const [id, kind, , ...rest] = line.split('\t');
  source.set(id, { kind, text: unesc(rest.join('\t')) });
}

const dict = existsSync(DICT) ? JSON.parse(readFileSync(DICT, 'utf8')) : { strings: {}, patterns: {} };
let added = 0, kept = 0;
const problems = [];
const enDir = join(DIR, 'en');
for (const f of existsSync(enDir) ? readdirSync(enDir).filter(f => f.endsWith('.tsv')).sort() : []) {
  for (const line of readFileSync(join(enDir, f), 'utf8').split('\n')) {
    if (!line.trim()) continue;
    const tab = line.indexOf('\t');
    const id = line.slice(0, tab), en = unesc(line.slice(tab + 1)).trim();
    const src = id.startsWith('!') ? { kind: /\{\d+\}/.test(id) ? 'P' : 'S', text: id.slice(1) } : source.get(id);
    if (!src) { problems.push(`${f}: id ${id} inexistente`); continue; }
    if (en === '=' || en === src.text) { kept++; continue; }
    if (src.kind === 'P') {
      const need = (src.text.match(/\{\d+\}/g) || []).sort().join();
      const got = (en.match(/\{\d+\}/g) || []).sort().join();
      if (need !== got) { problems.push(`${f}: id ${id} marcadores ${need} != ${got}`); continue; }
      dict.patterns[src.text] = en;
    } else dict.strings[src.text] = en;
    added++;
  }
}
const sorted = o => Object.fromEntries(Object.entries(o).sort(([a], [b]) => a.localeCompare(b)));
writeFileSync(DICT, JSON.stringify({ strings: sorted(dict.strings), patterns: sorted(dict.patterns) }, null, 0) + '\n');
console.log(`traduzidas=${added} mantidas=${kept} total_dict=${Object.keys(dict.strings).length + Object.keys(dict.patterns).length}`);
if (problems.length) console.log(problems.slice(0, 30).join('\n'));
