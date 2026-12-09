import { buildFullBackupPayload, restoreFullBackupFromText } from './fullBackup';
import { applyPcSyncData } from './collectionStorage';

const QUICK_CODE_STORAGE_KEY = 'mtgatutor_quick_pair_code_v1';
const QUICK_AUTO_KEY = 'mtgatutor_quick_pair_auto_v1';
const DEVICE_ID_KEY = 'mtgatutor_device_id_v1';
const LAST_APPLIED_KEY = 'mtgatutor_quick_pair_last_at_v1';
const TOPIC_PREFIX = 'mtgatutor-pair-';

let isApplyingRemote = false;
let autoPushTimer: ReturnType<typeof setTimeout> | null = null;

export function getDeviceId(): string {
  let id = localStorage.getItem(DEVICE_ID_KEY);
  if (!id) {
    id = `dev-${Math.random().toString(36).slice(2, 10)}`;
    localStorage.setItem(DEVICE_ID_KEY, id);
  }
  return id;
}

export function getSavedQuickPairCode(): string {
  return (localStorage.getItem(QUICK_CODE_STORAGE_KEY) || '').trim().toUpperCase();
}

export function saveQuickPairCode(code: string): void {
  const clean = code.trim().toUpperCase().replace(/[^A-Z0-9]/g, '');
  if (clean) {
    localStorage.setItem(QUICK_CODE_STORAGE_KEY, clean);
  } else {
    localStorage.removeItem(QUICK_CODE_STORAGE_KEY);
  }
  window.dispatchEvent(new CustomEvent('mtgatutor_quick_code_changed', { detail: clean }));
}

export function isQuickAutoSyncEnabled(): boolean {
  const raw = localStorage.getItem(QUICK_AUTO_KEY);
  return raw !== 'false';
}

export function setQuickAutoSyncEnabled(enabled: boolean): void {
  localStorage.setItem(QUICK_AUTO_KEY, enabled ? 'true' : 'false');
}

function getLastAppliedAt(): number {
  return Number(localStorage.getItem(LAST_APPLIED_KEY) || '0') || 0;
}

function setLastAppliedAt(ts: number): void {
  localStorage.setItem(LAST_APPLIED_KEY, String(ts));
}

export function generateQuickPairCode(): string {
  const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  let code = '';
  for (let i = 0; i < 6; i++) {
    code += chars[Math.floor(Math.random() * chars.length)];
  }
  saveQuickPairCode(code);
  return code;
}

async function compressJsonPayload(jsonStr: string): Promise<{ body: BodyInit; isGzip: boolean }> {
  if (typeof CompressionStream === 'function') {
    try {
      const stream = new Blob([jsonStr], { type: 'application/json' })
        .stream()
        .pipeThrough(new CompressionStream('gzip'));
      const buf = await new Response(stream).arrayBuffer();
      return { body: new Uint8Array(buf), isGzip: true };
    } catch {
      // fall back to plain JSON
    }
  }
  return { body: jsonStr, isGzip: false };
}

async function readPossiblyGzippedText(res: Response): Promise<string> {
  const buf = await res.arrayBuffer();
  const bytes = new Uint8Array(buf);
  const isGzip = bytes.length >= 2 && bytes[0] === 0x1f && bytes[1] === 0x8b;
  if (isGzip && typeof DecompressionStream === 'function') {
    const stream = new Blob([bytes])
      .stream()
      .pipeThrough(new DecompressionStream('gzip'));
    return await new Response(stream).text();
  }
  return new TextDecoder().decode(bytes);
}

/**
 * Pushes full app state (collection, decks, match history, notes, favorites) to the 6-char online topic.
 */
export async function pushToQuickPairCode(code: string): Promise<{ code: string }> {
  const clean = code.trim().toUpperCase().replace(/[^A-Z0-9]/g, '');
  if (clean.length < 4) throw new Error('Informe um código de 6 caracteres.');
  if (clean !== getSavedQuickPairCode()) saveQuickPairCode(clean);

  const rawPayload = buildFullBackupPayload();
  // Trim redundant heavy Scryfall metadata from decks before gzipping for fast sync
  const payload = {
    ...rawPayload,
    decks: rawPayload.decks.map((d) => ({
      ...d,
      cards: d.cards.map((dc) => {
        const { all_parts, related_uris, purchase_uris, prices, ...slimCard } = dc.card as any;
        void all_parts;
        void related_uris;
        void purchase_uris;
        void prices;
        return { ...dc, card: slimCard };
      }),
    })),
  };
  setLastAppliedAt(payload.exportedAt);

  const { body, isGzip } = await compressJsonPayload(JSON.stringify(payload));

  const res = await fetch(`https://ntfy.sh/${TOPIC_PREFIX}${clean}`, {
    method: 'POST',
    headers: {
      Filename: isGzip ? 'mtgatutor-sync.json.gz' : 'mtgatutor-sync.json',
      Title: getDeviceId(),
    },
    body,
  });

  if (!res.ok) {
    if (res.status === 413) {
      throw new Error('Pacote de sincronização excedeu o limite do servidor gratuito. Use Backup (.json) ou Gist.');
    }
    throw new Error(`Falha ao enviar para o código ${clean} (HTTP ${res.status}).`);
  }
  return { code: clean };
}

