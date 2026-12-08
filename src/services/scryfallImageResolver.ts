/**
 * Converte URLs de imagem da API (api.scryfall.com/...?format=image) em URLs
 * diretas do CDN (cards.scryfall.io), que não têm limite de requisições.
 *
 * Usar a URL da API num <img> gasta uma requisição por imagem fora da fila do
 * scryfallClient (e /cards/named só aceita 2 req/s). Aqui as buscas por id,
 * nome ou set+número são agrupadas em /cards/collection (75 por chamada);
 * as demais (arena_id, fuzzy) viram uma chamada JSON enfileirada.
 */
import React from 'react';
import { scryfallFetch } from './scryfallClient';
import { isNonGameCardObject, isSpecialPrinting, setCachedCardImage, type CachedImageUris } from './scryfallImageCache';

type Version = 'small' | 'normal' | 'large' | 'art_crop' | 'png' | 'border_crop';

type Lookup =
  | { kind: 'id'; id: string }
  | { kind: 'name'; name: string }
  | { kind: 'setcn'; set: string; cn: string }
  | { kind: 'single'; jsonUrl: string };

interface ParsedImageUrl {
  lookup: Lookup;
  version: Version;
  face: 'front' | 'back';
}

const API_HOST = 'api.scryfall.com';
const BATCH_SIZE = 75;
const BATCH_WINDOW_MS = 40;

/** Resultado por chave de busca: URIs do CDN (frente e verso) ou null (não encontrada). */
const resolved = new Map<string, { front: CachedImageUris; back?: CachedImageUris } | null>();
const inFlight = new Map<string, Promise<void>>();

let pendingBatch: { key: string; lookup: Lookup; done: () => void }[] = [];
let batchTimer: ReturnType<typeof setTimeout> | null = null;

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export function isScryfallApiImageUrl(url?: string | null): boolean {
  if (!url) return false;
  try {
    const u = new URL(url);
    return u.hostname === API_HOST && u.searchParams.get('format') === 'image';
  } catch {
    return false;
  }
}

function parseImageUrl(url: string): ParsedImageUrl | null {
  let u: URL;
  try {
    u = new URL(url);
  } catch {
    return null;
  }
  if (u.hostname !== API_HOST || u.searchParams.get('format') !== 'image') return null;

  const version = (u.searchParams.get('version') || 'large') as Version;
  const face = u.searchParams.get('face') === 'back' ? 'back' : 'front';
  const parts = u.pathname.split('/').filter(Boolean).map(decodeURIComponent);

  let lookup: Lookup | null = null;
  if (parts[0] === 'cards' && parts[1] === 'named') {
    const exact = u.searchParams.get('exact');
    if (exact) lookup = { kind: 'name', name: exact };
  } else if (parts[0] === 'cards' && parts.length === 2 && UUID.test(parts[1])) {
    lookup = { kind: 'id', id: parts[1].toLowerCase() };
  } else if (parts[0] === 'cards' && parts.length === 3 && parts[1] !== 'arena' && parts[1] !== 'named') {
    lookup = { kind: 'setcn', set: parts[1].toLowerCase(), cn: parts[2].toLowerCase() };
  }

  if (!lookup) {
    // arena_id, fuzzy e outros: mesma rota, mas em JSON (uma chamada enfileirada).
    const json = new URL(u.toString());
    json.searchParams.delete('format');
    json.searchParams.delete('version');
    json.searchParams.delete('face');
    lookup = { kind: 'single', jsonUrl: json.toString() };
  }
  return { lookup, version, face };
}

function lookupKey(l: Lookup): string {
  switch (l.kind) {
    case 'id':
      return `id:${l.id}`;
    case 'name':
      return `name:${l.name.trim().toLowerCase()}`;
    case 'setcn':
      return `setcn:${l.set}#${l.cn}`;
    case 'single':
      return `url:${l.jsonUrl}`;
  }
}

function urisFromCard(raw: any): { front: CachedImageUris; back?: CachedImageUris } | null {
  if (!raw) return null;
  const front: CachedImageUris | undefined = raw.image_uris || raw.card_faces?.[0]?.image_uris;
  if (!front) return null;
  const back: CachedImageUris | undefined = raw.image_uris ? undefined : raw.card_faces?.[1]?.image_uris;
  return { front, back };
}

/** `allowSpecial=false`: impressão especial não resolve, e o próximo candidato (por nome) é tentado. */
function storeCard(raw: any, keys: string[], allowSpecial = true) {
  const uris = isNonGameCardObject(raw) || (!allowSpecial && isSpecialPrinting(raw)) ? null : urisFromCard(raw);
  for (const k of keys) resolved.set(k, uris);
  if (uris && raw?.name) {
    setCachedCardImage(raw.name, raw.arena_id, uris.front);
  }
}

