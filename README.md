# MtgaTutor

A companion app for Magic: The Gathering players. Build and analyze decks, track your collection, plan wildcards, explore the lore, and sync your Arena data from your PC.

**English** · [Português](#português)

## Screenshots

| Explore Moxfield | Deck Forge |
| --- | --- |
| [![Explore Moxfield decks with what you're missing](docs/screenshots/explore.png)](docs/screenshots/explore.png?raw=true) | [![Deck Forge building a Brawl deck from your collection](docs/screenshots/forge.png)](docs/screenshots/forge.png?raw=true) |

| Commanders (EDHREC) | Cards |
| --- | --- |
| [![EDHREC commander rankings](docs/screenshots/commanders.png)](docs/screenshots/commanders.png?raw=true) | [![Card search with filters](docs/screenshots/cards.png)](docs/screenshots/cards.png?raw=true) |

| Deck Guides | Lore & Planeswalkers |
| --- | --- |
| [![Deck Guides](docs/screenshots/guides.png)](docs/screenshots/guides.png?raw=true) | [![Multiverse Chronicles](docs/screenshots/lore.png)](docs/screenshots/lore.png?raw=true) |

## Download

Android: grab the latest `MtgaTutor-vX.apk` from the [Releases page](https://github.com/Marco-arch/MtgaTutor/releases). Allow installation from unknown sources when Android asks.

## Features

- **Deck analysis**: curve, mana base, card roles and legality checks, plus a deck trimmer and a deck forge.
- **Collection tracking**: see what you own, what you can craft now, and how close you are to completing each set.
- **Wildcard Planner**: decide which wildcards to spend on which decks.
- **Explore and recommend**: browse popular Moxfield lists and EDHREC commanders, and get deck recommendations for your collection.
- **Natural-language card search**: write queries like "cheap creatures" or "removal" instead of Scryfall syntax.
- **Deck Guides** and **Multiverse Chronicles**: archetype explanations and the lore of the Magic multiverse.
- **English and Portuguese**: pick the language on the welcome screen or from the language menu (globe icon) in the header.
- **Android app**: the same app packaged with Capacitor.

## Sync with MTG Arena (optional)

The app can read your Arena data from a log file on your PC. A helper script in `pc-sync/` sends it to a private GitHub Gist so the web and Android versions can read it too.

To enable cloud sync you need a GitHub personal access token that can use the Gists API. The app stores the token in your browser’s local storage and uses it to read and write one private Gist in your account. Never share it.

## Data sources and credits

- Card data and images: [Scryfall](https://scryfall.com). Scryfall's API is used under its usage guidelines.
- Popular decks: [Moxfield](https://www.moxfield.com). Moxfield may rate-limit requests (HTTP 429); when that happens the app asks you to retry in about 30 seconds, and it caches results for 5 minutes.
- Commander data: [EDHREC](https://edhrec.com), read from its public JSON data.

MtgaTutor is not affiliated with, endorsed, sponsored, or approved by Wizards of the Coast, Scryfall, Moxfield, or EDHREC. Magic: The Gathering, its card names, artwork, mana symbols, and lore are trademarks and copyrighted property of Wizards of the Coast LLC. This is unofficial fan content, made under Wizards' Fan Content Policy. It is not produced by or endorsed by Wizards of the Coast.

## Getting started

Requirements: Node.js 20.19 or newer (or 22.12 or newer), as required by Vite 8.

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

More detail in [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md).

## License

This project is released under the [MIT License](LICENSE). The license covers the code only; card data, images and other Wizards of the Coast content are not covered by it.

---

## Português

Um app de apoio para jogadores de Magic: The Gathering. Monte e analise decks, acompanhe sua coleção, planeje seus curingas, explore a lore e sincronize os dados do Arena a partir do PC.

[English](#mtgatutor) · **Português**

Os prints estão [no início da página](#screenshots).

### Download

Android: baixe o `MtgaTutor-vX.apk` mais recente na [página de Releases](https://github.com/Marco-arch/MtgaTutor/releases). Quando o Android pedir, permita a instalação de fontes desconhecidas.

### Funcionalidades

- **Análise de decks**: curva, base de mana, funções das cartas e legalidade, além de um enxugador de deck e a Forja de Deck.
- **Coleção**: veja o que você tem, o que dá para montar agora e quanto falta para completar cada set.
- **Planejador de Curingas**: decida em quais cartas e decks gastar seus curingas.
- **Explorar e recomendar**: listas populares do Moxfield, comandantes do EDHREC e recomendações de decks para a sua coleção.
- **Busca de cartas em linguagem natural**: escreva "criaturas baratas" ou "remoção" em vez da sintaxe do Scryfall.
- **Guias de Decks** e **Crônicas do Multiverso**: arquétipos explicados e a lore do multiverso de Magic.
- **Inglês e português**: escolha o idioma na tela de boas-vindas ou no menu de idioma (ícone de globo) no topo.
- **App Android**: o mesmo app empacotado com Capacitor.

### Sincronizar com o MTG Arena (opcional)

O app pode ler os dados do Arena a partir de um arquivo de log no seu PC. Um script em `pc-sync/` envia esses dados para um Gist privado do GitHub, para que as versões web e Android também possam lê-los.

Para ativar a sincronização na nuvem, você precisa de um token de acesso pessoal do GitHub com permissão para a API de Gists. O app guarda o token no armazenamento local do navegador e o usa para ler e gravar um Gist privado na sua conta. Nunca compartilhe esse token.

### Fontes de dados e créditos

- Dados e imagens das cartas: [Scryfall](https://scryfall.com), usado conforme as regras de uso da API.
- Decks populares: [Moxfield](https://www.moxfield.com). O Moxfield pode limitar requisições (HTTP 429); nesse caso o app pede para tentar de novo em cerca de 30 segundos e guarda os resultados por 5 minutos.
- Dados de comandantes: [EDHREC](https://edhrec.com), a partir dos dados JSON públicos.

O MtgaTutor não tem vínculo com a Wizards of the Coast, o Scryfall, o Moxfield ou o EDHREC, nem é endossado, patrocinado ou aprovado por eles. Magic: The Gathering, os nomes das cartas, ilustrações, símbolos de mana e a lore são marcas e propriedade da Wizards of the Coast LLC. Este é um conteúdo de fã não oficial, feito sob a Fan Content Policy da Wizards, e não é produzido nem endossado pela Wizards of the Coast.

### Como rodar

Requisitos: Node.js 20.19 ou mais recente (ou 22.12 ou mais recente), exigido pelo Vite 8.

```bash
npm install
npm run dev        # servidor de desenvolvimento em http://localhost:5173
npm run build      # checa tipos e gera o build de produção
npm run lint
```

Build Android:

```bash
npm run build
npx cap sync android
cd android
./gradlew assembleDebug
```

O APK fica em `android/app/build/outputs/apk/debug/`. Detalhes da arquitetura (em inglês) em [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md).

### Licença

Projeto sob a [Licença MIT](LICENSE). A licença cobre apenas o código; dados de cartas, imagens e demais conteúdos da Wizards of the Coast não estão incluídos.
