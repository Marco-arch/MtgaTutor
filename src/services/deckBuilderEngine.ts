import { scryfallFetch } from './scryfallClient';
import type { Card, Deck, DeckCard, PlayerCollection } from '../types';
import { detectCardRoles } from './cardSubstitutions';
import { getOwnedCount } from './collectionStorage';
import {
  batchFetchScryfallCards,
  fetchScryfallRolePool,
  getFormatDeckSpec,
  getLandProducedColors,
  getMaxAllowedCopies,
  isBasicLandCard,
  isCardLegalForFormat,
  isColorlessOnlyLand,
  isPointlessMonoColorLand,
  normalizeDeckCardKey,
  normalizeScryfallRaw,
  type LegalCard,
  type PlayStyle,
  type RecommenderFormat,
} from './deckLegality';
import { distributeBasicLandsByPips } from './deckValidator';
import { getOfflineCardsMatchingFilter } from './offlineDb';
import { fetchEdhrecPageJson, slugifyCardName } from './synergyService';

interface ScoredPoolCandidate {
  card: LegalCard;
  synergyWeight: number; // higher = stronger EDHREC / theme fit
  roleIds: Set<string>;
  isLand: boolean;
  fromEdhrec: boolean;
}

export interface GeneratedDeckBundle {
  deck: Deck;
  coreHighlightNames: string[];
  sourceLabel: 'EDHREC + Arena' | 'Sinergia Scryfall';
}

const edhrecRawCache = new Map<string, { items: { name: string; weight: number; isLandHint: boolean }[] } | null>();

function extractEdhrecListItems(
  json: any,
  collected: Map<string, { name: string; weight: number; isLandHint: boolean }>,
  extraWeight = 0
) {
  const lists = json?.container?.json_dict?.cardlists;
  if (!Array.isArray(lists)) return;
  for (const list of lists) {
    const header = String(list.header || '').toLowerCase();
    const isLandHint = header.includes('land');
    const headerBonus =
      header.includes('high') || header.includes('lift')
        ? 35
        : header.includes('top')
          ? 25
          : header.includes('signature')
            ? 30
            : 10;

    for (const cv of list.cardviews || []) {
      if (!cv?.name) continue;
      const syn =
        typeof cv.synergy === 'number'
          ? Math.max(0, Math.round(Math.abs(cv.synergy) <= 1 ? cv.synergy * 100 : cv.synergy))
          : 0;
      const inc =
        typeof cv.inclusion === 'number'
          ? Math.round(cv.inclusion * 40)
          : typeof cv.num_decks === 'number' && typeof cv.potential_decks === 'number' && cv.potential_decks > 0
            ? Math.round((cv.num_decks / cv.potential_decks) * 40)
            : 0;
      const weight = headerBonus + syn + inc + extraWeight;
      const nk = normalizeDeckCardKey(cv.name);
      const prev = collected.get(nk);
      if (!prev || weight > prev.weight) {
        collected.set(nk, { name: cv.name, weight, isLandHint });
      }
    }
  }
}

async function fetchEdhrecCommanderCandidates(
  commanderName: string,
  themeSlug?: string
): Promise<{ name: string; weight: number; isLandHint: boolean }[]> {
  const slug = slugifyCardName(commanderName);
  if (!slug) return [];
  const cacheKey = `${slug}|${themeSlug || ''}`;
  if (edhrecRawCache.has(cacheKey)) {
    return edhrecRawCache.get(cacheKey)?.items || [];
  }

  const collected = new Map<string, { name: string; weight: number; isLandHint: boolean }>();
  const [baseJson, budgetJson, themeJson] = await Promise.all([
    fetchEdhrecPageJson(`commanders/${slug}`),
    fetchEdhrecPageJson(`commanders/${slug}/budget`),
    themeSlug ? fetchEdhrecPageJson(`commanders/${slug}/${themeSlug}`) : Promise.resolve(null),
  ]);

  if (themeJson) extractEdhrecListItems(themeJson, collected, 20);
  if (baseJson) extractEdhrecListItems(baseJson, collected, 0);
  if (budgetJson) extractEdhrecListItems(budgetJson, collected, 8);

  // Fallback for planeswalker Brawl commanders or cards whose EDHREC page lives under /cards/ instead of /commanders/
  if (collected.size === 0) {
    const cardPageJson = await fetchEdhrecPageJson(`cards/${slug}`);
    if (cardPageJson) extractEdhrecListItems(cardPageJson, collected, 0);
  }

  const items = Array.from(collected.values()).sort((a, b) => b.weight - a.weight);
  edhrecRawCache.set(cacheKey, items.length > 0 ? { items } : null);
  return items;
}