async function flushBatch() {
  batchTimer = null;
  const batch = pendingBatch;
  pendingBatch = [];

  for (let i = 0; i < batch.length; i += BATCH_SIZE) {
    const slice = batch.slice(i, i + BATCH_SIZE);
    const identifiers = slice.map(({ lookup }) =>
      lookup.kind === 'id'
        ? { id: lookup.id }
        : lookup.kind === 'name'
          ? { name: lookup.name }
          : lookup.kind === 'setcn'
            ? { set: lookup.set, collector_number: lookup.cn }
            : null
    );
    try {
      const res = await scryfallFetch('https://api.scryfall.com/cards/collection', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
        body: JSON.stringify({ identifiers }),
      });
      if (res.ok) {
        const json = await res.json();
        const cards: any[] = Array.isArray(json?.data) ? json.data : [];
        const byId = new Map<string, any>();
        const byName = new Map<string, any>();
        const bySetCn = new Map<string, any>();
        for (const c of cards) {
          if (c.id) byId.set(String(c.id).toLowerCase(), c);
          const full = String(c.name || '').toLowerCase();
          if (full) byName.set(full, c);
          const front = full.split(' // ')[0];
          if (front && !byName.has(front)) byName.set(front, c);
          if (c.set && c.collector_number) {
            bySetCn.set(`${String(c.set).toLowerCase()}#${String(c.collector_number).toLowerCase()}`, c);
          }
        }
        for (const { key, lookup } of slice) {
          const card =
            lookup.kind === 'id'
              ? byId.get(lookup.id)
              : lookup.kind === 'name'
                ? byName.get(lookup.name.trim().toLowerCase())
                : lookup.kind === 'setcn'
                  ? bySetCn.get(`${lookup.set}#${lookup.cn}`)
                  : undefined;
          if (card) storeCard(card, [key], lookup.kind !== 'setcn');
          else resolved.set(key, null);
        }
      }
      // Em erro HTTP não marcamos como "não encontrada": a próxima tentativa refaz a busca.
    } catch {
      // Rede/limite: idem, deixa sem resultado para tentar de novo depois.
    }
    for (const item of slice) item.done();
  }
}

function resolveLookup(lookup: Lookup): Promise<void> {
  const key = lookupKey(lookup);
  if (resolved.has(key)) return Promise.resolve();
  const existing = inFlight.get(key);
  if (existing) return existing;

  let promise: Promise<void>;
  if (lookup.kind === 'single') {
    promise = (async () => {
      try {
        const res = await scryfallFetch(lookup.jsonUrl, { headers: { Accept: 'application/json' } });
        if (res.ok) storeCard(await res.json(), [key], !lookup.jsonUrl.includes('/cards/arena/'));
        else if (res.status === 404) resolved.set(key, null);
      } catch {
        /* tenta de novo numa próxima renderização */
      }
    })();
  } else {
    promise = new Promise<void>((resolve) => {
      pendingBatch.push({ key, lookup, done: resolve });
      if (!batchTimer) batchTimer = setTimeout(flushBatch, BATCH_WINDOW_MS);
    });
  }
  promise = promise.finally(() => inFlight.delete(key));
  inFlight.set(key, promise);
  return promise;
}

function pick(uris: CachedImageUris | undefined, version: Version): string | undefined {
  if (!uris) return undefined;
  const v = version === 'png' || version === 'border_crop' ? 'large' : version;
  return uris[v] || uris.normal || uris.large || uris.small;
}

/**
 * Versão síncrona: devolve a URL do CDN se já foi resolvida, a própria URL se
 * não for da API, `null` se a carta não existe na Scryfall, ou `undefined`
 * se ainda precisa resolver.
 */
export function peekCdnImageUrl(url: string): string | null | undefined {
  const parsed = parseImageUrl(url);
  if (!parsed) return url;
  const key = lookupKey(parsed.lookup);
  if (!resolved.has(key)) return undefined;
  const entry = resolved.get(key);
  if (!entry) return null;
  return pick(parsed.face === 'back' ? entry.back || entry.front : entry.front, parsed.version) ?? null;
}

/** Resolve a URL da API para a URL do CDN (ou null se a carta não for encontrada). */
export async function resolveCdnImageUrl(url: string): Promise<string | null> {
  const parsed = parseImageUrl(url);
  if (!parsed) return url;
  const now = peekCdnImageUrl(url);
  if (now !== undefined) return now;
  await resolveLookup(parsed.lookup);
  const after = peekCdnImageUrl(url);
  // undefined = falhou por rede/limite; não sabemos se a carta existe.
  return after === undefined ? null : after;
}

/**
 * Hook para <img> soltas: recebe qualquer URL e devolve uma que pode ir direto
 * no `src` (CDN), ou undefined enquanto resolve / se a carta não existir.
 */
export function useCdnImageUrl(url?: string | null): string | undefined {
  const [, forceRender] = React.useReducer((x: number) => x + 1, 0);
  const current = url ? peekCdnImageUrl(url) : undefined;

  React.useEffect(() => {
    if (!url || peekCdnImageUrl(url) !== undefined) return;
    let cancelled = false;
    resolveCdnImageUrl(url).then(() => {
      if (!cancelled) forceRender();
    });
    return () => {
      cancelled = true;
    };
  }, [url]);

  return current ?? undefined;
}

/**
 * URL direta do CDN a partir do id (UUID) da Scryfall. Não gasta nenhuma requisição
 * da API. Devolve undefined se o id não for um UUID válido.
 */
export function scryfallCdnUrlFromId(
  id: string | undefined | null,
  version: 'small' | 'normal' | 'large' | 'art_crop' = 'normal',
  face: 'front' | 'back' = 'front'
): string | undefined {
  if (!id || !UUID.test(id)) return undefined;
  const lower = id.toLowerCase();
  return `https://cards.scryfall.io/${version}/${face}/${lower[0]}/${lower[1]}/${lower}.jpg`;
}
