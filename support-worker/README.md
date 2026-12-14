# donation-metrics

One Cloudflare Worker + D1 shared by **all apps** that offer voluntary support (MtgaTutor, YomuDoom, …).
It keeps **anonymous, aggregated** numbers about the support screens and the donations they lead to.
It never stores IPs, names, emails, card data or member ids.

Live at `https://donation-metrics.marcoalmeida1223.workers.dev`.

| Layer | Route | What it counts |
| :--- | :--- | :--- |
| A — interactions | `POST /event` `{ app, event, unique }` | `support_view`, `donate_click_patreon`, `donate_click_stripe`, `donate_copy_pix`, per day and app: `total` and `uniques` (first time on that install) |
| B — confirmed payments | `POST /webhooks/stripe` | `checkout.session.completed` with `payment_status = paid`, verified with `Stripe-Signature` (HMAC-SHA256, 5 min tolerance) |
| B — confirmed payments | `POST /webhooks/patreon` | `members:pledge:create`, and `members:create` for active patrons, verified with `X-Patreon-Signature` (HMAC-MD5) |
| B — Pix (manual) | `POST /admin/pix` | Pix payments reconciled by hand from the bank statement |
| C — report | `GET /admin/summary?from=YYYY-MM-DD&to=YYYY-MM-DD` | Per app and overall: interactions, unique installs, confirmed payments, amounts, conversion, GitHub numbers |
| C — series | `GET /admin/github/series?from=YYYY-MM-DD&to=YYYY-MM-DD` | Daily GitHub traffic, daily download cumulative/deltas, monitored `repos`, and latest release totals (max 366 days; defaults to last 30 days) |
| C — push | `POST` / `DELETE /admin/push/register` | Register or remove an FCM device token (`READ_TOKEN` or `ADMIN_TOKEN`) for instant donation pushes |
| C — push test | `POST /admin/push/test` | Send a test FCM push to registered devices (`ADMIN_TOKEN`) without recording a payment |
| D — GitHub | cron `17 3 * * *` (UTC), or `POST /admin/github/collect` | Per app repo in `GITHUB_REPOS`: release downloads (checksums/signatures excluded), daily clones and page views |
| Proxy | `GET /proxy/moxfield/v2/*` | Read-only CORS proxy for allowlisted Moxfield v2 endpoints (`decks/search-sfw`, `decks/all/:id`, `cards/search`) used by the web app |

## Adding a new app

Nothing to configure in Stripe, Patreon or Cloudflare besides one variable:

1. Add the app id to `ALLOWED_APPS` in `wrangler.toml` (e.g. `"mtgatutor,yomudoom,newapp"`) and run `npx wrangler deploy`.
2. In the app, send `POST https://donation-metrics.marcoalmeida1223.workers.dev/event` with JSON
   `{"app":"newapp","event":"support_view","unique":true}`. Fire-and-forget, short timeout, ignore failures.
   `unique` = first time this install sends that event (keep a flag on the device; never send an id).
3. Optional: if the app has a GitHub repo, add `"newapp":"owner/repo"` to `GITHUB_REPOS`, deploy, then run
   `POST /admin/github/collect` once. Clones and views need `GITHUB_TOKEN` to reach that repo.
4. Optional: give the app its own Stripe Payment Link and map it in `STRIPE_PAYMENT_LINKS`
   (`{"plink_...":"newapp"}`) so its payments are attributed to it instead of `shared`.

## Attribution

- Interactions always carry the app id.
- Stripe payments go to the app mapped to their Payment Link (each app has its own link); unmapped links go to `shared`.
- Patreon has one creator page for every app, so its payments always go to `shared`.
- Manual Pix entries take an optional `app`; without it they go to `shared`.

`all` in the summary adds everything up, so overall conversion is always available.

## Secrets (kept locally, loaded in one command)

All secrets live in `~/.donation-metrics.env` on the developer machine, outside every repository:

```
ADMIN_TOKEN=...              # random, at least 24 chars; full access to /admin/*
READ_TOKEN=...               # random, at least 24 chars; read-only access to GET /admin/*
STRIPE_WEBHOOK_SECRET=whsec_...
PATREON_WEBHOOK_SECRET=...
GITHUB_TOKEN=github_pat_...  # optional, for clones/views
```

To (re)load them into the Worker, convert to JSON and use `wrangler secret bulk` (the repo's maintainer
does this with a short Node one-liner that writes a temp JSON file and deletes it afterwards).

