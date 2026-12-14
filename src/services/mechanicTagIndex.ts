/**
 * Índice das tags do Scryfall Tagger (`otag:`) usadas na classificação de mecânicas.
 *
 * Para cada tag baixa só os NOMES das cartas legais em Brawl no Arena, em CSV
 * (~50 KB por página de 175 cartas, contra ~900 KB em JSON), e guarda no IndexedDB
 * por 14 dias. Tags são baixadas sob demanda (a mecânica que o usuário abriu
 * primeiro) e o resto em segundo plano.
 */
import { ALL_MECHANIC_OTAGS, MECHANICS_BY_ID, mechanicNameKey, type MechanicId, type TagLookup } from './cardMechanics';
import { getOfflineApiCache, setOfflineApiCache } from './offlineDb';
import { scryfallFetch } from './scryfallClient';

const CACHE_PREFIX = 'forge_otag_v1:';
const TTL_MS = 14 * 24 * 60 * 60 * 1000;
const PAGE_SIZE = 175;
const MAX_PAGES = 40;
const BACKGROUND_GAP_MS = 400;

interface CachedTag {
  names: string[];
  fetchedAt: number;
}

const tagSets = new Map<string, Set<string>>();
const inFlight = new Map<string, Promise<boolean>>();
let version = 0;
/** true quando o download parou (offline / bloqueio) e aguarda nova tentativa. */
let stalled = false;
const listeners = new Set<() => void>();

function emit() {
  version++;
  for (const l of listeners) l();
}

export function subscribeTagIndex(fn: () => void): () => void {
  listeners.add(fn);
  return () => listeners.delete(fn);
}

export function getTagIndexVersion(): number {
  return version;
}

export const tagLookup: TagLookup = (otag, nameKey) => tagSets.get(otag)?.has(nameKey) ?? false;

export function getTagIndexProgress(): { loaded: number; total: number; stalled: boolean } {
  return {
    loaded: ALL_MECHANIC_OTAGS.filter((t) => tagSets.has(t)).length,
    total: ALL_MECHANIC_OTAGS.length,
    stalled,
  };
}

/** Quantas destas tags já estão carregadas (para esperar só as que uma tela usa). */
export function countLoadedTags(otags: string[]): number {
  return otags.filter((t) => tagSets.has(t)).length;
}

/** Extrai a coluna `name` de um CSV do Scryfall (campos podem ter aspas e vírgulas). */
export function parseScryfallCsvNames(csv: string): string[] {
  const rows: string[][] = [];
  let row: string[] = [];
  let field = '';
  let quoted = false;
  for (let i = 0; i < csv.length; i++) {
    const ch = csv[i];
    if (quoted) {
      if (ch === '"') {
        if (csv[i + 1] === '"') {
          field += '"';
          i++;
        } else quoted = false;
      } else field += ch;
    } else if (ch === '"') quoted = true;
    else if (ch === ',') {
      row.push(field);
      field = '';
    } else if (ch === '\n' || ch === '\r') {
      if (ch === '\r' && csv[i + 1] === '\n') i++;
      row.push(field);
      rows.push(row);
      row = [];
      field = '';
    } else field += ch;
  }
  if (field || row.length) {
    row.push(field);
    rows.push(row);
  }
  const header = rows.shift() || [];
  const col = header.indexOf('name');
  if (col < 0) return [];
  return rows.map((r) => r[col]).filter((n): n is string => Boolean(n));
}

async function fetchTagNames(otag: string): Promise<string[] | null> {
  const names: string[] = [];
  const q = encodeURIComponent(`otag:${otag} legal:brawl game:arena`);
  // Qualquer falha devolve null: lista parcial não pode ir para o cache de 14 dias.
  for (let page = 1; page <= MAX_PAGES; page++) {
    let res: Response;
    try {
      res = await scryfallFetch(`https://api.scryfall.com/cards/search?q=${q}&format=csv&page=${page}`);
    } catch {
      return null;
    }
    if (res.status === 404 || res.status === 422) break; // sem resultados / fim da paginação
    if (!res.ok) return null;
    const pageNames = parseScryfallCsvNames(await res.text());
    names.push(...pageNames);
    if (pageNames.length < PAGE_SIZE) break;
    // Download em segundo plano: folga extra para não disputar o limite com o resto do app.
    await new Promise((r) => setTimeout(r, BACKGROUND_GAP_MS));
  }
  return names;
}

async function loadCachedTag(otag: string): Promise<boolean> {
  if (tagSets.has(otag)) return false;
  const cached = await getOfflineApiCache<CachedTag>(CACHE_PREFIX + otag).catch(() => null);
  if (!cached || tagSets.has(otag)) return false;
  tagSets.set(otag, new Set(cached.names));
  return true;
}

