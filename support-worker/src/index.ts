/**
 * donation-metrics — one Cloudflare Worker + D1 shared by all apps that offer voluntary support.
 *
 *   POST /event               anonymous interaction counter sent by an app: { app, event, unique } (Layer A)
 *   POST /webhooks/stripe     checkout.session.completed, verified by Stripe-Signature (Layer B)
 *   POST /webhooks/patreon    members:pledge:create / members:create, verified by X-Patreon-Signature (Layer B)
 *   GET  /admin/summary       consolidated numbers per app and overall, Bearer ADMIN_TOKEN or READ_TOKEN (Layer C)
 *   GET  /admin/github/series daily traffic, download deltas and release totals, Bearer ADMIN_TOKEN or READ_TOKEN
 *   POST /admin/pix           manual Pix reconciliation, Bearer ADMIN_TOKEN
 *   POST /admin/github/collect runs the GitHub collection now, Bearer ADMIN_TOKEN
 *   POST|DELETE /admin/push/register register/remove FCM device token, Bearer ADMIN_TOKEN or READ_TOKEN
 *   cron (daily)              GitHub release downloads, clones and views per app (Layer D)
 *
 * Payments are attributed to an app only when Stripe's payment link is mapped in STRIPE_PAYMENT_LINKS;
 * everything else (Patreon, unmapped links, Pix without app) is recorded under the app `shared`.
 * Only aggregated counters are stored: no IPs, names, emails, card data or member ids.
 */
import { createHash, createHmac, createSign, timingSafeEqual } from 'node:crypto';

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
  /** Read-only bearer token (>= 24 chars) accepted on GET /admin/* routes. */
  READ_TOKEN?: string;
  /** Comma-separated app ids accepted on /event, e.g. "mtgatutor,yomudoom". */
  ALLOWED_APPS?: string;
  /** JSON object mapping Stripe payment link ids to app ids, e.g. {"plink_123":"mtgatutor"}. */
  STRIPE_PAYMENT_LINKS?: string;
  PATREON_CURRENCY?: string;
  /** JSON object mapping app ids to GitHub repos, e.g. {"mtgatutor":"Marco-arch/MtgaTutor"}. */
  GITHUB_REPOS?: string;
  /** Read-only token for clones/views (Administration: read). Without it only downloads are collected. */
  GITHUB_TOKEN?: string;
  /** Optional Firebase Service Account JSON ({ project_id, client_email, private_key }) for FCM v1 push. */
  FCM_SERVICE_ACCOUNT?: string;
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
const PUSH_TOKEN_RE = /^[A-Za-z0-9_.:-]{20,512}$/;
const MAX_SERIES_DAYS = 366;

const CORS = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
  'Access-Control-Allow-Headers': 'Content-Type',
  'Access-Control-Max-Age': '86400',
};
const PROXY_CORS = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Methods': 'GET, OPTIONS',
  'Access-Control-Allow-Headers': 'Accept',
  'Access-Control-Max-Age': '86400',
};
const MOXFIELD_ALLOWED_PATH_RE = /^\/v2\/(decks\/search-sfw|decks\/all\/[A-Za-z0-9_-]+|cards\/search)$/;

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

type ExecCtx = { waitUntil(p: Promise<unknown>): void };

function runBackground(ctx: ExecCtx | undefined, task: Promise<unknown>): Promise<void> {
  if (ctx?.waitUntil) {
    ctx.waitUntil(task);
    return Promise.resolve();
  }
  return task.then(() => undefined);
}

async function handleStripe(req: Request, env: Env, ctx?: ExecCtx): Promise<Response> {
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
  const currency = String(s.currency || 'unk').toUpperCase();
  const amountMinor = Number.isFinite(s.amount_total) ? Math.max(0, Math.round(s.amount_total as number)) : 0;
  const recorded = await recordWebhookPayment(env, `stripe:${evt.id}`, {
    day: dayOf(evt.created ? evt.created * 1000 : Date.now()),
    app,
    method: 'stripe',
    source: 'webhook',
    currency,
    count: 1,
    amountMinor,
  });
  if (recorded) {
    await runBackground(ctx, notifyDonation(env, { app, method: 'stripe', currency, amountMinor }));
  }
  return json(recorded ? { recorded: true, app } : { duplicate: true });
}

