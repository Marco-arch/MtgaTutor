// Extrai textos em português do código (JSX, strings e template literals) para tradução.
// Uso: node scripts/i18n-extract.mjs  → gera scripts/i18n/source.tsv (id \t texto) com o que ainda falta traduzir.
import { parseAst } from 'rolldown/parseAst';
import { readFileSync, readdirSync, statSync, writeFileSync, mkdirSync, existsSync } from 'node:fs';
import { join, extname } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = fileURLToPath(new URL('..', import.meta.url));
const SRC = join(ROOT, 'src');
const OUT_DIR = join(ROOT, 'scripts', 'i18n');
const LOOSE = process.argv.includes('--loose');

const PT_WORDS = new Set(`a o as os ao aos à às de do da dos das em no na nos nas num numa um uma uns umas para pra pelo pela pelos pelas por com sem sobre entre até após antes depois que quem qual quais quando onde como porque se ou e é são está estão foi ser ter tem têm há não sim já ainda só mais menos muito muita pouco nenhum nenhuma todos todas tudo cada outro outra seu sua seus suas meu minha meus minhas você vocês nosso nossa este esta isso isto esse essa aqui
carta cartas baralho coleção coleções edição edições raridade comum incomum rara mítica terreno terrenos criatura criaturas feitiço feitiços mágica mágicas encantamento artefato cor cores incolor branco azul preto vermelho verde
buscar busca pesquisar salvar excluir remover adicionar apagar limpar copiar colar importar exportar fechar voltar abrir editar novo nova ver mostrar ocultar esconder carregar carregando atualizar sincronizar sincronização erro falha sucesso aviso cancelar confirmar continuar escolher selecionar filtrar filtro filtros ordenar resultado resultados nenhum vazio total faltam falta faltando possui possuídas tenho tens dono partidas vitórias derrotas jogar jogo jogos jogador formato formatos padrão histórico comandante comandantes sinergia sinergias custo curva mana análise sugestão sugestões recomendado recomendados melhor melhores pior favoritas favoritos início fim dia dias hora horas agora hoje ontem semana mês ano anos tipo tipos nome nomes texto regras modo lista listas mesa mão grimório cemitério exílio vida dano ataque bloqueio turno turnos fase compra comprar descartar sacrificar destruir criar ganhar perder custa custo coringa coringas ouro gemas cofre pacote pacotes busque escolha toque tente use clique toque pronto aberto fechado ativo ativa ativado desativado`.split(/\s+/));

const SKIP_ATTRS = new Set(['className', 'class', 'key', 'id', 'href', 'src', 'style', 'type', 'name', 'role', 'value', 'd', 'viewBox', 'fill', 'stroke', 'target', 'rel', 'htmlFor', 'inputMode', 'autoComplete', 'mode', 'variant', 'size', 'icon', 'color', 'format', 'lang', 'srcSet', 'sizes', 'loading', 'decoding', 'tabIndex', 'xmlns']);
const TEXT_ATTRS = new Set(['placeholder', 'title', 'aria-label', 'label', 'alt', 'description', 'emptyMessage', 'subtitle', 'hint', 'tooltip', 'heading']);