async function applyAttachmentUrl(
  url: string,
  onlyIfNewer = false
): Promise<{ applied: boolean; decksCount: number; collectionCards: number }> {
  const fileRes = await fetch(url);
  if (!fileRes.ok) {
    throw new Error('Não foi possível baixar o pacote de sincronização.');
  }
  const rawJson = await readPossiblyGzippedText(fileRes);
  const parsedMeta = JSON.parse(rawJson);
  const exportedAt = Number(parsedMeta?.exportedAt || 0);

  if (onlyIfNewer && exportedAt > 0 && exportedAt <= getLastAppliedAt()) {
    return { applied: false, decksCount: 0, collectionCards: 0 };
  }

  isApplyingRemote = true;
  try {
    // Pacote do agente automático do PC: coleção completa lida do MTGA.
    if (parsedMeta?.kind === 'pc-agent' && parsedMeta.pcData) {
      const col = applyPcSyncData(parsedMeta.pcData);
      if (exportedAt > 0) setLastAppliedAt(exportedAt);
      return { applied: true, decksCount: 0, collectionCards: col.totalUniqueCards };
    }
    const res = await restoreFullBackupFromText(rawJson);
    if (exportedAt > 0) setLastAppliedAt(exportedAt);
    return { applied: true, ...res };
  } finally {
    isApplyingRemote = false;
  }
}

/**
 * Pulls the latest snapshot from a 6-char code and restores collection, decks, match history, and notes.
 */
export async function pullFromQuickPairCode(
  code: string,
  onlyIfNewer = false
): Promise<{ applied: boolean; decksCount: number; collectionCards: number }> {
  const clean = code.trim().toUpperCase().replace(/[^A-Z0-9]/g, '');
  if (clean.length < 4) throw new Error('Informe o código de 6 caracteres gerado no PC.');
  if (clean !== getSavedQuickPairCode()) saveQuickPairCode(clean);

  const res = await fetch(`https://ntfy.sh/${TOPIC_PREFIX}${clean}/json?poll=1&since=all`);
  if (!res.ok) {
    throw new Error(`Erro ao consultar o código ${clean} (HTTP ${res.status}).`);
  }

  const ndjson = await res.text();
  const lines = ndjson
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter(Boolean);

  let latestAttachmentUrl: string | null = null;
  let latestSender = '';
  const me = getDeviceId();
  for (let i = lines.length - 1; i >= 0; i--) {
    try {
      const msg = JSON.parse(lines[i]);
      // No modo automático, pula os pacotes deste aparelho (senão um envio nosso esconde o do PC).
      if (onlyIfNewer && String(msg?.title || '') === me) continue;
      if (msg?.attachment?.url) {
        latestAttachmentUrl = msg.attachment.url;
        latestSender = String(msg.title || '');
        break;
      }
    } catch {
      // skip malformed line
    }
  }

  if (!latestAttachmentUrl) {
    if (onlyIfNewer) return { applied: false, decksCount: 0, collectionCards: 0 };
    throw new Error(`Nenhum dado encontrado no código ${clean}. Gere/envie no PC primeiro.`);
  }

  if (onlyIfNewer && latestSender === getDeviceId()) {
    return { applied: false, decksCount: 0, collectionCards: 0 };
  }

  return applyAttachmentUrl(latestAttachmentUrl, onlyIfNewer);
}

/**
 * Schedules an automatic background push 1.5s after local changes (collection, decks, matches).
 */
export function scheduleQuickPairAutoPush(): void {
  // Build de desenvolvimento nunca publica no canal (evita sobrescrever os dados do celular).
  if (import.meta.env.DEV || isApplyingRemote || !isQuickAutoSyncEnabled()) return;
  const code = getSavedQuickPairCode();
  if (code.length < 4) return;
  if (typeof navigator !== 'undefined' && navigator.onLine === false) return;

  if (autoPushTimer) clearTimeout(autoPushTimer);
  autoPushTimer = setTimeout(() => {
    pushToQuickPairCode(code).catch(() => {});
  }, 1500);
}

