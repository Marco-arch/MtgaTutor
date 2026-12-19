import type { Card, Deck, PlayerCollection } from '../types';
import { getCachedCardImage, isNonGameCardObject, normalizeCardImageKey } from './scryfallImageCache';
import { scryfallFetch } from './scryfallClient';
import { isScryfallApiImageUrl, resolveCdnImageUrl } from './scryfallImageResolver';
import { APP_LOCALE } from '../i18n/lang';

export type OfflineCatalogScope = 'arena' | 'global';

export interface OfflineStatus {
  scope: OfflineCatalogScope | null;
  version?: 'small' | 'normal' | null;
  scryfallUpdatedAt?: string | null;
  complete?: boolean;
  updatedAt: number | null;
  cardCount: number;
  imageCount: number;
}

export interface OfflineProgress {
  phase: 'downloading' | 'parsing' | 'saving' | 'done';
  message: string;
  current: number;
  total: number;
}

interface StoredImageRecord {
  key: string;
  blob: Blob;
  updatedAt: number;
  /** Regra de escolha de impressão usada ao salvar (ver IMAGE_RECORD_VERSION). */
  v?: number;
}

/**
 * v2: imagens salvas antes disso podiam ser Art Series ou impressões especiais (borderless,
 * showcase...). Com internet, registros antigos não são exibidos: a imagem certa é baixada
 * e grava por cima. Sem internet, o antigo ainda serve para a carta não ficar sem imagem.
 */
const IMAGE_RECORD_VERSION = 2;
const isFreshImage = (rec: StoredImageRecord | undefined) => (rec?.v || 0) >= IMAGE_RECORD_VERSION;
const isDeviceOffline = () => typeof navigator !== 'undefined' && navigator.onLine === false;

const DB_NAME = 'mtgatutor_offline_v1';
const DB_VERSION = 2;
const STORE_CARDS = 'cards';
const STORE_IMAGES = 'images';
const STORE_META = 'meta';
const STORE_API_CACHE = 'api_cache';

let dbPromise: Promise<IDBDatabase> | null = null;
const blobUrlMemoryCache = new Map<string, string>();
const inFlightImageCache = new Set<string>();
let knownImageKeys: Set<string> | null = null;
let knownImageKeysPromise: Promise<Set<string>> | null = null;

async function getKnownImageKeys(db: IDBDatabase): Promise<Set<string>> {
  if (knownImageKeys) return knownImageKeys;
  if (knownImageKeysPromise) return knownImageKeysPromise;
  knownImageKeysPromise = new Promise<Set<string>>((resolve) => {
    try {
      const tx = db.transaction(STORE_IMAGES, 'readonly');
      const req = tx.objectStore(STORE_IMAGES).getAllKeys();
      req.onsuccess = () => {
        const set = new Set<string>(Array.isArray(req.result) ? req.result.map(String) : []);
        knownImageKeys = set;
        resolve(set);
      };
      req.onerror = () => resolve(new Set<string>());
    } catch {
      resolve(new Set<string>());
    }
  }).finally(() => {
    knownImageKeysPromise = null;
  });
  return knownImageKeysPromise;
}

