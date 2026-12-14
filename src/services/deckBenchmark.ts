/**
 * Compara o deck com o "deck médio" do comandante no EDHREC, sem IA:
 * funções (ramp, compra, remoção...), terrenos, curva, cartas que faltam e
 * uma substituta da mesma função para cada corte.
 */
import type { Card, Deck, PlayerCollection } from '../types';
import type { MechanicId } from './cardMechanics';
import { classify, cardKey, isLandCard, isBasicLand, deckCommander, deckTargetSize, ROLE_LABEL } from './deckTrimmer';
import { fetchCommanderCardStats, fetchEdhrecPageJson, slugifyCardName, type EdhCardStat } from './synergyService';
import { batchFetchScryfallCards, isCardLegalForFormat, normalizeDeckCardKey, type LegalCard, type RecommenderFormat } from './deckLegality';
import { getOwnedCount } from './collectionStorage';
import { APP_LOCALE } from '../i18n/lang';

/** Funções comparadas com a média, na ordem em que aparecem. */
export const BENCH_ROLES: MechanicId[] = ['ramp', 'card_draw', 'removal', 'board_wipe', 'counterspell', 'protection', 'tutor', 'recursion'];

export interface PoolCard {
  card: LegalCard;
  inclusionPct: number;
  roles: MechanicId[];
}

export interface CommanderBenchmark {
  commander: string;
  /** Decks do comandante analisados pelo EDHREC. */
  numDecks: number;
  stats: Map<string, EdhCardStat>;
  /** Contagens médias escaladas para o tamanho do deck. */
  landAvg: number;
  /** Cartas não-terreno do deck médio (para medir as funções com a mesma régua do deck). */
  avgCards: { card: Card; qty: number }[];
  scale: number;
  avgCmc: number;
  /** Cartas jogadas com o comandante (deck médio + mais populares), já validadas no formato. */
  pool: PoolCard[];
}

const benchCache = new Map<string, Promise<CommanderBenchmark | null>>();

function formatOf(deck: Deck): RecommenderFormat {
  return (deck.format === 'standard_brawl' || deck.format === 'commander' ? deck.format : 'brawl') as RecommenderFormat;
}

export function fetchCommanderBenchmark(deck: Deck): Promise<CommanderBenchmark | null> {
  const cmd = deckCommander(deck);
  if (!cmd?.name) return Promise.resolve(null);
  const key = `${cmd.name}|${deck.format}`;
  let p = benchCache.get(key);
  if (!p) {
    p = loadBenchmark(cmd, deck).catch(() => null);
    benchCache.set(key, p);
    p.then((r) => {
      if (!r) benchCache.delete(key);
    });
  }
  return p;
}

async function loadBenchmark(cmd: Card, deck: Deck): Promise<CommanderBenchmark | null> {
  const slug = slugifyCardName(cmd.name);
  const [stats, cmdPage, avgPage] = await Promise.all([
    fetchCommanderCardStats(cmd.name),
    fetchEdhrecPageJson(`commanders/${slug}`),
    fetchEdhrecPageJson(`average-decks/${slug}`).catch(() => null),
  ]);
  if (!cmdPage || stats.size === 0) return null;

  const target = deckTargetSize(deck.format);
  const scale = target / 100;
  const cmdKey = cardKey(cmd);

  // Deck médio: { Tipo: [[nome, qtd], ...] }.
  const avgEntries: [string, number][] = [];
  const typed = avgPage?.deck?.cards;
  if (typed && typeof typed === 'object') {
    for (const list of Object.values(typed) as unknown[]) {
      if (!Array.isArray(list)) continue;
      for (const e of list) {
        if (Array.isArray(e) && typeof e[0] === 'string') avgEntries.push([e[0], Number(e[1]) || 1]);
      }
    }
  }

  let numDecks = 0;
  const popular: { name: string; inc: number }[] = [];
  for (const list of cmdPage?.container?.json_dict?.cardlists || []) {
    for (const cv of list.cardviews || []) {
      if (typeof cv?.potential_decks === 'number') numDecks = Math.max(numDecks, cv.potential_decks);
      const st = cv?.name ? stats.get(normalizeDeckCardKey(cv.name)) : undefined;
      if (cv?.name && (st?.inclusionPct ?? 0) >= 12) popular.push({ name: cv.name, inc: st?.inclusionPct ?? 0 });
    }
  }
  popular.sort((a, b) => b.inc - a.inc);

  const names = Array.from(
    new Set([
      ...avgEntries.map(([n]) => n),
      ...popular.slice(0, 90).map((p) => p.name),
    ])
  ).filter((n) => normalizeDeckCardKey(n) !== normalizeDeckCardKey(cmd.name));
  const resolved = await batchFetchScryfallCards(names);
  const find = (n: string) => resolved.get(normalizeDeckCardKey(n)) || resolved.get(n.split(' // ')[0].trim().toLowerCase());

  // Deck médio (quando o EDHREC o publica): terrenos, curva e cartas para medir funções.
  const avgCards: { card: Card; qty: number }[] = [];
  let landAvg = Number(cmdPage.land) || 0;
  let cmcSum = 0;
  let nonLand = 0;
  if (avgEntries.length) {
    let lands = 0;
    for (const [n, qty] of avgEntries) {
      const c = find(n);
      if (!c || cardKey(c) === cmdKey) continue;
      if (isLandCard(c)) {
        lands += qty;
        continue;
      }
      nonLand += qty;
      cmcSum += (c.cmc || 0) * qty;
      avgCards.push({ card: c, qty });
    }
    if (lands > 0) landAvg = lands;
  }

  const format = formatOf(deck);
  const arenaOnly = format !== 'commander';
  const identity = cmd.color_identity || [];
  const pool: PoolCard[] = [];
  const seen = new Set<string>();
  for (const n of names) {
    const c = find(n);
    if (!c) continue;
    const k = cardKey(c);
    if (seen.has(k) || k === cmdKey || isBasicLand(c)) continue;
    seen.add(k);
    if (!isCardLegalForFormat(c, format, arenaOnly, identity)) continue;
    pool.push({
      card: c,
      inclusionPct: stats.get(normalizeDeckCardKey(c.name))?.inclusionPct ?? 0,
      roles: classify(c).map((m) => m.id),
    });
  }
  pool.sort((a, b) => b.inclusionPct - a.inclusionPct);

  return {
    commander: cmd.name,
    numDecks,
    stats,
    landAvg: Math.round(landAvg * scale),
    avgCards,
    scale,
    avgCmc: nonLand ? cmcSum / nonLand : 0,
    pool,
  };
}