function isHumanPT(s) {
  const t = s.trim();
  if (!/[A-Za-zÀ-ú]{2}/.test(t)) return false;
  if (/^(https?:|\/|\.\/|#|data:|mailto:)/.test(t)) return false;
  if (/^[a-z0-9_.\-:\/\[\]#%!()]+(\s+[a-z0-9_.\-:\/\[\]#%!()]+)*$/.test(t) && /[-:\[]/.test(t)) return false; // classes css
  if (/^[a-z][a-zA-Z0-9]*$/.test(t) && !PT_WORDS.has(t)) return false; // identificador
  if (/[À-ú]/.test(t)) return true;
  if (LOOSE) return !/^[A-Z0-9_]+$/.test(t) && !/[{};=<>]|\\|\$/.test(t) && /[a-z]/.test(t);
  const words = t.toLowerCase().match(/[a-zà-ú]+/g) || [];
  return words.some(w => PT_WORDS.has(w));
}

const found = new Map(); // texto -> {pattern, files:Set}
function add(text, file, pattern = false) {
  let t = text.replace(/\s+/g, ' ').trim();
  if (!t || !isHumanPT(pattern ? t.replace(/\{\d+\}/g, ' ') : t)) return;
  if (pattern && /^(\{\d+\}\s*)+$/.test(t)) return;
  const e = found.get(t) || { pattern, files: new Set() };
  e.files.add(file);
  found.set(t, e);
}

function walk(node, parent, file, attrName) {
  if (!node || typeof node !== 'object') return;
  if (Array.isArray(node)) { for (const n of node) walk(n, parent, file, attrName); return; }
  switch (node.type) {
    case 'ImportDeclaration': case 'ExportAllDeclaration': case 'TSTypeAnnotation': case 'TSInterfaceDeclaration': case 'TSTypeAliasDeclaration':
      return;
    case 'JSXAttribute': {
      const n = node.name?.name;
      const name = typeof n === 'string' ? n : n?.name;
      if (SKIP_ATTRS.has(name)) return;
      walk(node.value, node, file, name);
      return;
    }
    case 'JSXText':
      add(node.value, file);
      return;
    case 'Literal':
      if (typeof node.value === 'string') {
        if (parent?.type === 'Property' && parent.key === node && !parent.computed) return;
        if (parent?.type === 'CallExpression' && /^(querySelector|getItem|setItem|removeItem|addEventListener|fetch|require|startsWith|endsWith|includes|split|replace|match|test|indexOf)$/.test(parent.callee?.property?.name || parent.callee?.name || '')) {
          if (!/[À-ú]/.test(node.value)) return;
        }
        if (TEXT_ATTRS.has(attrName) ? /[A-Za-z]/.test(node.value) : true) add(node.value, file);
      }
      return;
    case 'TemplateLiteral': {
      if (parent?.type === 'TaggedTemplateExpression') return;
      let i = 0;
      const pat = node.quasis.map((q, idx) => (q.value.cooked ?? q.value.raw) + (idx < node.expressions.length ? `{${i++}}` : '')).join('');
      if (node.expressions.length === 0) add(pat, file);
      else add(pat, file, true);
      walk(node.expressions, node, file);
      return;
    }
    case 'Property':
      if (node.computed) walk(node.key, node, file);
      walk(node.value, node, file);
      return;
  }
  for (const k of Object.keys(node)) {
    if (k === 'type' || k === 'start' || k === 'end' || k === 'range' || k === 'loc') continue;
    const v = node[k];
    if (v && typeof v === 'object') walk(v, node, file, attrName);
  }
}

function files(dir) {
  return readdirSync(dir).flatMap(f => {
    const p = join(dir, f);
    if (statSync(p).isDirectory()) return f === 'i18n' ? [] : files(p);
    return ['.ts', '.tsx'].includes(extname(p)) && !p.endsWith('.d.ts') ? [p] : [];
  });
}

for (const f of files(SRC)) {
  const code = readFileSync(f, 'utf8');
  const ast = parseAst(code, { lang: f.endsWith('x') ? 'tsx' : 'ts' });
  walk(ast, null, f.slice(SRC.length + 1).replace(/\\/g, '/'));
}

mkdirSync(OUT_DIR, { recursive: true });
const dictPath = join(SRC, 'i18n', 'en.json');
const existing = existsSync(dictPath) ? JSON.parse(readFileSync(dictPath, 'utf8')) : { strings: {}, patterns: {} };
const done = new Set([...Object.keys(existing.strings), ...Object.keys(existing.patterns)]);

const entries = [...found.entries()].filter(([t]) => !done.has(t));
// agrupa por arquivo (lore por último, contexto melhor para tradução)
entries.sort((a, b) => [...a[1].files][0].localeCompare([...b[1].files][0]));
const lines = entries.map(([t, e], i) => `${i + 1}\t${e.pattern ? 'P' : 'S'}\t${[...e.files][0]}\t${t.replace(/\n/g, '\\n')}`);
writeFileSync(join(OUT_DIR, LOOSE ? 'loose.tsv' : 'source.tsv'), lines.join('\n') + '\n');
const chars = entries.reduce((n, [t]) => n + t.length, 0);
console.log(`total=${found.size} pendentes=${entries.length} padroes=${entries.filter(e => e[1].pattern).length} chars=${chars}`);