| Variable | Kind | Purpose |
| :--- | :--- | :--- |
| `ADMIN_TOKEN` | secret | Bearer token for all `/admin/*` routes (read + write) |
| `READ_TOKEN` | secret | Read-only bearer token (`>= 24` chars) accepted on `GET /admin/*` routes |
| `STRIPE_WEBHOOK_SECRET` | secret | Signing secret of the Stripe webhook destination |
| `PATREON_WEBHOOK_SECRET` | secret | Secret of the Patreon webhook |
| `GITHUB_TOKEN` | secret | Optional. Fine-grained token, repository permission **Administration: read-only** on the repos in `GITHUB_REPOS`. Without it only downloads are collected |
| `FCM_SERVICE_ACCOUNT` | secret | Optional. Firebase Service Account JSON (`{ project_id, client_email, private_key }`) to send FCM v1 push notifications on confirmed donations |
| `ALLOWED_APPS` | var | App ids accepted on `/event` |
| `STRIPE_PAYMENT_LINKS` | var | JSON map Payment Link id → app id |
| `GITHUB_REPOS` | var | JSON map app id → `owner/repo` collected daily |
| `PATREON_CURRENCY` | var | Campaign currency (Patreon member payloads carry none). Default `USD` |

## Deploy from scratch

```bash
cd support-worker
npx wrangler login
npx wrangler d1 create donation-metrics          # copy the database_id into wrangler.toml
npx wrangler d1 execute donation-metrics --remote --file=schema.sql
npx wrangler deploy
# then load the secrets from ~/.donation-metrics.env (see above)
```

Webhooks (already configured):
- **Stripe** → Workbench → Webhooks → destination `donation-metrics`, snapshot payload,
  `https://donation-metrics.marcoalmeida1223.workers.dev/webhooks/stripe`, event `checkout.session.completed`.
- **Patreon** → Portal → Webhooks → `https://donation-metrics.marcoalmeida1223.workers.dev/webhooks/patreon`,
  triggers `members:create` and `members:pledge:create`.

Retries are safe: Stripe events are deduplicated by event id; Patreon by a keyed hash of the member id
and month (both events of one new patron count once). The hash cannot be reversed without the webhook secret.

## Reading the numbers

```bash
curl -H "Authorization: Bearer $ADMIN_TOKEN" "https://donation-metrics.marcoalmeida1223.workers.dev/admin/summary?from=2026-12-01"
```

`conversion_rate` = confirmed payments ÷ unique installs that clicked that method.

Record a Pix you received (amount in centavos):

```bash
curl -X POST -H "Authorization: Bearer $ADMIN_TOKEN" -H "Content-Type: application/json" \
  -d '{"app":"mtgatutor","day":"2026-12-12","count":1,"amount_minor":1000,"currency":"BRL"}' \
  https://donation-metrics.marcoalmeida1223.workers.dev/admin/pix
```

Ready-made SQL (`npx wrangler d1 execute donation-metrics --remote --command "..."`):

```sql
-- interactions per app and method
SELECT app, method, SUM(total) AS clicks, SUM(uniques) AS unique_installs FROM support_events GROUP BY app, method;
-- confirmed payments per app, method and currency
SELECT app, method, source, currency, SUM(count) AS payments, SUM(amount_minor) / 100.0 AS amount
FROM support_payments GROUP BY app, method, source, currency;
```

## GitHub numbers

GitHub only exposes release download totals (cumulative) and the last 14 days of clones and views, so the
cron copies them every day: `github_downloads` keeps one cumulative value per release per day, `github_traffic`
one row per day with GitHub's `count` and `uniques`. In the summary:

- `downloads_in_range` = cumulative at the end of the range minus cumulative before it. A range that starts
  before the first snapshot puts all earlier downloads in it.
- `clones_daily_uniques` / `views_daily_uniques` add up per-day uniques: one person on two days counts twice.
- "Download ZIP" of the source code is not reported by GitHub and cannot be counted.
- If the cron misses more than 14 days, clones/views of the missed days are lost; downloads are not.

## Limits

- **Pix**: the key is static, so there is no automatic confirmation. `donate_copy_pix` only says someone
  copied the key; real Pix payments count only after manual reconciliation (`/admin/pix`).
- **Uniques** come from a flag on the device: reinstalling or clearing app data counts again.
- `/event` is public and write-only. Anyone could inflate interaction counters; payment counts are
  unaffected because they require a valid signature. Add a Cloudflare rate-limiting rule if this matters.
- A payment is not linked to a click; conversion is a ratio of totals, not a per-user funnel.

## Tests

```bash
npm run test:support-worker   # from the MtgaTutor repo root; uses node:sqlite as a D1 stand-in
```
