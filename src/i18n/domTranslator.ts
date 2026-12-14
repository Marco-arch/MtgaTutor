/**
 * Tradução da interface em tempo de execução.
 *
 * O código do app continua escrito em português; quando o idioma é inglês, um MutationObserver
 * troca cada texto renderizado (nós de texto e atributos visíveis) pela tradução do dicionário
 * gerado por `scripts/i18n-build.mjs`. Só o conteúdo dos nós muda, nunca a estrutura do DOM,
 * então o React continua reconciliando normalmente.
 *
 * Elementos com `translate="no"` ou classe `notranslate` (e campos editáveis) ficam intactos.
 */

export interface I18nDict {
  strings: Record<string, string>;
  /** Padrões com marcadores {0}, {1}… vindos de template literals. */
  patterns: Record<string, string>;
}

interface CompiledPattern {
  prefix: string;
  re: RegExp;
  out: string;
  fixed: number;
}

const ATTRS = ['placeholder', 'title', 'aria-label', 'alt'];
const SKIP_TAGS = new Set(['SCRIPT', 'STYLE', 'TEXTAREA', 'CODE', 'PRE']);

let strings: Map<string, string> = new Map();
let patterns: CompiledPattern[] = [];
const missing = new Set<string>();

const norm = (s: string) => s.replace(/\s+/g, ' ').trim();
const escapeRe = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

function compile(dict: I18nDict) {
  strings = new Map(Object.entries(dict.strings));
  patterns = Object.entries(dict.patterns).map(([src, out]) => {
    const parts = src.split(/\{(\d+)\}/);
    let re = '^';
    for (let i = 0; i < parts.length; i++) {
      re += i % 2 === 0 ? escapeRe(parts[i]) : `(?<p${parts[i]}>.+?)`;
    }
    return { prefix: parts[0], re: new RegExp(re + '$', 's'), out, fixed: src.replace(/\{\d+\}/g, '').length };
  });
  // padrões mais específicos (mais texto fixo) primeiro
  patterns.sort((a, b) => b.fixed - a.fixed);
}

function translateCore(core: string, depth = 0): string | null {
  const exact = strings.get(core);
  if (exact !== undefined) return exact;
  const viaPattern = matchPattern(core);
  if (viaPattern !== null || depth > 2) return viaPattern;

  // "Remoções" quando o dicionário só tem "remoções" (rótulo capitalizado na tela)
  const lowerFirst = core.charAt(0).toLowerCase() + core.slice(1);
  if (lowerFirst !== core) {
    const t = strings.get(lowerFirst) ?? matchPattern(lowerFirst);
    if (t != null) return t.charAt(0).toUpperCase() + t.slice(1);
  }
  // "texto conhecido." → ponto final fora do texto do dicionário
  if (/[^.]\.$/.test(core)) {
    const t = translateCore(core.slice(0, -1), depth + 1);
    if (t !== null) return t + '.';
  }

  // "1.234 cartas encontradas" → número + texto conhecido
  const num = /^([\d.,%+~≈#×\-–/ ]*\d[\d.,%+~≈#×\-–/ ]*)\s(.+)$/.exec(core);
  if (num) {
    const rest = translateCore(num[2], depth + 1);
    if (rest !== null) return `${num[1]} ${rest}`;
  }
  // "Raridade: Todas" → rótulo e valor traduzidos separadamente
  const colon = core.indexOf(': ');
  if (colon > 0) {
    const left = core.slice(0, colon);
    const right = core.slice(colon + 2);
    const l = strings.get(`${left}:`)?.replace(/:$/, '') ?? strings.get(left) ?? null;
    const r = translateCore(right, depth + 1);
    if (l !== null || r !== null) return `${l ?? left}: ${r ?? right}`;
  }
  // "A • B" / "A · B"
  const sep = core.split(/( [•·] )/);
  if (sep.length > 1) {
    let changed = false;
    const out = sep.map((p, i) => {
      if (i % 2) return p;
      const t = translateCore(p, depth + 1);
      if (t !== null) changed = true;
      return t ?? p;
    });
    if (changed) return out.join('');
  }
  // "• Texto" → marcador inicial + texto conhecido
  const bullet = /^([•·—–-]\s*)(.+)$/s.exec(core);
  if (bullet) {
    const rest = translateCore(bullet[2], depth + 1);
    if (rest !== null) return bullet[1] + rest;
  }
  return null;
}

function matchPattern(core: string): string | null {
  for (const p of patterns) {
    if (p.prefix && !core.startsWith(p.prefix)) continue;
    const m = p.re.exec(core);
    if (!m?.groups) continue;
    const groups = m.groups;
    return p.out.replace(/\{(\d+)\}/g, (_, n: string) => {
      const v = groups[`p${n}`] ?? '';
      const t = v.trim();
      if (strings.get(t) !== undefined) return v.replace(t, strings.get(t)!);
      // Lista "a (1, média 2), b (3, média 4)": traduz item a item.
      const items = t.split(/(?<=\)), /);
      if (items.length > 1) return v.replace(t, items.map((it) => matchPattern(it) ?? it).join(', '));
      return /\)$/.test(t) ? v.replace(t, matchPattern(t) ?? t) : v;
    });
  }
  return null;
}

