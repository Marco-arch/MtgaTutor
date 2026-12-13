# MtgaTutor architecture

Internal package name: `mtga_deck_hub`.

## 1. Purpose

MtgaTutor is a web and Android app (via Capacitor) for **Magic: The Gathering Arena (MTGA)** players and for constructed, Commander and Brawl formats. It brings together:

- **Collection and inventory sync from MTGA**, read from the PC's `Player.log` and game memory: owned cards, wildcards, gold, gems, vault progress and match history.
- **Craftability checks** against real **Moxfield** decks and **EDHREC** / **Commander Spellbook** recommendations, showing what you already own and how many wildcards you still need.
- **Deck building, tuning and playtesting**: mana curve, mana base, legality, substitutions and mulligan/matchup guides.
- **A Magic lore encyclopedia**: chapter timeline, character gallery, planes atlas and glossary.

## 2. Tech stack

| Layer | Technologies |
| :--- | :--- |
| **Frontend** | React 19, TypeScript, Vite, Tailwind CSS 4, `lucide-react` |
| **Mobile** | Capacitor 8 (`@capacitor/core`, `@capacitor/android`, `@capacitor/app`) with `CapacitorHttp` for direct requests to external APIs |
| **Data sources** | Scryfall API (cards, art, rulings, flavor text), Moxfield (deck search and import), EDHREC (commanders and synergies), Commander Spellbook (combos) |
| **Local storage** | `localStorage` + IndexedDB offline cache (`offlineDb.ts`, `scryfallImageCache.ts`) + cloud sync (`cloudSync.ts`) |
| **Quality** | `oxlint`, `tsc -b`, Playwright (`scripts/qa-homologator.mjs`) for end-to-end checks on mobile (`390x844`) and desktop (`1280x800`) |
| **i18n** | The UI source is written in Portuguese; in English mode [`src/i18n/domTranslator.ts`](../src/i18n/domTranslator.ts) swaps rendered text using the dictionary [`src/i18n/en.json`](../src/i18n/en.json), built by `scripts/i18n-extract.mjs` and `scripts/i18n-build.mjs` |

## 3. Screens and navigation (`src/components/`)

Navigation lives in [App.tsx](../src/App.tsx) and [SidebarNav.tsx](../src/components/SidebarNav.tsx), with the Android back gesture supported (`app:backButton`). On phones the sidebar becomes a bottom bar plus a "More" menu.

### Discover & Meta
- **Explore Moxfield** (`explore`, [ScryfallFilterBar.tsx](../src/components/ScryfallFilterBar.tsx), [MoxfieldDeckCard.tsx](../src/components/MoxfieldDeckCard.tsx)): searches public Moxfield decks with Scryfall-style filters and checks craftability against your collection in the background.
- **Commanders (EDHREC)** (`commanders_hub`, [CommanderHubView.tsx](../src/components/CommanderHubView.tsx)): commander rankings with synergies, themes, budget and Arena-only filters.
- **Recommend Decks** (`recommend`, [BrawlRecommenderView.tsx](../src/components/BrawlRecommenderView.tsx)): suggests decks and commanders based on the cards you own.
- **Deck Guides** ([DeckGuidesView.tsx](../src/components/DeckGuidesView.tsx)): archetypes explained for beginners, meta lists, budget versions and adaptation to your collection.
- **Cards** (`cards`, [CardCatalogView.tsx](../src/components/CardCatalogView.tsx)): searchable card catalog with color, type, rarity, role and ownership filters, plus natural-language search.

### My Library
- **My Decks** (`my_decks`, [DeckView.tsx](../src/components/DeckView.tsx)): local and imported decks, with editor, stats ([DeckAnalysis.tsx](../src/components/DeckAnalysis.tsx)) and match history ([DeckMatchHistoryPanel.tsx](../src/components/DeckMatchHistoryPanel.tsx)).
- **Deck Forge** ([deckForge/DeckForgeView.tsx](../src/components/deckForge/DeckForgeView.tsx)): builds a 100-card Brawl deck using only the cards you own, with competitive goals per role.
- **My Collection** (`collection`, [CollectionView.tsx](../src/components/CollectionView.tsx), [CollectionBinderView.tsx](../src/components/CollectionBinderView.tsx), [CollectionSetProgress.tsx](../src/components/CollectionSetProgress.tsx)): synced collection, binder mode by set and completion per set.
- **Favorite Cards** (`favorites`, [FavoritesView.tsx](../src/components/FavoritesView.tsx)).