/** Funções médias do comandante, classificadas agora (as tags da Scryfall podem ter chegado depois). */
export function benchRoleAvg(bench: CommanderBenchmark): Map<MechanicId, number> {
  const out = new Map<MechanicId, number>();
  for (const { card, qty } of bench.avgCards) {
    for (const m of classify(card)) out.set(m.id, (out.get(m.id) || 0) + qty);
  }
  for (const [id, n] of out) out.set(id, Math.round(n * bench.scale * 10) / 10);
  return out;
}

// --- Leitura do deck ---

export interface RoleRow {
  id: MechanicId | 'lands';
  label: string;
  mine: number;
  avg: number;
  status: 'low' | 'ok' | 'high';
}

export interface DeckReading {
  rows: RoleRow[];
  summary: string[];
  /** % das cartas (sem terrenos básicos) que aparecem na lista do comandante. */
  overlapPct: number;
  myCmc: number;
  missing: PoolCard[];
}

function rowStatus(mine: number, avg: number): RoleRow['status'] {
  if (avg - mine >= Math.max(2, avg * 0.2)) return 'low';
  if (mine - avg >= Math.max(3, avg * 0.3)) return 'high';
  return 'ok';
}

export function readDeck(
  deck: Deck,
  bench: CommanderBenchmark,
  roleAvg: Map<MechanicId, number>,
  collection: PlayerCollection | null
): DeckReading {
  const cards = deck.cards.filter((c) => c.section === 'main' || c.section === 'commander');
  const cmdKey = cardKey(deckCommander(deck) as Card);
  const roleMine = new Map<MechanicId, number>();
  let lands = 0;
  let nonLand = 0;
  let cmcSum = 0;
  let listed = 0;
  let counted = 0;
  const inDeck = new Set<string>();
  for (const dc of cards) {
    const k = cardKey(dc.card);
    inDeck.add(k);
    if (k === cmdKey) continue;
    if (isLandCard(dc.card)) {
      lands += dc.count;
    } else {
      nonLand += dc.count;
      cmcSum += (dc.card.cmc || 0) * dc.count;
      for (const m of classify(dc.card)) roleMine.set(m.id, (roleMine.get(m.id) || 0) + dc.count);
    }
    if (!isBasicLand(dc.card)) {
      counted += 1;
      if (bench.stats.has(normalizeDeckCardKey(dc.card.name))) listed += 1;
    }
  }

  const rows: RoleRow[] = [{ id: 'lands', label: 'Terrenos', mine: lands, avg: bench.landAvg, status: rowStatus(lands, bench.landAvg) }];
  // Sem deck médio publicado não há média por função: compara só os terrenos.
  for (const id of roleAvg.size ? BENCH_ROLES : []) {
    const avg = Math.round(roleAvg.get(id) || 0);
    const mine = roleMine.get(id) || 0;
    if (avg === 0 && mine === 0) continue;
    if (avg < 1 && (id === 'tutor' || id === 'recursion' || id === 'counterspell')) continue;
    const label = ROLE_LABEL[id] || id;
    rows.push({ id, label: label.charAt(0).toUpperCase() + label.slice(1), mine, avg, status: rowStatus(mine, avg) });
  }

  const cmdShort = bench.commander.split(',')[0];
  const myCmc = nonLand ? cmcSum / nonLand : 0;
  const overlapPct = counted ? Math.round((listed / counted) * 100) : 0;
  const summary: string[] = [];
  summary.push(
    `Comparado com ${bench.numDecks > 0 ? `${bench.numDecks.toLocaleString(APP_LOCALE)} decks` : 'os decks'} de ${cmdShort} no EDHREC, ${overlapPct}% das suas cartas aparecem na lista do comandante.`
  );
  const lows = rows.filter((r) => r.status === 'low');
  const highs = rows.filter((r) => r.status === 'high');
  if (lows.length) {
    summary.push(`Ponto fraco: ${lows.map((r) => `${r.label.toLowerCase()} (${r.mine}, média ${r.avg})`).join(', ')}.`);
  }
  if (highs.length) {
    summary.push(`Acima da média: ${highs.map((r) => `${r.label.toLowerCase()} (${r.mine}, média ${r.avg})`).join(', ')}.`);
  }
  if (!lows.length && !highs.length) summary.push('As funções básicas estão na média dos decks do comandante.');
  if (bench.avgCmc > 0) {
    const d = myCmc - bench.avgCmc;
    if (d >= 0.35) summary.push(`Curva mais pesada que a média (${myCmc.toFixed(2)} contra ${bench.avgCmc.toFixed(2)}).`);
    else if (d <= -0.35) summary.push(`Curva mais leve que a média (${myCmc.toFixed(2)} contra ${bench.avgCmc.toFixed(2)}).`);
  }
  if (overlapPct < 45) summary.push('Deck bem fora do padrão: confira se as escolhas próprias seguem um plano claro.');

  const lowIds = new Set(lows.map((r) => r.id));
  const missing = bench.pool
    .filter((p) => !inDeck.has(cardKey(p.card)) && !isLandCard(p.card) && p.inclusionPct >= 25)
    .map((p) => ({ p, score: p.inclusionPct + (p.roles.some((r) => lowIds.has(r)) ? 25 : 0) + (collection && getOwnedCount(p.card, collection) > 0 ? 15 : 0) }))
    .sort((a, b) => b.score - a.score)
    .slice(0, 8)
    .map((x) => x.p);

  return { rows, summary, overlapPct, myCmc, missing };
}