function buildCommanderMechanicClause(card: Card): string | null {
  const txt = `${card.type_line || ''} ${card.oracle_text || ''}`.toLowerCase();
  if (
    txt.includes('mill') ||
    (txt.includes('opponent\'s graveyard') && (txt.includes('instant') || txt.includes('sorcery') || txt.includes('cast')))
  ) {
    return '(o:mill or o:"opponent\'s graveyard" or o:"their library into their graveyard" or o:proliferate)';
  }
  if (txt.includes('landfall') || (txt.includes('search your library') && txt.includes('land'))) {
    return '(o:landfall or (o:"additional land" or o:"enters, you may put a land"))';
  }
  if (txt.includes('enchantment') || txt.includes('constellation')) return '(t:enchantment or o:enchantment)';
  if (txt.includes('artifact')) return '(t:artifact or o:artifact)';
  if (txt.includes('+1/+1 counter')) return 'o:"+1/+1 counter"';
  if (txt.includes('token')) return '(o:"create" o:"token")';
  if (txt.includes('sacrifice') || txt.includes('dies')) return '(o:sacrifice or o:dies)';
  if (txt.includes('graveyard')) return 'o:graveyard';
  if (txt.includes('instant') || txt.includes('sorcery') || txt.includes('noncreature')) {
    return '(t:instant or t:sorcery)';
  }
  if (txt.includes('gain') && txt.includes('life')) return 'o:"gain" o:"life"';
  if (txt.includes('exile') && txt.includes('return')) return '(o:enters or (o:exile o:return))';
  return null;
}

async function fetchScryfallThemeBoosters(
  card: Card,
  format: RecommenderFormat,
  colorIdentity: string[],
  arenaOnly: boolean
): Promise<LegalCard[]> {
  const clause = buildCommanderMechanicClause(card);
  if (!clause) return [];
  const spec = getFormatDeckSpec(format);
  const ci = colorIdentity
    .map((c) => c.toLowerCase())
    .filter((c) => ['w', 'u', 'b', 'r', 'g'].includes(c))
    .sort()
    .join('');
  const idFilter = ci ? `id<=${ci}` : 'id:c';
  const q = `${arenaOnly ? 'game:arena ' : ''}legal:${spec.scryfallKey} ${idFilter} -t:land ${clause}`;
  const isOffline = typeof navigator !== 'undefined' && navigator.onLine === false;

  if (!isOffline) {
    try {
      const res = await scryfallFetch(`https://api.scryfall.com/cards/search?q=${encodeURIComponent(q)}&order=edhrec`);
      if (res.ok) {
        const json = await res.json();
        const online = ((json.data || []) as any[])
          .slice(0, 60)
          .map(normalizeScryfallRaw)
          .filter((c) => isCardLegalForFormat(c, format, arenaOnly, colorIdentity));
        if (online.length > 0) return online;
      }
    } catch {
      // fall through to offline
    }
  }

  const cmdTxt = `${card.oracle_text || ''} ${card.type_line || ''}`.toLowerCase();
  const themeTokens = ['enchantment', 'artifact', '+1/+1 counter', 'token', 'sacrifice', 'dies', 'graveyard', 'instant', 'sorcery', 'life', 'exile', 'land']
    .filter((t) => cmdTxt.includes(t));

  const offline = await getOfflineCardsMatchingFilter((c) => {
    const tl = (c.type_line || '').toLowerCase();
    if (tl.includes('land') || isBasicLandCard(c)) return false;
    if (!isCardLegalForFormat(c as LegalCard, format, arenaOnly, colorIdentity)) return false;
    if (themeTokens.length === 0) return true;
    const cTxt = `${c.oracle_text || ''} ${tl}`.toLowerCase();
    return themeTokens.some((t) => cTxt.includes(t));
  }, 60).catch(() => []);

  return offline as LegalCard[];
}

