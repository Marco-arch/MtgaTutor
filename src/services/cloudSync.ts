import type { Deck, MatchHistoryStoreData, PlayerCollection } from '../types';
import { getSavedPcSyncAddress, savePlayerCollection, syncFromPcServer } from './collectionStorage';
import { saveAllDecks } from './deckStorage';
import { loadMatchHistoryStore, mergeIncomingMatchHistory } from './matchHistoryStorage';

export interface CloudSyncConfig {
  token: string;
  gistId?: string;
  autoSync: boolean;
  lastSyncedAt?: number;
}

interface CloudSyncPayload {
  version: 1;
  updatedAt: number;
  collection: PlayerCollection | null;
  decks: Deck[];
  matchHistory?: MatchHistoryStoreData;
}

const CLOUD_CFG_KEY = 'mtgatutor_cloud_sync_v1';
const GIST_FILENAME = 'mtgatutor-sync.json';

export function getCloudSyncConfig(): CloudSyncConfig {
  try {
    const raw = localStorage.getItem(CLOUD_CFG_KEY);
    if (!raw) return { token: '', autoSync: true };
    const parsed = JSON.parse(raw);
    return {
      token: String(parsed.token || '').trim(),
      gistId: parsed.gistId ? String(parsed.gistId).trim() : undefined,
      autoSync: parsed.autoSync !== false,
      lastSyncedAt: typeof parsed.lastSyncedAt === 'number' ? parsed.lastSyncedAt : undefined,
    };
  } catch {
    return { token: '', autoSync: true };
  }
}

export function saveCloudSyncConfig(cfg: CloudSyncConfig): void {
  localStorage.setItem(
    CLOUD_CFG_KEY,
    JSON.stringify({
      token: cfg.token.trim(),
      gistId: cfg.gistId?.trim() || undefined,
      autoSync: cfg.autoSync,
      lastSyncedAt: cfg.lastSyncedAt,
    })
  );
}

export function clearCloudSyncConfig(): void {
  localStorage.removeItem(CLOUD_CFG_KEY);
}

export function encodePairingCode(cfg: CloudSyncConfig): string {
  if (!cfg.token) return '';
  const data = JSON.stringify({ t: cfg.token.trim(), g: cfg.gistId || '' });
  return `MTGA-SYNC:${btoa(unescape(encodeURIComponent(data)))}`;
}

export function decodePairingCode(code: string): { token: string; gistId?: string } | null {
  const clean = code.trim();
  if (!clean.startsWith('MTGA-SYNC:')) return null;
  try {
    const b64 = clean.slice('MTGA-SYNC:'.length);
    const json = decodeURIComponent(escape(atob(b64)));
    const obj = JSON.parse(json);
    if (!obj?.t) return null;
    return {
      token: String(obj.t).trim(),
      gistId: obj.g ? String(obj.g).trim() : undefined,
    };
  } catch {
    return null;
  }
}

async function githubFetch(url: string, token: string, init: RequestInit = {}): Promise<Response> {
  return fetch(url, {
    ...init,
    headers: {
      Accept: 'application/vnd.github+json',
      Authorization: `Bearer ${token}`,
      'Content-Type': 'application/json',
      ...(init.headers || {}),
    },
  });
}

async function findExistingSyncGistId(token: string): Promise<string | null> {
  const res = await githubFetch('https://api.github.com/gists?per_page=30', token);
  if (!res.ok) {
    throw new Error(`Erro GitHub (${res.status}). Verifique se o token tem permissão "gist".`);
  }
  const list = (await res.json()) as any[];
  const found = list.find((g) => g?.files && Boolean(g.files[GIST_FILENAME]));
  return found?.id || null;
}

function toTimestampMs(v: unknown): number {
  if (typeof v === 'number' && !isNaN(v)) return v;
  if (typeof v === 'string' && v.trim()) {
    const parsed = Date.parse(v);
    if (!isNaN(parsed)) return parsed;
  }
  return 0;
}

export async function pushToCloudGist(
  collection: PlayerCollection | null,
  decks: Deck[]
): Promise<{ gistId: string; updatedAt: number }> {
  const cfg = getCloudSyncConfig();
  if (!cfg.token) {
    throw new Error('Configure um Token do GitHub (permissão "gist") antes de enviar.');
  }

  let gistId = cfg.gistId;
  if (!gistId) {
    gistId = (await findExistingSyncGistId(cfg.token)) || undefined;
  }

  const matchHistory = loadMatchHistoryStore();
  const updatedAt = Math.max(
    toTimestampMs(collection?.lastUpdated),
    ...decks.map((d) => d.updatedAt || 0),
    matchHistory.updatedAt || 0,
    Date.now()
  );

  const payload: CloudSyncPayload = {
    version: 1,
    updatedAt,
    collection,
    decks,
    matchHistory,
  };

  const body = JSON.stringify({
    description: 'MtgaTutor Sync Privado (Coleção e Decks)',
    public: false,
    files: {
      [GIST_FILENAME]: {
        content: JSON.stringify(payload),
      },
    },
  });

  const url = gistId
    ? `https://api.github.com/gists/${gistId}`
    : 'https://api.github.com/gists';
  const method = gistId ? 'PATCH' : 'POST';

  const res = await githubFetch(url, cfg.token, { method, body });
  if (!res.ok) {
    throw new Error(`Falha ao salvar no GitHub Gist (${res.status}).`);
  }
  const result = await res.json();
  const savedId = String(result.id || gistId || '');

  saveCloudSyncConfig({
    ...cfg,
    gistId: savedId,
    lastSyncedAt: Date.now(),
  });

  return { gistId: savedId, updatedAt };
}

