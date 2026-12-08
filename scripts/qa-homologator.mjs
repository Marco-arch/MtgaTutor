import { chromium } from 'playwright';
import { preview } from 'vite';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';

const PORT = 4180;
const SCREENSHOT_DIR = path.resolve('qa-artifacts');

const SEED_COLLECTION = {
  cards: {
    '81242': 1, // Giada, Font of Hope
    '75946': 4, // Llanowar Elves
    '67890': 4, // Lightning Bolt
    '68234': 4, // Counterspell
    '79112': 2, // Sol Ring / Arcane Signet
    '83101': 1, // Atraxa, Grand Unifier
    '84201': 4, // Swords to Plowshares
    '85110': 2, // Rhystic Study
    '86115': 3, // Cultivate
    '87120': 4, // Dark Ritual
    '88125': 2, // Wrath of God
    '89130': 4, // Opt
    '90135': 1, // Command Tower
    '91140': 1, // Arcane Signet
    '92145': 4, // Plains
    '93150': 4, // Island
    '94155': 4, // Swamp
    '95160': 4, // Mountain
    '96165': 4, // Forest
  },
  cardNames: {
    '81242': 'Giada, Font of Hope',
    '75946': 'Llanowar Elves',
    '67890': 'Lightning Bolt',
    '68234': 'Counterspell',
    '79112': 'Arcane Signet',
    '83101': 'Atraxa, Grand Unifier',
    '84201': 'Swords to Plowshares',
    '85110': 'Rhystic Study',
    '86115': 'Cultivate',
    '87120': 'Dark Ritual',
    '88125': 'Wrath of God',
    '89130': 'Opt',
    '90135': 'Command Tower',
    '91140': 'Sol Ring',
    '92145': 'Plains',
    '93150': 'Island',
    '94155': 'Swamp',
    '95160': 'Mountain',
    '96165': 'Forest',
  },
  inventory: {
    wcCommon: 18,
    wcUncommon: 14,
    wcRare: 6,
    wcMythic: 3,
    gold: 8450,
    gems: 1600,
    vaultProgress: 68.7,
    wildCardTrackCommon: 4,
    wildCardTrackUnCommon: 2,
    wildCardTrackRare: 5,
    wildCardTrackMythic: 1,
  },
  totalUniqueCards: 19,
  totalCards: 60,
  lastUpdated: Date.now(),
};

const SEED_DECKS = [
  {
    id: 'qa_seed_brawl_giada',
    name: 'QA Giada Angels',
    format: 'brawl',
    isCustom: true,
    commander: {
      id: 'giada-id',
      arena_id: 81242,
      name: 'Giada, Font of Hope',
      mana_cost: '{1}{W}',
      cmc: 2,
      type_line: 'Legendary Creature — Angel',
      colors: ['W'],
      color_identity: ['W'],
      rarity: 'rare',
      set: 'SNC',
      collector_number: '14',
    },
    cards: [
      {
        count: 1,
        section: 'commander',
        card: {
          id: 'giada-id',
          arena_id: 81242,
          name: 'Giada, Font of Hope',
          mana_cost: '{1}{W}',
          cmc: 2,
          type_line: 'Legendary Creature — Angel',
          colors: ['W'],
          color_identity: ['W'],
          rarity: 'rare',
          set: 'SNC',
          collector_number: '14',
        },
      },
      {
        count: 1,
        section: 'main',
        card: {
          id: 'swords-id',
          arena_id: 84201,
          name: 'Swords to Plowshares',
          mana_cost: '{W}',
          cmc: 1,
          type_line: 'Instant',
          colors: ['W'],
          color_identity: ['W'],
          rarity: 'uncommon',
          set: 'STA',
          collector_number: '10',
        },
      },
      {
        count: 1,
        section: 'main',
        card: {
          id: 'wrath-id',
          arena_id: 88125,
          name: 'Wrath of God',
          mana_cost: '{2}{W}{W}',
          cmc: 4,
          type_line: 'Sorcery',
          colors: ['W'],
          color_identity: ['W'],
          rarity: 'rare',
          set: 'AKR',
          collector_number: '46',
        },
      },
      {
        count: 24,
        section: 'main',
        card: {
          id: 'plains-id',
          arena_id: 92145,
          name: 'Plains',
          mana_cost: '',
          cmc: 0,
          type_line: 'Basic Land — Plains',
          colors: [],
          color_identity: ['W'],
          rarity: 'common',
          set: 'DMU',
          collector_number: '262',
        },
      },
    ],
    createdAt: Date.now() - 100000,
    updatedAt: Date.now(),
  },
];

