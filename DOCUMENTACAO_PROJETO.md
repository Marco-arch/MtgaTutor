# MtgaTutor (`mtga_deck_hub`) — Documentação Completa do Projeto

## 1. Propósito do Projeto

O **MtgaTutor** é um aplicativo web e Android (via Capacitor) voltado para jogadores de **Magic: The Gathering Arena (MTGA)** e formatos construídos/Commander/Brawl. Seu propósito é centralizar em um único lugar:

- **Sincronização real da coleção e inventário do MTGA** a partir do `Player.log` do PC (cartas possuídas, Wildcards, Ouro, Gemas, Progresso do Vault e histórico de partidas).
- **Descoberta e análise de craftabilidade** contra decks reais do **Moxfield** e recomendações do **EDHREC** / **Commander Spellbook**, mostrando exatamente o que você já tem e quantos coringas faltam.
- **Construção, otimização e playtest de decks** com análise de curva de mana, base de terras, legalidade, substituições e guia de mulligan/matchup.
- **Enciclopédia narrativa viva de Magic (Lore)** com linha do tempo em capítulos, galeria de personagens estilo MTGA Avatar, atlas de planos e glossário.

---

## 2. Stack Tecnológica

| Camada | Tecnologias |
| :--- | :--- |
| **Frontend** | React 19, TypeScript 7, Vite 8, Tailwind CSS 4, `lucide-react` |
| **Mobile / Nativo** | Capacitor 8 (`@capacitor/core`, `@capacitor/android`, `@capacitor/app`) com `CapacitorHttp` habilitado para requisições diretas a APIs externas |
| **APIs & Fontes de Dados** | Scryfall API (cartas, artes, rulings, flavor texts), Moxfield (busca/importação de decks), EDHREC (sinergias e comandantes), Commander Spellbook (combos) |
| **Persistência Local** | `localStorage` + IndexedDB/cache offline (`offlineDb.ts`, `scryfallImageCache.ts`) + sincronização em nuvem (`cloudSync.ts`) |
| **Qualidade & QA** | `oxlint` (lint estático), `tsc -b` (checagem de tipos), Playwright (`scripts/qa-homologator.mjs`) para testes E2E em Mobile (`390x844`) e Desktop (`1280x800`) |

---

## 3. Arquitetura de Telas & Navegação (`src/components/`)