async function handlePatreon(req: Request, env: Env, ctx?: ExecCtx): Promise<Response> {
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
  const currency = (env.PATREON_CURRENCY || 'USD').toUpperCase();
  const amountMinor = Math.max(0, Math.round(cents));
  const recorded = await recordWebhookPayment(env, `patreon:${memberKey}`, {
    day: dayOf(now),
    app: SHARED,
    method: 'patreon',
    source: 'webhook',
    currency,
    count: 1,
    amountMinor,
  });
  if (recorded) {
    await runBackground(ctx, notifyDonation(env, { app: SHARED, method: 'patreon', currency, amountMinor }));
  }
  return json(recorded ? { recorded: true } : { duplicate: true });
}

function hasBearerToken(req: Request, expected: string | undefined): boolean {
  const token = expected || '';
  const auth = req.headers.get('Authorization') || '';
  return token.length >= 24 && auth.startsWith('Bearer ') && safeEqual(auth.slice(7).trim(), token);
}

function isAdmin(req: Request, env: Env): boolean {
  return hasBearerToken(req, env.ADMIN_TOKEN);
}

function isReader(req: Request, env: Env): boolean {
  return isAdmin(req, env) || hasBearerToken(req, env.READ_TOKEN);
}

async function handlePixManual(req: Request, env: Env, ctx?: ExecCtx): Promise<Response> {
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
  await runBackground(ctx, notifyDonation(env, { app, method: 'pix', currency, amountMinor: amount }));
  return json({ recorded: true });
}

// ---------------------------------------------------------------- FCM Push Notifications

type ServiceAccount = { project_id: string; client_email: string; private_key: string };

let cachedOAuth: { key: string; accessToken: string; expiresAtMs: number } | null = null;

function b64Url(input: Buffer | string): string {
  return Buffer.from(input).toString('base64url');
}

function parseServiceAccount(raw: string | undefined): ServiceAccount | null {
  if (!raw) return null;
  try {
    const parsed = JSON.parse(raw) as Partial<ServiceAccount>;
    if (!parsed.project_id || !parsed.client_email || !parsed.private_key) return null;
    return {
      project_id: parsed.project_id,
      client_email: parsed.client_email,
      private_key: parsed.private_key.replace(/\\n/g, '\n'),
    };
  } catch {
    return null;
  }
}

async function getFcmAccessToken(sa: ServiceAccount, fetchFn: FetchFn): Promise<string> {
  const nowMs = Date.now();
  const cacheKey = `${sa.project_id}:${sa.client_email}`;
  if (cachedOAuth && cachedOAuth.key === cacheKey && cachedOAuth.expiresAtMs > nowMs + 60_000) {
    return cachedOAuth.accessToken;
  }
  const iat = Math.floor(nowMs / 1000);
  const header = b64Url(JSON.stringify({ alg: 'RS256', typ: 'JWT' }));
  const claim = b64Url(
    JSON.stringify({
      iss: sa.client_email,
      sub: sa.client_email,
      aud: 'https://oauth2.googleapis.com/token',
      scope: 'https://www.googleapis.com/auth/firebase.messaging',
      iat,
      exp: iat + 3600,
    })
  );
  const signingInput = `${header}.${claim}`;
  const signature = createSign('RSA-SHA256').update(signingInput).sign(sa.private_key, 'base64url');
  const assertion = `${signingInput}.${signature}`;

  const res = await fetchFn('https://oauth2.googleapis.com/token', {
    method: 'POST',
    headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    body: `grant_type=${encodeURIComponent('urn:ietf:params:oauth:grant-type:jwt-bearer')}&assertion=${encodeURIComponent(assertion)}`,
  });
  if (!res.ok) throw new Error(`OAuth ${res.status}`);
  const tokenRes = (await res.json()) as { access_token?: string; expires_in?: number };
  if (!tokenRes.access_token) throw new Error('OAuth missing access_token');
  cachedOAuth = {
    key: cacheKey,
    accessToken: tokenRes.access_token,
    expiresAtMs: nowMs + (tokenRes.expires_in ?? 3600) * 1000,
  };
  return tokenRes.access_token;
}