function openOfflineDb(): Promise<IDBDatabase> {
  if (typeof indexedDB === 'undefined') {
    return Promise.reject(new Error('IndexedDB indisponível neste ambiente.'));
  }
  if (dbPromise) return dbPromise;

  dbPromise = new Promise((resolve, reject) => {
    const req = indexedDB.open(DB_NAME, DB_VERSION);
    req.onupgradeneeded = () => {
      const db = req.result;
      if (!db.objectStoreNames.contains(STORE_CARDS)) {
        const cardStore = db.createObjectStore(STORE_CARDS, { keyPath: 'nameKey' });
        cardStore.createIndex('by_arena_id', 'arena_id', { unique: false });
      }
      if (!db.objectStoreNames.contains(STORE_IMAGES)) {
        db.createObjectStore(STORE_IMAGES, { keyPath: 'key' });
      }
      if (!db.objectStoreNames.contains(STORE_META)) {
        db.createObjectStore(STORE_META, { keyPath: 'id' });
      }
      if (!db.objectStoreNames.contains(STORE_API_CACHE)) {
        db.createObjectStore(STORE_API_CACHE, { keyPath: 'key' });
      }
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => {
      dbPromise = null;
      reject(req.error || new Error('Erro ao abrir IndexedDB.'));
    };
  });

  return dbPromise;
}

function compactCardForOffline(raw: any): (Card & { nameKey: string; keywords?: string[] }) | null {
  const name = String(raw?.name || '').trim();
  if (!name || isNonGameCardObject(raw)) return null;
  const front = Array.isArray(raw.card_faces) ? raw.card_faces[0] : undefined;
  const img = raw.image_uris || front?.image_uris;

  return {
    nameKey: normalizeCardImageKey(name),
    id: String(raw.id || name),
    arena_id: typeof raw.arena_id === 'number' ? raw.arena_id : undefined,
    name,
    mana_cost: raw.mana_cost || front?.mana_cost || '',
    cmc: typeof raw.cmc === 'number' ? raw.cmc : 0,
    type_line: raw.type_line || front?.type_line || '',
    oracle_text:
      raw.oracle_text ||
      (Array.isArray(raw.card_faces)
        ? raw.card_faces.map((f: any) => f.oracle_text).filter(Boolean).join('\n//\n')
        : ''),
    colors: Array.isArray(raw.colors) ? raw.colors : Array.isArray(front?.colors) ? front.colors : [],
    color_identity: Array.isArray(raw.color_identity) ? raw.color_identity : [],
    rarity: raw.rarity || 'common',
    set: String(raw.set || '').toUpperCase(),
    collector_number: String(raw.collector_number || ''),
    image_uris: img
      ? {
          small: img.small,
          normal: img.normal,
          large: img.large,
          art_crop: img.art_crop,
        }
      : undefined,
    card_faces: Array.isArray(raw.card_faces)
      ? raw.card_faces.map((f: any) => ({
          name: f.name || '',
          mana_cost: f.mana_cost || '',
          type_line: f.type_line || '',
          oracle_text: f.oracle_text || '',
          colors: f.colors || [],
          image_uris: f.image_uris
            ? {
                small: f.image_uris.small,
                normal: f.image_uris.normal,
                large: f.image_uris.large,
                art_crop: f.image_uris.art_crop,
              }
            : undefined,
        }))
      : undefined,
    legalities: raw.legalities,
    power: raw.power ?? front?.power,
    toughness: raw.toughness ?? front?.toughness,
    loyalty: raw.loyalty ?? front?.loyalty,
    keywords: Array.isArray(raw.keywords) ? raw.keywords : undefined,
    edhrec_rank: typeof raw.edhrec_rank === 'number' ? raw.edhrec_rank : undefined,
  };
}

export async function getOfflineStatus(): Promise<OfflineStatus> {
  try {
    const db = await openOfflineDb();
    return await new Promise((resolve) => {
      const tx = db.transaction([STORE_META, STORE_CARDS, STORE_IMAGES], 'readonly');
      const metaReq = tx.objectStore(STORE_META).get('status');
      const cardsCountReq = tx.objectStore(STORE_CARDS).count();
      const imgsCountReq = tx.objectStore(STORE_IMAGES).count();

      let metaVal: any = null;
      let cardCount = 0;
      let imageCount = 0;

      metaReq.onsuccess = () => {
        metaVal = metaReq.result || null;
      };
      cardsCountReq.onsuccess = () => {
        cardCount = cardsCountReq.result || 0;
      };
      imgsCountReq.onsuccess = () => {
        imageCount = imgsCountReq.result || 0;
      };
      tx.oncomplete = () => {
        resolve({
          scope: metaVal?.scope || null,
          version: metaVal?.version || null,
          scryfallUpdatedAt: metaVal?.scryfallUpdatedAt || null,
          complete: Boolean(metaVal?.complete),
          updatedAt: metaVal?.updatedAt || null,
          cardCount,
          imageCount,
        });
      };
      tx.onerror = () => resolve({ scope: null, updatedAt: null, cardCount: 0, imageCount: 0 });
    });
  } catch {
    return { scope: null, updatedAt: null, cardCount: 0, imageCount: 0 };
  }
}

export async function getOfflineCardByName(name: string): Promise<Card | null> {
  const nk = normalizeCardImageKey(name);
  if (!nk) return null;
  try {
    const db = await openOfflineDb();
    return await new Promise((resolve) => {
      const tx = db.transaction(STORE_CARDS, 'readonly');
      const req = tx.objectStore(STORE_CARDS).get(nk);
      req.onsuccess = () => resolve(req.result && !isNonGameCardObject(req.result) ? req.result : null);
      req.onerror = () => resolve(null);
    });
  } catch {
    return null;
  }
}

export async function getOfflineCardByArenaId(arenaId: number): Promise<Card | null> {
  if (!arenaId) return null;
  try {
    const db = await openOfflineDb();
    return await new Promise((resolve) => {
      const tx = db.transaction(STORE_CARDS, 'readonly');
      const idx = tx.objectStore(STORE_CARDS).index('by_arena_id');
      const req = idx.get(arenaId);
      req.onsuccess = () => resolve(req.result || null);
      req.onerror = () => resolve(null);
    });
  } catch {
    return null;
  }
}

export async function searchOfflineCards(options: {
  query?: string;
  colors?: string[];
  typeFilter?: string;
  format?: string;
  rarity?: string;
  limit?: number;
}): Promise<Card[]> {
  try {
    const db = await openOfflineDb();
    const q = (options.query || '').trim().toLowerCase();
    const typeF = (options.typeFilter || '').trim().toLowerCase();
    const fmt = (options.format || '').trim().toLowerCase();
    const rarity = (options.rarity || '').trim().toLowerCase();
    const colors = (options.colors || []).map((c) => c.toUpperCase());
    const limit = options.limit ?? 80;

    return await new Promise((resolve) => {
      const results: Card[] = [];
      const tx = db.transaction(STORE_CARDS, 'readonly');
      const req = tx.objectStore(STORE_CARDS).openCursor();

      req.onsuccess = () => {
        const cursor = req.result;
        if (!cursor || results.length >= limit) {
          resolve(results);
          return;
        }
        const card = cursor.value as Card;
        let match = true;

        if (q) {
          const hay = `${card.name} ${card.type_line || ''} ${card.oracle_text || ''}`.toLowerCase();
          if (!hay.includes(q)) match = false;
        }
        if (match && typeF && !(card.type_line || '').toLowerCase().includes(typeF)) {
          match = false;
        }
        if (match && rarity && (card.rarity || '').toLowerCase() !== rarity) {
          match = false;
        }
        if (match && fmt && fmt !== 'all') {
          const legKey = fmt === 'brawl' ? 'brawl' : fmt === 'standard_brawl' ? 'standardbrawl' : fmt;
          const st = card.legalities?.[legKey];
          if (st !== 'legal' && st !== 'restricted') match = false;
        }
        if (match && colors.length > 0) {
          if (colors.includes('C')) {
            if ((card.color_identity || []).length > 0) match = false;
          } else {
            const ci = (card.color_identity || []).map((c) => c.toUpperCase());
            if (!colors.every((c) => ci.includes(c))) match = false;
          }
        }

        if (match) results.push(card);
        cursor.continue();
      };
      req.onerror = () => resolve(results);
    });
  } catch {
    return [];
  }
}

async function fetchScryfallOracleBulkEntry(signal?: AbortSignal): Promise<{
  downloadUri: string;
  scryfallUpdatedAt: string;
}> {
  const bulkMetaRes = await scryfallFetch('https://api.scryfall.com/bulk-data', {
    headers: { Accept: 'application/json' },
    signal,
  });
  if (!bulkMetaRes.ok) {
    throw new Error(`Falha ao consultar Bulk Data do Scryfall (${bulkMetaRes.status})`);
  }
  const bulkList = await bulkMetaRes.json();
  const oracleEntry = Array.isArray(bulkList?.data)
    ? bulkList.data.find((d: any) => d?.type === 'oracle_cards')
    : bulkList;
  const downloadUri: string | undefined = oracleEntry?.download_uri || oracleEntry?.jsonl_download_uri;
  if (!downloadUri) {
    throw new Error('URL do Bulk Data não encontrada.');
  }
  return {
    downloadUri,
    scryfallUpdatedAt: String(oracleEntry?.updated_at || ''),
  };
}

export async function checkOfflineUpdateAvailable(): Promise<{
  hasUpdate: boolean;
  remoteUpdatedAt: string | null;
}> {
  try {
    const status = await getOfflineStatus();
    if (!status.scope || !status.scryfallUpdatedAt) {
      return { hasUpdate: false, remoteUpdatedAt: null };
    }
    const { scryfallUpdatedAt } = await fetchScryfallOracleBulkEntry();
    return {
      hasUpdate: Boolean(scryfallUpdatedAt && scryfallUpdatedAt !== status.scryfallUpdatedAt),
      remoteUpdatedAt: scryfallUpdatedAt || null,
    };
  } catch {
    return { hasUpdate: false, remoteUpdatedAt: null };
  }
}

async function getAllOfflineCardsFromDb(): Promise<(Card & { nameKey: string })[]> {
  try {
    const db = await openOfflineDb();
    return await new Promise((resolve) => {
      const tx = db.transaction(STORE_CARDS, 'readonly');
      const req = tx.objectStore(STORE_CARDS).getAll();
      req.onsuccess = () => resolve((req.result || []) as (Card & { nameKey: string })[]);
      req.onerror = () => resolve([]);
    });
  } catch {
    return [];
  }
}

async function getAllOfflineImageKeys(): Promise<Set<string>> {
  try {
    const db = await openOfflineDb();
    return await new Promise((resolve) => {
      const tx = db.transaction(STORE_IMAGES, 'readonly');
      const req = tx.objectStore(STORE_IMAGES).getAllKeys();
      req.onsuccess = () => resolve(new Set((req.result || []).map(String)));
      req.onerror = () => resolve(new Set());
    });
  } catch {
    return new Set();
  }
}

async function syncScryfallBulkCatalogInternal(
  scope: OfflineCatalogScope,
  onProgress?: (p: OfflineProgress) => void,
  signal?: AbortSignal
): Promise<{ status: OfflineStatus; cards: (Card & { nameKey: string })[]; scryfallUpdatedAt: string; wasCached: boolean }> {
  onProgress?.({
    phase: 'downloading',
    message: 'Verificando versão do catálogo no Scryfall...',
    current: 0,
    total: 100,
  });

  const [{ downloadUri, scryfallUpdatedAt }, currentStatus] = await Promise.all([
    fetchScryfallOracleBulkEntry(signal),
    getOfflineStatus(),
  ]);

  const scopeMatchesOrCovered =
    currentStatus.cardCount > 0 &&
    currentStatus.scryfallUpdatedAt === scryfallUpdatedAt &&
    (currentStatus.scope === scope || currentStatus.scope === 'global');

  if (scopeMatchesOrCovered) {
    const existingCards = await getAllOfflineCardsFromDb();
    if (existingCards.length > 0) {
      const cardsForScope =
        scope === 'arena' && currentStatus.scope === 'global'
          ? existingCards.filter((c) => typeof c.arena_id === 'number')
          : existingCards;
      onProgress?.({
        phase: 'done',
        message: `Catálogo já está na versão mais recente (${cardsForScope.length.toLocaleString(APP_LOCALE)} cartas).`,
        current: 100,
        total: 100,
      });
      return {
        status: currentStatus,
        cards: cardsForScope,
        scryfallUpdatedAt,
        wasCached: true,
      };
    }
  }

  onProgress?.({
    phase: 'downloading',
    message:
      scope === 'arena'
        ? 'Baixando base Scryfall para filtrar cartas do MTG Arena...'
        : 'Baixando base global completa do Scryfall...',
    current: 15,
    total: 100,
  });

  const dataRes = await scryfallFetch(downloadUri, { signal });
  if (!dataRes.ok) {
    throw new Error(`Falha ao baixar catálogo (${dataRes.status})`);
  }

  onProgress?.({
    phase: 'parsing',
    message: 'Descompactando e processando cartas...',
    current: 50,
    total: 100,
  });

  const rawBytes = new Uint8Array(await dataRes.arrayBuffer());
  const isGzip = rawBytes.length >= 2 && rawBytes[0] === 0x1f && rawBytes[1] === 0x8b;
  let textPayload: string;
  if (isGzip) {
    if (typeof DecompressionStream === 'undefined') {
      throw new Error('Descompressão gzip não suportada neste WebView.');
    }
    const decompressedStream = new Blob([rawBytes]).stream().pipeThrough(new DecompressionStream('gzip'));
    textPayload = await new Response(decompressedStream).text();
  } else {
    textPayload = new TextDecoder().decode(rawBytes);
  }

  const trimmed = textPayload.trimStart();
  let rawCards: any[];
  if (trimmed.startsWith('[')) {
    rawCards = JSON.parse(trimmed) as any[];
  } else {
    rawCards = [];
    const lines = textPayload.split('\n');
    for (const line of lines) {
      const l = line.trim();
      if (!l) continue;
      try {
        rawCards.push(JSON.parse(l));
      } catch {
        // skip malformed line
      }
    }
  }
  const filtered =
    scope === 'arena'
      ? rawCards.filter(
          (c) =>
            (Array.isArray(c.games) && c.games.includes('arena')) ||
            typeof c.arena_id === 'number'
        )
      : rawCards;

  const compacted: (Card & { nameKey: string })[] = [];
  for (const raw of filtered) {
    if (signal?.aborted) throw new DOMException('Cancelado', 'AbortError');
    const c = compactCardForOffline(raw);
    if (c) compacted.push(c);
  }

  const db = await openOfflineDb();
  // Upsert cards incrementally without destructive clear() so interrupted downloads never wipe the existing DB
  const chunkSize = 500;
  for (let i = 0; i < compacted.length; i += chunkSize) {
    if (signal?.aborted) throw new DOMException('Cancelado', 'AbortError');
    const slice = compacted.slice(i, i + chunkSize);
    await new Promise<void>((resolve, reject) => {
      const tx = db.transaction(STORE_CARDS, 'readwrite');
      const store = tx.objectStore(STORE_CARDS);
      for (const card of slice) store.put(card);
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error);
    });
    const pct = 55 + Math.round(((i + slice.length) / Math.max(1, compacted.length)) * 45);
    onProgress?.({
      phase: 'saving',
      message: `Salvando ${Math.min(i + slice.length, compacted.length).toLocaleString(APP_LOCALE)} de ${compacted.length.toLocaleString(APP_LOCALE)} cartas offline...`,
      current: pct,
      total: 100,
    });
  }

  const effectiveScope: OfflineCatalogScope =
    currentStatus.scope === 'global' ? 'global' : scope;

  await new Promise<void>((resolve) => {
    const tx = db.transaction(STORE_META, 'readwrite');
    tx.objectStore(STORE_META).put({
      id: 'status',
      scope: effectiveScope,
      version: currentStatus.version || null,
      scryfallUpdatedAt,
      complete: false,
      updatedAt: Date.now(),
    });
    tx.oncomplete = () => resolve();
    tx.onerror = () => resolve();
  });

  const finalStatus = await getOfflineStatus();
  onProgress?.({
    phase: 'done',
    message: `Catálogo offline salvo (${finalStatus.cardCount.toLocaleString(APP_LOCALE)} cartas).`,
    current: 100,
    total: 100,
  });
  return { status: finalStatus, cards: compacted, scryfallUpdatedAt, wasCached: false };
}

