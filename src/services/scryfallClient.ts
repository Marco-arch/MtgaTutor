/**
 * Cliente único para a API da Scryfall (api.scryfall.com).
 *
 * Toda chamada à API deve passar por `scryfallFetch` para respeitar os limites
 * oficiais (https://scryfall.com/docs/api/rate-limits):
 *   - /cards/search, /cards/named, /cards/random, /cards/collection → 2 req/s (500 ms)
 *   - /cards/manifest → 10 req/min (6 s)
 *   - demais métodos → 10 req/s (100 ms)
 * Um HTTP 429 bloqueia o acesso por 30 s; durante esse tempo nenhuma requisição sai.
 *
 * Arquivos em *.scryfall.io (imagens, bulk data) não têm limite e passam direto.
 */

const API_HOST = 'api.scryfall.com';
// A resposta 429 da Scryfall pede "try again after 60 seconds".
const PENALTY_MS = 60_000;

type Lane = 'heavy' | 'manifest' | 'default';

const LANE_INTERVAL_MS: Record<Lane, number> = {
  heavy: 500,
  manifest: 6_000,
  default: 100,
};

const HEAVY_PATHS = ['/cards/search', '/cards/named', '/cards/random', '/cards/collection'];

const laneQueue: Record<Lane, Promise<void>> = {
  heavy: Promise.resolve(),
  manifest: Promise.resolve(),
  default: Promise.resolve(),
};
const laneLastCall: Record<Lane, number> = { heavy: 0, manifest: 0, default: 0 };

/** Momento até o qual todas as chamadas ficam suspensas após um 429. */
let blockedUntil = 0;

export class ScryfallRateLimitError extends Error {
  constructor() {
    super('Scryfall: limite de requisições atingido, aguardando liberação.');
    this.name = 'ScryfallRateLimitError';
  }
}

function getUrl(input: string | URL): URL | null {
  try {
    return new URL(String(input));
  } catch {
    return null;
  }
}

export function isScryfallApiUrl(input: string | URL): boolean {
  return getUrl(input)?.hostname === API_HOST;
}

function laneFor(url: URL): Lane {
  if (url.pathname.startsWith('/cards/manifest')) return 'manifest';
  if (HEAVY_PATHS.some((p) => url.pathname === p || url.pathname.startsWith(`${p}/`))) return 'heavy';
  return 'default';
}

function sleep(ms: number, signal?: AbortSignal | null): Promise<void> {
  if (ms <= 0) return Promise.resolve();
  return new Promise((resolve, reject) => {
    if (signal?.aborted) {
      reject(signal.reason ?? new DOMException('Aborted', 'AbortError'));
      return;
    }
    const timer = setTimeout(() => {
      signal?.removeEventListener('abort', onAbort);
      resolve();
    }, ms);
    const onAbort = () => {
      clearTimeout(timer);
      reject(signal?.reason ?? new DOMException('Aborted', 'AbortError'));
    };
    signal?.addEventListener('abort', onAbort, { once: true });
  });
}

function registerRateLimit() {
  blockedUntil = Math.max(blockedUntil, Date.now() + PENALTY_MS);
}

/** Indica se a Scryfall está bloqueando o app por excesso de requisições. */
export function isScryfallRateLimited(): boolean {
  return Date.now() < blockedUntil;
}

/**
 * Substituto de `fetch` para a Scryfall. Enfileira por faixa de limite, espera o
 * bloqueio de 30 s após um 429 e repete a chamada uma única vez depois dele.
 * URLs fora de api.scryfall.com são repassadas sem fila.
 */
export async function scryfallFetch(input: string | URL, init?: RequestInit): Promise<Response> {
  const url = getUrl(input);
  if (!url || url.hostname !== API_HOST) {
    return fetch(input, init);
  }

  const lane = laneFor(url);
  const signal = init?.signal;

  const attempt = async (): Promise<Response> => {
    const run = async (): Promise<Response> => {
      await sleep(blockedUntil - Date.now(), signal);
      await sleep(laneLastCall[lane] + LANE_INTERVAL_MS[lane] - Date.now(), signal);
      laneLastCall[lane] = Date.now();
      try {
        const res = await fetch(url, init);
        if (res.status === 429) registerRateLimit();
        return res;
      } catch (err) {
        // Um 429 da Scryfall chega sem cabeçalho CORS e aparece como TypeError.
        // Se estamos online, tratamos como bloqueio para não continuar martelando a API.
        if (err instanceof TypeError && (typeof navigator === 'undefined' || navigator.onLine)) {
          registerRateLimit();
        }
        throw err;
      }
    };
    const next = laneQueue[lane].then(run, run);
    laneQueue[lane] = next.then(
      () => undefined,
      () => undefined
    );
    return next;
  };

  const res = await attempt();
  if (res.status !== 429) return res;
  // Uma única nova tentativa, já depois da janela de bloqueio.
  return attempt();
}

/** Atalho para GET com JSON. Lança erro em respostas não-OK. */
export async function scryfallJson<T = unknown>(input: string | URL, init?: RequestInit): Promise<T> {
  const res = await scryfallFetch(input, {
    ...init,
    headers: { Accept: 'application/json', ...(init?.headers || {}) },
  });
  if (res.status === 429) throw new ScryfallRateLimitError();
  if (!res.ok) throw new Error(`Scryfall HTTP ${res.status}`);
  return res.json() as Promise<T>;
}