export async function pullFromCloudGist(): Promise<CloudSyncPayload | null> {
  const cfg = getCloudSyncConfig();
  if (!cfg.token) {
    throw new Error('Configure um Token do GitHub (permissão "gist") antes de sincronizar.');
  }

  let gistId = cfg.gistId;
  if (!gistId) {
    gistId = (await findExistingSyncGistId(cfg.token)) || undefined;
    if (!gistId) return null;
  }

  const res = await githubFetch(`https://api.github.com/gists/${gistId}`, cfg.token);
  if (!res.ok) {
    throw new Error(`Falha ao ler GitHub Gist (${res.status}).`);
  }
  const gist = await res.json();
  const file = gist?.files?.[GIST_FILENAME];
  if (!file) return null;

  let rawContent = file.content as string | undefined;
  if (file.truncated && file.raw_url) {
    const rawRes = await fetch(file.raw_url);
    if (rawRes.ok) rawContent = await rawRes.text();
  }
  if (!rawContent) return null;

  const payload = JSON.parse(rawContent) as CloudSyncPayload;
  saveCloudSyncConfig({
    ...cfg,
    gistId,
    lastSyncedAt: Date.now(),
  });
  return payload;
}

export async function autoSyncOnStartup(
  currentCollection: PlayerCollection | null,
  currentDecks: Deck[]
): Promise<{
  collection: PlayerCollection | null;
  decks: Deck[];
  syncedFrom: 'pc' | 'cloud' | null;
  pushedToCloud: boolean;
}> {
  let latestCol = currentCollection;
  let latestDecks = currentDecks;
  let syncedFrom: 'pc' | 'cloud' | null = null;
  let pushedToCloud = false;

  // 1) Try silent local Wi-Fi PC Sync if address is saved
  const pcAddr = getSavedPcSyncAddress();
  if (pcAddr) {
    try {
      // Sonda rápida: se o PC não responde em 1,8 s está offline/outra rede. Se responde, espera a
      // coleção completa — o PC leva vários segundos para ler um Player.log grande (40+ MB).
      const base = pcAddr.trim().replace(/^https?:\/\//i, '').replace(/\/+$/, '');
      const healthUrl = `http://${base.includes(':') ? base : `${base}:4747`}/health`;
      const probe = new AbortController();
      const probeTimer = setTimeout(() => probe.abort(), 1800);
      const health = await fetch(healthUrl, { signal: probe.signal }).finally(() => clearTimeout(probeTimer));
      if (!health.ok) throw new Error('pc offline');
      const pcCol = await syncFromPcServer(pcAddr);
      if (pcCol && pcCol.totalUniqueCards > 0) {
        latestCol = pcCol;
        syncedFrom = 'pc';
      }
    } catch {
      // PC offline or on different network — silently continue to Cloud Sync
    }
  }

  // 2) Try Cloud Gist Sync if configured
  const cfg = getCloudSyncConfig();
  if (cfg.token && cfg.autoSync) {
    try {
      const localHistory = loadMatchHistoryStore();
      const localUpdated = Math.max(
        toTimestampMs(latestCol?.lastUpdated),
        ...latestDecks.map((d) => d.updatedAt || 0),
        localHistory.updatedAt || 0
      );
      const remote = await pullFromCloudGist();
      if (remote?.matchHistory) {
        mergeIncomingMatchHistory(remote.matchHistory);
      }
      if (remote && remote.updatedAt > localUpdated + 1000 && syncedFrom !== 'pc') {
        isApplyingRemoteSync = true;
        try {
          if (remote.collection) {
            savePlayerCollection(remote.collection);
            latestCol = remote.collection;
          }
          if (Array.isArray(remote.decks) && remote.decks.length > 0) {
            saveAllDecks(remote.decks);
            latestDecks = remote.decks;
          }
          syncedFrom = 'cloud';
        } finally {
          isApplyingRemoteSync = false;
        }
      } else if ((!remote || localUpdated > remote.updatedAt + 1000) && (latestCol || latestDecks.length > 0)) {
        await pushToCloudGist(latestCol, latestDecks);
        pushedToCloud = true;
      }
    } catch {
      // Offline or transient GitHub error — stay resilient
    }
  }

  return {
    collection: latestCol,
    decks: latestDecks,
    syncedFrom,
    pushedToCloud,
  };
}

let cloudPushTimer: ReturnType<typeof setTimeout> | null = null;
let isApplyingRemoteSync = false;

export function setApplyingRemoteSync(val: boolean): void {
  isApplyingRemoteSync = val;
}

export function scheduleCloudPush(
  getCollection: () => PlayerCollection | null,
  getDecks: () => Deck[]
): void {
  if (isApplyingRemoteSync) return;
  const cfg = getCloudSyncConfig();
  if (!cfg.token || !cfg.autoSync) return;
  if (cloudPushTimer) clearTimeout(cloudPushTimer);
  cloudPushTimer = setTimeout(() => {
    pushToCloudGist(getCollection(), getDecks()).catch(() => {});
  }, 2500);
}
