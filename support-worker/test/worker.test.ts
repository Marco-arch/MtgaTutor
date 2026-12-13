/**
 * End-to-end check of the Worker against the real schema, using node:sqlite as a D1 stand-in.
 * Run: npx tsx support-worker/test/worker.test.ts
 */
import { readFileSync } from 'node:fs';
import { createHmac } from 'node:crypto';
import { DatabaseSync } from 'node:sqlite';
import worker, { type D1Database, type Env } from '../src/index.ts';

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

// Privacy: nothing personal reaches the database
const dump = JSON.stringify([
  sqlite.prepare('SELECT * FROM support_events').all(),
  sqlite.prepare('SELECT * FROM support_payments').all(),
  sqlite.prepare('SELECT * FROM processed_events').all(),
]);
check('no PII stored', !/x@y\.z|p@q\.r|Someone|member-1/.test(dump));

console.log(failed ? `\n${failed} check(s) failed` : '\nall checks passed');
process.exit(failed ? 1 : 0);