export async function downloadScryfallBulkCatalog(
  scope: OfflineCatalogScope,
  onProgress?: (p: OfflineProgress) => void,
  signal?: AbortSignal
): Promise<OfflineStatus> {
  const { status } = await syncScryfallBulkCatalogInternal(scope, onProgress, signal);
  return status;
}

/** A imagem já existe para essa qualidade? Para "leve", uma HD salva também serve (o visualizador usa as duas). */
function hasOfflineImageFor(keys: Set<string>, nameKey: string, version: 'small' | 'normal'): boolean {
  if (keys.has(`${nameKey}|${version}`)) return true;
  return version === 'small' && keys.has(`${nameKey}|normal`);
}

/**
 * Quantas imagens do catálogo instalado ainda faltam (mesma regra do download incremental).
 * Sem qualidade escolhida, conta qualquer imagem salva (leve ou HD).
 */
export async function getOfflinePendingImages(
  version: 'small' | 'normal' | null
): Promise<{ total: number; missing: number }> {
  const [cards, keys] = await Promise.all([getAllOfflineCardsFromDb(), getAllOfflineImageKeys()]);
  let total = 0;
  let missing = 0;
  const v = version || 'small';
  for (const card of cards) {
    const hasUrl =
      card.image_uris?.[v] ||
      card.image_uris?.normal ||
      card.card_faces?.[0]?.image_uris?.[v] ||
      card.card_faces?.[0]?.image_uris?.normal;
    if (!hasUrl) continue;
    total++;
    if (!hasOfflineImageFor(keys, card.nameKey, v)) missing++;
  }
  return { total, missing };
}

