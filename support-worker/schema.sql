-- donation-metrics: aggregated, anonymous counters shared by several apps. No identifiers, IPs or personal data are stored.

-- Layer A: button/screen interactions sent by the app, one row per day and event.
-- total   = every occurrence
-- uniques = occurrences flagged by the app as the first time this install generated the event
CREATE TABLE IF NOT EXISTS support_events (
  day     TEXT    NOT NULL,             -- YYYY-MM-DD (UTC)
  app     TEXT    NOT NULL,             -- app id sent by the app (must be in ALLOWED_APPS)
  event   TEXT    NOT NULL,             -- support_view | donate_click_patreon | donate_click_stripe | donate_copy_pix
  method  TEXT    NOT NULL,             -- none | patreon | stripe | pix
  total   INTEGER NOT NULL DEFAULT 0,
  uniques INTEGER NOT NULL DEFAULT 0,
  PRIMARY KEY (day, app, event)
);

-- Layer B: confirmed payments (webhooks) and manual Pix reconciliation, aggregated per day.
CREATE TABLE IF NOT EXISTS support_payments (
  day          TEXT    NOT NULL,        -- YYYY-MM-DD (UTC)
  app          TEXT    NOT NULL,        -- app id, or 'shared' when the payment can't be tied to one app
  method       TEXT    NOT NULL,        -- stripe | patreon | pix
  source       TEXT    NOT NULL,        -- webhook | manual
  currency     TEXT    NOT NULL,        -- ISO 4217, upper case
  count        INTEGER NOT NULL DEFAULT 0,
  amount_minor INTEGER NOT NULL DEFAULT 0, -- sum in minor units (cents)
  PRIMARY KEY (day, app, method, source, currency)
);

-- Webhook idempotency: Stripe event ids and keyed hashes (never raw ids) for Patreon.
CREATE TABLE IF NOT EXISTS processed_events (
  id          TEXT    PRIMARY KEY,
  received_at INTEGER NOT NULL
);

-- Layer D: public GitHub numbers, collected once a day by the cron trigger (GITHUB_REPOS maps app -> owner/repo).
-- Cumulative downloads of release assets (checksums and signatures excluded) per release, as read on that day.
-- Downloads in a period = cumulative at the end of it minus cumulative just before it.
CREATE TABLE IF NOT EXISTS github_downloads (
  day        TEXT    NOT NULL,          -- YYYY-MM-DD (UTC) of the snapshot
  app        TEXT    NOT NULL,
  tag        TEXT    NOT NULL,          -- release tag
  cumulative INTEGER NOT NULL DEFAULT 0,
  PRIMARY KEY (day, app, tag)
);

-- Daily clones and page views as reported by GitHub (it only keeps 14 days, so they are copied here).
-- uniques = distinct cloners/visitors on that day, as counted by GitHub; no identifiers are received.
CREATE TABLE IF NOT EXISTS github_traffic (
  day     TEXT    NOT NULL,             -- YYYY-MM-DD (UTC)
  app     TEXT    NOT NULL,
  kind    TEXT    NOT NULL,             -- clones | views
  count   INTEGER NOT NULL DEFAULT 0,
  uniques INTEGER NOT NULL DEFAULT 0,
  PRIMARY KEY (day, app, kind)
);

-- FCM device tokens for owner push notifications (no personal identifiers).
CREATE TABLE IF NOT EXISTS push_devices (
  token      TEXT    PRIMARY KEY,
  updated_at INTEGER NOT NULL
);