/**
 * Starts real-time online sync: pulls on startup, listens via SSE for instant remote updates,
 * and auto-pushes whenever local collection/decks/matches change.
 */
export function startLiveQuickPairSync(
  onRemoteApplied: (info: { decksCount: number; collectionCards: number }) => void
): () => void {
  let es: EventSource | null = null;
  let activeCode = '';

  const connect = (code: string) => {
    if (es) {
      es.close();
      es = null;
    }
    activeCode = code;
    if (code.length < 4 || !isQuickAutoSyncEnabled()) return;

    // Initial catch-up pull
    pullFromQuickPairCode(code, true)
      .then((res) => {
        if (res.applied) onRemoteApplied(res);
      })
      .catch(() => {});

    // Real-time SSE stream
    try {
      es = new EventSource(`https://ntfy.sh/${TOPIC_PREFIX}${code}/sse`);
      es.onmessage = (ev) => {
        try {
          const msg = JSON.parse(ev.data);
          if (msg?.event !== 'message' || !msg?.attachment?.url) return;
          if (String(msg.title || '') === getDeviceId()) return;
          applyAttachmentUrl(msg.attachment.url, true)
            .then((res) => {
              if (res.applied) onRemoteApplied(res);
            })
            .catch(() => {});
        } catch {
          // ignore non-JSON keepalive
        }
      };
    } catch {
      // ignore if EventSource unavailable
    }
  };

  const handleLocalChange = () => {
    scheduleQuickPairAutoPush();
  };

  const handleCodeChange = () => {
    const next = getSavedQuickPairCode();
    if (next !== activeCode) connect(next);
  };

  window.addEventListener('mtga_collection_updated', handleLocalChange);
  window.addEventListener('mtga_decks_updated', handleLocalChange);
  window.addEventListener('mtga_matches_updated', handleLocalChange);
  window.addEventListener('mtga_deck_notes_updated', handleLocalChange);
  window.addEventListener('mtgatutor_quick_code_changed', handleCodeChange);

  connect(getSavedQuickPairCode());

  return () => {
    if (es) es.close();
    if (autoPushTimer) clearTimeout(autoPushTimer);
    window.removeEventListener('mtga_collection_updated', handleLocalChange);
    window.removeEventListener('mtga_decks_updated', handleLocalChange);
    window.removeEventListener('mtga_matches_updated', handleLocalChange);
    window.removeEventListener('mtga_deck_notes_updated', handleLocalChange);
    window.removeEventListener('mtgatutor_quick_code_changed', handleCodeChange);
  };
}

/**
 * Botão "Atualizar coleção": pede ao agente do PC (pelo código de pareamento) que leia o MTGA
 * agora e espera a resposta. Lança erro com a mensagem do PC (ex.: MTGA fechado) ou se ele não responder.
 */
export async function requestPcAgentSync(
  code: string,
  timeoutMs = 90000
): Promise<{ collectionCards: number }> {
  const clean = code.trim().toUpperCase().replace(/[^A-Z0-9]/g, '');
  if (clean.length < 4) throw new Error('Sem código de pareamento.');
  const since = Math.floor(Date.now() / 1000) - 1;

  const req = await fetch(`https://ntfy.sh/${TOPIC_PREFIX}${clean}-pc`, {
    method: 'POST',
    headers: { Title: getDeviceId() },
    body: 'sync',
  });
  if (!req.ok) throw new Error(`Não foi possível enviar o pedido ao PC (HTTP ${req.status}).`);

  const deadline = Date.now() + timeoutMs;
  // Confere depois de cada espera, inclusive a última: se o app foi para o fundo (timers pausados),
  // ainda consulta uma vez ao voltar antes de desistir.
  for (;;) {
    await new Promise((r) => setTimeout(r, 3000));
    let text = '';
    try {
      const res = await fetch(`https://ntfy.sh/${TOPIC_PREFIX}${clean}/json?poll=1&since=${since}`);
      if (res.ok) text = await res.text();
    } catch {
      // rede instável: tenta de novo
    }
    for (const line of text.split(/\r?\n/)) {
      if (!line.trim()) continue;
      let msg: any;
      try {
        msg = JSON.parse(line);
      } catch {
        continue;
      }
      if (msg?.event !== 'message' || String(msg.title || '') !== 'pc-agent') continue;
      if (msg.attachment?.url) {
        const res = await applyAttachmentUrl(msg.attachment.url, false);
        return { collectionCards: res.collectionCards };
      }
      const body = String(msg.message || '');
      if (body.startsWith('status:')) throw new Error(body.slice(7));
    }
    if (Date.now() >= deadline) break;
  }
  throw new Error('O PC não respondeu. Ele está ligado e com o sync automático instalado?');
}