/**
 * Download em massa das imagens do CDN (*.scryfall.io, sem limite de requisições):
 * 12 downloads simultâneos sem pausa, gravação no IndexedDB em lotes de 25 e sem criar
 * blob URL por imagem (37 mil URLs na memória derrubariam o WebView). Medido no celular:
 * ~3x mais rápido que os lotes de 6 com pausa e uma transação por imagem.
 */
async function downloadImagesBulk(
  queue: { key: string; url: string }[],
  onDone: (done: number) => void,
  signal?: AbortSignal
): Promise<void> {
  const db = await openOfflineDb();
  const webFetch: typeof fetch = (globalThis as any).CapacitorWebFetch || fetch;
  let next = 0;
  let done = 0;
  let pending: StoredImageRecord[] = [];

  const flush = async () => {
    if (pending.length === 0) return;
    const batch = pending;
    pending = [];
    await new Promise<void>((resolve) => {
      const tx = db.transaction(STORE_IMAGES, 'readwrite');
      const st = tx.objectStore(STORE_IMAGES);
      for (const rec of batch) {
        st.put(rec);
        knownImageKeys?.add(rec.key);
      }
      tx.oncomplete = () => resolve();
      tx.onerror = () => resolve();
      tx.onabort = () => resolve();
    });
  };

  let lastReport = 0;
  const worker = async () => {
    while (next < queue.length) {
      if (signal?.aborted) return;
      const item = queue[next++];
      try {
        const res = await webFetch(item.url, { signal });
        if (res.ok) {
          const blob = await res.blob();
          if (blob.size >= 200) {
            pending.push({ key: item.key, blob, updatedAt: Date.now(), v: IMAGE_RECORD_VERSION });
            if (pending.length >= 25) await flush();
          }
        }
      } catch {
        if (signal?.aborted) return;
      }
      done++;
      if (Date.now() - lastReport > 400) {
        lastReport = Date.now();
        onDone(done);
      }
    }
  };

  try {
    await Promise.all(Array.from({ length: 12 }, worker));
  } finally {
    await flush(); // o que já chegou fica salvo mesmo se pausar
  }
  onDone(done);
  if (signal?.aborted) throw new DOMException('Cancelado', 'AbortError');
}