### Universe & Strategy
- **Lore & Planeswalkers** (`lore`, [LoreView.tsx](../src/components/LoreView.tsx)): see section 5.
- **Wildcard Planner** (`wildcard_planner`, [WildcardPlannerView.tsx](../src/components/WildcardPlannerView.tsx)): ranks crafts by return per wildcard and recommends packs ([packRecommender.ts](../src/services/packRecommender.ts)).
- **Account Dashboard** (`account_dashboard`, [AccountDashboardView.tsx](../src/components/AccountDashboardView.tsx)): gold, gems, wildcards, vault and match metrics.

### Tools
- **Support the app** (`support`, [SupportView.tsx](../src/components/SupportView.tsx), [support.ts](../src/services/support.ts)): voluntary Patreon / Stripe / Pix support, a one-time note 180 days after first use, and anonymous counters (with app id `mtgatutor`) sent to the shared `donation-metrics` worker in [`support-worker/`](../support-worker/README.md) when `VITE_SUPPORT_METRICS_URL` is set at build time.
- **Life Counter** ([LifeCounterModal.tsx](../src/components/LifeCounterModal.tsx)), **Search Guide** ([SearchSyntaxGuideView.tsx](../src/components/SearchSyntaxGuideView.tsx)), **Sync & Offline** ([CollectionModal.tsx](../src/components/CollectionModal.tsx)) and the **App tour** ([OnboardingModal.tsx](../src/components/OnboardingModal.tsx)).

### Shared modals and components
- [CardDetailModal.tsx](../src/components/CardDetailModal.tsx): card zoom, double-faced cards, legality, synergies, Spellbook combos, rulings, substitutions and a link to the character's lore.
- [PlaytestModal.tsx](../src/components/PlaytestModal.tsx): opening-hand simulator (including the Bo1 hand smoother) and draws.
- [DeckOptimizerModal.tsx](../src/components/DeckOptimizerModal.tsx) and [VaultOptimizerModal.tsx](../src/components/VaultOptimizerModal.tsx).
- [ImportModal.tsx](../src/components/ImportModal.tsx) and [ExportModal.tsx](../src/components/ExportModal.tsx): MTG Arena and Moxfield formats.
- [LanguageSwitcher.tsx](../src/components/LanguageSwitcher.tsx): English / Portuguese switch in the header and in the tour.

## 4. Services (`src/services/`)

| Area | Modules | Responsibility |
| :--- | :--- | :--- |
| **Collection & MTGA logs** | `mtgaLogParser.ts`, `collectionStorage.ts`, `pcLogWatcher.ts`, `quickPairSync.ts`, `matchHistoryStorage.ts`, `accountDashboard.ts` | Reads inventory, collection by `grpId` and matches; syncs over the local network or a pairing code. |
| **Cloud & offline** | `cloudSync.ts`, `fullBackup.ts`, `offlineDb.ts`, `favoritesStorage.ts` | Full JSON backup, automatic sync and a local database for offline use. |
| **Decks & analysis** | `deckStorage.ts`, `deckParser.ts`, `deckExporter.ts`, `deckBuilderEngine.ts`, `deckBuilderStore.ts`, `deckCollectionAdapter.ts`, `deckDiff.ts`, `analysisEngine.ts` | Deck CRUD, builder state, mana curve, colors and version comparison. |
| **Rules, mana & tuning** | `deckLegality.ts`, `deckValidator.ts`, `legalityAuditor.ts`, `manaOptimizer.ts`, `deckOptimizer.ts`, `playtestEngine.ts`, `mulliganGuide.ts`, `matchupGuide.ts` | Format validation (Standard, Historic, Explorer, Timeless, Alchemy, Brawl), land recommendations and game simulation. |
| **Economy & crafting** | `backgroundCraftScanner.ts`, `wildcardPlanner.ts`, `vaultOptimizer.ts`, `packRecommender.ts` | Queued craftability scans of Moxfield decks, wildcard plan and booster recommendations. |
| **Scryfall, Moxfield & EDHREC** | `scryfall.ts`, `scryfallImageCache.ts`, `scryfallQueryEngine.ts`, `moxfieldSearch.ts`, `moxfieldImporter.ts`, `metaDecksCatalog.ts`, `commanderHubService.ts`, `commanderSpellbook.ts`, `brawlRecommender.ts`, `synergyService.ts`, `cardSubstitutions.ts`, `cardMechanics.ts`, `naturalSearch.ts` | Batched Scryfall queries, image cache, Moxfield/EDHREC/Spellbook lookups, synergy clusters, functional substitutes and natural-language search. |