function formatDonationBody(env: Env, app: string, currency: string, amountMinor: number): string {
  const repoEntry = githubRepos(env).find(([id]) => id === app);
  const appLabel =
    app === SHARED
      ? 'Compartilhado'
      : repoEntry?.[1].split('/')[1] || app.charAt(0).toUpperCase() + app.slice(1);
  let amountText = `${(amountMinor / 100).toFixed(2)} ${currency}`;
  try {
    amountText = new Intl.NumberFormat('pt-BR', { style: 'currency', currency }).format(amountMinor / 100);
  } catch {
    // Fallback if currency code is non-standard
  }
  return `${appLabel} · ${amountText}`;
}

async function sendFcmToDevices(
  env: Env,
  payload: { title: string; body: string; data: Record<string, string> },
  fetchFn: FetchFn = fetch
): Promise<{ sent: number; removed: number; error?: string }> {
  const sa = parseServiceAccount(env.FCM_SERVICE_ACCOUNT);
  if (!sa) return { sent: 0, removed: 0, error: 'FCM_SERVICE_ACCOUNT not configured' };

  let sent = 0;
  let removed = 0;
  try {
    const devices = (await env.DB.prepare('SELECT token FROM push_devices').all<{ token: string }>()).results;
    if (!devices.length) return { sent: 0, removed: 0 };

    const accessToken = await getFcmAccessToken(sa, fetchFn);
    const endpoint = `https://fcm.googleapis.com/v1/projects/${sa.project_id}/messages:send`;

    for (const d of devices) {
      const res = await fetchFn(endpoint, {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${accessToken}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          message: {
            token: d.token,
            notification: { title: payload.title, body: payload.body },
            data: payload.data,
            android: {
              priority: 'high',
              notification: {
                channel_id: 'donations',
              },
            },
          },
        }),
      });
      if (res.ok) {
        sent++;
      } else {
        const errText = await res.text().catch(() => '');
        if ((res.status === 404 || res.status === 400) && /UNREGISTERED|NOT_FOUND|INVALID_ARGUMENT/i.test(errText)) {
          await env.DB.prepare('DELETE FROM push_devices WHERE token = ?').bind(d.token).run();
          removed++;
        } else {
          console.error('fcm send failed', res.status, errText.slice(0, 200));
          return { sent, removed, error: `FCM ${res.status}: ${errText.slice(0, 200)}` };
        }
      }
    }
  } catch (err) {
    console.error('fcm notify error', err);
    return { sent, removed, error: String(err instanceof Error ? err.message : err) };
  }
  return { sent, removed };
}

export async function notifyDonation(
  env: Env,
  donation: { app: string; method: 'stripe' | 'patreon' | 'pix'; currency: string; amountMinor: number },
  fetchFn: FetchFn = fetch
): Promise<{ sent: number; removed: number }> {
  const methodLabel =
    donation.method === 'stripe' ? 'Stripe' : donation.method === 'patreon' ? 'Patreon' : 'Pix';
  const title = `Nova doação · ${methodLabel}`;
  const body = formatDonationBody(env, donation.app, donation.currency, donation.amountMinor);
  const { sent, removed } = await sendFcmToDevices(
    env,
    {
      title,
      body,
      data: {
        type: 'donation',
        app: donation.app,
        method: donation.method,
        currency: donation.currency,
        amount_minor: String(donation.amountMinor),
      },
    },
    fetchFn
  );
  return { sent, removed };
}

async function handlePushRegister(req: Request, env: Env): Promise<Response> {
  const raw = await readBody(req, MAX_EVENT_BODY);
  if (raw === null) return json({ error: 'too large' }, 413);
  let body: { token?: unknown };
  try {
    body = JSON.parse(raw);
  } catch {
    return json({ error: 'invalid json' }, 400);
  }
  const token = typeof body.token === 'string' ? body.token.trim() : '';
  if (!PUSH_TOKEN_RE.test(token)) {
    return json({ error: 'invalid push token' }, 400);
  }
  if (req.method === 'DELETE') {
    await env.DB.prepare('DELETE FROM push_devices WHERE token = ?').bind(token).run();
    return json({ removed: true });
  }
  await env.DB.prepare(
    `INSERT INTO push_devices (token, updated_at) VALUES (?, ?)
     ON CONFLICT (token) DO UPDATE SET updated_at = excluded.updated_at`
  )
    .bind(token, Date.now())
    .run();
  return json({ registered: true });
}

// ---------------------------------------------------------------- GitHub (Layer D)

