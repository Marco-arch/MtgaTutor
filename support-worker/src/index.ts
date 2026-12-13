/**
 * donation-metrics — one Cloudflare Worker + D1 shared by all apps that offer voluntary support.
 *
 *   POST /event               anonymous interaction counter sent by an app: { app, event, unique } (Layer A)
 *   POST /webhooks/stripe     checkout.session.completed, verified by Stripe-Signature (Layer B)
 *   POST /webhooks/patreon    members:pledge:create / members:create, verified by X-Patreon-Signature (Layer B)
 *   GET  /admin/summary       consolidated numbers per app and overall, Bearer ADMIN_TOKEN (Layer C)
 *   POST /admin/pix           manual Pix reconciliation, Bearer ADMIN_TOKEN
 *
 * Payments are attributed to an app only when Stripe's payment link is mapped in STRIPE_PAYMENT_LINKS;
 * everything else (Patreon, unmapped links, Pix without app) is recorded under the app `shared`.
 * Only aggregated counters are stored: no IPs, names, emails, card data or member ids.
 */
import { createHash, createHmac, timingSafeEqual } from 'node:crypto';

interface D1RunResult {
  meta?: { changes?: number };
}
interface D1PreparedStatement {
  bind(...values: unknown[]): D1PreparedStatement;
  run(): Promise<D1RunResult>;
  all<T = Record<string, unknown>>(): Promise<{ results: T[] }>;
}
export interface D1Database {
  prepare(sql: string): D1PreparedStatement;
  /** Runs the statements in one transaction: any failure rolls back all of them. */
  batch(statements: D1PreparedStatement[]): Promise<unknown[]>;
}

export interface Env {
  DB: D1Database;
  STRIPE_WEBHOOK_SECRET?: string;
  PATREON_WEBHOOK_SECRET?: string;
  ADMIN_TOKEN?: string;
  /** Comma-separated app ids accepted on /event, e.g. "mtgatutor,yomudoom". */
  ALLOWED_APPS?: string;
  /** JSON object mapping Stripe payment link ids to app ids, e.g. {"plink_123":"mtgatutor"}. */
  STRIPE_PAYMENT_LINKS?: string;
  PATREON_CURRENCY?: string;
}

const SHARED = 'shared';
const METHODS = ['patreon', 'stripe', 'pix'] as const;
const EVENT_METHOD: Record<string, string> = {
  support_view: 'none',
  donate_click_patreon: 'patreon',
  donate_click_stripe: 'stripe',
  donate_copy_pix: 'pix',
};
const STRIPE_TOLERANCE_S = 300;
const MAX_EVENT_BODY = 512;
const MAX_WEBHOOK_BODY = 256 * 1024;
const DAY_RE = /^\d{4}-\d{2}-\d{2}$/;
const APP_RE = /^[a-z0-9][a-z0-9-]{0,31}$/;

const CORS = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
  'Access-Control-Allow-Headers': 'Content-Type',
  'Access-Control-Max-Age': '86400',
};