## 5. Lore (`src/data/` and `LoreView.tsx`)

Data lives in [loreData.ts](../src/data/loreData.ts) and related files in `src/data/`, shown by [LoreView.tsx](../src/components/LoreView.tsx) in accessible tabs (`role="tablist"`):

1. **Chronicles (26 eras)**: from the Primordial Era (Elder Dragons, Thran Empire) to the 2026 storylines, in a chapter reader with epigraph, narrative, key events and previous/next navigation.
2. **Planeswalkers & Legends**: a spotlight inspired by the Arena avatar gallery, with bio, personality, current dilemma, signature quote and a full dossier (timeline, deeds, allies, rivals, flavor-text quotes from Scryfall and every card with ownership badges).
3. **Planes (20)**: from Dominaria, Ravnica and Innistrad to Bloomburrow, Duskmourn and the Edge of Eternities, with post-Omenpaths status, factions and characters.
4. **Glossary (14 terms)**: the Spark, Oldwalkers vs. Neowalkers, the Mending, the Blind Eternities, Halo, Omenpaths and more.
5. **Card Lore**: search the story behind any card.

## 6. PC sync (`pc-sync/`) and scripts (`scripts/`)

- **`pc-sync/`**: PowerShell scripts that read MTG Arena on the PC and send the collection and matches to the phone or browser.
  - **Automatic sync (recommended):** `Instalar-SyncAutomatico.ps1 -Code <code>` creates a hidden logon task that runs the sync script in the background. While MTGA is open it reads the full collection from memory every 5 minutes and, when it changes, publishes it on the pairing channel (ntfy.sh). The app applies it automatically. It writes a log under `%LOCALAPPDATA%\MtgaTutor\`. Remove with `-Remover`.
  - The **Update collection** button (Sync & Offline) sends a request the background sync checks every 10 s; it reads MTGA right away and replies on the main channel.
- **`scripts/`**:
  - [qa-homologator.mjs](../scripts/qa-homologator.mjs): Playwright suite that starts `vite preview`, runs the main flows on mobile and desktop and audits horizontal overflow, `NaN`/`undefined` leaks, broken images and console errors.
  - [i18n-extract.mjs](../scripts/i18n-extract.mjs) and [i18n-build.mjs](../scripts/i18n-build.mjs): extract untranslated strings and rebuild the English dictionary.
  - [test-log-parser.ts](../scripts/test-log-parser.ts) and [verify-core.ts](../scripts/verify-core.ts): parser and core checks.

## 7. Build and Android

- **Web build and lint:** `npm run build` (`tsc -b && vite build`) and `npm run lint` (`oxlint`).
- **End-to-end QA:** `npm run qa` (Playwright).
- **Android APK:**
  1. Bump `versionCode` and `versionName` in [android/app/build.gradle](../android/app/build.gradle).
  2. Run `npm run build` and `npx cap sync android`.
  3. Build with `gradlew assembleDebug` inside `android/` (needs the Android SDK set in `android/local.properties` or `ANDROID_HOME`).