export async function downloadFullOfflinePackage(
  scope: OfflineCatalogScope,
  version: 'small' | 'normal',
  onProgress?: (p: OfflineProgress) => void,
  signal?: AbortSignal
): Promise<OfflineStatus & { alreadyUpToDate?: boolean; newImagesDownloaded?: number }> {
  const { cards, scryfallUpdatedAt, wasCached } = await syncScryfallBulkCatalogInternal(
    scope,
    (p) => {
      onProgress?.({
        ...p,
        current: Math.round((p.current / Math.max(1, p.total)) * 30),
        total: 100,
      });
    },
    signal
  );

  const label = `${scope === 'arena' ? 'Cartas do Arena' : 'Todas as cartas'} (${version === 'small' ? 'leve' : 'HD'})`;

  // Registra o modo já agora (incompleto): se o download for cancelado, a tela mostra o que falta.
  {
    const metaDb = await openOfflineDb();
    await new Promise<void>((resolve) => {
      const tx = metaDb.transaction(STORE_META, 'readwrite');
      tx.objectStore(STORE_META).put({ id: 'status', scope, version, scryfallUpdatedAt, complete: false, updatedAt: Date.now() });
      tx.oncomplete = () => resolve();
      tx.onerror = () => resolve();
    });
  }

  // Pre-filter in 1 fast IndexedDB key scan (<50ms) so we ONLY download missing/new images!
  const existingImageKeys = await getAllOfflineImageKeys();
  const missingQueue: { key: string; url: string }[] = [];

  for (const card of cards) {
    const key = `${card.nameKey}|${version}`;
    if (hasOfflineImageFor(existingImageKeys, card.nameKey, version) || blobUrlMemoryCache.has(key)) continue;
    const url =
      card.image_uris?.[version] ||
      card.image_uris?.normal ||
      card.card_faces?.[0]?.image_uris?.[version] ||
      card.card_faces?.[0]?.image_uris?.normal;
    if (url) {
      missingQueue.push({ key, url });
    }
  }

  if (missingQueue.length === 0) {
    const db = await openOfflineDb();
    await new Promise<void>((resolve) => {
      const tx = db.transaction(STORE_META, 'readwrite');
      tx.objectStore(STORE_META).put({
        id: 'status',
        scope,
        version,
        scryfallUpdatedAt,
        complete: true,
        updatedAt: Date.now(),
      });
      tx.oncomplete = () => resolve();
      tx.onerror = () => resolve();
    });
    const finalStatus = await getOfflineStatus();
    onProgress?.({
      phase: 'done',
      message: `${label} já está 100% instalada e atualizada!`,
      current: 100,
      total: 100,
    });
    return {
      ...finalStatus,
      alreadyUpToDate: wasCached,
      newImagesDownloaded: 0,
    };
  }

  const totalMissing = missingQueue.length;
  let done = 0;

  onProgress?.({
    phase: 'downloading',
    message: `${label}: baixando ${totalMissing.toLocaleString(APP_LOCALE)} imagens novas/faltantes...`,
    current: 30,
    total: 100,
  });

  const startedAt = Date.now();
  await downloadImagesBulk(
    missingQueue,
    (n) => {
      done = n;
      const pct = 30 + Math.round((done / Math.max(1, totalMissing)) * 70);
      const rate = done / Math.max(1, (Date.now() - startedAt) / 1000);
      const leftMin = rate > 0 ? Math.ceil((totalMissing - done) / rate / 60) : 0;
      onProgress?.({
        phase: 'downloading',
        message: `${label}: ${done.toLocaleString(APP_LOCALE)} / ${totalMissing.toLocaleString(APP_LOCALE)} imagens${
          done > 30 ? ` · ~${leftMin} min` : ''
        }`,
        current: pct,
        total: 100,
      });
    },
    signal
  );

  const db = await openOfflineDb();
  await new Promise<void>((resolve) => {
    const tx = db.transaction(STORE_META, 'readwrite');
    tx.objectStore(STORE_META).put({
      id: 'status',
      scope,
      version,
      scryfallUpdatedAt,
      complete: true,
      updatedAt: Date.now(),
    });
    tx.oncomplete = () => resolve();
    tx.onerror = () => resolve();
  });

  const finalStatus = await getOfflineStatus();
  onProgress?.({
    phase: 'done',
    message: `${label} pronta (${finalStatus.cardCount.toLocaleString(APP_LOCALE)} cartas • ${finalStatus.imageCount.toLocaleString(APP_LOCALE)} imgs).`,
    current: 100,
    total: 100,
  });
  return {
    ...finalStatus,
    alreadyUpToDate: false,
    newImagesDownloaded: totalMissing,
  };
}