const REPO_RE = /^[A-Za-z0-9-]{1,39}\/[A-Za-z0-9._-]{1,100}$/;
/** Assets that are not the product itself: checksums, signatures, certificates, metadata. */
const NON_PRODUCT_ASSET = /(\.(txt|asc|sig|sha1|sha256|sha512|md5|json|md)$)|sha\d*sums/i;
const MAX_RELEASE_PAGES = 10;

type FetchFn = (input: string, init?: RequestInit) => Promise<Response>;

export function githubRepos(env: Env): [string, string][] {
  if (!env.GITHUB_REPOS) return [];
  try {
    const map = JSON.parse(env.GITHUB_REPOS) as Record<string, unknown>;
    return Object.entries(map)
      .map(([app, repo]) => [app.toLowerCase(), typeof repo === 'string' ? repo.trim() : ''] as [string, string])
      .filter(([app, repo]) => APP_RE.test(app) && app !== SHARED && REPO_RE.test(repo));
  } catch {
    return [];
  }
}

async function githubGet<T>(fetchFn: FetchFn, path: string, token?: string): Promise<T> {
  const headers: Record<string, string> = {
    Accept: 'application/vnd.github+json',
    'User-Agent': 'donation-metrics',
    'X-GitHub-Api-Version': '2022-11-28',
  };
  if (token) headers.Authorization = `Bearer ${token}`;
  const res = await fetchFn(`https://api.github.com${path}`, { headers });
  if (!res.ok) throw new Error(`GitHub ${res.status} on ${path.split('?')[0]}`);
  return (await res.json()) as T;
}

type CollectResult = { app: string; repo: string; releases?: number; downloads?: number; traffic?: string; error?: string };

/** Reads every configured repo and stores today's snapshot. Each repo fails on its own. */
export async function collectGithub(env: Env, fetchFn: FetchFn = fetch, now = Date.now()): Promise<CollectResult[]> {
  const day = dayOf(now);
  const out: CollectResult[] = [];
  for (const [app, repo] of githubRepos(env)) {
    const r: CollectResult = { app, repo };
    out.push(r);
    try {
      const perTag = new Map<string, number>();
      for (let page = 1; page <= MAX_RELEASE_PAGES; page++) {
        const releases = await githubGet<{ tag_name: string; assets: { name: string; download_count: number }[] }[]>(
          fetchFn, `/repos/${repo}/releases?per_page=100&page=${page}`, env.GITHUB_TOKEN
        );
        for (const rel of releases) {
          const n = rel.assets.filter((a) => !NON_PRODUCT_ASSET.test(a.name)).reduce((s, a) => s + (a.download_count || 0), 0);
          perTag.set(rel.tag_name, (perTag.get(rel.tag_name) || 0) + n);
        }
        if (releases.length < 100) break;
      }
      const stmts = [...perTag].map(([tag, cumulative]) =>
        env.DB.prepare(
          `INSERT INTO github_downloads (day, app, tag, cumulative) VALUES (?, ?, ?, ?)
           ON CONFLICT (day, app, tag) DO UPDATE SET cumulative = excluded.cumulative`
        ).bind(day, app, tag, cumulative)
      );
      if (stmts.length) await env.DB.batch(stmts);
      r.releases = perTag.size;
      r.downloads = [...perTag.values()].reduce((s, n) => s + n, 0);
    } catch (err) {
      r.error = String(err instanceof Error ? err.message : err);
    }

    if (!env.GITHUB_TOKEN) {
      r.traffic = 'skipped: no GITHUB_TOKEN';
      continue;
    }
    try {
      const stmts: D1PreparedStatement[] = [];
      for (const kind of ['clones', 'views'] as const) {
        const data = await githubGet<Record<string, { timestamp: string; count: number; uniques: number }[]>>(
          fetchFn, `/repos/${repo}/traffic/${kind}?per=day`, env.GITHUB_TOKEN
        );
        // GitHub returns the last 14 days; rewriting them keeps the latest (possibly partial) day correct.
        for (const d of data[kind] || []) {
          stmts.push(
            env.DB.prepare(
              `INSERT INTO github_traffic (day, app, kind, count, uniques) VALUES (?, ?, ?, ?, ?)
               ON CONFLICT (day, app, kind) DO UPDATE SET count = excluded.count, uniques = excluded.uniques`
            ).bind(d.timestamp.slice(0, 10), app, kind, d.count || 0, d.uniques || 0)
          );
        }
      }
      if (stmts.length) await env.DB.batch(stmts);
      r.traffic = 'ok';
    } catch (err) {
      r.traffic = `error: ${String(err instanceof Error ? err.message : err)}`;
    }
  }
  return out;
}