/** Traduz uma string preservando espaços nas pontas. Devolve a original se não houver tradução. */
export function translateText(text: string): string {
  if (!text || !/[A-Za-zÀ-ú]/.test(text)) return text;
  const core = norm(text);
  if (!core) return text;
  const tr = translateCore(core);
  if (tr === null) {
    if (import.meta.env.DEV && /[À-ú]/.test(core)) missing.add(core);
    return text;
  }
  const lead = text.match(/^\s*/)?.[0] ?? '';
  const trail = text.match(/\s*$/)?.[0] ?? '';
  return lead + tr + trail;
}

function skipped(el: Element | null): boolean {
  for (let e = el; e; e = e.parentElement) {
    if (SKIP_TAGS.has(e.tagName)) return true;
    if (e.getAttribute('translate') === 'no' || e.classList.contains('notranslate')) return true;
    if ((e as HTMLElement).isContentEditable) return true;
  }
  return false;
}

function translateNode(node: Node) {
  if (node.nodeType === Node.TEXT_NODE) {
    const v = node.nodeValue ?? '';
    const t = translateText(v);
    if (t !== v && !skipped(node.parentElement)) node.nodeValue = t;
    return;
  }
  if (node.nodeType !== Node.ELEMENT_NODE) return;
  const el = node as Element;
  if (skipped(el)) return;
  translateAttrs(el);
  const walker = document.createTreeWalker(el, NodeFilter.SHOW_ELEMENT | NodeFilter.SHOW_TEXT, {
    acceptNode: n =>
      n.nodeType === Node.ELEMENT_NODE &&
      (SKIP_TAGS.has((n as Element).tagName) || (n as Element).getAttribute('translate') === 'no' || (n as Element).classList.contains('notranslate'))
        ? NodeFilter.FILTER_REJECT
        : NodeFilter.FILTER_ACCEPT,
  });
  for (let n = walker.nextNode(); n; n = walker.nextNode()) {
    if (n.nodeType === Node.TEXT_NODE) {
      const v = n.nodeValue ?? '';
      const t = translateText(v);
      if (t !== v) n.nodeValue = t;
    } else {
      translateAttrs(n as Element);
    }
  }
}

function translateAttrs(el: Element) {
  for (const a of ATTRS) {
    const v = el.getAttribute(a);
    if (!v) continue;
    const t = translateText(v);
    if (t !== v) el.setAttribute(a, t);
  }
  // botões <input type="button|submit"> mostram o value
  if (el instanceof HTMLInputElement && (el.type === 'button' || el.type === 'submit') && el.value) {
    const t = translateText(el.value);
    if (t !== el.value) el.value = t;
  }
}

export function startDomTranslator(dict: I18nDict, root: Node = document.body): void {
  compile(dict);
  document.documentElement.lang = 'en';
  document.title = translateText(document.title);

  const obs = new MutationObserver(records => {
    for (const r of records) {
      if (r.type === 'characterData') translateNode(r.target);
      else if (r.type === 'attributes' && r.target.nodeType === Node.ELEMENT_NODE) {
        if (!skipped(r.target as Element)) translateAttrs(r.target as Element);
      } else r.addedNodes.forEach(translateNode);
    }
  });
  obs.observe(root, { subtree: true, childList: true, characterData: true, attributes: true, attributeFilter: ATTRS });
  translateNode(root);

  // diálogos nativos
  const { alert, confirm, prompt } = window;
  window.alert = (m?: unknown) => alert.call(window, typeof m === 'string' ? translateText(m) : m);
  window.confirm = (m?: string) => confirm.call(window, m ? translateText(m) : m);
  window.prompt = (m?: string, d?: string) => prompt.call(window, m ? translateText(m) : m, d);

  if (import.meta.env.DEV) {
    (window as unknown as { __i18nMissing: () => string[] }).__i18nMissing = () => [...missing];
  }
}