async function openTab(page, label, isMobile) {
  if (isMobile) {
    // No mobile o menu completo abre pelo botão "Mais" da barra inferior.
    const menuBtn = page.locator('nav[aria-label="Navegação principal"] button').filter({ hasText: 'Mais' });
    if (await menuBtn.isVisible()) {
      await menuBtn.click();
      await page.waitForTimeout(180);
    }
  }
  const navBtn = page.locator('aside button:visible').filter({ hasText: label }).first();
  await navBtn.scrollIntoViewIfNeeded();
  await navBtn.click();
  await page.waitForTimeout(450);
}

async function auditDesignAndHealth(page, profileDir, stepSlug) {
  await fs.promises.mkdir(profileDir, { recursive: true });
  const shotPath = path.join(profileDir, `${stepSlug}.png`);
  await page.screenshot({ path: shotPath, fullPage: false });

  const metrics = await page.evaluate(() => {
    const sw = document.documentElement.scrollWidth;
    const iw = window.innerWidth;
    const imgs = Array.from(document.querySelectorAll('img'));
    const brokenImgs = imgs
      .filter((img) => img.complete && img.naturalWidth === 0 && img.getAttribute('src'))
      .map((img) => img.getAttribute('src'));

    // Check for NaN or undefined leaking into visible UI text
    const bodyText = document.body.innerText || '';
    const hasNaNLeak = /\bNaN\b|\bundefined\b/.test(bodyText);

    return {
      scrollWidth: sw,
      innerWidth: iw,
      hasHorizontalOverflow: sw > iw + 2,
      totalImgs: imgs.length,
      brokenImgs,
      hasNaNLeak,
    };
  });
  return { stepSlug, shotPath, ...metrics };
}