type GithubBlock = { downloads_total: number; downloads_in_range: number; clones: number; clones_daily_uniques: number; views: number; views_daily_uniques: number };

async function githubSummary(env: Env, from: string, to: string): Promise<Record<string, GithubBlock>> {
  // Latest cumulative per release up to `to`, and just before `from`.
  const cumulativeAt = async (op: '<=' | '<', day: string) =>
    (
      await env.DB.prepare(
        `SELECT g.app, SUM(g.cumulative) AS n FROM github_downloads g
         JOIN (SELECT app, tag, MAX(day) AS day FROM github_downloads WHERE day ${op} ? GROUP BY app, tag) l
           ON g.app = l.app AND g.tag = l.tag AND g.day = l.day
         GROUP BY g.app`
      )
        .bind(day)
        .all<{ app: string; n: number }>()
    ).results;
  const end = await cumulativeAt('<=', to);
  const before = await cumulativeAt('<', from);
  const traffic = (
    await env.DB.prepare(
      'SELECT app, kind, SUM(count) AS count, SUM(uniques) AS uniques FROM github_traffic WHERE day BETWEEN ? AND ? GROUP BY app, kind'
    )
      .bind(from, to)
      .all<{ app: string; kind: string; count: number; uniques: number }>()
  ).results;

  const blocks: Record<string, GithubBlock> = {};
  const block = (app: string) =>
    (blocks[app] ||= { downloads_total: 0, downloads_in_range: 0, clones: 0, clones_daily_uniques: 0, views: 0, views_daily_uniques: 0 });
  for (const e of end) {
    const b = block(e.app);
    b.downloads_total = Number(e.n);
    b.downloads_in_range = Number(e.n) - Number(before.find((x) => x.app === e.app)?.n ?? 0);
  }
  for (const t of traffic) {
    const b = block(t.app);
    if (t.kind === 'clones') (b.clones = Number(t.count)), (b.clones_daily_uniques = Number(t.uniques));
    if (t.kind === 'views') (b.views = Number(t.count)), (b.views_daily_uniques = Number(t.uniques));
  }
  return blocks;
}

type EventRow ={ app: string; event: string; method: string; total: number; uniques: number };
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

  const github = await githubSummary(env, from, to);
  const firstSnapshot = (await env.DB.prepare('SELECT MIN(day) AS day FROM github_downloads').all<{ day: string | null }>()).results[0]?.day ?? null;

  const appIds = new Set([...events.map((e) => e.app), ...payments.map((p) => p.app), ...Object.keys(github)]);
  const apps: Record<string, unknown> = {};
  for (const app of [...appIds].sort()) {
    const block: Record<string, unknown> = buildBlock(events.filter((e) => e.app === app), payments.filter((p) => p.app === app));
    if (github[app]) block.github = github[app];
    apps[app] = block;
  }
  const all: Record<string, unknown> = buildBlock(events, payments);
  const gh = Object.values(github);
  if (gh.length) {
    all.github = Object.fromEntries(
      (Object.keys(gh[0]) as (keyof GithubBlock)[]).map((k) => [k, gh.reduce((s, b) => s + b[k], 0)])
    );
  }

  return json({
    range: { from, to },
    notes: [
      `"${SHARED}" holds payments that cannot be tied to one app: Patreon, Stripe links not mapped in STRIPE_PAYMENT_LINKS, and Pix recorded without an app.`,
      'Static Pix key: no automatic callback. Pix confirmed_payments only counts manual reconciliation (POST /admin/pix).',
      `github: downloads count release assets except checksums/signatures. The first snapshot is ${firstSnapshot ?? 'not taken yet'}; a range starting before it puts all earlier downloads in downloads_in_range.`,
      'github: *_daily_uniques add up GitHub\'s per-day unique counts, so one person on two days counts twice.',
    ],
    all,
    apps,
  });
}

function parseDayMs(s: string): number {
  if (!DAY_RE.test(s)) return NaN;
  const ms = Date.parse(`${s}T00:00:00Z`);
  return Number.isFinite(ms) && dayOf(ms) === s ? ms : NaN;
}