A navegação principal é gerenciada por [App.tsx](file:///d:/Antigravity%20IDE/Projetos/MtgaTutor/src/App.tsx) e [SidebarNav.tsx](file:///d:/Antigravity%20IDE/Projetos/MtgaTutor/src/components/SidebarNav.tsx), com 13 abas organizadas em grupos, além de suporte ao gesto nativo de voltar no Android (`app:backButton`):

### Descobrir & Meta
- **Explorar Moxfield** (`explore` — [App.tsx](file:///d:/Antigravity%20IDE/Projetos/MtgaTutor/src/App.tsx), [ScryfallFilterBar.tsx](file:///d:/Antigravity%20IDE/Projetos/MtgaTutor/src/components/ScryfallFilterBar.tsx), [MoxfieldDeckCard.tsx](file:///d:/Antigravity%20IDE/Projetos/MtgaTutor/src/components/MoxfieldDeckCard.tsx)): busca decks públicos no Moxfield, aplica filtros avançados estilo Scryfall e roda verificação de craftabilidade em segundo plano contra a sua coleção.
- **Comandantes (EDHREC)** (`commanders_hub` — [CommanderHubView.tsx](file:///d:/Antigravity%20IDE/Projetos/MtgaTutor/src/components/CommanderHubView.tsx)): dossiê de comandantes com sinergias, temas, filtro *budget*, filtro *Somente Arena* e integração com Moxfield/Construtor.
- **Recomendar Decks** (`recommend` — [BrawlRecommenderView.tsx](file:///d:/Antigravity%20IDE/Projetos/MtgaTutor/src/components/BrawlRecommenderView.tsx)): recomenda decks e comandantes de Brawl/construído com base nas cartas que você já possui.
- **Cartas** (`cards` — [CardCatalogView.tsx](file:///d:/Antigravity%20IDE/Projetos/MtgaTutor/src/components/CardCatalogView.tsx)): catálogo pesquisável de cartas com filtros de cor, tipo, raridade, coleção e posse.

### Minha Biblioteca
- **Meus Decks** (`my_decks` — [MyDecksFilterBar.tsx](file:///d:/Antigravity%20IDE/Projetos/MtgaTutor/src/components/MyDecksFilterBar.tsx), [DeckView.tsx](file:///d:/Antigravity%20IDE/Projetos/MtgaTutor/src/components/DeckView.tsx)): gerenciamento de decks locais e importados, com editor, análise estatística ([DeckAnalysis.tsx](file:///d:/Antigravity%20IDE/Projetos/MtgaTutor/src/components/DeckAnalysis.tsx)) e histórico de partidas ([DeckMatchHistoryPanel.tsx](file:///d:/Antigravity%20IDE/Projetos/MtgaTutor/src/components/DeckMatchHistoryPanel.tsx)).
- **Minha Coleção** (`collection` — [CollectionView.tsx](file:///d:/Antigravity%20IDE/Projetos/MtgaTutor/src/components/CollectionView.tsx), [CollectionBinderView.tsx](file:///d:/Antigravity%20IDE/Projetos/MtgaTutor/src/components/CollectionBinderView.tsx), [CollectionSetProgress.tsx](file:///d:/Antigravity%20IDE/Projetos/MtgaTutor/src/components/CollectionSetProgress.tsx)): visualização da coleção sincronizada, modo fichário por edição e progresso percentual por set.
- **Cartas Favoritas** (`favorites` — [FavoritesView.tsx](file:///d:/Antigravity%20IDE/Projetos/MtgaTutor/src/components/FavoritesView.tsx)): lista rápida de cartas favoritadas para consulta e deckbuilding.

### Multiverso & Guias
- **Lore & Planeswalkers** (`lore` — [LoreView.tsx](file:///d:/Antigravity%20IDE/Projetos/MtgaTutor/src/components/LoreView.tsx)): seção narrativa completa do Multiverso (detalhada na Seção 5).
- **Guia de Pesquisa** (`syntax` — [SearchSyntaxGuideView.tsx](file:///d:/Antigravity%20IDE/Projetos/MtgaTutor/src/components/SearchSyntaxGuideView.tsx)): guia interativo de sintaxe Scryfall.

### Economia & Ferramentas
- **Planejador de Curingas** (`wildcard_planner` — [WildcardPlannerView.tsx](file:///d:/Antigravity%20IDE/Projetos/MtgaTutor/src/components/WildcardPlannerView.tsx)): calcula custo de crafting e recomenda pacotes ([packRecommender.ts](file:///d:/Antigravity%20IDE/Projetos/MtgaTutor/src/services/packRecommender.ts)) para completar decks-alvo.
- **Painel da Conta** (`account_dashboard` — [AccountDashboardView.tsx](file:///d:/Antigravity%20IDE/Projetos/MtgaTutor/src/components/AccountDashboardView.tsx)): exibe recursos do MTGA (Ouro, Gemas, Wildcards, Vault) e métricas de partidas.
- **Contador de Vida** (`life_counter` — [LifeCounterModal.tsx](file:///d:/Antigravity%20IDE/Projetos/MtgaTutor/src/components/LifeCounterModal.tsx)): marcador de vida para partidas presenciais (1v1 / Commander) com trava de scroll.
- **Sync & Offline** (`sync_offline` — [CollectionModal.tsx](file:///d:/Antigravity%20IDE/Projetos/MtgaTutor/src/components/CollectionModal.tsx)): pareamento rápido com PC, importação de `Player.log`, backup completo e download de base offline.

### Modais & Componentes Transversais
- [CardDetailModal.tsx](file:///d:/Antigravity%20IDE/Projetos/MtgaTutor/src/components/CardDetailModal.tsx): inspeção completa de carta com zoom, dupla face, legalidade, **Sinergias**, **Combos (Spellbook)**, **Rulings**, substituição de cartas e botão **Lore: \<Personagem\>**.
- [PlaytestModal.tsx](file:///d:/Antigravity%20IDE/Projetos/MtgaTutor/src/components/PlaytestModal.tsx): simulador de mão inicial (incluindo *hand smoother* Bo1) e compra de turnos.
- [DeckOptimizerModal.tsx](file:///d:/Antigravity%20IDE/Projetos/MtgaTutor/src/components/DeckOptimizerModal.tsx) e [VaultOptimizerModal.tsx](file:///d:/Antigravity%20IDE/Projetos/MtgaTutor/src/components/VaultOptimizerModal.tsx): sugestões de otimização de deck e estratégia de abertura de Vault.
- [ImportModal.tsx](file:///d:/Antigravity%20IDE/Projetos/MtgaTutor/src/components/ImportModal.tsx) e [ExportModal.tsx](file:///d:/Antigravity%20IDE/Projetos/MtgaTutor/src/components/ExportModal.tsx): importação/exportação nos formatos do MTG Arena e Moxfield.
- [CardImage.tsx](file:///d:/Antigravity%20IDE/Projetos/MtgaTutor/src/components/CardImage.tsx), [CardHoverPreview.tsx](file:///d:/Antigravity%20IDE/Projetos/MtgaTutor/src/components/CardHoverPreview.tsx), [ManaSymbols.tsx](file:///d:/Antigravity%20IDE/Projetos/MtgaTutor/src/components/ManaSymbols.tsx), [OwnershipBadge.tsx](file:///d:/Antigravity%20IDE/Projetos/MtgaTutor/src/components/OwnershipBadge.tsx), [MtgaCurrencyIcons.tsx](file:///d:/Antigravity%20IDE/Projetos/MtgaTutor/src/components/MtgaCurrencyIcons.tsx), [MtgaTypeIcons.tsx](file:///d:/Antigravity%20IDE/Projetos/MtgaTutor/src/components/MtgaTypeIcons.tsx).

---

## 4. Módulos de Serviço (`src/services/`)

| Domínio | Módulos | Responsabilidade |
| :--- | :--- | :--- |
| **Coleção & Logs MTGA** | `mtgaLogParser.ts`, `collectionStorage.ts`, `pcLogWatcher.ts`, `quickPairSync.ts`, `matchHistoryStorage.ts`, `accountDashboard.ts` | Extrai inventário, coleção por `grpId` e partidas do `Player.log`; sincroniza via rede local/código de pareamento. |
| **Nuvem & Offline** | `cloudSync.ts`, `fullBackup.ts`, `offlineDb.ts`, `favoritesStorage.ts` | Backup JSON completo, sincronização automática e base local para uso sem internet. |
| **Decks & Análise** | `deckStorage.ts`, `deckParser.ts`, `deckExporter.ts`, `deckBuilderEngine.ts`, `deckBuilderStore.ts`, `deckCollectionAdapter.ts`, `deckDiff.ts`, `analysisEngine.ts` | CRUD de decks, estado global do construtor, cálculo de curva de mana, cores e comparação entre versões. |
| **Regras, Mana & Otimização** | `deckLegality.ts`, `deckValidator.ts`, `legalityAuditor.ts`, `manaOptimizer.ts`, `deckOptimizer.ts`, `playtestEngine.ts`, `mulliganGuide.ts`, `matchupGuide.ts`, `deckNotesStorage.ts` | Validação por formato (Standard, Historic, Explorer, Timeless, Alchemy, Brawl), recomendação de terrenos e simulação de jogo. |
| **Economia & Crafting** | `backgroundCraftScanner.ts`, `wildcardPlanner.ts`, `vaultOptimizer.ts`, `packRecommender.ts` | Escaneamento em fila da craftabilidade dos decks do Moxfield, plano de coringas e recomendação de boosters. |
| **Scryfall, Moxfield & EDHREC** | `scryfall.ts`, `scryfallImageCache.ts`, `scryfallQueryEngine.ts`, `scryfallCardFilter.ts`, `scryfallSets.ts`, `moxfieldSearch.ts`, `moxfieldImporter.ts`, `metaDecksCatalog.ts`, `commanderHubService.ts`, `commanderSpellbook.ts`, `brawlRecommender.ts`, `synergyService.ts`, `synergyClusterEngine.ts`, `cardSubstitutions.ts`, `relatedCards.ts`, `mtgMechanics.ts` | Consultas em lote no Scryfall, cache de CDN, busca no Moxfield/EDHREC/Spellbook, clusters de sinergia e substitutos funcionais. |

---

## 5. Módulo de Lore (`src/data/` & `LoreView.tsx`)

A seção de Lore foi estruturada em dois arquivos de dados — [loreData.ts](file:///d:/Antigravity%20IDE/Projetos/MtgaTutor/src/data/loreData.ts) e [loreSoulData.ts](file:///d:/Antigravity%20IDE/Projetos/MtgaTutor/src/data/loreSoulData.ts) — e apresentada em [LoreView.tsx](file:///d:/Antigravity%20IDE/Projetos/MtgaTutor/src/components/LoreView.tsx) com quatro abas acessíveis (`role="tablist"`):

1. **Crônicas (26 Eras)**:
   - Cobre desde a *Era Primordial* (Ur-Dragão, Dragões Anciãos, Império Thran) até o arco mais recente de 2026 (*Edge of Eternities*, *Lorwyn Eclipsed*, *Secrets of Strixhaven* e *Reality Fracture / Echoverse*).
   - Exibida em **Leitor de Capítulos** (índice lateral com todas as 26 eras + palco de leitura com banner artístico, **epígrafe**, crônica narrativa, cenas visuais clicáveis, eventos-chave, impacto no Multiverso e navegação *Capítulo Anterior / Próximo*).
2. **Planeswalkers & Lendas (62 Personagens)**:
   - **55 Planeswalkers** + **7 Lendas do Multiverso** não-Planeswalkers (**Tam, a Possibilidade**, **Yawgmoth**, **Elesh Norn**, **Gerrard Capashen**, **Niv-Mizzet**, **Valgavoth** e **Loot**).
   - **Palco MTGA Avatar Spotlight**: destaque visual inspirado na galeria de avatares do MTG Arena, exibindo bio narrativa com voz e conflito emocional, traços de personalidade, **Momento Atual** (dilema), citação icônica e botão para abrir o dossiê completo.
   - **Dossiê Completo**: inclui participação na linha do tempo (com salto direto para a Era), *Feitos Importantes*, *Afetos & Aliados*, *Desafetos & Rivais*, **Ecos & Citações nas Cartas** (extraídos dos `flavor_text` reais via Scryfall) e **Todas as Cartas** com badge de posse na coleção.
   - Filtros por tipo (*Planeswalker* / *Lenda*), cor de mana (`W/U/B/R/G`), status da centelha e busca textual.
3. **Planos do Multiverso (20 Planos)**:
   - De *Dominária*, *Ravnica* e *Innistrad* até *Bloomburrow*, *Duskmourn*, *Lorwyn-Shadowmoor* e *A Borda Cósmica (Sothera)*, com status pós-Omenpaths, facções e personagens ligados.
4. **Glossário (14 Termos)**:
   - Conceitos fundamentais (*Centelha*, *Oldwalkers vs. Neowalkers*, *A Emenda*, *Eternidades Cegas*, *Óleo Brilhante*, *Omenpaths*, *A Sentinela*, *Arma do Legado*, *Sylex*, *Titãs Eldrazi*, *Sol Imortal*, *Véu Metálico*, *Halo* e *Arco Metronome*) com filtro por categoria e carta relacionada.

---

## 6. Sincronização com PC (`pc-sync/`) & Scripts (`scripts/`)

- **`pc-sync/`**: contém [Iniciar-Sync.bat](file:///d:/Antigravity%20IDE/Projetos/MtgaTutor/pc-sync/Iniciar-Sync.bat), [MtgaTutor-Sync.ps1](file:///d:/Antigravity%20IDE/Projetos/MtgaTutor/pc-sync/MtgaTutor-Sync.ps1) e `match-history.json`, permitindo que o PC leia o `Player.log` do MTG Arena e envie coleção/partidas para o celular ou navegador.
  - **Sync automático (recomendado):** `Instalar-SyncAutomatico.ps1 -Code <código>` cria uma tarefa oculta no logon que roda `MtgaTutor-Sync.ps1 -Agent`. Com o MTGA aberto, lê a coleção inteira da memória a cada 5 min e, se mudou, publica no código de pareamento (ntfy.sh, `kind: "pc-agent"`). O celular aplica sozinho (substitui a coleção, porque é um retrato completo). Log em `%LOCALAPPDATA%\MtgaTutor\agent.log`. Remover: `-Remover`. O botão **Atualizar coleção** (Sync & Offline) publica um pedido em `mtgatutor-pair-<código>-pc`; o agente confere a cada 10 s, lê o MTGA na hora e responde no tópico principal (anexo `pc-agent`, ou `status:<texto>` se o MTGA estiver fechado). Builds de desenvolvimento não publicam no canal.
- **`scripts/`**:
  - [qa-homologator.mjs](file:///d:/Antigravity%20IDE/Projetos/MtgaTutor/scripts/qa-homologator.mjs): suíte Playwright que inicia `vite preview`, testa 28 fluxos funcionais em Mobile e Desktop e audita overflow horizontal, vazamentos de `NaN/undefined`, imagens quebradas e erros de console.
  - [generate_icons.py](file:///d:/Antigravity%20IDE/Projetos/MtgaTutor/scripts/generate_icons.py), [test-log-parser.ts](file:///d:/Antigravity%20IDE/Projetos/MtgaTutor/scripts/test-log-parser.ts) e [verify-core.ts](file:///d:/Antigravity%20IDE/Projetos/MtgaTutor/scripts/verify-core.ts): utilitários de ícones e verificação de parser/core.

---

## 7. Fluxo de Build, QA e Distribuição Android

- **Build Web & Lint**: `npm.cmd run build` (`tsc -b && vite build`) e `npm.cmd run lint` (`oxlint`).
- **Homologação E2E**: `npm.cmd run qa` (Playwright).
- **APK Android & Telegram** (documentado em [.agent/rules/apk-build-upload.md](file:///d:/Antigravity%20IDE/Projetos/MtgaTutor/.agent/rules/apk-build-upload.md)):
  1. Incrementar `versionCode` e `versionName` em [android/app/build.gradle](file:///d:/Antigravity%20IDE/Projetos/MtgaTutor/android/app/build.gradle).
  2. Rodar `npm.cmd run build` e `npx.cmd cap sync android`.
  3. Compilar com `.\gradlew.bat assembleDebug` dentro de `android/`.
  4. Copiar para `MtgaTutor-v<versionName>.apk` (atualmente `v5.3`, `versionCode 41`) e enviar via API do Telegram usando `.env.telegram`.