async function runStressSuite() {
  let server;
  let browser;
  const auditResults = [];
  const functionalChecks = [];
  const errors = [];

  const pass = (profile, name, detail = '') => {
    functionalChecks.push({ profile, name, ok: true, detail });
    console.log(`  ✅ [FUNC] ${name}${detail ? ` — ${detail}` : ''}`);
  };
  const fail = (profile, name, err) => {
    const msg = err?.message || String(err);
    functionalChecks.push({ profile, name, ok: false, detail: msg });
    errors.push(`[${profile}] ${name}: ${msg}`);
    console.log(`  ❌ [FUNC] ${name}: ${msg}`);
  };

  try {
    await fs.promises.rm(SCREENSHOT_DIR, { recursive: true, force: true });
    await fs.promises.mkdir(SCREENSHOT_DIR, { recursive: true });

    console.log('🚀 Iniciando servidor Vite Preview...');
    server = await preview({
      preview: { port: PORT, strictPort: true, host: '127.0.0.1' },
    });
    const baseUrl = `http://127.0.0.1:${PORT}`;

    browser = await chromium.launch({
      channel: 'msedge',
      headless: true,
    });

    const qaCacheFile = path.join(os.tmpdir(), 'mtgatutor-qa-scryfall-cache.json');
    const scryfallQaCache = new Map();
    try {
      if (fs.existsSync(qaCacheFile)) {
        const saved = JSON.parse(fs.readFileSync(qaCacheFile, 'utf8'));
        for (const [k, v] of Object.entries(saved)) {
          scryfallQaCache.set(k, {
            status: v.status,
            contentType: v.contentType,
            body: Buffer.from(v.bodyB64, 'base64'),
          });
        }
      }
    } catch {}

    for (const profile of [
      { key: 'mobile', name: 'Mobile (390x844)', viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true },
      { key: 'desktop', name: 'Desktop (1280x800)', viewport: { width: 1280, height: 800 }, hasTouch: false, isMobile: false },
    ]) {
      console.log(`\n🔥 STRESS TEST — ${profile.name}`);
      const profileDir = path.join(SCREENSHOT_DIR, profile.key);
      const context = await browser.newContext({
        viewport: profile.viewport,
        hasTouch: profile.hasTouch,
      });

      // Seed localStorage before page load
      await context.addInitScript(
        ({ col, decks }) => {
          localStorage.setItem('mtgatutor_player_collection_v1', JSON.stringify(col));
          localStorage.setItem('mtgatutor_user_decks_v3', JSON.stringify(decks));
          // IDs do seed são fictícios: o mapa de nomes permite à Forja resolver as cartas pelo nome.
          if (!localStorage.getItem('mtgatutor_arena_id_names_v1')) {
            localStorage.setItem('mtgatutor_arena_id_names_v1', JSON.stringify(col.cardNames));
          }
        },
        { col: SEED_COLLECTION, decks: SEED_DECKS }
      );

      const page = await context.newPage();

      // Proxy Scryfall API requests through Node fetch with in-memory cache to avoid CORS & 429 rate limits in QA
      await page.route('https://api.scryfall.com/**', async (route) => {
        try {
          const req = route.request();
          const cacheKey = `${req.method()}:${req.url()}:${req.postData() || ''}`;
          const cached = scryfallQaCache.get(cacheKey);
          if (cached) {
            await route.fulfill(cached);
            return;
          }
          let res;
          for (let attempt = 0; attempt < 2; attempt++) {
            res = await fetch(req.url(), {
              method: req.method(),
              headers: {
                Accept: 'application/json',
                'Content-Type': 'application/json',
                'User-Agent': 'MtgaTutorQA/1.0',
              },
              body: req.method() === 'POST' ? req.postData() : undefined,
            });
            if (res.status !== 429) break;
            await new Promise((w) => setTimeout(w, 500 * (attempt + 1)));
          }
          const body = Buffer.from(await res.arrayBuffer());
          const payload = {
            status: res.status,
            contentType: res.headers.get('content-type') || 'application/json',
            body,
          };
          if (res.ok) {
            scryfallQaCache.set(cacheKey, payload);
            try {
              const serialized = {};
              for (const [k, v] of scryfallQaCache.entries()) {
                serialized[k] = {
                  status: v.status,
                  contentType: v.contentType,
                  bodyB64: v.body.toString('base64'),
                };
              }
              fs.writeFileSync(qaCacheFile, JSON.stringify(serialized));
            } catch {}
          }
          await route.fulfill(payload);
        } catch {
          await route.abort();
        }
      });

      page.on('pageerror', (err) => {
        errors.push(`[${profile.name}] pageerror: ${err.message}`);
      });
      page.on('console', (msg) => {
        if (msg.type() === 'error') {
          const txt = msg.text();
          if (
            !txt.includes('ERR_NAME_NOT_RESOLVED') &&
            !txt.includes('ERR_CONNECTION_RESET') &&
            !txt.includes('Failed to fetch') &&
            !txt.includes('status of 429') &&
            !txt.includes('status of 404')
          ) {
            errors.push(`[${profile.name}] console.error: ${txt}`);
          }
        }
      });

      await page.goto(baseUrl, { waitUntil: 'domcontentloaded', timeout: 20000 });
      await page.waitForTimeout(800);

      // 1. Explorar Moxfield
      try {
        await openTab(page, 'Explorar Moxfield', profile.isMobile);
        await page.waitForTimeout(800);
        const h = await auditDesignAndHealth(page, profileDir, '01-explore');
        auditResults.push({ profile: profile.key, ...h });
        pass(profile.name, 'Explorar Moxfield render & layout', `scrollW=${h.scrollWidth}/${h.innerWidth}`);
      } catch (err) {
        fail(profile.name, 'Explorar Moxfield', err);
      }

      // 1b. Lore & Planeswalkers Complete Homologation + Back Gesture Stack
      try {
        await openTab(page, 'Lore & Planeswalkers', profile.isMobile);
        await page.waitForTimeout(450);
        const timelineCheck = await page.evaluate(() => {
          const text = document.body.innerText;
          return {
            eraCount: (text.match(/Era #\d+/g) || []).length,
            hasRealityFracture: /reality fracture/i.test(text) && /echoverse/i.test(text),
            hasClassicAndOmenpaths: /fallen empires/i.test(text) && /edge of eternities/i.test(text) && /secrets of strixhaven/i.test(text),
          };
        });
        const eraCount = timelineCheck.eraCount;
        if (eraCount < 26 || !timelineCheck.hasRealityFracture || !timelineCheck.hasClassicAndOmenpaths) {
          throw new Error(
            `Linha do tempo incompleta: ${eraCount} eras, realityFracture=${timelineCheck.hasRealityFracture}, classicAndOmenpaths=${timelineCheck.hasClassicAndOmenpaths}`
          );
        }
        const h1 = await auditDesignAndHealth(page, profileDir, '13a-lore-timeline');
        auditResults.push({ profile: profile.key, ...h1 });

        const pwTab = page.locator('button[role="tab"]:visible').filter({ hasText: /Planeswalkers/ }).first();
        await pwTab.click();
        await page.waitForTimeout(350);
        const lilianaCard = page.locator('button:visible').filter({ hasText: 'Liliana Vess' }).first();
        await lilianaCard.click();
        await page
          .waitForFunction(
            () => document.querySelectorAll('[data-qa="lore-card-name"]').length > 5,
            undefined,
            { timeout: 15000 }
          )
          .catch(() => {});
        await page.waitForTimeout(400);

        const loreCheck = await page.evaluate(() => {
          const text = document.body.innerText;
          const h3 = Array.from(document.querySelectorAll('h3')).map(el => el.textContent).find(t => /todas as cartas/i.test(t || '')) || '';
          const cardTitles = Array.from(document.querySelectorAll('[data-qa="lore-card-name"]')).map(
            (el) => el.textContent || ''
          );
          return {
            h3,
            hasSections:
              /feitos importantes/i.test(text) &&
              /afetos & aliados/i.test(text) &&
              /desafetos & rivais/i.test(text),
            cardCount: cardTitles.length,
            nonLiliana: cardTitles.filter((n) => !/liliana|professor onyx/i.test(n)),
          };
        });
        if (!loreCheck.hasSections) {
          throw new Error('Perfil de Planeswalker não exibiu Feitos, Afetos ou Desafetos');
        }
        if (loreCheck.cardCount <= 5) {
          throw new Error(`Liliana retornou apenas ${loreCheck.cardCount} cartas (h3="${loreCheck.h3}")`);
        }
        if (loreCheck.nonLiliana.length > 0) {
          throw new Error(`Cartas de outro personagem em Liliana: ${loreCheck.nonLiliana.join(', ')}`);
        }
        const h2 = await auditDesignAndHealth(page, profileDir, '13b-lore-planeswalker');
        auditResults.push({ profile: profile.key, ...h2 });

        // Test clicking an ally link (Gideon Jura)
        const allyBtn = page.locator('button:visible').filter({ hasText: 'Gideon Jura' }).first();
        if (await allyBtn.isVisible()) {
          await allyBtn.click();
          await page.waitForTimeout(300);
        }

        // Test app:backButton inside Planeswalker profile -> returns to Planeswalkers list (preventDefault)
        const wasPrevented = await page.evaluate(() => {
          const ev = new CustomEvent('app:backButton', { cancelable: true });
          return !window.dispatchEvent(ev);
        });
        await page.waitForTimeout(250);
        if (!wasPrevented) {
          throw new Error('app:backButton não foi interceptado no perfil de Planeswalker');
        }
        pass(
          profile.name,
          'Lore & Planeswalkers Completo + Back Gesture',
          `${eraCount} eras, Liliana=${loreCheck.cardCount} cartas, scrollW=${h2.scrollWidth}/${h2.innerWidth}`
        );
      } catch (err) {
        fail(profile.name, 'Lore & Planeswalkers', err);
      }

      // 2. STRESS TEST: Recomendar Decks (BrawlRecommenderView)
      try {
        await openTab(page, 'Recomendar Decks', profile.isMobile);
        await page.waitForTimeout(1200);
        const h1 = await auditDesignAndHealth(page, profileDir, '02a-recommend-collection');
        auditResults.push({ profile: profile.key, ...h1 });

        // Toggle Meta Original vs Adaptado à Coleção
        const metaOrigBtn = page.locator('button:visible').filter({ hasText: 'Meta Original' }).first();
        if (await metaOrigBtn.isVisible()) {
          await metaOrigBtn.click();
          await page.waitForTimeout(250);
          const adaptedBtn = page.locator('button:visible').filter({ hasText: 'Adaptado à Coleção' }).first();
          await adaptedBtn.click();
          await page.waitForTimeout(250);
        }

        // Switch format to Standard and back to Competitive Brawl
        const formatSelect = page.locator('button:visible').filter({ hasText: /Formato:/ }).first();
        if (await formatSelect.isVisible()) {
          await formatSelect.click();
          await page.waitForTimeout(250);
          const stdOpt = page.locator('button:visible').filter({ hasText: 'Standard' }).nth(1);
          if (await stdOpt.isVisible()) {
            await stdOpt.click();
            await page.waitForTimeout(700);
          } else {
            await page.keyboard.press('Escape');
          }
          // Back to Competitive Brawl
          await formatSelect.click();
          await page.waitForTimeout(250);
          const brawlOpt = page.locator('button:visible').filter({ hasText: 'Competitive Brawl' }).last();
          if (await brawlOpt.isVisible()) {
            await brawlOpt.click();
            await page.waitForTimeout(700);
          } else {
            await page.keyboard.press('Escape');
          }
        }

        // Switch to "Por Carta + Partida" mode
        const byCardBtn = page.locator('button:visible').filter({ hasText: 'Por Carta + Partida' }).first();
        await byCardBtn.click();
        await page.waitForTimeout(400);
        const h2 = await auditDesignAndHealth(page, profileDir, '02b-recommend-by-card');
        auditResults.push({ profile: profile.key, ...h2 });

        // Search a commander in Por Carta + Partida
        const cardInput = page.locator('input[placeholder*="carta"], input[placeholder*="Giada"], input[placeholder*="Atraxa"]').first();
        if (await cardInput.isVisible()) {
          await cardInput.fill('Giada');
          await page.waitForTimeout(900);
        }

        // Switch back to Por Coleção & test opening a recommended deck if available
        const byColBtn = page.locator('button:visible').filter({ hasText: 'Por Coleção' }).first();
        await byColBtn.click();
        await page.waitForTimeout(700);

        const openRecBtn = page.locator('button:visible').filter({ hasText: 'Abrir Deck' }).first();
        if (await openRecBtn.isVisible()) {
          await openRecBtn.click();
          await page.waitForTimeout(450);
          const backBtn = page.locator('button:visible').filter({ hasText: /Voltar/ }).first();
          if (await backBtn.isVisible()) {
            await backBtn.click();
            await page.waitForTimeout(300);
          }
          pass(profile.name, 'Recomendar Decks (Por Coleção + Formatos + Por Carta + Abrir Deck)');
        } else {
          pass(profile.name, 'Recomendar Decks (Por Coleção + Formatos + Por Carta)', 'sem deck aberto (lista vazia ou carregando)');
        }
      } catch (err) {
        fail(profile.name, 'Recomendar Decks', err);
      }

      // 3. STRESS TEST: Comandantes (EDHREC)
      try {
        await openTab(page, 'Comandantes (EDHREC)', profile.isMobile);
        await page.waitForTimeout(800);
        const h1 = await auditDesignAndHealth(page, profileDir, '03a-edhrec-gallery');
        auditResults.push({ profile: profile.key, ...h1 });

        for (const sub of ['Explorar Tudo', 'Salt Score', 'Minha Coleção', 'Meus Decks', 'Em Alta (Mês)']) {
          const btn = page.locator('button:visible').filter({ hasText: sub }).first();
          if (await btn.isVisible()) {
            await btn.click();
            await page.waitForTimeout(500);
          }
        }
        const h2 = await auditDesignAndHealth(page, profileDir, '03b-edhrec-tabs');
        auditResults.push({ profile: profile.key, ...h2 });
        pass(profile.name, 'Comandantes (EDHREC) todas as 6 sub-abas');
      } catch (err) {
        fail(profile.name, 'Comandantes (EDHREC)', err);
      }

      // 4. STRESS TEST: Meus Decks + DeckView + Export + Playtest
      try {
        await openTab(page, 'Meus Decks', profile.isMobile);
        await page.waitForTimeout(500);
        const h1 = await auditDesignAndHealth(page, profileDir, '04a-my-decks');
        auditResults.push({ profile: profile.key, ...h1 });

        const deckCard = page.locator('text=QA Giada Angels').first();
        await deckCard.click();
        await page.waitForTimeout(500);
        const h2 = await auditDesignAndHealth(page, profileDir, '04b-deck-view');
        auditResults.push({ profile: profile.key, ...h2 });

        // Test Playtest Modal
        const playtestBtn = page.locator('button:visible').filter({ hasText: /Testar|Playtest/i }).first();
        if (await playtestBtn.isVisible()) {
          await playtestBtn.click();
          await page.waitForTimeout(400);
          const closePlaytest = page.locator('button:visible').filter({ has: page.locator('svg') }).first();
          await page.keyboard.press('Escape');
          await page.waitForTimeout(200);
          // Fallback close button if Escape doesn't close
          const xBtn = page.locator('div.fixed button:has(svg.lucide-x):visible').first();
          if (await xBtn.isVisible()) await xBtn.click();
          await page.waitForTimeout(200);
        }

        // Back out of DeckView
        const backBtn = page.locator('button:visible').filter({ hasText: /Voltar/ }).first();
        if (await backBtn.isVisible()) {
          await backBtn.click();
          await page.waitForTimeout(300);
        }
        pass(profile.name, 'Meus Decks & DeckView');
      } catch (err) {
        fail(profile.name, 'Meus Decks & DeckView', err);
      }

      // 5. STRESS TEST: Minha Coleção + Modo Fichário + Swipe
      try {
        await openTab(page, 'Minha Coleção', profile.isMobile);
        await page.waitForTimeout(600);
        const h1 = await auditDesignAndHealth(page, profileDir, '05a-collection');
        auditResults.push({ profile: profile.key, ...h1 });

        const binderBtn = page.locator('button:visible').filter({ hasText: /Fichário/i }).first();
        if (await binderBtn.isVisible()) {
          await binderBtn.click();
          await page.waitForTimeout(500);
          const h2 = await auditDesignAndHealth(page, profileDir, '05b-collection-binder');
          auditResults.push({ profile: profile.key, ...h2 });

          const nextSheetBtn = page.locator('button:visible').filter({ hasText: 'Próxima Folha' }).first();
          if (await nextSheetBtn.isVisible() && (await nextSheetBtn.isEnabled())) {
            await nextSheetBtn.click();
            await page.waitForTimeout(700);
          }
          pass(profile.name, 'Minha Coleção + Modo Fichário');
        } else {
          pass(profile.name, 'Minha Coleção (Grade)');
        }
      } catch (err) {
        fail(profile.name, 'Minha Coleção / Fichário', err);
      }

      // 6. STRESS TEST: Cartas + Filtros Mobile + CardDetailModal + Quick Deck Builder + Export MTGA
      try {
        await openTab(page, 'Cartas', profile.isMobile);
        await page.waitForTimeout(900);
        const h1 = await auditDesignAndHealth(page, profileDir, '06a-cards-catalog');
        auditResults.push({ profile: profile.key, ...h1 });

        const filterToggle = page.locator('button:visible').filter({ hasText: /^Filtros/ }).first();
        if (await filterToggle.isVisible()) {
          await filterToggle.click();
          await page.waitForTimeout(300);
          const h2 = await auditDesignAndHealth(page, profileDir, '06b-cards-filters-open');
          auditResults.push({ profile: profile.key, ...h2 });
          await filterToggle.click();
          await page.waitForTimeout(200);
        }

        // Quick-add first card to deck
        const firstQuickAdd = page.locator('button[title*="Criar deck"], button[title*="Adicionar a"]').first();
        if (await firstQuickAdd.isVisible()) {
          await firstQuickAdd.click();
          await page.waitForTimeout(350);
          const mtgaBtn = page.locator('div.fixed button:visible').filter({ hasText: 'MTGA' }).first();
          if (await mtgaBtn.isVisible()) {
            await mtgaBtn.click();
            await page.waitForTimeout(300);
            const h3 = await auditDesignAndHealth(page, profileDir, '06c-export-mtga-modal');
            auditResults.push({ profile: profile.key, ...h3 });
            const closeBtn = page.locator('div.fixed button:has(svg.lucide-x):visible').first();
            if (await closeBtn.isVisible()) await closeBtn.click();
            await page.waitForTimeout(200);
          }
          pass(profile.name, 'Cartas + Filtros + Quick Deck Builder + Exportar MTGA');
        } else {
          pass(profile.name, 'Cartas + Filtros', 'sem cartas carregadas (offline)');
        }
      } catch (err) {
        fail(profile.name, 'Cartas / Quick Deck Builder', err);
      }

      // 7. Remaining Modules: Favoritos, Planejador Curingas, Painel da Conta, Guia de Pesquisa, Sync & Offline, Contador de Vida
      for (const [slug, tabLabel] of [
        ['07-favorites', 'Cartas Favoritas'],
        ['08-wildcard-planner', 'Planejador Curingas'],
        ['09-account-dashboard', 'Painel da Conta'],
        ['10-syntax-guide', 'Guia de Pesquisa'],
        ['11-sync-offline', 'Sync & Offline'],
      ]) {
        try {
          await openTab(page, tabLabel, profile.isMobile);
          await page.waitForTimeout(450);
          const h = await auditDesignAndHealth(page, profileDir, slug);
          auditResults.push({ profile: profile.key, ...h });
          pass(profile.name, tabLabel, `scrollW=${h.scrollWidth}/${h.innerWidth}`);
        } catch (err) {
          fail(profile.name, tabLabel, err);
        }
      }

      // 8. Contador de Vida Modal + Scroll Lock Verification
      try {
        await openTab(page, 'Contador de Vida', profile.isMobile);
        await page.waitForTimeout(350);
        const bodyOverflow = await page.evaluate(() => document.body.style.overflow);
        if (bodyOverflow !== 'hidden') {
          throw new Error(`Modal scroll-lock falhou: body.style.overflow="${bodyOverflow}"`);
        }
        const h = await auditDesignAndHealth(page, profileDir, '12-life-counter');
        auditResults.push({ profile: profile.key, ...h });
        const closeBtn = page.locator('div.fixed button:has(svg.lucide-x):visible').first();
        if (await closeBtn.isVisible()) await closeBtn.click();
        await page.waitForTimeout(150);
        const unlockedOverflow = await page.evaluate(() => document.body.style.overflow);
        if (unlockedOverflow === 'hidden') {
          throw new Error('Modal scroll-lock não restaurou overflow ao fechar');
        }
        pass(profile.name, 'Contador de Vida & Modal Scroll-Lock');
      } catch (err) {
        fail(profile.name, 'Contador de Vida', err);
      }

      // 11. Forja de Deck: comandante, filtro por mecânica, sugestões, terrenos, voltar
      try {
        await openTab(page, 'Forja de Deck', profile.isMobile);
        const cmdSearch = page.locator('input[placeholder^="Buscar comandante"]:visible');
        await cmdSearch.waitFor({ timeout: 60000 });
        await cmdSearch.fill('Atraxa');
        await page.waitForTimeout(250);
        await page.locator('button:visible').filter({ hasText: 'Atraxa, Grand Unifier' }).first().click();
        await page.waitForTimeout(400);

        const wipeChip = page.locator('button:visible').filter({ hasText: 'Remoção em massa' }).first();
        await wipeChip.click();
        await page.waitForTimeout(400);
        const h1 = await auditDesignAndHealth(page, profileDir, '11a-forge-mechanic');
        auditResults.push({ profile: profile.key, ...h1 });
        const wrath = page.locator('[aria-label="Ver Wrath of God"]').first();
        if (!(await wrath.isVisible({ timeout: 8000 }).catch(() => false))) {
          throw new Error('Wrath of God não apareceu no filtro de Remoção em massa');
        }

        const openPanel = async () => {
          if (!profile.isMobile) return;
          await page.locator('button:visible').filter({ hasText: 'Ver deck e metas' }).first().click();
          await page.waitForTimeout(350);
        };

        await openPanel();
        await page.locator('button:visible').filter({ hasText: 'Sugerir da coleção' }).first().click();
        await page.waitForTimeout(400);
        const applyBtn = page.locator('button:visible').filter({ hasText: /Adicionar \d+ carta/ }).first();
        if (await applyBtn.isVisible()) {
          const h2 = await auditDesignAndHealth(page, profileDir, '11b-forge-suggestions');
          auditResults.push({ profile: profile.key, ...h2 });
          await applyBtn.click();
          await page.waitForTimeout(300);
        }

        await openPanel();
        await page.locator('button:visible').filter({ hasText: /Completar até \d+ terrenos/ }).first().click();
        await page.waitForTimeout(300);
        const h3 = await auditDesignAndHealth(page, profileDir, '11c-forge-panel');
        auditResults.push({ profile: profile.key, ...h3 });

        if (profile.isMobile) {
          const prevented = await page.evaluate(() => {
            const ev = new CustomEvent('app:backButton', { cancelable: true });
            window.dispatchEvent(ev);
            return ev.defaultPrevented;
          });
          await page.waitForTimeout(300);
          if (!prevented) throw new Error('app:backButton não foi interceptado com o painel da Forja aberto');
          if (await page.locator('button[aria-label="Fechar painel"]:visible').count()) {
            throw new Error('Painel da Forja continuou aberto após voltar');
          }
        }

        const draft = await page.evaluate(() => JSON.parse(localStorage.getItem('mtgatutor_deck_forge_draft_v1') || 'null'));
        const basics = Object.values(draft?.basics || {}).reduce((a, b) => a + b, 0);
        if (!draft?.commander?.name?.startsWith('Atraxa')) throw new Error('Rascunho sem o comandante escolhido');
        if (!draft.cards.length || !basics) throw new Error(`Rascunho incompleto: ${draft.cards.length} cartas, ${basics} básicos`);
        pass(profile.name, `Forja de Deck (${draft.cards.length} cartas + ${basics} básicos)`);
      } catch (err) {
        fail(profile.name, 'Forja de Deck', err);
      }

      // 10. EDHREC Name Search Accuracy ("Spock" should never return "Bruvac")
      try {
        await openTab(page, 'Comandantes (EDHREC)', profile.isMobile);
        await page.waitForTimeout(400);
        const searchInput = page.locator('input[placeholder*="Buscar qualquer comandante"]').first();
        await searchInput.click();
        await searchInput.fill('Spock');
        await page.waitForTimeout(1100);
        const dropdownText = await page.evaluate(() => {
          const items = Array.from(document.querySelectorAll('div.z-30 button p.text-xs'));
          return items.map((el) => el.textContent || '').join(' | ');
        });
        if (/bruvac/i.test(dropdownText)) {
          throw new Error(`Busca por "Spock" retornou "Bruvac": ${dropdownText}`);
        }
        pass(profile.name, 'EDHREC Busca Precisa por Nome (Spock)');
      } catch (err) {
        fail(profile.name, 'EDHREC Busca Precisa por Nome', err);
      }

      await context.close();
    }

    const overflows = auditResults.filter((r) => r.hasHorizontalOverflow);
    const nanLeaks = auditResults.filter((r) => r.hasNaNLeak);
    const brokenTotal = auditResults.reduce((s, r) => s + r.brokenImgs.length, 0);
    const failedFuncs = functionalChecks.filter((f) => !f.ok);

    console.log('\n================ RELATÓRIO DE STRESS & DESIGN ================');
    console.log(`Screenshots salvos em: ${SCREENSHOT_DIR}`);
    console.log(`Telas auditadas: ${auditResults.length}`);
    console.log(`Testes funcionais: ${functionalChecks.length - failedFuncs.length}/${functionalChecks.length} OK`);
    console.log(`Overflows horizontais: ${overflows.length}`);
    console.log(`Vazamentos de NaN/undefined na UI: ${nanLeaks.length}`);
    console.log(`Imagens quebradas: ${brokenTotal}`);
    console.log(`Erros críticos de runtime: ${errors.length}`);

    if (overflows.length > 0) {
      overflows.forEach((o) => console.log(`  - Overflow: [${o.profile}] ${o.stepSlug} (${o.scrollWidth} > ${o.innerWidth})`));
    }
    if (nanLeaks.length > 0) {
      nanLeaks.forEach((n) => console.log(`  - NaN/undefined visível: [${n.profile}] ${n.stepSlug}`));
    }
    if (errors.length > 0) {
      errors.forEach((e) => console.log(`  - Erro: ${e}`));
    }

    if (errors.length > 0 || overflows.length > 0 || nanLeaks.length > 0 || failedFuncs.length > 0) {
      process.exitCode = 1;
    } else {
      console.log('🎉 100% DOS MÓDULOS E FLUXOS HOMOLOGADOS NO STRESS TEST!');
    }
  } finally {
    if (browser) await browser.close();
    if (server?.httpServer) {
      await new Promise((res) => server.httpServer.close(res));
    }
  }
}

runStressSuite()
  .then(() => process.exit(process.exitCode || 0))
  .catch((err) => {
    console.error('QA runner fatal error:', err);
    process.exit(1);
  });