async function handleGithubSeries(url: URL, env: Env): Promise<Response> {
  const today = dayOf(Date.now());
  const to = url.searchParams.get('to') || today;
  const toMs = parseDayMs(to);
  if (!Number.isFinite(toMs)) return json({ error: 'from/to must be YYYY-MM-DD' }, 400);

  const from = url.searchParams.get('from') || dayOf(toMs - 29 * 86400000);
  const fromMs = parseDayMs(from);
  if (!Number.isFinite(fromMs) || fromMs > toMs) {
    return json({ error: 'from/to must be valid YYYY-MM-DD with from <= to' }, 400);
  }

  const spanDays = Math.floor((toMs - fromMs) / 86400000) + 1;
  if (spanDays > MAX_SERIES_DAYS) return json({ error: `range cannot exceed ${MAX_SERIES_DAYS} days` }, 400);

  const firstSnapshot =
    (await env.DB.prepare('SELECT MIN(day) AS day FROM github_downloads').all<{ day: string | null }>()).results[0]?.day ?? null;

  const traffic = (
    await env.DB.prepare(
      'SELECT day, app, kind, count, uniques FROM github_traffic WHERE day BETWEEN ? AND ? ORDER BY day ASC, app ASC, kind ASC'
    )
      .bind(from, to)
      .all<{ day: string; app: string; kind: string; count: number; uniques: number }>()
  ).results.map((r) => ({
    day: r.day,
    app: r.app,
    kind: r.kind,
    count: Number(r.count),
    uniques: Number(r.uniques),
  }));

  const dlRows = (
    await env.DB.prepare(
      'SELECT day, app, tag, cumulative FROM github_downloads WHERE day <= ? ORDER BY app ASC, day ASC, tag ASC'
    )
      .bind(to)
      .all<{ day: string; app: string; tag: string; cumulative: number }>()
  ).results;

  const downloads: { day: string; app: string; cumulative: number; delta: number }[] = [];
  const releases: { app: string; tag: string; cumulative: number }[] = [];

  let curApp = '';
  let curDay = '';
  let latestByTag = new Map<string, number>();
  let prevCum: number | null = null;

  const flushDay = () => {
    if (!curApp || !curDay) return;
    let total = 0;
    for (const v of latestByTag.values()) total += v;
    const delta = prevCum === null ? 0 : total - prevCum;
    prevCum = total;
    if (curDay >= from && curDay <= to) {
      downloads.push({ day: curDay, app: curApp, cumulative: total, delta });
    }
  };

  const flushApp = () => {
    flushDay();
    if (!curApp) return;
    for (const [tag, cumulative] of latestByTag) {
      releases.push({ app: curApp, tag, cumulative });
    }
  };

  for (const row of dlRows) {
    if (row.app !== curApp) {
      flushApp();
      curApp = row.app;
      curDay = row.day;
      latestByTag = new Map();
      prevCum = null;
    } else if (row.day !== curDay) {
      flushDay();
      curDay = row.day;
    }
    latestByTag.set(row.tag, Number(row.cumulative));
  }
  flushApp();

  downloads.sort((a, b) => a.day.localeCompare(b.day) || a.app.localeCompare(b.app));
  releases.sort((a, b) => a.app.localeCompare(b.app) || b.cumulative - a.cumulative || a.tag.localeCompare(b.tag));

  return json({
    range: { from, to },
    first_snapshot: firstSnapshot,
    repos: Object.fromEntries(githubRepos(env)),
    traffic,
    downloads,
    releases,
  });
}

export async function handleMoxfieldProxy(
  req: Request,
  fetcher: typeof fetch = fetch
): Promise<Response> {
  if (req.method === 'OPTIONS') {
    return new Response(null, { status: 204, headers: PROXY_CORS });
  }
  if (req.method !== 'GET') {
    return json({ error: 'method not allowed' }, 405, PROXY_CORS);
  }
  const url = new URL(req.url);
  const subpath = url.pathname.replace(/^\/proxy\/moxfield/, '') || '/';
  if (!MOXFIELD_ALLOWED_PATH_RE.test(subpath)) {
    return json({ error: 'unsupported moxfield endpoint' }, 404, PROXY_CORS);
  }
  const upstreamUrl = `https://api2.moxfield.com${subpath}${url.search}`;
  try {
    const upstream = await fetcher(upstreamUrl, {
      headers: {
        'User-Agent': 'MtgaTutor/1.2',
        Accept: 'application/json',
      },
    });
    const body = await upstream.text();
    return new Response(body, {
      status: upstream.status,
      headers: {
        'Content-Type': upstream.headers.get('content-type') || 'application/json; charset=utf-8',
        'Cache-Control': upstream.ok ? 'public, max-age=300' : 'no-store',
        ...PROXY_CORS,
      },
    });
  } catch {
    return json({ error: 'moxfield upstream error' }, 502, PROXY_CORS);
  }
}