export function getOfflineImageSyncUrl(key: string): string | undefined {
  return blobUrlMemoryCache.get(key);
}

export async function getOfflineImageUrl(keys: string[]): Promise<string | null> {
  for (const k of keys) {
    const mem = blobUrlMemoryCache.get(k);
    if (mem) return mem;
  }
  if (!keys.length) return null;
  try {
    const db = await openOfflineDb();
    const known = await getKnownImageKeys(db);
    const candidates = keys.filter((k) => known.has(k));
    if (!candidates.length) return null;

    const records = await new Promise<(StoredImageRecord | undefined)[]>((resolve) => {
      const tx = db.transaction(STORE_IMAGES, 'readonly');
      const st = tx.objectStore(STORE_IMAGES);
      const out: (StoredImageRecord | undefined)[] = new Array(candidates.length);
      let done = 0;
      candidates.forEach((k, idx) => {
        const req = st.get(k);
        req.onsuccess = () => {
          out[idx] = req.result as StoredImageRecord | undefined;
          if (++done === candidates.length) resolve(out);
        };
        req.onerror = () => {
          if (++done === candidates.length) resolve(out);
        };
      });
    });

    for (let i = 0; i < candidates.length; i++) {
      const rec = records[i];
      if (rec?.blob && (isFreshImage(rec) || isDeviceOffline())) {
        const objUrl = URL.createObjectURL(rec.blob);
        blobUrlMemoryCache.set(candidates[i], objUrl);
        return objUrl;
      }
    }
    return null;
  } catch {
    return null;
  }
}

