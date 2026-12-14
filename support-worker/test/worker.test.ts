/**
 * End-to-end check of the Worker against the real schema, using node:sqlite as a D1 stand-in.
 * Run: npx tsx support-worker/test/worker.test.ts
 */
import { readFileSync } from 'node:fs';
import { createHmac, generateKeyPairSync } from 'node:crypto';
import { DatabaseSync } from 'node:sqlite';
import worker, { collectGithub, githubRepos, handleMoxfieldProxy, notifyDonation, type D1Database, type Env } from '../src/index.ts';

const sqlite = new DatabaseSync(':memory:');
sqlite.exec(readFileSync(new URL('../schema.sql', import.meta.url), 'utf8'));

type Bound = { sql: string; values: unknown[] };
function d1(): D1Database {
  const stmt = (b: Bound) => ({
    bind: (...values: unknown[]) => stmt({ sql: b.sql, values }),
    run: async () => {
      const r = sqlite.prepare(b.sql).run(...(b.values as never[]));
      return { meta: { changes: Number(r.changes) } };
    },
    all: async <T,>() => ({ results: sqlite.prepare(b.sql).all(...(b.values as never[])) as T[] }),
    _b: b,
  });
  return {
    prepare: (sql) => stmt({ sql, values: [] }),
    batch: async (list) => {
      sqlite.exec('BEGIN');
      try {
        for (const s of list) await s.run();
        sqlite.exec('COMMIT');
      } catch (e) {
        sqlite.exec('ROLLBACK');
        throw e;
      }
      return [];
    },
  };
}

const env: Env = {
  DB: d1(),
  STRIPE_WEBHOOK_SECRET: 'whsec_test',
  PATREON_WEBHOOK_SECRET: 'patreon_test',
  ADMIN_TOKEN: 'admin-token-0123456789-abcdef',
  READ_TOKEN: 'read-token-0123456789-abcdef',
  PATREON_CURRENCY: 'USD',
  ALLOWED_APPS: 'mtgatutor,yomudoom',
  STRIPE_PAYMENT_LINKS: '{"plink_mtga":"mtgatutor"}',
};

let failed = 0;
function check(name: string, cond: boolean) {
  console.log(`${cond ? 'ok  ' : 'FAIL'} ${name}`);
  if (!cond) failed++;
}
const call = (path: string, init: RequestInit = {}) => worker.fetch(new Request(`https://w.test${path}`, init), env);
const post = (path: string, body: string, headers: Record<string, string> = {}) =>
  call(path, { method: 'POST', body, headers: { 'Content-Type': 'application/json', ...headers } });

// Layer A
const ev = (app: string, event: string, unique: boolean) => post('/event', JSON.stringify({ app, event, unique }));
check('event view unique', (await ev('mtgatutor', 'support_view', true)).status === 204);
await ev('mtgatutor', 'support_view', false);
await ev('mtgatutor', 'donate_click_stripe', true);
await ev('mtgatutor', 'donate_click_stripe', true);
await ev('mtgatutor', 'donate_click_patreon', true);
await ev('mtgatutor', 'donate_copy_pix', true);
await ev('yomudoom', 'support_view', true);
await ev('yomudoom', 'donate_click_stripe', true);
check('unknown app rejected', (await ev('evil-app', 'support_view', true)).status === 400);
check('reserved app shared rejected', (await ev('shared', 'support_view', true)).status === 400);
check('missing app rejected', (await post('/event', JSON.stringify({ event: 'support_view' }))).status === 400);
check('unknown event rejected', (await ev('mtgatutor', 'evil', true)).status === 400);
check('bad json rejected', (await post('/event', '{')).status === 400);
check('oversized body rejected', (await post('/event', 'x'.repeat(2000))).status === 413);
check('CORS preflight', (await call('/event', { method: 'OPTIONS' })).headers.get('Access-Control-Allow-Origin') === '*');

// Layer B — Stripe
const stripeEvt = JSON.stringify({
  id: 'evt_1',
  type: 'checkout.session.completed',
  created: Math.floor(Date.now() / 1000),
  data: { object: { payment_status: 'paid', amount_total: 1500, currency: 'usd', customer_details: { email: 'x@y.z' } } },
});
const stripeSig = (body: string, t = Math.floor(Date.now() / 1000), secret = 'whsec_test') =>
  `t=${t},v1=${createHmac('sha256', secret).update(`${t}.${body}`).digest('hex')}`;