/**
 * Builds a cohesive, role-balanced Brawl / Standard Brawl deck from EDHREC (Arena-verified)
 * plus Scryfall role & synergy pools, prioritizing owned cards without ever filling off-theme jank.
 */
export async function buildCohesiveBrawlDeck(
  commander: Card,
  collection: PlayerCollection,
  format: RecommenderFormat,
  arenaOnly: boolean,
  extraSeedCard?: Card,
  themeSlug?: string
): Promise<GeneratedDeckBundle> {
  const spec = getFormatDeckSpec(format);
  const cmdColors = (commander.color_identity || []).map((c) => c.toUpperCase());

  const [edhItems, rolePool, themeCards] = await Promise.all([
    fetchEdhrecCommanderCandidates(commander.name, themeSlug),
    fetchScryfallRolePool(format, cmdColors, arenaOnly),
    fetchScryfallThemeBoosters(commander, format, cmdColors, arenaOnly),
  ]);

  // Batch-verify EDHREC candidates strictly against Arena + target format legality
  const edhMap =
    edhItems.length > 0
      ? await batchFetchScryfallCards(edhItems.slice(0, 140).map((i) => i.name))
      : new Map<string, LegalCard>();

  const candidates = new Map<string, ScoredPoolCandidate>();
  const addCandidate = (card: LegalCard, synergyWeight: number, fromEdhrec = false) => {
    const nk = normalizeDeckCardKey(card.name);
    if (!nk || nk === normalizeDeckCardKey(commander.name)) return;
    if (isBasicLandCard(card)) return;
    if (!isCardLegalForFormat(card, format, arenaOnly, cmdColors)) return;

    const existing = candidates.get(nk);
    if (existing) {
      existing.synergyWeight = Math.max(existing.synergyWeight, synergyWeight);
      existing.fromEdhrec = existing.fromEdhrec || fromEdhrec;
      return;
    }
    const roles = detectCardRoles(card);
    candidates.set(nk, {
      card,
      synergyWeight,
      roleIds: new Set(roles.map((r) => r.id)),
      isLand: (card.type_line || '').split('//')[0].toLowerCase().includes('land'),
      fromEdhrec,
    });
  };

  for (const item of edhItems) {
    const verified = edhMap.get(normalizeDeckCardKey(item.name));
    if (verified) addCandidate(verified, item.weight, true);
  }
  for (let idx = 0; idx < themeCards.length; idx++) {
    addCandidate(themeCards[idx], Math.max(30, 82 - idx), false);
  }
  for (let idx = 0; idx < rolePool.staples.length; idx++) {
    addCandidate(rolePool.staples[idx], Math.max(8, 28 - Math.floor(idx / 3)), false);
  }
  for (let idx = 0; idx < rolePool.lands.length; idx++) {
    const land = rolePool.lands[idx];
    const colorlessPenalty = isColorlessOnlyLand(land, cmdColors) ? 25 : 0;
    addCandidate(land, Math.max(5, 48 - Math.floor(idx / 2) - colorlessPenalty), false);
  }
  if (extraSeedCard) {
    addCandidate(extraSeedCard as LegalCard, 200, true);
  }

  const allScored = Array.from(candidates.values()).map((c) => {
    const ownedBonus = getOwnedCount(c.card, collection) > 0 ? 22 : 0;
    const cmcPenalty = (c.card.cmc || 0) >= 6 ? 12 : 0;
    return {
      ...c,
      totalScore: c.synergyWeight + ownedBonus - cmcPenalty,
    };
  });
  allScored.sort((a, b) => b.totalScore - a.totalScore);

  const mainCards: DeckCard[] = [];
  const used = new Set<string>([normalizeDeckCardKey(commander.name)]);
  let mainCount = 0;

  const tryAdd = (cand: ScoredPoolCandidate): boolean => {
    if (mainCount >= spec.mainboardTarget) return false;
    const nk = normalizeDeckCardKey(cand.card.name);
    if (used.has(nk)) return false;
    used.add(nk);
    mainCards.push({ count: 1, section: 'main', card: cand.card });
    mainCount += 1;
    return true;
  };

  // Reserve exact land count so non-land buckets sum to (mainboardTarget - targetLands)
  const scale = spec.mainboardTarget / 99;
  const nonLandTarget = spec.mainboardTarget - spec.targetLands;
  const rampTarget = Math.max(4, Math.round(9 * scale));
  const drawTarget = Math.max(4, Math.round(9 * scale));
  const wipeTarget = Math.max(1, Math.round(2 * scale));
  const interactionTarget = Math.max(5, Math.round(9 * scale));

  // Bucket 1: Forced seed card (support unlimited-copy build-arounds like Slime Against Humanity / Hare Apparent)
  if (extraSeedCard) {
    const seedCand = allScored.find(
      (c) => normalizeDeckCardKey(c.card.name) === normalizeDeckCardKey(extraSeedCard.name)
    );
    if (seedCand) {
      const maxSeedCopies = getMaxAllowedCopies(seedCand.card, format);
      if (maxSeedCopies > 1) {
        const targetSeedCopies = Math.min(
          maxSeedCopies,
          Math.max(1, spec.mainboardTarget === 99 ? 22 : 14),
          nonLandTarget - mainCount
        );
        used.add(normalizeDeckCardKey(seedCand.card.name));
        mainCards.push({ count: targetSeedCopies, section: 'main', card: seedCand.card });
        mainCount += targetSeedCopies;
      } else {
        tryAdd(seedCand);
      }
    }
  }

  // Bucket 2: Ramp & Mana Acceleration
  let rampFilled = 0;
  for (const c of allScored) {
    if (rampFilled >= rampTarget || mainCount >= nonLandTarget) break;
    if (!c.isLand && c.roleIds.has('ramp') && tryAdd(c)) rampFilled++;
  }

  // Bucket 3: Card Draw & Advantage
  let drawFilled = 0;
  for (const c of allScored) {
    if (drawFilled >= drawTarget || mainCount >= nonLandTarget) break;
    if (!c.isLand && c.roleIds.has('card_draw') && tryAdd(c)) drawFilled++;
  }

  // Bucket 4: Board Wipes & Targeted Interaction / Counterspells
  let wipesFilled = 0;
  for (const c of allScored) {
    if (wipesFilled >= wipeTarget || mainCount >= nonLandTarget) break;
    if (!c.isLand && c.roleIds.has('board_wipe') && tryAdd(c)) wipesFilled++;
  }
  let interFilled = 0;
  for (const c of allScored) {
    if (interFilled >= interactionTarget || mainCount >= nonLandTarget) break;
    if (!c.isLand && (c.roleIds.has('removal') || c.roleIds.has('counterspell')) && tryAdd(c)) {
      interFilled++;
    }
  }

  // Bucket 5: High-synergy threats & theme core (cap heavy 6+ drops so curve plays smoothly)
  let heavyDrops = mainCards.filter((c) => (c.card.cmc ?? 0) >= 6).length;
  const maxHeavy = Math.max(3, Math.round(8 * scale));
  for (const c of allScored) {
    if (mainCount >= nonLandTarget) break;
    if (c.isLand) continue;
    if ((c.card.cmc ?? 0) >= 6 && heavyDrops >= maxHeavy) continue;
    if (tryAdd(c) && (c.card.cmc ?? 0) >= 6) heavyDrops++;
  }

  // Top up any remaining non-land slots if heavy cap skipped a few
  for (const c of allScored) {
    if (mainCount >= nonLandTarget) break;
    if (!c.isLand) tryAdd(c);
  }

  // Bucket 6: Non-basic colored/synergy lands (no Command Tower/fetches in mono-color, strict cap on colorless-only lands), then pip-balanced Basics
  const maxNonBasicLands =
    cmdColors.length === 0
      ? Math.round(14 * scale)
      : cmdColors.length === 1
        ? Math.round(9 * scale)
        : Math.round(23 * scale);
  const maxColorlessLands = cmdColors.length === 0 ? maxNonBasicLands : Math.round(3 * scale);

  const rankedLandCandidates = allScored
    .filter((c) => c.isLand && !isPointlessMonoColorLand(c.card, cmdColors))
    .sort((a, b) => {
      const aCols = cmdColors.filter((col) => getLandProducedColors(a.card, []).includes(col)).length;
      const bCols = cmdColors.filter((col) => getLandProducedColors(b.card, []).includes(col)).length;
      if (bCols !== aCols) return bCols - aCols;
      return b.totalScore - a.totalScore;
    });

  let nonBasicLandsAdded = 0;
  let colorlessLandsAdded = 0;
  for (const c of rankedLandCandidates) {
    if (mainCount >= spec.mainboardTarget || nonBasicLandsAdded >= maxNonBasicLands) break;
    if (isColorlessOnlyLand(c.card, cmdColors)) {
      // Only include colorless utility lands if they have real EDHREC/synergy backing, never generic filler
      if (!c.fromEdhrec && c.synergyWeight < 55) continue;
      if (colorlessLandsAdded >= maxColorlessLands) continue;
      if (tryAdd(c)) {
        nonBasicLandsAdded++;
        colorlessLandsAdded++;
      }
      continue;
    }
    if (tryAdd(c)) nonBasicLandsAdded++;
  }

  const remainingBasics = Math.max(0, spec.mainboardTarget - mainCount);
  const basicCards = distributeBasicLandsByPips(mainCards, remainingBasics, cmdColors);
  mainCards.push(...basicCards);

  const coreHighlights = allScored
    .filter((c) => !c.isLand)
    .slice(0, 8)
    .map((c) => c.card.name);

  const deck: Deck = {
    id: `gen-${slugifyCardName(commander.name)}-${format}`,
    name: `${commander.name} (${edhItems.length > 0 ? 'Sinergia EDHREC' : 'Arena Build'})`,
    format,
    isCompetitive: format === 'brawl',
    commander,
    cards: [{ count: 1, section: 'commander', card: commander }, ...mainCards],
    description:
      edhItems.length > 0
        ? `Deck ${spec.totalCards} cartas montado com sinergias reais do EDHREC filtradas para MTG Arena e balanceadas à sua coleção.`
        : `Deck ${spec.totalCards} cartas montado com base em sinergias e papéis funcionais válidos no MTG Arena.`,
    createdAt: Date.now(),
    updatedAt: Date.now(),
  };

  return {
    deck,
    coreHighlightNames: coreHighlights,
    sourceLabel: edhItems.length > 0 ? 'EDHREC + Arena' : 'Sinergia Scryfall',
  };
}