// --- Substituta por corte ---

export interface CutAlternative {
  pool: PoolCard;
  role?: MechanicId;
  owned: boolean;
}

/**
 * Para cada corte, a carta mais jogada com o comandante que cumpre a mesma função
 * (ou, sem função, a que cobre a função mais em falta). Preferência para as da coleção.
 */
export function pickAlternatives(
  deck: Deck,
  cutCards: Card[],
  bench: CommanderBenchmark,
  reading: DeckReading | null,
  collection: PlayerCollection | null
): Map<string, CutAlternative> {
  const inDeck = new Set(deck.cards.map((c) => cardKey(c.card)));
  const used = new Set<string>();
  const lowRoles = (reading?.rows || []).filter((r) => r.status === 'low' && r.id !== 'lands').map((r) => r.id as MechanicId);
  const out = new Map<string, CutAlternative>();
  for (const cut of cutCards) {
    if (isLandCard(cut)) continue;
    const cutRoles = classify(cut).map((m) => m.id).filter((id) => BENCH_ROLES.includes(id));
    const wanted = cutRoles.length ? cutRoles : lowRoles;
    let best: { p: PoolCard; score: number; role?: MechanicId; owned: boolean } | null = null;
    // Primeiro a mesma função (ou a que falta); se acabar, a carta mais jogada com o comandante.
    for (const strict of [true, false]) {
      for (const p of bench.pool) {
        const k = cardKey(p.card);
        if (inDeck.has(k) || used.has(k) || isLandCard(p.card)) continue;
        const role = wanted.find((r) => p.roles.includes(r));
        if (strict && wanted.length && !role) continue;
        const owned = Boolean(collection && getOwnedCount(p.card, collection) > 0);
        const score = p.inclusionPct + (owned ? 20 : 0) + (role && lowRoles.includes(role) ? 10 : 0);
        if (!best || score > best.score) best = { p, score, role, owned };
      }
      if (best) break;
    }
    if (best) {
      used.add(cardKey(best.p.card));
      out.set(cardKey(cut), { pool: best.p, role: best.role, owned: best.owned });
    }
  }
  return out;
}