check('stripe bad signature', (await post('/webhooks/stripe', stripeEvt, { 'Stripe-Signature': stripeSig(stripeEvt, undefined, 'wrong') })).status === 400);
check('stripe stale timestamp', (await post('/webhooks/stripe', stripeEvt, { 'Stripe-Signature': stripeSig(stripeEvt, 1000) })).status === 400);
check('stripe missing header', (await post('/webhooks/stripe', stripeEvt)).status === 400);
const s1 = await (await post('/webhooks/stripe', stripeEvt, { 'Stripe-Signature': stripeSig(stripeEvt) })).json();
check('stripe unmapped link recorded as shared', s1.recorded === true && s1.app === 'shared');
const s2 = await (await post('/webhooks/stripe', stripeEvt, { 'Stripe-Signature': stripeSig(stripeEvt) })).json();
check('stripe retry deduplicated', s2.duplicate === true);
const otherType = JSON.stringify({ id: 'evt_2', type: 'charge.refunded', data: { object: {} } });
const mtgaEvt = JSON.stringify({
  id: 'evt_3', type: 'checkout.session.completed', created: Math.floor(Date.now() / 1000),
  data: { object: { payment_status: 'paid', amount_total: 500, currency: 'brl', payment_link: 'plink_mtga' } },
});
const s3 = await (await post('/webhooks/stripe', mtgaEvt, { 'Stripe-Signature': stripeSig(mtgaEvt) })).json();
check('stripe mapped link attributed to app', s3.recorded === true && s3.app === 'mtgatutor');
check('stripe other type ignored', (await (await post('/webhooks/stripe', otherType, { 'Stripe-Signature': stripeSig(otherType) })).json()).ignored === 'charge.refunded');

// Layer B — Patreon
const pBody = JSON.stringify({ data: { id: 'member-1', attributes: { patron_status: 'active_patron', currently_entitled_amount_cents: 300, email: 'p@q.r', full_name: 'Someone' } } });
const pSig = (body: string, secret = 'patreon_test') => createHmac('md5', secret).update(body).digest('hex');
check('patreon bad signature', (await post('/webhooks/patreon', pBody, { 'X-Patreon-Signature': pSig(pBody, 'nope'), 'X-Patreon-Event': 'members:pledge:create' })).status === 400);
const p1 = await (await post('/webhooks/patreon', pBody, { 'X-Patreon-Signature': pSig(pBody), 'X-Patreon-Event': 'members:pledge:create' })).json();
check('patreon pledge recorded', p1.recorded === true);
const p2 = await (await post('/webhooks/patreon', pBody, { 'X-Patreon-Signature': pSig(pBody), 'X-Patreon-Event': 'members:create' })).json();
check('patreon members:create for same member deduplicated', p2.duplicate === true);
const free = JSON.stringify({ data: { id: 'member-2', attributes: { patron_status: null } } });
check('patreon free follower ignored', (await (await post('/webhooks/patreon', free, { 'X-Patreon-Signature': pSig(free), 'X-Patreon-Event': 'members:create' })).json()).ignored === 'not a paying member');

// Admin
const auth = { Authorization: `Bearer ${env.ADMIN_TOKEN}` };
check('admin without token', (await call('/admin/summary')).status === 401);
check('admin wrong token', (await call('/admin/summary', { headers: { Authorization: 'Bearer nope' } })).status === 401);
check('pix manual invalid', (await post('/admin/pix', JSON.stringify({ count: 0 }), auth)).status === 400);
check('pix manual recorded', (await post('/admin/pix', JSON.stringify({ count: 1, amount_minor: 1000 }), auth)).status === 200);
check('pix manual per app', (await post('/admin/pix', JSON.stringify({ app: 'yomudoom', count: 2, amount_minor: 3000 }), auth)).status === 200);
check('pix manual unknown app', (await post('/admin/pix', JSON.stringify({ app: 'nope', count: 1 }), auth)).status === 400);
const sum = await (await call('/admin/summary', { headers: auth })).json();
const m = sum.apps.mtgatutor, y = sum.apps.yomudoom, sh = sum.apps.shared, all = sum.all;
check('summary per app views', m.support_view.total === 2 && m.support_view.unique_installs === 1 && y.support_view.total === 1);
check('summary mtgatutor stripe', m.methods.stripe.interactions === 2 && m.methods.stripe.confirmed_payments === 1 && m.methods.stripe.amounts_minor.BRL === 500 && m.methods.stripe.conversion_rate === 0.5);
check('summary shared payments', sh.methods.stripe.confirmed_payments === 1 && sh.methods.stripe.amounts_minor.USD === 1500 && sh.methods.patreon.confirmed_payments === 1 && sh.methods.pix.amounts_minor.BRL === 1000);
check('summary yomudoom pix', y.methods.pix.confirmed_payments === 2 && y.methods.pix.amounts_minor.BRL === 3000);
check('summary all', all.support_view.total === 3 && all.methods.stripe.interactions === 3 && all.methods.stripe.confirmed_payments === 2 && all.methods.stripe.conversion_rate === 0.6667);
check('bad date range', (await call('/admin/summary?from=x', { headers: auth })).status === 400);

