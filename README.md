# MtgaTutor

A companion app for Magic: The Gathering players. Build and analyze decks, track your collection, plan wildcards, explore the lore, and sync your Arena data from your PC.

## Features

- **Deck analysis**: curve, mana base, card roles and legality checks, plus a deck trimmer and a deck forge.
- **Collection tracking**: see what you own, what you can craft now, and how close you are to completing each set.
- **Wildcard Planner**: decide which wildcards to spend on which decks.
- **Explore and recommend**: browse popular Moxfield lists and EDHREC commanders, and get deck recommendations for your collection.
- **Natural-language card search**: write queries like "cheap creatures" or "removal" instead of Scryfall syntax.
- **Deck Guides** and **Multiverse Chronicles**: archetype explanations and the lore of the Magic multiverse.
- **English and Portuguese**: switch the interface with the **EN/PT** button in the header.
- **Android app**: the same app packaged with Capacitor.

## Sync with MTG Arena (optional)

The app can read your Arena data from a log file on your PC. A helper script in `pc-sync/` sends it to a private GitHub Gist so the web and Android versions can read it too.

To enable cloud sync you need a GitHub personal access token with the `gist` scope. The token is stored only in your browser and is used to read and write your own private Gist. Never share it.

## Data sources and credits

- Card data and images: [Scryfall](https://scryfall.com). Scryfall's API is used under its usage guidelines.
- Popular decks: [Moxfield](https://www.moxfield.com), read from public pages. Requests are rate-limited, so the app caches results.
- Commander data: [EDHREC](https://edhrec.com), read from public pages.

MtgaTutor is not affiliated with, endorsed, sponsored, or approved by Wizards of the Coast, Scryfall, Moxfield, or EDHREC. Magic: The Gathering, its card names, artwork, mana symbols, and lore are trademarks and copyrighted property of Wizards of the Coast LLC. This is unofficial fan content, made under Wizards' Fan Content Policy. It is not produced by or endorsed by Wizards of the Coast.

## Getting started

Requirements: Node.js 20 or newer.

```bash
npm install
npm run dev        # start the dev server at http://localhost:5173
npm run build      # type-check and build for production
npm run lint
```

## Android build

```bash
npm run build
npx cap sync android
cd android
./gradlew assembleDebug
```

The APK is written to `android/app/build/outputs/apk/debug/`.

## Project structure

- `src/components/`: React views and UI components
- `src/services/`: deck analysis, search, Scryfall and sync logic
- `src/data/`: static guides and lore content
- `src/i18n/`: English translation dictionary and language switch
- `scripts/i18n*`: tools that extract strings and build the English dictionary
- `pc-sync/`: PC helper that reads the Arena log and syncs it

## License

No license has been chosen yet. All rights reserved by the author until one is added.