export async function cacheImageUrlOffline(key: string, imageUrl: string): Promise<boolean> {
  if (!key || !imageUrl || imageUrl.startsWith('blob:') || imageUrl.startsWith('data:')) {
    return false;
  }
  if (blobUrlMemoryCache.has(key) || inFlightImageCache.has(key)) return true;
  inFlightImageCache.add(key);
  try {
    const db = await openOfflineDb();
    const exists = await new Promise<boolean>((resolve) => {
      const tx = db.transaction(STORE_IMAGES, 'readonly');
      const req = tx.objectStore(STORE_IMAGES).get(key);
      req.onsuccess = () => resolve(isFreshImage(req.result as StoredImageRecord | undefined));
      req.onerror = () => resolve(false);
    });
    if (exists) return true;

    // URLs da API (?format=image) viram URLs do CDN antes do download, em lote.
    const finalUrl = isScryfallApiImageUrl(imageUrl) ? await resolveCdnImageUrl(imageUrl) : imageUrl;
    if (!finalUrl) return false;
    const res = await scryfallFetch(finalUrl);
    if (!res.ok) return false;
    const blob = await res.blob();
    if (!blob || blob.size < 200) return false;

    await new Promise<void>((resolve) => {
      const tx = db.transaction(STORE_IMAGES, 'readwrite');
      tx.objectStore(STORE_IMAGES).put({ key, blob, updatedAt: Date.now(), v: IMAGE_RECORD_VERSION } satisfies StoredImageRecord);
      tx.oncomplete = () => resolve();
      tx.onerror = () => resolve();
    });

    knownImageKeys?.add(key);
    blobUrlMemoryCache.set(key, URL.createObjectURL(blob));
    return true;
  } catch {
    return false;
  } finally {
    inFlightImageCache.delete(key);
  }
}

export async function downloadCollectionImagesOffline(
  collection: PlayerCollection | null,
  decks: Deck[],
  version: 'small' | 'normal',
  onProgress?: (p: OfflineProgress) => void,
  signal?: AbortSignal
): Promise<OfflineStatus> {
  const targets = new Map<string, { key: string; url: string }>();

  const addTarget = (name: string, grpId?: string | number, card?: Card) => {
    const nk = normalizeCardImageKey(name);
    if (!nk) return;
    const key = grpId ? `arena:${grpId}|${version}` : `${nk}|${version}`;
    if (targets.has(key)) return;

    const cachedUrl = getCachedCardImage(name, grpId, version, Boolean(grpId));
    const directUrl =
      cachedUrl ||
      card?.image_uris?.[version] ||
      card?.card_faces?.[0]?.image_uris?.[version] ||
      (grpId
        ? `https://api.scryfall.com/cards/arena/${grpId}?format=image&version=${version}`
        : `https://api.scryfall.com/cards/named?exact=${encodeURIComponent(name.split(' // ')[0])}&format=image&version=${version}`);
    targets.set(key, { key, url: directUrl });
  };

  if (collection) {
    if (collection.cardNames) {
      for (const name of Object.keys(collection.cardNames)) {
        addTarget(name);
      }
    }
    if (collection.cards) {
      for (const grpId of Object.keys(collection.cards)) {
        const grpNum = Number(grpId);
        if (grpNum > 0) addTarget(`card-${grpNum}`, grpNum);
      }
    }
  }

  for (const d of decks) {
    for (const item of d.cards) {
      addTarget(item.card.name, item.card.arena_id, item.card);
    }
  }

  const queue = Array.from(targets.values());
  const total = queue.length;
  let done = 0;

  onProgress?.({
    phase: 'downloading',
    message: `Preparando download de ${total.toLocaleString(APP_LOCALE)} imagens (${version})...`,
    current: 0,
    total: Math.max(1, total),
  });

  const concurrency = 4;
  for (let i = 0; i < queue.length; i += concurrency) {
    if (signal?.aborted) throw new DOMException('Cancelado', 'AbortError');
    const batch = queue.slice(i, i + concurrency);
    await Promise.all(batch.map((t) => cacheImageUrlOffline(t.key, t.url)));
    done += batch.length;
    onProgress?.({
      phase: 'downloading',
      message: `Baixando imagens offline: ${done.toLocaleString(APP_LOCALE)} / ${total.toLocaleString(APP_LOCALE)}`,
      current: done,
      total: Math.max(1, total),
    });
    await new Promise((r) => setTimeout(r, 120));
  }

  const status = await getOfflineStatus();
  onProgress?.({
    phase: 'done',
    message: `Imagens offline concluídas (${status.imageCount.toLocaleString(APP_LOCALE)} salvas).`,
    current: Math.max(1, total),
    total: Math.max(1, total),
  });
  return status;
}