// Layer D: GitHub collection with a fake GitHub API
const asset = (name: string, download_count: number) => ({ name, download_count });
let mtgaV2 = 7;
const seenAuth: string[] = [];
const fakeGithub = async (url: string, init?: RequestInit) => {
  seenAuth.push(String((init?.headers as Record<string, string>)?.Authorization ?? ''));
  const ok = (body: unknown) => new Response(JSON.stringify(body), { status: 200 });
  if (url.includes('/repos/o/mtga/releases'))
    return ok([
      { tag_name: 'v2', assets: [asset('app-v2.apk', mtgaV2), asset('SHA256SUMS.txt', 50), asset('SIGNING_CERTIFICATE_SHA256.txt', 9)] },
      { tag_name: 'v1', assets: [asset('app-v1-arm64.apk', 3), asset('app-v1-universal.apk', 2)] },
    ]);
  if (url.includes('/repos/o/mtga/traffic/clones'))
    return ok({ count: 5, uniques: 3, clones: [{ timestamp: '2026-12-10T00:00:00Z', count: 2, uniques: 1 }, { timestamp: '2026-12-11T00:00:00Z', count: 3, uniques: 2 }] });
  if (url.includes('/repos/o/mtga/traffic/views'))
    return ok({ count: 40, uniques: 9, views: [{ timestamp: '2026-12-11T00:00:00Z', count: 40, uniques: 9 }] });
  return new Response('{"message":"Not Found"}', { status: 404 });
};
const ghEnv: Env = { ...env, GITHUB_REPOS: '{"mtgatutor":"o/mtga","yomudoom":"o/missing","Bad App":"o/x","evil":"../x"}' };
check('github repos filtered', JSON.stringify(githubRepos(ghEnv)) === '[["mtgatutor","o/mtga"],["yomudoom","o/missing"]]');

const noToken = await collectGithub(ghEnv, fakeGithub, Date.parse('2026-12-11T03:17:00Z'));
check('github downloads without token', noToken[0].downloads === 12 && noToken[0].releases === 2 && noToken[0].traffic === 'skipped: no GITHUB_TOKEN');
check('github repo error isolated', !!noToken[1].error && noToken[1].error.includes('404'));
check('github no auth header without token', seenAuth.every((a) => a === ''));

mtgaV2 = 10;
const withToken = await collectGithub({ ...ghEnv, GITHUB_TOKEN: 'ghp_test' }, fakeGithub, Date.parse('2026-12-12T03:17:00Z'));
check('github traffic collected', withToken[0].traffic === 'ok' && seenAuth.includes('Bearer ghp_test'));
await collectGithub({ ...ghEnv, GITHUB_TOKEN: 'ghp_test' }, fakeGithub, Date.parse('2026-12-12T09:00:00Z')); // same day again: idempotent
const trafficRows = sqlite.prepare("SELECT COUNT(*) AS n, SUM(count) AS c FROM github_traffic WHERE app='mtgatutor' AND kind='clones'").get() as { n: number; c: number };
check('github traffic idempotent', trafficRows.n === 2 && trafficRows.c === 5);

const ghSum = await (await call('/admin/summary?from=2026-12-12&to=2026-12-31', { headers: auth })).json();
const g = ghSum.apps.mtgatutor.github;
check('github summary downloads', g.downloads_total === 15 && g.downloads_in_range === 3);
check('github summary traffic', g.clones === 0 && g.views === 0); // traffic days are 10th and 11th, outside the range
const ghAll = await (await call('/admin/summary?from=2026-12-01', { headers: auth })).json();
check('github summary full range', ghAll.apps.mtgatutor.github.clones === 5 && ghAll.apps.mtgatutor.github.views_daily_uniques === 9 && ghAll.all.github.downloads_total === 15);
check('github collect needs admin', (await call('/admin/github/collect', { method: 'POST' })).status === 401);

