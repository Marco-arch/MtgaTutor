/**
 * Apoio voluntário: links, contagem anônima de uso dos botões e aviso único após uso prolongado.
 *
 * Nada aqui bloqueia o app: o envio de métricas é fire-and-forget, com timeout curto e falha
 * silenciosa, e só acontece se `VITE_SUPPORT_METRICS_URL` estiver definido no build.
 * Nenhum identificador é enviado: o próprio app marca se é a primeira vez que esta instalação
 * gera cada evento (`unique`), e o servidor só soma contadores por dia.
 */

export const SUPPORT_LINKS = {
  patreon: 'https://www.patreon.com/MarcoAlmeidaArch',
  stripe: 'https://buy.stripe.com/dRm9ASfKs52d3Qgfdr0Fi01',
  pixKey: '46da2cde-87ae-4a33-bc58-be969767dfa9',
} as const;

export type SupportEvent = 'support_view' | 'donate_click_patreon' | 'donate_click_stripe' | 'donate_copy_pix';

/** Id deste app no servidor compartilhado de doações (donation-metrics). */
export const SUPPORT_APP_ID = 'mtgatutor';

const SEEN_KEY = 'mtgatutor_support_seen_v1';
const FIRST_USE_KEY = 'mtgatutor_first_use_at';
const NUDGE_DONE_KEY = 'mtgatutor_support_nudge_done';
const NUDGE_AFTER_DAYS = 180;
const SEND_TIMEOUT_MS = 3000;

const METRICS_URL = String(import.meta.env.VITE_SUPPORT_METRICS_URL || '').replace(/\/+$/, '');

function readSeen(): Record<string, true> {
  try {
    const raw = JSON.parse(localStorage.getItem(SEEN_KEY) || '{}');
    return raw && typeof raw === 'object' ? raw : {};
  } catch {
    return {};
  }
}

/** Registra um evento de apoio. Nunca lança erro nem espera a rede. */
export function trackSupportEvent(event: SupportEvent): void {
  let unique = false;
  try {
    const seen = readSeen();
    if (!seen[event]) {
      unique = true;
      seen[event] = true;
      localStorage.setItem(SEEN_KEY, JSON.stringify(seen));
    }
  } catch {
    // storage indisponível: conta só o total
  }
  if (!METRICS_URL || import.meta.env.DEV) return;
  try {
    const send = fetch(`${METRICS_URL}/event`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ app: SUPPORT_APP_ID, event, unique }),
      keepalive: true,
    });
    const timeout = new Promise((resolve) => setTimeout(resolve, SEND_TIMEOUT_MS));
    void Promise.race([send, timeout]).catch(() => {});
  } catch {
    // falha silenciosa
  }
}

/** Grava a data do primeiro uso (uma vez) e diz se o aviso de apoio deve aparecer agora. */
export function shouldShowSupportNudge(now = Date.now()): boolean {
  try {
    if (localStorage.getItem(NUDGE_DONE_KEY)) return false;
    let first = Number(localStorage.getItem(FIRST_USE_KEY));
    if (!Number.isFinite(first) || first <= 0) {
      first = now;
      localStorage.setItem(FIRST_USE_KEY, String(now));
    }
    return now - first >= NUDGE_AFTER_DAYS * 24 * 60 * 60 * 1000;
  } catch {
    return false;
  }
}

/** O aviso aparece uma única vez: marcar assim que for exibido ou dispensado. */
export function markSupportNudgeDone(): void {
  try {
    localStorage.setItem(NUDGE_DONE_KEY, '1');
  } catch {
    // ignora
  }
}

/** Copia texto com fallback para WebViews sem Clipboard API. */
export async function copyText(text: string): Promise<boolean> {
  try {
    await navigator.clipboard.writeText(text);
    return true;
  } catch {
    try {
      const el = document.createElement('textarea');
      el.value = text;
      el.setAttribute('readonly', '');
      el.style.position = 'fixed';
      el.style.opacity = '0';
      document.body.appendChild(el);
      el.select();
      const ok = document.execCommand('copy');
      el.remove();
      return ok;
    } catch {
      return false;
    }
  }
}
