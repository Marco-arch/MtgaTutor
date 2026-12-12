# MtgaTutor support worker

Cloudflare Worker + D1 that keeps **anonymous, aggregated** numbers about the voluntary support
screen and the donations it leads to. It never stores IPs, names, emails, card data or member ids.

| Layer | Route | What it counts |
| :--- | :--- | :--- |
| A — interactions | `POST /event` | `support_view`, `donate_click_patreon`, `donate_click_stripe`, `donate_copy_pix`, per day: `total` and `uniques` (first time on that install) |
| B — confirmed payments | `POST /webhooks/stripe` | `checkout.session.completed` with `payment_status = paid`, verified with `Stripe-Signature` (HMAC-SHA256, 5 min tolerance) |
| B — confirmed payments | `POST /webhooks/patreon` | `members:pledge:create`, and `members:create` for active patrons, verified with `X-Patreon-Signature` (HMAC-MD5) |
| B — Pix (manual) | `POST /admin/pix` | Pix payments you reconcile by hand from your bank statement |
| C — report | `GET /admin/summary?from=YYYY-MM-DD&to=YYYY-MM-DD` | Per method: interactions, unique installs, confirmed payments, amounts, conversion |

## Deploy

```bash
cd support-worker
npx wrangler login
npx wrangler d1 create mtgatutor-support          # copy the database_id into wrangler.toml
npx wrangler d1 execute mtgatutor-support --remote --file=schema.sql
npx wrangler secret put ADMIN_TOKEN               # random, at least 24 chars (e.g. openssl rand -hex 32)
npx wrangler secret put STRIPE_WEBHOOK_SECRET     # whsec_... from the Stripe endpoint
npx wrangler secret put PATREON_WEBHOOK_SECRET    # secret shown on the Patreon webhook
npx wrangler deploy
```

Then, in the app repo, create `.env.local` with `VITE_SUPPORT_METRICS_URL=https://<worker>.workers.dev`
and rebuild the web app / APK. Without that variable the app sends nothing.

### Variables

| Name | Kind | Purpose |
| :--- | :--- | :--- |
| `ADMIN_TOKEN` | secret | Bearer token for `/admin/*` (rejected if shorter than 24 chars) |
| `STRIPE_WEBHOOK_SECRET` | secret | Signing secret of the Stripe webhook endpoint |
| `PATREON_WEBHOOK_SECRET` | secret | Secret of the Patreon webhook |
| `STRIPE_PAYMENT_LINK_ID` | var | Optional `plink_...`: count only checkouts from the donation Payment Link |
| `PATREON_CURRENCY` | var | Campaign currency (Patreon member payloads carry none). Default `USD` |
| `VITE_SUPPORT_METRICS_URL` | app build env | Worker URL used by the app |

### Webhooks

- **Stripe** → Developers → Webhooks → add endpoint `https://<worker>/webhooks/stripe`, event `checkout.session.completed`.
- **Patreon** → Creator portal → Webhooks → `https://<worker>/webhooks/patreon`, triggers `members:pledge:create` and `members:create`.

Retries are safe: Stripe events are deduplicated by event id; Patreon by a keyed hash of the member id
and month (both events of one new patron count once). The hash cannot be reversed without the webhook secret.

## Reading the numbers

```bash
curl -H "Authorization: Bearer $ADMIN_TOKEN" "https://<worker>/admin/summary?from=2026-12-01&to=2026-12-31"
```

`conversion_rate` = confirmed payments ÷ unique installs that clicked that method.

Record a Pix you received (amount in centavos):

```bash
curl -X POST -H "Authorization: Bearer $ADMIN_TOKEN" -H "Content-Type: application/json" \
  -d '{"day":"2026-12-12","count":1,"amount_minor":1000,"currency":"BRL"}' https://<worker>/admin/pix
```

Ready-made SQL (`npx wrangler d1 execute mtgatutor-support --remote --command "..."`):

```sql
-- interactions per method
SELECT method, SUM(total) AS clicks, SUM(uniques) AS unique_installs FROM support_events GROUP BY method;
-- confirmed payments per method and currency
SELECT method, source, currency, SUM(count) AS payments, SUM(amount_minor) / 100.0 AS amount FROM support_payments GROUP BY method, source, currency;
-- conversion per method
SELECT e.method, SUM(e.uniques) AS unique_clicks,
       (SELECT COALESCE(SUM(count), 0) FROM support_payments p WHERE p.method = e.method) AS payments
FROM support_events e WHERE e.method <> 'none' GROUP BY e.method;
```

## Limits

- **Pix**: the key is static, so there is no automatic confirmation. `donate_copy_pix` only says someone
  copied the key; real Pix payments count only after manual reconciliation (`/admin/pix`). A dynamic Pix
  API (with its own webhook) could later write to the same `support_payments` table with `source = 'webhook'`.
- **Uniques** come from a flag on the device: reinstalling or clearing app data counts again.
- `/event` is public and write-only. Anyone could inflate the interaction counters; payment counts are
  unaffected because they require a valid signature. Add a Cloudflare rate-limiting rule if this matters.
- A Stripe or Patreon payment is not linked to a click; conversion is a ratio of totals, not a per-user funnel.

## Tests

```bash
npm run test:support-worker   # from the repo root; uses node:sqlite as a D1 stand-in
```