/**
 * Builds a cohesive 60-card Constructed deck around a seed card (playsets, curve, duals, interaction).
 */
export async function buildCohesive60Deck(
  seedCard: Card,
  collection: PlayerCollection,
  format: RecommenderFormat,
  arenaOnly: boolean,
  playStyle: PlayStyle = 'all'
): Promise<GeneratedDeckBundle> {
  const seedLegal = seedCard as LegalCard;
  const seedColors = (seedLegal.color_identity?.length ? seedLegal.color_identity : seedLegal.colors || [])
    .map((c) => c.toUpperCase())
    .filter((c) => ['W', 'U', 'B', 'R', 'G'].includes(c));

  const targetColors = seedColors.length > 0 ? seedColors : ['R'];
  const effectiveStyle: Exclude<PlayStyle, 'all'> =
    playStyle !== 'all'
      ? playStyle
      : (seedLegal.cmc ?? 2) <= 2 && (seedLegal.type_line || '').toLowerCase().includes('creature')
        ? 'aggro'
        : detectCardRoles(seedLegal).some((r) => r.id === 'counterspell' || r.id === 'board_wipe')
          ? 'control'
          : 'midrange';

  const targetLands = effectiveStyle === 'aggro' ? 21 : effectiveStyle === 'control' ? 26 : 24;
  const nonLandTarget = 60 - targetLands;

  const [rolePool, themeCards] = await Promise.all([
    fetchScryfallRolePool(format, targetColors, arenaOnly),
    fetchScryfallThemeBoosters(seedLegal, format, targetColors, arenaOnly),
  ]);

  const candidates = new Map<string, LegalCard>();
  for (const c of [seedLegal, ...themeCards, ...rolePool.staples]) {
    if (isBasicLandCard(c) || (c.type_line || '').toLowerCase().includes('land')) continue;
    if (!isCardLegalForFormat(c, format, arenaOnly)) continue;
    const nk = normalizeDeckCardKey(c.name);
    if (!candidates.has(nk)) candidates.set(nk, c);
  }

  const scoredSpells = Array.from(candidates.values())
    .filter((c) => normalizeDeckCardKey(c.name) !== normalizeDeckCardKey(seedLegal.name))
    .map((c) => {
      const roles = new Set(detectCardRoles(c).map((r) => r.id));
      const isOwned = getOwnedCount(c, collection) > 0;
      let score = isOwned ? 30 : 0;
      const isLegendary = (c.type_line || '').toLowerCase().includes('legendary');
      if (effectiveStyle === 'aggro') {
        score += (c.cmc ?? 3) <= 2 ? 25 : (c.cmc ?? 3) === 3 ? 12 : -15;
        if ((c.type_line || '').toLowerCase().includes('creature')) score += 15;
      } else if (effectiveStyle === 'control') {
        if (roles.has('counterspell') || roles.has('removal') || roles.has('board_wipe') || roles.has('card_draw')) {
          score += 28;
        }
      } else {
        score += (c.cmc ?? 3) <= 4 ? 15 : 0;
        if (roles.has('removal') || roles.has('card_draw')) score += 16;
      }
      const qtyCap = Math.min(getMaxAllowedCopies(c, format), isLegendary ? 3 : 4);
      return { card: c, roles, isOwned, qtyCap, score };
    })
    .sort((a, b) => b.score - a.score);

  const mainCards: DeckCard[] = [];
  const used = new Set<string>();
  let spellCount = 0;

  const seedCap = Math.min(getMaxAllowedCopies(seedLegal, format), 4);
  if (isCardLegalForFormat(seedLegal, format, arenaOnly)) {
    mainCards.push({ count: seedCap, section: 'main', card: seedLegal });
    used.add(normalizeDeckCardKey(seedLegal.name));
    spellCount += seedCap;
  }

  const pushPlayset = (card: LegalCard, maxWant: number) => {
    if (spellCount >= nonLandTarget) return;
    const nk = normalizeDeckCardKey(card.name);
    if (used.has(nk)) return;
    const owned = getOwnedCount(card, collection);
    const take = Math.min(maxWant, owned >= 2 ? owned : maxWant, nonLandTarget - spellCount);
    if (take > 0) {
      used.add(nk);
      mainCards.push({ count: take, section: 'main', card });
      spellCount += take;
    }
  };

  // Fill core interaction/draw/threats cleanly with 3x-4x consistency
  for (const s of scoredSpells) {
    if (spellCount >= nonLandTarget) break;
    pushPlayset(s.card, s.qtyCap);
  }

  // Fill Dual Lands (up to 12) + pip-weighted Basics to reach exactly 60
  let landCount = 0;
  if (targetColors.length > 1) {
    const ownedDuals = rolePool.lands
      .filter((l) => !isBasicLandCard(l) && getOwnedCount(l, collection) > 0)
      .slice(0, 4);
    for (const land of ownedDuals) {
      if (landCount >= Math.min(12, targetLands)) break;
      const owned = Math.min(4, getOwnedCount(land, collection), targetLands - landCount);
      if (owned > 0) {
        mainCards.push({ count: owned, section: 'main', card: land });
        landCount += owned;
      }
    }
  }

  const remainingBasics = 60 - spellCount - landCount;
  mainCards.push(...distributeBasicLandsByPips(mainCards, remainingBasics, targetColors));

  const styleTitle = effectiveStyle[0].toUpperCase() + effectiveStyle.slice(1);
  const deck: Deck = {
    id: `gen60-${slugifyCardName(seedLegal.name)}-${format}`,
    name: `${seedLegal.name} — ${styleTitle} (${format.toUpperCase()})`,
    format,
    cards: mainCards,
    description: `Deck de 60 cartas (${styleTitle}) estruturado em volta de ${seedLegal.name}, com playsets consistentes e base de mana balanceada.`,
    createdAt: Date.now(),
    updatedAt: Date.now(),
  };

  return {
    deck,
    coreHighlightNames: mainCards
      .filter((c) => !(c.card.type_line || '').toLowerCase().includes('land'))
      .slice(0, 5)
      .map((c) => c.card.name),
    sourceLabel: 'Sinergia Scryfall',
  };
}