// READ_TOKEN and /admin/github/series
const readAuth = { Authorization: `Bearer ${env.READ_TOKEN}` };
const callGh = (path: string, init: RequestInit = {}) => worker.fetch(new Request(`https://w.test${path}`, init), ghEnv);
check('read token reads summary', (await callGh('/admin/summary', { headers: readAuth })).status === 200);
check('read token reads github series', (await callGh('/admin/github/series', { headers: readAuth })).status === 200);
check('read token blocked on post pix', (await callGh('/admin/pix', { method: 'POST', body: JSON.stringify({ count: 1 }), headers: { 'Content-Type': 'application/json', ...readAuth } })).status === 401);
check('read token blocked on post collect', (await callGh('/admin/github/collect', { method: 'POST', headers: readAuth })).status === 401);

const seriesFull = await (await callGh('/admin/github/series?from=2026-12-01&to=2026-12-31', { headers: readAuth })).json();
check('series repos from env', seriesFull.repos.mtgatutor === 'o/mtga' && seriesFull.repos.yomudoom === 'o/missing');
check('series first_snapshot', seriesFull.first_snapshot === '2026-12-11');
check(
  'series downloads deltas',
  seriesFull.downloads.length === 2 &&
    seriesFull.downloads[0].day === '2026-12-11' &&
    seriesFull.downloads[0].cumulative === 12 &&
    seriesFull.downloads[0].delta === 0 &&
    seriesFull.downloads[1].day === '2026-12-12' &&
    seriesFull.downloads[1].cumulative === 15 &&
    seriesFull.downloads[1].delta === 3
);
check('series traffic rows', seriesFull.traffic.length === 3 && seriesFull.traffic[0].kind === 'clones');
check(
  'series releases latest',
  seriesFull.releases.some((r: { app: string; tag: string; cumulative: number }) => r.app === 'mtgatutor' && r.tag === 'v2' && r.cumulative === 10) &&
    seriesFull.releases.some((r: { app: string; tag: string; cumulative: number }) => r.app === 'mtgatutor' && r.tag === 'v1' && r.cumulative === 5)
);

const seriesSlice = await (await callGh('/admin/github/series?from=2026-12-12&to=2026-12-31', { headers: readAuth })).json();
check(
  'series slice keeps delta from prior snapshot',
  seriesSlice.downloads.length === 1 && seriesSlice.downloads[0].day === '2026-12-12' && seriesSlice.downloads[0].delta === 3
);

const seriesDefault = await (await callGh('/admin/github/series', { headers: readAuth })).json();
const defSpan = Math.round((Date.parse(`${seriesDefault.range.to}T00:00:00Z`) - Date.parse(`${seriesDefault.range.from}T00:00:00Z`)) / 86400000) + 1;
check('series default 30 days', defSpan === 30);

check('series invalid from', (await callGh('/admin/github/series?from=bad', { headers: readAuth })).status === 400);
check('series impossible calendar day', (await callGh('/admin/github/series?from=2026-02-30&to=2026-03-01', { headers: readAuth })).status === 400);
check('series from after to', (await callGh('/admin/github/series?from=2026-12-15&to=2026-12-10', { headers: readAuth })).status === 400);
check('series exceeds 366 days', (await callGh('/admin/github/series?from=2025-01-01&to=2026-12-31', { headers: readAuth })).status === 400);

// FCM push registration & delivery
check('push register needs auth', (await post('/admin/push/register', JSON.stringify({ token: 'fcm-token-0123456789-abcdef' }))).status === 401);
check('push register rejects short token', (await post('/admin/push/register', JSON.stringify({ token: 'short' }), readAuth)).status === 400);
check(
  'push register with read token',
  (await post('/admin/push/register', JSON.stringify({ token: 'fcm-device-token-valid-0123456789' }), readAuth)).status === 200
);
check(
  'push register second token for cleanup test',
  (await post('/admin/push/register', JSON.stringify({ token: 'fcm-device-token-stale-0123456789' }), readAuth)).status === 200
);

