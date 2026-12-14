# MtgaTutor

A companion app for Magic: The Gathering players. Build and analyze decks, track your collection, plan wildcards, explore the lore, and sync your Arena data from your PC.

**English** · [Português](#português) · [Support the project](#support)

## Screenshots

| Explore Moxfield | Deck Forge |
| --- | --- |
| [![Explore Moxfield decks with what you're missing](docs/screenshots/explore.png)](docs/screenshots/explore.png?raw=true) | [![Deck Forge building a Brawl deck from your collection](docs/screenshots/forge.png)](docs/screenshots/forge.png?raw=true) |

| Commanders (EDHREC) | Card Search |
| --- | --- |
| [![EDHREC commander rankings](docs/screenshots/commanders.png)](docs/screenshots/commanders.png?raw=true) | [![Card search with filters](docs/screenshots/cards.png)](docs/screenshots/cards.png?raw=true) |

| Deck Guides | Lore & Planeswalkers |
| --- | --- |
| [![Deck Guides](docs/screenshots/guides.png)](docs/screenshots/guides.png?raw=true) | [![Multiverse Chronicles](docs/screenshots/lore.png)](docs/screenshots/lore.png?raw=true) |

| Deck Trim vs. EDHREC Average | Collection Binder |
| --- | --- |
| [![Deck trim comparing your deck with the commander's EDHREC average](docs/screenshots/deck-trim.png)](docs/screenshots/deck-trim.png?raw=true) | [![Collection shown as a card binder](docs/screenshots/binder.png)](docs/screenshots/binder.png?raw=true) |

| Wildcard Planner | Account Dashboard |
| --- | --- |
| [![Wildcard Planner ranking crafts by return](docs/screenshots/wildcards.png)](docs/screenshots/wildcards.png?raw=true) | [![MTG Arena account dashboard](docs/screenshots/dashboard.png)](docs/screenshots/dashboard.png?raw=true) |

## Download & Web App

- **Web**: open [marco-arch.github.io/MtgaTutor](https://marco-arch.github.io/MtgaTutor/) directly in your browser.
- **Android**: grab the latest `MtgaTutor-vX.apk` from the [Releases page](https://github.com/Marco-arch/MtgaTutor/releases). Allow installation from unknown sources when Android asks.

## Features

- **Deck analysis**: curve, mana base, card roles and legality checks, plus a deck trimmer and a deck forge.
- **Collection tracking**: see what you own, what you can craft now, and how close you are to completing each set.
- **Wildcard Planner**: decide which wildcards to spend on which decks.
- **Explore and recommend**: browse popular Moxfield lists and EDHREC commanders, and get deck recommendations for your collection.
- **Natural-language card search**: write queries like "cheap creatures" or "removal" instead of Scryfall syntax.
- **Deck Guides** and **Multiverse Chronicles**: archetype explanations and the lore of the Magic multiverse.
- **English and Portuguese**: pick the language on the welcome screen or from the language menu (globe icon) in the header.
- **Android app**: the same app packaged with Capacitor.

## Support

MtgaTutor is free and stays complete without donations. If you want to help:

- [Patreon](https://www.patreon.com/MarcoAlmeidaArch) (monthly)
- [Stripe](https://buy.stripe.com/dRm9ASfKs52d3Qgfdr0Fi01) (one-time)
- Pix (Brazil): `46da2cde-87ae-4a33-bc58-be969767dfa9`

The same options are in the app under **Support the app** in the sidebar (More). Donations unlock nothing.
The app may count, anonymously and in aggregate, how often the support buttons are used; see
[PRIVACY.md](PRIVACY.md) and [support-worker/README.md](support-worker/README.md).

## Sync with MTG Arena (optional)

**You don't need to install anything to use MtgaTutor.** Explore, Commanders, Deck Guides, Cards, Lore and deck import all work on their own. Syncing only adds your own collection and wildcards, so the app can tell you what you can build.

There are two ways to bring your collection in. Start with the first one.

**1. Import your log file (no install, recommended)**

1. In MTG Arena, go to Options → Account and turn on **Detailed Logs (Plugin Support)**, then restart the game.
2. In MtgaTutor, open **Sync & Offline** and choose **Import Player.log**.
3. Pick the file at `%USERPROFILE%\AppData\LocalLow\Wizards Of The Coast\MTGA\Player.log`.

The file is read inside the app and is not uploaded anywhere. The log doesn't always list every card you own, so the collection may be partial.

**2. PC companion script (advanced, optional)**

For a complete collection that updates on its own, `pc-sync/` has an open-source PowerShell script. Only use it if you're comfortable running scripts on your PC, and read it first: it's plain text.

What it does:
- Reads `Player.log` and, while MTG Arena is open, reads the game's memory (read-only) to get your full collection. It never changes the game or its files.
- Sends the result to the app through your pairing code (a short-lived message on [ntfy.sh](https://ntfy.sh)). Anyone who knows the code can read that snapshot, so don't share it.
- Optionally saves a backup to a private GitHub Gist in your own account, if you give it a GitHub token with the Gist scope.

What it doesn't do: it needs no admin rights and installs nothing unless you choose automatic sync, which you can remove with `Instalar-SyncAutomatico.ps1 -Remover`.

Reading game memory is a gray area in Wizards' terms of service. Use the script at your own risk.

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

The APK is written to `android/app/build/outputs/apk/debug/`. Published releases are built with `./gradlew assembleRelease`, signed with a key kept outside the repo (see `android/app/build.gradle`).

## Project structure

- `src/components/`: React views and UI components
- `src/services/`: deck analysis, search, Scryfall and sync logic
- `src/data/`: static guides and lore content
- `src/i18n/`: English translation dictionary and language switch
- `scripts/i18n*`: tools that extract strings and build the English dictionary
- `pc-sync/`: PC helper that reads the Arena log and syncs it
- `support-worker/`: `donation-metrics`, a Cloudflare Worker shared by several apps for anonymous support metrics and donation webhooks

More detail in [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md).

## License

This project is released under the [MIT License](LICENSE). The license covers the code only; card data, images and other Wizards of the Coast content are not covered by it.

---

## Português

Um app de apoio para jogadores de Magic: The Gathering. Monte e analise decks, acompanhe sua coleção, planeje seus curingas, explore a lore e sincronize os dados do Arena a partir do PC.

[English](#mtgatutor) · **Português**

Os prints estão [no início da página](#screenshots).

### Download e Web App

- **Web**: acesse [marco-arch.github.io/MtgaTutor](https://marco-arch.github.io/MtgaTutor/) direto no navegador.
- **Android**: baixe o `MtgaTutor-vX.apk` mais recente na [página de Releases](https://github.com/Marco-arch/MtgaTutor/releases). Quando o Android pedir, permita a instalação de fontes desconhecidas.

### Funcionalidades

- **Análise de decks**: curva, base de mana, funções das cartas e legalidade, além de um enxugador de deck e a Forja de Deck.
- **Coleção**: veja o que você tem, o que dá para montar agora e quanto falta para completar cada set.
- **Planejador de Curingas**: decida em quais cartas e decks gastar seus curingas.
- **Explorar e recomendar**: listas populares do Moxfield, comandantes do EDHREC e recomendações de decks para a sua coleção.
- **Busca de cartas em linguagem natural**: escreva "criaturas baratas" ou "remoção" em vez da sintaxe do Scryfall.
- **Guias de Decks** e **Crônicas do Multiverso**: arquétipos explicados e a lore do multiverso de Magic.
- **Inglês e português**: escolha o idioma na tela de boas-vindas ou no menu de idioma (ícone de globo) no topo.
- **App Android**: o mesmo app empacotado com Capacitor.

### Apoio

O MtgaTutor é gratuito e continua completo sem doações. Para ajudar:

- [Patreon](https://www.patreon.com/MarcoAlmeidaArch) (mensal)
- [Stripe](https://buy.stripe.com/dRm9ASfKs52d3Qgfdr0Fi01) (única)
- Pix (chave aleatória): `46da2cde-87ae-4a33-bc58-be969767dfa9`

As mesmas opções estão no app em **Apoie o app** no menu lateral (Mais). Doações não liberam nada. O app pode contar, de
forma anônima e agregada, o uso dos botões de apoio; veja [PRIVACY.md](PRIVACY.md).

### Sincronizar com o MTG Arena (opcional)

**Você não precisa instalar nada para usar o MtgaTutor.** Explorar, Comandantes, Guias de Decks, Cartas, Lore e importação de decks funcionam sozinhos. A sincronização só adiciona a sua coleção e seus curingas, para o app dizer o que você consegue montar.

Há duas formas de trazer a coleção. Comece pela primeira.

**1. Importar o arquivo de log (sem instalar nada, recomendado)**

1. No MTG Arena, vá em Opções → Conta, ative **Detailed Logs (Plugin Support)** e reinicie o jogo.
2. No MtgaTutor, abra **Sync & Offline** e escolha **Importar Player.log**.
3. Selecione o arquivo em `%USERPROFILE%\AppData\LocalLow\Wizards Of The Coast\MTGA\Player.log`.

O arquivo é lido dentro do app e não é enviado para lugar nenhum. O log nem sempre lista todas as cartas que você tem, então a coleção pode ficar parcial.

**2. Script de apoio no PC (avançado, opcional)**

Para ter a coleção completa e atualizada sozinha, a pasta `pc-sync/` tem um script PowerShell de código aberto. Só use se você se sente à vontade rodando scripts no seu PC, e leia antes: é texto puro.

O que ele faz:
- Lê o `Player.log` e, com o MTG Arena aberto, lê a memória do jogo (só leitura) para pegar a coleção completa. Nunca altera o jogo nem seus arquivos.
- Envia o resultado para o app pelo seu código de pareamento (uma mensagem temporária no [ntfy.sh](https://ntfy.sh)). Quem souber o código consegue ler esse retrato, então não compartilhe.
- Opcionalmente salva um backup num Gist privado da sua conta do GitHub, se você der a ele um token do GitHub com permissão de Gist.

O que ele não faz: não pede permissão de administrador e não instala nada, a menos que você escolha o sync automático, que pode ser removido com `Instalar-SyncAutomatico.ps1 -Remover`.

Ler a memória do jogo é uma área cinzenta nos termos de uso da Wizards. Use o script por sua conta e risco.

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

O APK fica em `android/app/build/outputs/apk/debug/`. As releases publicadas usam `./gradlew assembleRelease`, assinadas com uma chave fora do repo (veja `android/app/build.gradle`). Detalhes da arquitetura (em inglês) em [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md).

### Licença

Projeto sob a [Licença MIT](LICENSE). A licença cobre apenas o código; dados de cartas, imagens e demais conteúdos da Wizards of the Coast não estão incluídos.