export async function getOfflineApiCache<T = any>(key: string): Promise<T | null> {
  if (!key) return null;
  try {
    const db = await openOfflineDb();
    return await new Promise((resolve) => {
      const tx = db.transaction(STORE_API_CACHE, 'readonly');
      const req = tx.objectStore(STORE_API_CACHE).get(key);
      req.onsuccess = () => resolve((req.result?.data as T) ?? null);
      req.onerror = () => resolve(null);
    });
  } catch {
    return null;
  }
}

export async function setOfflineApiCache(key: string, data: unknown): Promise<void> {
  if (!key || data === undefined || data === null) return;
  try {
    const db = await openOfflineDb();
    await new Promise<void>((resolve) => {
      const tx = db.transaction(STORE_API_CACHE, 'readwrite');
      tx.objectStore(STORE_API_CACHE).put({ key, data, updatedAt: Date.now() });
      tx.oncomplete = () => resolve();
      tx.onerror = () => resolve();
    });
  } catch {
    // ignore
  }
}

export async function getOfflineCardsBatch(names: string[]): Promise<Map<string, Card>> {
  const out = new Map<string, Card>();
  if (names.length === 0) return out;
  try {
    const db = await openOfflineDb();
    await new Promise<void>((resolve) => {
      const tx = db.transaction(STORE_CARDS, 'readonly');
      const store = tx.objectStore(STORE_CARDS);
      for (const raw of names) {
        const front = (raw || '').split(' // ')[0].trim();
        const nk = normalizeCardImageKey(front);
        if (!nk) continue;
        const req = store.get(nk);
        req.onsuccess = () => {
          if (req.result && !isNonGameCardObject(req.result)) {
            out.set(nk, req.result as Card);
          }
        };
      }
      tx.oncomplete = () => resolve();
      tx.onerror = () => resolve();
    });
  } catch {
    // ignore
  }
  return out;
}

export async function getOfflineCardsByArenaIds(arenaIds: number[]): Promise<Map<number, Card>> {
  const out = new Map<number, Card>();
  if (arenaIds.length === 0) return out;
  try {
    const db = await openOfflineDb();
    await new Promise<void>((resolve) => {
      const tx = db.transaction(STORE_CARDS, 'readonly');
      const idx = tx.objectStore(STORE_CARDS).index('by_arena_id');
      for (const id of arenaIds) {
        if (!id) continue;
        const req = idx.get(id);
        req.onsuccess = () => {
          if (req.result) out.set(id, req.result as Card);
        };
      }
      tx.oncomplete = () => resolve();
      tx.onerror = () => resolve();
    });
  } catch {
    // ignore
  }
  return out;
}

export async function getOfflineCardsMatchingFilter(
  predicate: (card: Card & { keywords?: string[]; games?: string[] }) => boolean,
  limit = 120
): Promise<Card[]> {
  try {
    const db = await openOfflineDb();
    return await new Promise((resolve) => {
      const results: Card[] = [];
      const tx = db.transaction(STORE_CARDS, 'readonly');
      const req = tx.objectStore(STORE_CARDS).openCursor();
      req.onsuccess = () => {
        const cursor = req.result;
        if (!cursor || results.length >= limit) {
          resolve(results);
          return;
        }
        const card = cursor.value as Card & { keywords?: string[]; games?: string[] };
        if (!isNonGameCardObject(card) && predicate(card)) results.push(card);
        cursor.continue();
      };
      req.onerror = () => resolve(results);
    });
  } catch {
    return [];
  }
}

export async function clearOfflineData(): Promise<void> {
  for (const url of blobUrlMemoryCache.values()) {
    try {
      URL.revokeObjectURL(url);
    } catch {
      // ignore
    }
  }
  blobUrlMemoryCache.clear();
  knownImageKeys = null;
  try {
    const db = await openOfflineDb();
    await new Promise<void>((resolve) => {
      const tx = db.transaction([STORE_CARDS, STORE_IMAGES, STORE_META, STORE_API_CACHE], 'readwrite');
      tx.objectStore(STORE_CARDS).clear();
      tx.objectStore(STORE_IMAGES).clear();
      tx.objectStore(STORE_META).clear();
      tx.objectStore(STORE_API_CACHE).clear();
      tx.oncomplete = () => resolve();
      tx.onerror = () => resolve();
    });
  } catch {
    // ignore
  }
}