const { privateKey } = generateKeyPairSync('rsa', { modulusLength: 2048 });
const saJson = JSON.stringify({
  project_id: 'repopulse-test',
  client_email: 'fcm@repopulse-test.iam.gserviceaccount.com',
  private_key: privateKey.export({ type: 'pkcs8', format: 'pem' }).toString(),
});
const fcmCalls: { url: string; body: string }[] = [];
const fakeFcmFetch = async (url: string, init?: RequestInit) => {
  const body = String(init?.body ?? '');
  fcmCalls.push({ url, body });
  if (url.includes('oauth2.googleapis.com')) {
    return new Response(JSON.stringify({ access_token: 'mock-oauth-token', expires_in: 3600 }), { status: 200 });
  }
  if (body.includes('fcm-device-token-stale')) {
    return new Response(JSON.stringify({ error: { status: 'NOT_FOUND', details: [{ errorCode: 'UNREGISTERED' }] } }), { status: 404 });
  }
  return new Response(JSON.stringify({ name: 'projects/repopulse-test/messages/1' }), { status: 200 });
};
const pushRes = await notifyDonation(
  { ...ghEnv, FCM_SERVICE_ACCOUNT: saJson },
  { app: 'mtgatutor', method: 'stripe', currency: 'BRL', amountMinor: 2000 },
  fakeFcmFetch
);
check('fcm sends to valid device and prunes unregistered token', pushRes.sent === 1 && pushRes.removed === 1);
check(
  'fcm payload carries donation data and channel',
  fcmCalls.some((c) => c.url.includes('repopulse-test/messages:send') && c.body.includes('"channel_id":"donations"') && c.body.includes('"method":"stripe"'))
);
const remainingDevices = sqlite.prepare('SELECT token FROM push_devices').all() as { token: string }[];
check('fcm stale token deleted from db', remainingDevices.length === 1 && remainingDevices[0].token === 'fcm-device-token-valid-0123456789');

check('push unregister with read token', (await call('/admin/push/register', {
  method: 'DELETE',
  body: JSON.stringify({ token: 'fcm-device-token-valid-0123456789' }),
  headers: { 'Content-Type': 'application/json', ...readAuth },
})).status === 200);
check('push test blocked for read token', (await post('/admin/push/test', '{}', readAuth)).status === 401);
check('push test returns 502 without FCM_SERVICE_ACCOUNT', (await post('/admin/push/test', '{}', auth)).status === 502);
check('push devices empty after unregister', sqlite.prepare('SELECT COUNT(*) AS n FROM push_devices').get()?.n === 0);

// Privacy: nothing personal reaches the database
const dump = JSON.stringify([
  sqlite.prepare('SELECT * FROM support_events').all(),
  sqlite.prepare('SELECT * FROM support_payments').all(),
  sqlite.prepare('SELECT * FROM processed_events').all(),
]);
check('no PII stored', !/x@y\.z|p@q\.r|Someone|member-1/.test(dump));

// Moxfield read-only CORS proxy
const proxyCors = await call('/proxy/moxfield/v2/decks/search-sfw', { method: 'OPTIONS' });
check('moxfield proxy CORS preflight', proxyCors.status === 204 && proxyCors.headers.get('Access-Control-Allow-Origin') === '*');
const proxyBadPath = await call('/proxy/moxfield/v2/admin/users', { method: 'GET' });
check('moxfield proxy rejects unsupported paths', proxyBadPath.status === 404);
let proxiedUrl = '';
const fakeMoxfieldFetch = async (url: string | URL | Request) => {
  proxiedUrl = String(url);
  return new Response(JSON.stringify({ pageNumber: 1, data: [] }), { status: 200 });
};
const proxyOk = await handleMoxfieldProxy(
  new Request('https://w.test/proxy/moxfield/v2/decks/search-sfw?pageNumber=1&fmt=brawl'),
  fakeMoxfieldFetch as typeof fetch
);
check(
  'moxfield proxy forwards allowlisted path with query and CORS',
  proxyOk.status === 200 &&
    proxiedUrl === 'https://api2.moxfield.com/v2/decks/search-sfw?pageNumber=1&fmt=brawl' &&
    proxyOk.headers.get('Access-Control-Allow-Origin') === '*'
);

console.log(failed ? `\n${failed} check(s) failed` : '\nall checks passed');
process.exit(failed ? 1 : 0);
