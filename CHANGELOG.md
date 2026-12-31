# Changelog

## 9.63 — 2026-12-31

### Fixed
- **Lore quotes are now real**: character quotes come straight from the flavor text of a card signed by that character, with the card and set shown, in Portuguese when that printing exists. The previous quotes were not from the cards they named. Characters without a signed card no longer show a quote.
- **Chapter epigraphs** written for the app are now labeled as unofficial instead of being credited to characters.

## 9.62 — 2026-12-31

### Fixed
- **Mana Base**: color odds now follow Frank Karsten's method (they assume you drew your lands and measure only the colors), so the percentages and the ideal number of sources are realistic. Cards are rated only after every land is counted, which removes the false 0% results. Hybrid and Phyrexian costs, X spells, and lands that fetch any basic are now handled correctly.
- **Account Dashboard winrate**: uses the same ranked season record as My Decks instead of a handful of individually logged matches.
- **Account Dashboard colors and rarities**: missing card data is now loaded by the dashboard itself, with progress shown, instead of only after opening the Collection.
- Win and loss letters now follow the app language (W/L in English, V/D in Portuguese).

## 9.61 — 2026-12-31

### Improved
- **One filter bar everywhere**: Explore, Recommended, Commanders, Deck Guides, Card Search, My Decks, Collection, Favorites, and Wildcards now share the same filter bar, in the same order and with the same gold highlight. On phones the filters fold behind a **Filters** button that shows how many are active.
- **Same color rule**: selecting colors now always means exactly those colors in every list (Deck Forge still filters within the commander's colors). Card Search and Favorites also share the Multicolor option.
- **Consistent names**: "Clear filters", "Craftable now", "Arena only", "Set", and format names now read the same on every screen, and the Portuguese texts use a single word for wildcards and for the Vault.
- **Clear filters** also restores the default sorting.

## 9.60 — 2026-12-31

### Fixed
- **Backup now includes favorites**: full backups were always saved with an empty favorites list. Restoring one of those older backups no longer erases the current favorites.
- **Cards without data**: cards that had an image but no type, rarity, or color are now completed automatically. They no longer show up as colorless in the Collection filter.
- **Mixed lists**: changing a filter while more results were loading no longer mixes the previous filter's results into the new list (Commanders, Recommended, and Card Search).
- **My Decks**: search also finds decks by the cards inside them, "Craftable Now" includes complete decks, and the Colorless filter works.
- **Explore**: "Missing commander" shows every deck that carries that badge, and "Reset Filters" only appears when something was changed.
- **Card Search**: filters now apply to "Favorites Only", "Partner + Companion" returns both groups, Colorless no longer combines with colors, and reset restores the app mode and default order.
- **Collection**: `is:companion` and `is:partner` searches are supported.
- **Wildcards**: the list can be loaded in full, and "Have Wildcard Now" shows only what fits the current balance.
- **Deck Guides**: the Meta tab ranks popular lists instead of recently edited personal decks.
- **Recommended**: owned commanders are no longer skipped when loading more, and a rate-limited search is no longer remembered as empty.
- **Commanders**: the monthly ranking works together with colors, four-color combinations are supported, colors always match the exact identity, My Collection lists every owned commander, and the screen follows the MTGA / Paper mode. Filters are hidden where they have no effect.

## 9.59 — 2026-12-24

### Added
- **Deck Forge Blink / Flicker filter**: added a dedicated **Blink / Flicker** mechanic filter chip in Deck Forge (with subtypes for immediate return, end-step return, repeatable/engine, target/other permanents, and self-blink), craftable Scryfall fallback support, and `blink` / `flicker` natural-language search keywords.

## 9.58 — 2026-12-19

### Improved
- **Explore and Moxfield rate limits (HTTP 429)**: when one endpoint is rate-limited, the app now tries the other proxies instead of giving up. The last good result list is kept on the device and shown with a notice when Moxfield is limiting searches, and the app retries automatically with a countdown (a "Retry now" button is still available). The background craftability scan now pauses while the main list loads or during the 429 cooldown, and retries the limited batch instead of skipping it.
- **Changing the language keeps the current screen**: the reload after switching PT/EN now reopens the same tab instead of going back to Explore.

### Fixed
- **Playtest lands that enter tapped**: tapped lands (gainlands, triomes, "unless you control two or more other lands", fastlands, checklands, battlebond lands in 1v1) now enter tapped and no longer count as available mana on the turn they are played; shocklands are assumed to be paid.
- **Deck Forge trim/improve buttons**: inside the Forge the buttons now say "Apply to draft" (they never touched the saved deck), the trim button stays disabled until the cuts are ready, and the modal keeps a fixed height on phones so the button no longer moves while it loads.
- **Mobile layout**: the language menu no longer goes off the left edge of the screen, basic land names in the Forge panel are no longer truncated, and the Playtest title and zone headers no longer get squeezed.
- **English translation**: added missing strings for Forge toasts, the over-limit warning, the swap dialog and the load-deck button.
- Changelog order of 9.56 and 9.57.

## 9.57 — 2026-12-19

### Added
- **Deck Forge full analysis & optimization suite**:
  - **Smart Trim (`Cortar p/ 100` / `Trim to 100`)**: when a Forge draft exceeds 100 cards, a prominent trim button opens `DeckOptimizerModal` (`trim_brawl`) to suggest cuts by role, mana curve, mechanic tags, card locks, and EDHREC benchmarks, applying the cuts directly to the active Forge draft.
  - **Improve Deck (`Melhorar` / `Improve`)**: opens `DeckOptimizerModal` (`improve_deck`) directly inside Deck Forge to replace missing or weak cards with owned alternatives from your collection.
  - **Full Deck Analysis (`Analisar` / `Analyze`)**: opens the complete `DeckAnalysis` modal (mana curve, mana base, combos, synergy clusters, legality audit, and upgrade path) for the active Forge draft, with 1-click card additions back into the draft.
  - **Playtest (`Playtest`)**: opens `PlaytestModal` (Bo1 opening hand & turn simulator) directly from Deck Forge.
  - **Single-card Swap (`Trocar`)**: added a swap button on list items in `ForgeDeckPanel` and wired `onFindSubstitutions` inside `CardDetailModal` to find similar cards in the same role and color identity (prioritizing owned cards).

## 9.56 — 2026-12-19

### Improved
- **Deck Forge deck panel counter**: replaced the sticky top bar in the deck panel with a compact floating pill (`total/100` + limit status + back-to-top button) at the bottom of the panel that only appears when you scroll past the main counter, keeping the top of the panel clean and unobstructed.

## 9.55 — 2026-12-19

### Fixed
- **Quick Deck Builder floating bar**: no longer appears automatically on app startup when an active builder deck was saved from a previous session; it now only appears during the current session after adding/removing a card, creating a deck, or selecting a builder deck, and stays hidden once dismissed.

## 9.54 — 2026-12-19

### Added
- **My Decks view modes**: added **List** (new default), **Compact** (2-column mobile / 4-column desktop grid), and **Cards** (detailed banner cards) view switcher in `MyDecksFilterBar`, persisted across sessions, making it much faster to scan large deck collections at a glance.

### Fixed
- **My Decks English pluralization**: fixed `"saved decks"` counter label in `MyDecksFilterBar` so it no longer renders `"decks saveds"` in English.

## 9.53 — 2026-12-19

### Improved
- **Deck Forge card removal**: replaced the small corner `X` button on visual deck tiles with a dedicated full-width **Remove** bar below each card image (and moved basic land `-`/`+` controls below the art) to prevent accidental card opens, plus a **Quick remove** 1-tap toggle in the deck cards header.
- **Deck Forge sticky total & limit status**: pinned the card counter (`total/100`), progress bar, and limit badge (`At limit` / `X left` / `X over`) at the top of the deck panel while scrolling, and added the limit status badge to the collapsed mobile deck bar.
- **Deck Forge smart scroll navigation**: added section quick-jump pills (`Top`, `Targets`, `Curve`, `Lands`, `Cards`) inside the deck panel and a floating scroll control bar (`Filters`, `Missing` when active, `Top`, and live `total/100` count on desktop) that appears when scrolling down the Forge catalog.

## 9.52 — 2026-12-19

### Fixed
- **Deck Forge standalone type/tribe search**: typing a single type or tribe word (such as `planeswalker`, `dragon`, `artifact`) now searches both card type and rules text (`o:` / full-text match) instead of restricting to `t:...` only, so cards that reference planeswalkers or other types in their rules text also appear. Use `t:planeswalker` or the **Card type** filter for type-only, and `o:planeswalker` for text-only.

## 9.51 — 2026-12-19

### Fixed
- **Natural-language / rules-text search**: phrases containing rules-text context words (such as `"all lands are island"`, `"target creature"`, `"lands you control"`, etc.) are no longer misconverted into card-type filters (`t:land`, `t:creature`), so cards like *Stormtide Leviathan* appear in search results as expected.

## 9.50 — 2026-12-19

### Fixed
- **Card image loading performance across all modules**:
  - `offlineDb`: `getOfflineImageUrl` now caches the set of stored image keys in memory (`getAllKeys()` once) and reads matching records in a single parallel IndexedDB transaction instead of 4 sequential transactions per card.
  - `CardImage`: prioritizes `card.image_uris` / Scryfall CDN URLs before falling back to `/cards/arena/:id`, eliminating sequential 100ms-per-card API delays on synced Arena decks.
  - `DeckView`: renders `fullDeck.cards` and `fullDeck.commander` so enriched cards use their batched CDN URLs immediately.

## 9.49 — 2026-12-19

### Fixed
- **Offline support in Deck Forge & Card Lookup**:
  - `collectionCardPool`: checks the local offline Scryfall DB before hitting the network when resolving collection by card names, and no longer marks cards as missing/dead when offline or when network calls fail.
  - `scryfall`: `getCardByName` and `getCardByArenaId` now fall back to the local offline DB when offline or when Scryfall is unreachable (fixing decklist pasting in Forge and ImportModal offline).
  - `ForgeLoadDeckModal`: detects offline state in the Moxfield tab cleanly without firing failed requests, keeping My Decks, Meta Catalog, and Paste List usable offline.

## 9.48 — 2026-12-19

### Added
- **Deck Forge deck loading**:
  - Added a **Load deck** modal in Deck Forge to start from any of your saved/synced decks, import or search decks on Moxfield, pick from the Meta catalog, or paste an MTGA/text decklist.
  - Added an **Open in Forge** action button to the deck detail view so decks from any module (My Decks, Explore, Commanders, Deck Guides, Recommendations, Wildcard Planner, Set Impact) can be sent straight into Deck Forge.
  - Lean Arena-synced cards are enriched automatically on load so mechanics, curve, and filters work immediately while preserving exact basic land counts.

## 9.47 — 2026-12-17

### Fixed
- **Deck Forge basic lands**:
  - Adding/removing basic lands from the card grid or card detail modal now updates `draft.basics` instead of hitting the singleton limit.
  - Added direct numeric input and larger `-`/`+` touch targets in the deck panel, plus `-`/`+` stepper controls directly on basic land tiles in the visual deck view.

## 9.46 — 2026-12-17

### Fixed
- **Deck Forge mobile sheet**: prevented taps/clicks from leaking through to background buttons when the deck drawer is expanded, and portaled the card detail and suggestions modals above the drawer so inspecting a card in the deck opens on top instead of behind it.

## 9.45 — 2026-12-17

### Added
- **Deck Forge search & filters**:
  - Natural-language search in Portuguese and English with `ou` / `OR` support (e.g., `criatura artefato ou artífice`), plus full Scryfall-style syntax (`t:`, `o:`, `kw:`, `otag:`, `mv<=`, `r:`, `-`, `OR`, parentheses), applied to both owned cards and craftable Scryfall searches.
  - New Forge filter dropdowns: **Card color**, **Subtype** (populated dynamically with counts from your eligible collection), and **Keyword** (Flying, Haste, Hexproof, Ward, etc.), plus **Artifact creature**, **Legendary**, **Equipment**, **Aura**, **Vehicle**, and **Saga** in **Card type**, and a **Clear filters** button.

## Unreleased — 2026-12-14

### Added
- `donation-metrics` collects GitHub numbers once a day for every app in `GITHUB_REPOS`: release downloads,
  clones and page views, shown per app in `/admin/summary`. Clones and views need the optional `GITHUB_TOKEN`.
- `donation-metrics`: read-only `READ_TOKEN` for `GET /admin/*` routes and `GET /admin/github/series` for daily
  GitHub traffic, download deltas and per-release totals.
- `donation-metrics`: read-only `GET /proxy/moxfield/v2/*` CORS proxy for the web build on GitHub Pages.
- Web app published via GitHub Pages (`https://marco-arch.github.io/MtgaTutor/`), plus visible `Sync` label fix in the header.
- `donation-metrics`: FCM v1 push notifications on confirmed Stripe, Patreon, and manual Pix donations
  (`POST/DELETE /admin/push/register`, `FCM_SERVICE_ACCOUNT`).

## 9.35 — 2026-12-12

### Changed
- Patreon link moved to https://www.patreon.com/MarcoAlmeidaArch (the old page address no longer exists).
- MtgaTutor's Stripe button uses its own Payment Link, so Stripe donations are attributed to MtgaTutor.
- The support screen states that Patreon, Stripe and Pix all go to the same person, the developer.

## 9.34 — 2026-12-12

### Changed
- Support metrics moved to `donation-metrics`, one shared Worker for all apps: events now carry the app id
  (`mtgatutor`), payments are split per app when a Stripe Payment Link is mapped, otherwise counted as `shared`.

## 9.33 — 2026-12-12

### Changed
- Support worker deployed; release builds now send the anonymous support counters.

## 9.32 — 2026-12-12

### Added
- **Support the app** screen (sidebar → More): monthly support on Patreon, one-time donation on Stripe
  (both open in the browser) and a Pix key that is copied with one tap. Support is voluntary and unlocks nothing.
- A one-time, dismissible support note shown 180 days after first use (or after updating to this version).
- Anonymous, aggregated counters for the support screen and buttons, sent only when the build sets
  `VITE_SUPPORT_METRICS_URL`.
- `support-worker/`: Cloudflare Worker + D1 for interaction counters, signed Stripe/Patreon webhooks,
  manual Pix reconciliation and a token-protected summary.
- `PRIVACY.md`.