export default {
  async fetch(req: Request, env: Env, ctx?: ExecCtx): Promise<Response> {
    const url = new URL(req.url);
    const path = url.pathname.replace(/\/+$/, '') || '/';
    try {
      if (path === '/event') {
        if (req.method === 'OPTIONS') return new Response(null, { status: 204, headers: CORS });
        if (req.method === 'POST') return await handleEvent(req, env);
      }
      if (path.startsWith('/proxy/moxfield/')) {
        return await handleMoxfieldProxy(req);
      }
      if (path === '/webhooks/stripe' && req.method === 'POST') return await handleStripe(req, env, ctx);
      if (path === '/webhooks/patreon' && req.method === 'POST') return await handlePatreon(req, env, ctx);
      if (path.startsWith('/admin/')) {
        if (path === '/admin/push/register' && (req.method === 'POST' || req.method === 'DELETE')) {
          if (!isReader(req, env)) return json({ error: 'unauthorized' }, 401);
          return await handlePushRegister(req, env);
        }
        const authorized = req.method === 'GET' ? isReader(req, env) : isAdmin(req, env);
        if (!authorized) return json({ error: 'unauthorized' }, 401);
        if (path === '/admin/summary' && req.method === 'GET') return await handleSummary(url, env);
        if (path === '/admin/github/series' && req.method === 'GET') return await handleGithubSeries(url, env);
        if (path === '/admin/pix' && req.method === 'POST') return await handlePixManual(req, env, ctx);
        if (path === '/admin/push/test' && req.method === 'POST') {
          let payload = {
            title: 'Nova doação · Stripe',
            body: formatDonationBody(env, 'mtgatutor', 'BRL', 2000),
            data: { type: 'test', app: 'mtgatutor', method: 'stripe', currency: 'BRL', amount_minor: '2000' },
          };
          const raw = await readBody(req, MAX_EVENT_BODY);
          if (raw) {
            try {
              const b = JSON.parse(raw) as { app?: string; method?: string; currency?: string; amount_minor?: number };
              const method = b.method === 'patreon' || b.method === 'pix' ? b.method : 'stripe';
              const app = typeof b.app === 'string' && b.app ? b.app.toLowerCase() : method === 'patreon' ? SHARED : 'mtgatutor';
              const currency = typeof b.currency === 'string' && /^[A-Z]{3}$/i.test(b.currency) ? b.currency.toUpperCase() : method === 'patreon' ? 'USD' : 'BRL';
              const amountMinor = Number.isFinite(b.amount_minor) ? Math.max(0, Math.round(b.amount_minor as number)) : 2000;
              const methodLabel = method === 'stripe' ? 'Stripe' : method === 'patreon' ? 'Patreon' : 'Pix';
              payload = {
                title: `Nova doação · ${methodLabel}`,
                body: formatDonationBody(env, app, currency, amountMinor),
                data: { type: 'test', app, method, currency, amount_minor: String(amountMinor) },
              };
            } catch {
              // Use default sample payload
            }
          }
          const result = await sendFcmToDevices(env, payload);
          return json(result, result.error ? 502 : 200);
        }
        if (path === '/admin/github/collect' && req.method === 'POST') return json({ results: await collectGithub(env) });
      }
      return json({ error: 'not found' }, 404);
    } catch {
      return json({ error: 'internal error' }, 500);
    }
  },

  async scheduled(_event: unknown, env: Env, ctx: { waitUntil(p: Promise<unknown>): void }): Promise<void> {
    ctx.waitUntil(
      collectGithub(env).then((results) => {
        for (const r of results) if (r.error || r.traffic?.startsWith('error')) console.error('github collect', r);
      })
    );
  },
};