const json = (data: unknown, status = 200, headers: Record<string, string> = {}) =>
  new Response(JSON.stringify(data, null, 2), {
    status,
    headers: { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store', ...headers },
  });

const dayOf = (ms: number) => new Date(ms).toISOString().slice(0, 10);

function allowedApps(env: Env): Set<string> {
  return new Set(
    (env.ALLOWED_APPS || '')
      .split(',')
      .map((s) => s.trim().toLowerCase())
      .filter((s) => APP_RE.test(s) && s !== SHARED)
  );
}

function stripeLinkApp(env: Env, link: string | null | undefined): string {
  if (!link || !env.STRIPE_PAYMENT_LINKS) return SHARED;
  try {
    const map = JSON.parse(env.STRIPE_PAYMENT_LINKS) as Record<string, unknown>;
    const app = typeof map[link] === 'string' ? (map[link] as string).toLowerCase() : '';
    return APP_RE.test(app) ? app : SHARED;
  } catch {
    return SHARED;
  }
}

function safeEqual(a: string, b: string): boolean {
  const ha = createHash('sha256').update(a).digest();
  const hb = createHash('sha256').update(b).digest();
  return timingSafeEqual(ha, hb);
}

async function readBody(req: Request, limit: number): Promise<string | null> {
  const declared = Number(req.headers.get('Content-Length') || 0);
  if (declared > limit) return null;
  const text = await req.text();
  return text.length > limit ? null : text;
}

// ---------------------------------------------------------------- signatures

/** Stripe: `t=<ts>,v1=<hex>[,v1=...]`, HMAC-SHA256 over `${t}.${rawBody}`. */
export function verifyStripeSignature(header: string | null, raw: string, secret: string, nowS = Date.now() / 1000): boolean {
  if (!header || !secret) return false;
  let t = '';
  const sigs: string[] = [];
  for (const part of header.split(',')) {
    const i = part.indexOf('=');
    if (i < 0) continue;
    const k = part.slice(0, i).trim();
    const v = part.slice(i + 1).trim();
    if (k === 't') t = v;
    else if (k === 'v1') sigs.push(v);
  }
  const ts = Number(t);
  if (!t || !Number.isFinite(ts) || !sigs.length) return false;
  if (Math.abs(nowS - ts) > STRIPE_TOLERANCE_S) return false;
  const expected = createHmac('sha256', secret).update(`${t}.${raw}`, 'utf8').digest('hex');
  return sigs.some((s) => safeEqual(s.toLowerCase(), expected));
}

/** Patreon: hex HMAC-MD5 of the raw body with the webhook secret. */
export function verifyPatreonSignature(header: string | null, raw: string, secret: string): boolean {
  if (!header || !secret) return false;
  const expected = createHmac('md5', secret).update(raw, 'utf8').digest('hex');
  return safeEqual(header.trim().toLowerCase(), expected);
}

// ---------------------------------------------------------------- storage

type Payment = { day: string; app: string; method: string; source: string; currency: string; count: number; amountMinor: number };

const paymentStmt = (env: Env, p: Payment) =>
  env.DB.prepare(
    `INSERT INTO support_payments (day, app, method, source, currency, count, amount_minor) VALUES (?, ?, ?, ?, ?, ?, ?)
     ON CONFLICT (day, app, method, source, currency) DO UPDATE SET
       count = count + excluded.count, amount_minor = amount_minor + excluded.amount_minor`
  ).bind(p.day, p.app, p.method, p.source, p.currency, p.count, p.amountMinor);

/**
 * Records a webhook payment exactly once: the idempotency row and the counter go in one
 * transaction, and a repeated id violates the primary key and rolls both back.
 */
async function recordWebhookPayment(env: Env, eventKey: string, p: Payment): Promise<boolean> {
  const seen = await env.DB.prepare('SELECT 1 AS hit FROM processed_events WHERE id = ?').bind(eventKey).all();
  if (seen.results.length) return false;
  try {
    await env.DB.batch([
      env.DB.prepare('INSERT INTO processed_events (id, received_at) VALUES (?, ?)').bind(eventKey, Date.now()),
      paymentStmt(env, p),
    ]);
    return true;
  } catch (err) {
    if (/UNIQUE|PRIMARY KEY|constraint/i.test(String(err))) return false;
    throw err;
  }
}

// ---------------------------------------------------------------- handlers

async function handleEvent(req: Request, env: Env): Promise<Response> {
  const raw = await readBody(req, MAX_EVENT_BODY);
  if (raw === null) return new Response(null, { status: 413, headers: CORS });
  let body: { app?: unknown; event?: unknown; unique?: unknown };
  try {
    body = JSON.parse(raw);
  } catch {
    return new Response(null, { status: 400, headers: CORS });
  }
  const app = typeof body.app === 'string' ? body.app.toLowerCase() : '';
  const event = typeof body.event === 'string' ? body.event : '';
  const method = EVENT_METHOD[event];
  if (!method || !allowedApps(env).has(app)) return new Response(null, { status: 400, headers: CORS });
  await env.DB.prepare(
    `INSERT INTO support_events (day, app, event, method, total, uniques) VALUES (?, ?, ?, ?, 1, ?)
     ON CONFLICT (day, app, event) DO UPDATE SET total = total + 1, uniques = uniques + excluded.uniques`
  )
    .bind(dayOf(Date.now()), app, event, method, body.unique === true ? 1 : 0)
    .run();
  return new Response(null, { status: 204, headers: CORS });
}

async function handleStripe(req: Request, env: Env): Promise<Response> {
  const secret = env.STRIPE_WEBHOOK_SECRET || '';
  if (!secret) return json({ error: 'not configured' }, 503);
  const raw = await readBody(req, MAX_WEBHOOK_BODY);
  if (raw === null) return json({ error: 'too large' }, 413);
  if (!verifyStripeSignature(req.headers.get('Stripe-Signature'), raw, secret)) return json({ error: 'bad signature' }, 400);

  const evt = JSON.parse(raw) as {
    id?: string;
    type?: string;
    created?: number;
    data?: { object?: { payment_status?: string; amount_total?: number; currency?: string; payment_link?: string | null } };
  };
  if (evt.type !== 'checkout.session.completed') return json({ ignored: evt.type ?? null });
  const s = evt.data?.object ?? {};
  if (s.payment_status !== 'paid') return json({ ignored: 'unpaid' });
  if (!evt.id) return json({ error: 'missing event id' }, 400);

  const app = stripeLinkApp(env, s.payment_link);
  const recorded = await recordWebhookPayment(env, `stripe:${evt.id}`, {
    day: dayOf(evt.created ? evt.created * 1000 : Date.now()),
    app,
    method: 'stripe',
    source: 'webhook',
    currency: String(s.currency || 'unk').toUpperCase(),
    count: 1,
    amountMinor: Number.isFinite(s.amount_total) ? Math.max(0, Math.round(s.amount_total as number)) : 0,
  });
  return json(recorded ? { recorded: true, app } : { duplicate: true });
}

async function handlePatreon(req: Request, env: Env): Promise<Response> {
  const secret = env.PATREON_WEBHOOK_SECRET || '';
  if (!secret) return json({ error: 'not configured' }, 503);
  const raw = await readBody(req, MAX_WEBHOOK_BODY);
  if (raw === null) return json({ error: 'too large' }, 413);
  if (!verifyPatreonSignature(req.headers.get('X-Patreon-Signature'), raw, secret)) return json({ error: 'bad signature' }, 400);

  const type = req.headers.get('X-Patreon-Event') || '';
  if (type !== 'members:pledge:create' && type !== 'members:create') return json({ ignored: type || null });
  const body = JSON.parse(raw) as {
    data?: {
      id?: string;
      attributes?: { patron_status?: string | null; currently_entitled_amount_cents?: number; will_pay_amount_cents?: number };
    };
  };
  const attrs = body.data?.attributes ?? {};
  // members:create also fires for free followers: only an active patron is a payment.
  if (type === 'members:create' && attrs.patron_status !== 'active_patron') return json({ ignored: 'not a paying member' });

  // Patreon usually sends both events for one new patron: count once per member per month.
  // The member id is only kept as a keyed hash, unreadable without the webhook secret.
  const now = Date.now();
  const memberKey = createHmac('sha256', secret).update(`${body.data?.id ?? raw}:${dayOf(now).slice(0, 7)}`).digest('hex');
  const cents = attrs.currently_entitled_amount_cents || attrs.will_pay_amount_cents || 0;
  const recorded = await recordWebhookPayment(env, `patreon:${memberKey}`, {
    day: dayOf(now),
    app: SHARED,
    method: 'patreon',
    source: 'webhook',
    currency: (env.PATREON_CURRENCY || 'USD').toUpperCase(),
    count: 1,
    amountMinor: Math.max(0, Math.round(cents)),
  });
  return json(recorded ? { recorded: true } : { duplicate: true });
}

function isAdmin(req: Request, env: Env): boolean {
  const token = env.ADMIN_TOKEN || '';
  const auth = req.headers.get('Authorization') || '';
  return token.length >= 24 && auth.startsWith('Bearer ') && safeEqual(auth.slice(7).trim(), token);
}

async function handlePixManual(req: Request, env: Env): Promise<Response> {
  const raw = await readBody(req, MAX_EVENT_BODY);
  if (raw === null) return json({ error: 'too large' }, 413);
  let body: { day?: unknown; app?: unknown; count?: unknown; amount_minor?: unknown; currency?: unknown };
  try {
    body = JSON.parse(raw);
  } catch {
    return json({ error: 'invalid json' }, 400);
  }
  const day = typeof body.day === 'string' ? body.day : dayOf(Date.now());
  const app = typeof body.app === 'string' ? body.app.toLowerCase() : SHARED;
  const count = Number(body.count ?? 1);
  const amount = Number(body.amount_minor ?? 0);
  const currency = typeof body.currency === 'string' ? body.currency.toUpperCase() : 'BRL';
  const appOk = app === SHARED || allowedApps(env).has(app);
  if (!DAY_RE.test(day) || !appOk || !Number.isInteger(count) || count < 1 || count > 10000 || !Number.isInteger(amount) || amount < 0 || !/^[A-Z]{3}$/.test(currency)) {
    return json({ error: 'expected { day?: YYYY-MM-DD, app?: allowed app | shared, count: int>=1, amount_minor: int>=0, currency?: BRL }' }, 400);
  }
  await paymentStmt(env, { day, app, method: 'pix', source: 'manual', currency, count, amountMinor: amount }).run();
  return json({ recorded: true });
}

type EventRow = { app: string; event: string; method: string; total: number; uniques: number };
type PaymentRow = { app: string; method: string; currency: string; count: number; amount_minor: number };

function buildBlock(events: EventRow[], payments: PaymentRow[]) {
  const view = events.filter((r) => r.event === 'support_view');
  const sum = (rows: { [k: string]: unknown }[], key: string) => rows.reduce((s, r) => s + Number(r[key] ?? 0), 0);
  const methods: Record<string, unknown> = {};
  for (const m of METHODS) {
    const ev = events.filter((r) => r.method === m);
    const pays = payments.filter((p) => p.method === m);
    const uniques = sum(ev, 'uniques');
    const confirmed = sum(pays, 'count');
    const amounts: Record<string, number> = {};
    for (const p of pays) amounts[p.currency] = (amounts[p.currency] || 0) + Number(p.amount_minor);
    methods[m] = {
      interactions: sum(ev, 'total'),
      unique_interactions: uniques,
      confirmed_payments: confirmed,
      amounts_minor: amounts,
      conversion_rate: uniques > 0 ? Math.round((confirmed / uniques) * 10000) / 10000 : null,
    };
  }
  return { support_view: { total: sum(view, 'total'), unique_installs: sum(view, 'uniques') }, methods };
}

async function handleSummary(url: URL, env: Env): Promise<Response> {
  const from = url.searchParams.get('from') || '0000-01-01';
  const to = url.searchParams.get('to') || '9999-12-31';
  if (!DAY_RE.test(from) || !DAY_RE.test(to)) return json({ error: 'from/to must be YYYY-MM-DD' }, 400);

  const events = (
    await env.DB.prepare(
      'SELECT app, event, method, SUM(total) AS total, SUM(uniques) AS uniques FROM support_events WHERE day BETWEEN ? AND ? GROUP BY app, event, method'
    )
      .bind(from, to)
      .all<EventRow>()
  ).results;
  const payments = (
    await env.DB.prepare(
      'SELECT app, method, currency, SUM(count) AS count, SUM(amount_minor) AS amount_minor FROM support_payments WHERE day BETWEEN ? AND ? GROUP BY app, method, currency'
    )
      .bind(from, to)
      .all<PaymentRow>()
  ).results;

  const appIds = new Set([...events.map((e) => e.app), ...payments.map((p) => p.app)]);
  const apps: Record<string, unknown> = {};
  for (const app of [...appIds].sort()) {
    apps[app] = buildBlock(events.filter((e) => e.app === app), payments.filter((p) => p.app === app));
  }

  return json({
    range: { from, to },
    notes: [
      `"${SHARED}" holds payments that cannot be tied to one app: Patreon, Stripe links not mapped in STRIPE_PAYMENT_LINKS, and Pix recorded without an app.`,
      'Static Pix key: no automatic callback. Pix confirmed_payments only counts manual reconciliation (POST /admin/pix).',
    ],
    all: buildBlock(events, payments),
    apps,
  });
}

export default {
  async fetch(req: Request, env: Env): Promise<Response> {
    const url = new URL(req.url);
    const path = url.pathname.replace(/\/+$/, '') || '/';
    try {
      if (path === '/event') {
        if (req.method === 'OPTIONS') return new Response(null, { status: 204, headers: CORS });
        if (req.method === 'POST') return await handleEvent(req, env);
      }
      if (path === '/webhooks/stripe' && req.method === 'POST') return await handleStripe(req, env);
      if (path === '/webhooks/patreon' && req.method === 'POST') return await handlePatreon(req, env);
      if (path.startsWith('/admin/')) {
        if (!isAdmin(req, env)) return json({ error: 'unauthorized' }, 401);
        if (path === '/admin/summary' && req.method === 'GET') return await handleSummary(url, env);
        if (path === '/admin/pix' && req.method === 'POST') return await handlePixManual(req, env);
      }
      return json({ error: 'not found' }, 404);
    } catch {
      return json({ error: 'internal error' }, 500);
    }
  },
};