/*
 * Cópia embutida (src/data/mechanicTags.json, gerada por `npm run build:tags`): no primeiro uso
 * as tags já estão no app, sem esperar o download. Vale como cache; só vai à rede quando a cópia
 * passa do prazo (TTL) e, mesmo assim, em segundo plano, usando a cópia enquanto isso.
 */
const fromBundle = new Set<string>();
let bundledTs = 0;
let bundledPromise: Promise<void> | null = null;
const bundleFresh = () => Date.now() - bundledTs < TTL_MS;

function loadBundledTags(): Promise<void> {
  if (!bundledPromise) {
    bundledPromise = import('../data/mechanicTags.json')
      .then((mod) => {
        const data = (mod.default ?? mod) as unknown as { generatedAt: string; names: string[]; tags: Record<string, number[]> };
        bundledTs = Date.parse(data.generatedAt) || 0;
        let added = false;
        for (const [otag, ids] of Object.entries(data.tags)) {
          if (tagSets.has(otag)) continue;
          tagSets.set(otag, new Set(ids.map((i) => data.names[i])));
          fromBundle.add(otag);
          added = true;
        }
        if (added) emit();
      })
      .catch(() => {});
  }
  return bundledPromise;
}

/** Garante que uma tag esteja carregada (cache → cópia embutida → rede). Retorna true se disponível. */
export function ensureTag(otag: string, forceRefresh = false): Promise<boolean> {
  if (tagSets.has(otag) && !forceRefresh) return Promise.resolve(true);
  const running = inFlight.get(otag);
  if (running) return running;

  const p = (async () => {
    const cached = await getOfflineApiCache<CachedTag>(CACHE_PREFIX + otag).catch(() => null);
    const fresh = cached && Date.now() - cached.fetchedAt < TTL_MS;
    // Cache vencido ainda serve enquanto a versão nova é baixada.
    if (cached && (fresh || !forceRefresh)) {
      tagSets.set(otag, new Set(cached.names));
      fromBundle.delete(otag);
      emit();
      if (fresh) return true;
    }
    if (!cached) {
      await loadBundledTags();
      if (fromBundle.has(otag) && bundleFresh()) return true;
    }
    if (typeof navigator !== 'undefined' && navigator.onLine === false) return tagSets.has(otag);

    const names = await fetchTagNames(otag);
    if (!names) return tagSets.has(otag);
    const keys = Array.from(new Set(names.map(mechanicNameKey)));
    tagSets.set(otag, new Set(keys));
    fromBundle.delete(otag);
    await setOfflineApiCache(CACHE_PREFIX + otag, { names: keys, fetchedAt: Date.now() } satisfies CachedTag);
    emit();
    return true;
  })().finally(() => inFlight.delete(otag));

  inFlight.set(otag, p);
  return p;
}

export function otagsForMechanic(id: MechanicId): string[] {
  const def = MECHANICS_BY_ID[id];
  return [...def.otags, ...Object.values(def.subtypeOtags || {})];
}

let loadAllPromise: Promise<void> | null = null;

/**
 * Carrega todas as tags em sequência (a fila do scryfallClient respeita o limite).
 * `priority` vai na frente — use a mecânica selecionada na tela.
 */
export function loadAllTags(priority: string[] = []): Promise<void> {
  for (const t of priority) void ensureTag(t);
  if (loadAllPromise) return loadAllPromise;
  loadAllPromise = (async () => {
    const order = Array.from(new Set([...priority, ...ALL_MECHANIC_OTAGS]));
    // Primeiro tudo o que já está no aparelho (sem rede), depois baixa o que falta.
    const fromCache = await Promise.all(order.map(loadCachedTag));
    if (fromCache.some(Boolean)) emit();
    // O que não está no aparelho vem da cópia embutida; a rede só completa ou renova.
    await loadBundledTags();
    for (const t of order) {
      const refresh = fromBundle.has(t) && !bundleFresh();
      if (tagSets.has(t) && !refresh) continue;
      await new Promise((r) => setTimeout(r, BACKGROUND_GAP_MS));
      if (!(await ensureTag(t, refresh))) {
        // Sem rede ou bloqueado pela Scryfall: para e tenta de novo mais tarde.
        scheduleRetry();
        return;
      }
    }
    if (stalled) {
      stalled = false;
      emit();
    }
  })().finally(() => {
    loadAllPromise = null;
  });
  return loadAllPromise;
}

let retryTimer: ReturnType<typeof setTimeout> | null = null;
function scheduleRetry() {
  if (!stalled) {
    stalled = true;
    emit();
  }
  if (retryTimer) return;
  retryTimer = setTimeout(() => {
    retryTimer = null;
    void loadAllTags();
  }, 90_000);
}
