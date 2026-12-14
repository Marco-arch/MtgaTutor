/**
 * DeckTrim local: corta o deck até o tamanho do formato, explicando cada corte.
 * Tudo roda no aparelho, a partir do texto das cartas (classifyCard) e da curva.
 */
import type { Card, Deck, DeckCard } from '../types';
import { classifyCard, BRAWL_COMPETITIVE_TARGETS, type CardMechanic, type MechanicId } from './cardMechanics';
import { getTagIndexVersion, tagLookup } from './mechanicTagIndex';
import type { EdhCardStat } from './synergyService';

export interface TrimCut {
  key: string;
  name: string;
  qty: number;
  reason: string;
  /** Valor estimado da carta no deck (menor = corta antes). */
  value: number;
  forced: boolean;
}

export interface TrimPlan {
  target: number;
  total: number;
  cuts: TrimCut[];
}

const BASIC_NAMES = new Set([
  'plains', 'island', 'swamp', 'mountain', 'forest', 'wastes',
  'snow-covered plains', 'snow-covered island', 'snow-covered swamp',
  'snow-covered mountain', 'snow-covered forest',
]);

export const ROLE_LABEL: Partial<Record<MechanicId, string>> = {
  ramp: 'ramp',
  card_draw: 'compra',
  removal: 'remoções',
  board_wipe: 'remoções em massa',
  counterspell: 'anulações',
  protection: 'proteções',
  tutor: 'tutores',
  recursion: 'recursões',
};

const THEME_MECHANICS: MechanicId[] = ['tokens', 'sac_outlet', 'lifegain', 'recursion'];

export function cardKey(card: Card): string {
  return (card.name || '').split(' // ')[0].trim().toLowerCase();
}

export function isBasicLand(card: Card): boolean {
  return BASIC_NAMES.has(cardKey(card)) || (card.type_line || '').toLowerCase().includes('basic land');
}

export function isLandCard(card: Card): boolean {
  return (card.type_line || '').split('//')[0].toLowerCase().includes('land');
}

export function isSingletonFormat(format: Deck['format']): boolean {
  return format === 'brawl' || format === 'standard_brawl' || format === 'commander';
}

export function deckTargetSize(format: Deck['format']): number {
  if (format === 'brawl' || format === 'commander') return 100;
  if (format === 'limited') return 40;
  return 60;
}

function idealLands(target: number): number {
  if (target >= 100) return 37;
  if (target <= 40) return 17;
  return 24;
}

/** Metas de função ajustadas ao tamanho do deck (as de Brawl 100 escaladas). */
export function roleTargets(target: number, colors: string[]) {
  const scale = target / 100;
  return BRAWL_COMPETITIVE_TARGETS.filter((t) => t.id !== 'lands')
    .filter((t) => !t.colors || t.colors.some((c) => colors.includes(c)))
    .map((t) => ({ id: t.id, min: Math.round(t.min * scale), max: Math.max(1, Math.round(t.max * scale)) }));
}

/** Metas a partir da média do comandante: faixa em volta da média, sem cair abaixo do básico. */
function avgTargets(avg: Map<MechanicId, number>, target: number, colors: string[]) {
  return roleTargets(target, colors).map((t) => {
    const a = avg.get(t.id);
    if (a === undefined) return t;
    return { id: t.id, min: Math.max(0, Math.round(a * 0.8)), max: Math.max(1, Math.round(a * 1.3)) };
  });
}

export function mainCount(deck: Deck): number {
  return deck.cards
    .filter((c) => c.section === 'main' || c.section === 'commander')
    .reduce((s, c) => s + c.count, 0);
}

/** Comandante do deck: pela seção ou, em decks antigos/importados, pelo campo deck.commander. */
export function deckCommander(deck: Deck): Card | undefined {
  return deck.cards.find((c) => c.section === 'commander')?.card ?? deck.commander;
}

function deckColors(deck: Deck): string[] {
  const cmd = deckCommander(deck);
  if (cmd) return cmd.color_identity || [];
  return Array.from(new Set(deck.cards.flatMap((c) => c.card.colors || [])));
}

function subtypesOf(card: Card): string[] {
  const line = (card.type_line || '').split('//')[0];
  const idx = line.indexOf('—');
  if (idx < 0) return [];
  return line.slice(idx + 1).trim().split(/\s+/).filter(Boolean);
}

export interface CardEval {
  value: number;
  roles: CardMechanic[];
  notes: string[];
}

export interface DeckContext {
  roleCounts: Map<MechanicId, number>;
  targets: { id: MechanicId; min: number; max: number }[];
  themes: MechanicId[];
  tribes: Set<string>;
  avgCmc: number;
  commanderText: string;
  commanderName?: string;
  /** Quantas cartas do deck citam cada assunto de SYNERGY_WORDS. */
  wordCounts: Map<string, number>;
  /** Dados do EDHREC para o comandante (quando carregados). */
  edh?: { commander: string; stats: Map<string, EdhCardStat> };
}

/** Assuntos que, citados pelo comandante e pela carta, indicam que a carta joga o plano dele. */
const SYNERGY_WORDS: { word: string; label: string }[] = [
  { word: 'landfall', label: 'landfall' },
  { word: 'land', label: 'terrenos' },
  { word: 'token', label: 'fichas' },
  { word: '+1/+1 counter', label: 'marcadores +1/+1' },
  { word: 'equip', label: 'equipamentos' },
  { word: 'aura', label: 'auras' },
  { word: 'artifact', label: 'artefatos' },
  { word: 'enchantment', label: 'encantamentos' },
  { word: 'graveyard', label: 'cemitério' },
  { word: 'sacrifice', label: 'sacrifício' },
  { word: 'gain life', label: 'ganho de vida' },
  { word: 'lose life', label: 'perda de vida' },
  { word: 'discard', label: 'descarte' },
  { word: 'instant', label: 'instantâneas' },
  { word: 'sorcery', label: 'feitiços' },
  { word: 'mill', label: 'moer' },
  { word: 'treasure', label: 'tesouros' },
  { word: 'food', label: 'comida' },
  { word: 'clue', label: 'pistas' },
  { word: 'energy', label: 'energia' },
  { word: 'experience', label: 'experiência' },
  { word: 'proliferate', label: 'proliferar' },
  { word: 'legendary', label: 'lendárias' },
  { word: 'historic', label: 'históricas' },
];

function cardText(card: Card): string {
  return `${card.type_line} ${card.oracle_text || ''} ${(card.card_faces || []).map((f) => f.oracle_text || '').join(' ')}`.toLowerCase();
}

export function classify(card: Card): CardMechanic[] {
  return classifyCard(card, tagLookup, getTagIndexVersion());
}

export function buildDeckContext(
  cards: DeckCard[],
  target: number,
  colors: string[],
  opts: { commander?: Card; edh?: DeckContext['edh']; roleAvg?: Map<MechanicId, number> } = {}
): DeckContext {
  const roleCounts = new Map<MechanicId, number>();
  const tribeCount = new Map<string, number>();
  let cmcSum = 0;
  let nonLand = 0;
  for (const dc of cards) {
    if (dc.section !== 'main' && dc.section !== 'commander') continue;
    if (isLandCard(dc.card)) continue;
    nonLand += dc.count;
    cmcSum += (dc.card.cmc || 0) * dc.count;
    for (const m of classify(dc.card)) roleCounts.set(m.id, (roleCounts.get(m.id) || 0) + dc.count);
    if ((dc.card.type_line || '').includes('Creature')) {
      for (const t of subtypesOf(dc.card)) tribeCount.set(t, (tribeCount.get(t) || 0) + dc.count);
    }
  }
  const wordCounts = new Map<string, number>();
  for (const dc of cards) {
    if (dc.section !== 'main' && dc.section !== 'commander') continue;
    if (isBasicLand(dc.card)) continue;
    const t = cardText(dc.card);
    for (const { word } of SYNERGY_WORDS) if (t.includes(word)) wordCounts.set(word, (wordCounts.get(word) || 0) + dc.count);
  }
  const themeMin = Math.max(4, Math.round(target * 0.08));
  const themes = THEME_MECHANICS.filter((id) => (roleCounts.get(id) || 0) >= themeMin);
  const tribeMin = Math.max(5, Math.round(target * 0.1));
  const tribes = new Set(Array.from(tribeCount.entries()).filter(([, n]) => n >= tribeMin).map(([t]) => t));
  const cmdCards = cards.filter((c) => c.section === 'commander').map((c) => c.card);
  if (!cmdCards.length && opts.commander) cmdCards.push(opts.commander);
  const commanderText = cmdCards
    .map((c) => `${c.type_line} ${c.oracle_text || ''} ${(c.card_faces || []).map((f) => f.oracle_text || '').join(' ')}`)
    .join(' ')
    .toLowerCase();
  return {
    roleCounts,
    targets: opts.roleAvg?.size ? avgTargets(opts.roleAvg, target, colors) : roleTargets(target, colors),
    themes,
    tribes,
    avgCmc: nonLand ? cmcSum / nonLand : 3,
    commanderText,
    commanderName: cmdCards[0]?.name,
    wordCounts,
    edh: opts.edh && opts.edh.stats.size > 0 ? opts.edh : undefined,
  };
}

/** Avalia quanto uma carta (não-terreno) contribui para o deck. */
export function isUnresolvedCard(card: Card): boolean {
  return card.type_line === 'Unknown' || (card.id || '').startsWith('local-');
}

export function evaluateCard(card: Card, ctx: DeckContext): CardEval {
  if (isUnresolvedCard(card)) {
    return { value: -200, roles: [], notes: ['carta não encontrada no Scryfall/Arena (nome errado ou fora do Arena)'] };
  }
  const roles = classify(card);
  // Notas em ordem de importância; o motivo mostra as duas primeiras.
  const edhNotes: string[] = [];
  const notes: string[] = [];
  let value = 40;

  for (const r of roles) {
    const t = ctx.targets.find((x) => x.id === r.id);
    const have = ctx.roleCounts.get(r.id) || 0;
    if (t) {
      if (have <= t.min) value += 30;
      else if (have <= t.max) value += 18;
      else {
        value += 4;
        notes.push(`já há ${have} ${ROLE_LABEL[r.id] || r.id} (ideal até ${t.max})`);
      }
    } else if (ctx.themes.includes(r.id)) {
      value += 20;
    } else {
      value += 6;
    }
  }

  const sub = subtypesOf(card);
  const tribal = sub.some((t) => ctx.tribes.has(t));
  const text = cardText(card);
  // Tema vale tanto para quem gera (ganha vida) quanto para quem paga ("sempre que você ganhar vida").
  const themed =
    roles.some((r) => ctx.themes.includes(r.id)) || ctx.themes.some((t) => THEME_WORDS[t]?.test(text));
  const sharedWord = ctx.commanderText
    ? SYNERGY_WORDS.find(({ word }) => ctx.commanderText.includes(word) && text.includes(word))
    : undefined;
  const commanderLink =
    ctx.commanderText.length > 0 &&
    (sub.some((t) => t.length > 2 && ctx.commanderText.includes(t.toLowerCase())) ||
      roles.some((r) => THEME_WORDS[r.id]?.test(ctx.commanderText)) ||
      Boolean(sharedWord));
  const isCreature = /\bcreature\b/i.test((card.type_line || '').split('//')[0]);
  // Motores e multiplicadores (dobrar, copiar, "para cada") são o plano, mesmo sem função básica.
  const engine = /\bdouble|twice|for each\b|\bcopy\b|additional/.test(text);
  if (tribal) value += 14;
  if (themed && !roles.some((r) => ctx.themes.includes(r.id))) value += 18;
  if (commanderLink) value += 10;
  if (isCreature) value += 6;
  if (engine) value += 8;
  if (/\bwin the game\b|extra turn/.test(text)) value += 15;

  // EDHREC: o que os decks do mesmo comandante realmente jogam.
  if (ctx.edh) {
    const st = ctx.edh.stats.get(cardKey(card));
    const cmdName = ctx.edh.commander.split(',')[0];
    if (st) {
      const inc = st.inclusionPct ?? 0;
      const syn = st.synergyPct ?? 0;
      value += Math.min(30, inc * 0.4) + Math.max(-8, Math.min(16, syn * 0.4));
      if (inc < 10) edhNotes.push(`só ${inc}% dos decks de ${cmdName} jogam esta carta (EDHREC)`);
      else if (syn < 0) edhNotes.push(`carta genérica: aparece menos com ${cmdName} que na média (sinergia ${syn}%)`);
    } else {
      value -= 10;
      edhNotes.push(`fora da lista de ${cmdName} no EDHREC`);
    }
  }

  // Carta que depende de um assunto que quase nada no deck usa (ex.: equipamento num deck sem equipamentos).
  const lonelyWord = SYNERGY_WORDS.find(
    ({ word }) => word !== 'land' && word !== 'legendary' && text.includes(word) && (ctx.wordCounts.get(word) || 0) <= 3
  );
  if (lonelyWord && !commanderLink) {
    value -= 6;
    const others = Math.max(0, (ctx.wordCounts.get(lonelyWord.word) || 0) - 1);
    notes.push(
      others === 0
        ? `depende de ${lonelyWord.label} e nenhuma outra carta do deck usa isso`
        : others === 1
          ? `depende de ${lonelyWord.label} e só uma outra carta do deck usa isso`
          : `depende de ${lonelyWord.label} e só ${others} outras cartas do deck usam isso`
    );
  }

  // Subtema que existe no deck mas o comandante não usa: diz com o que a carta joga.
  const sideTheme =
    !lonelyWord && !commanderLink && ctx.commanderText
      ? SYNERGY_WORDS.find(
          ({ word }) => word !== 'land' && word !== 'legendary' && text.includes(word) && (ctx.wordCounts.get(word) || 0) > 3
        )
      : undefined;
  if (sideTheme) {
    const cmdName = (ctx.commanderName || 'o comandante').split(',')[0];
    notes.push(`joga com ${sideTheme.label} (${ctx.wordCounts.get(sideTheme.word)} cartas no deck), tema que ${cmdName} não usa`);
  }

  if (!roles.length && !tribal && !themed && !commanderLink && !engine) {
    value -= isCreature ? 4 : 12;
    const kind = isCreature ? 'criatura' : primaryTypeLabel(card);
    if (!lonelyWord && !sideTheme) notes.push(
      ctx.themes.length
        ? `${kind} fora do plano (${ctx.themes.map((t) => THEME_LABEL[t]).join(', ')}) e sem função de suporte`
        : `${kind} sem papel de suporte (ramp, compra, remoção, proteção) nem ligação com o comandante`
    );
  }

  const cmc = card.cmc || 0;
  if (cmc >= 6) {
    value -= (cmc - 5) * 7;
    notes.unshift(`custo ${cmc} alto para a curva (média ${ctx.avgCmc.toFixed(1)})`);
  } else if (cmc >= 5 && ctx.avgCmc > 3.4) {
    value -= 5;
    notes.unshift(`custo ${cmc} pesa numa curva já alta (média ${ctx.avgCmc.toFixed(1)})`);
  }

  if (typeof card.edhrec_rank === 'number') {
    value += Math.max(-8, 8 - card.edhrec_rank / 2500);
  }

  notes.unshift(...edhNotes);
  return { value, roles, notes };
}

const THEME_WORDS: Partial<Record<MechanicId, RegExp>> = {
  tokens: /token/,
  sac_outlet: /sacrifice/,
  lifegain: /gain(s)? life|lifelink/,
  recursion: /graveyard/,
  card_draw: /draw/,
  counterspell: /counter target|noncreature spell/,
};

function primaryTypeLabel(card: Card): string {
  const line = (card.type_line || '').split('//')[0].toLowerCase();
  if (line.includes('planeswalker')) return 'planeswalker';
  if (line.includes('instant')) return 'mágica instantânea';
  if (line.includes('sorcery')) return 'feitiço';
  if (line.includes('artifact')) return 'artefato';
  if (line.includes('enchantment')) return 'encantamento';
  if (line.includes('battle')) return 'batalha';
  return 'carta';
}

const THEME_LABEL: Record<string, string> = {
  tokens: 'fichas',
  sac_outlet: 'sacrifício',
  lifegain: 'ganho de vida',
  recursion: 'recursão',
};

function reasonFrom(evalRes: CardEval): string {
  if (evalRes.notes.length) {
    // Minúscula de propósito: a tela capitaliza por CSS e cada trecho casa com o padrão de tradução.
    return evalRes.notes.slice(0, 2).join('; ') + '.';
  }
  return 'Entre as cartas que menos contribuem para o plano do deck.';
}

export interface TrimEdhData {
  stats?: Map<string, EdhCardStat>;
  /** Médias por função no deck médio do comandante (já na escala do deck). */
  roleAvg?: Map<MechanicId, number>;
  landAvg?: number;
}

/**
 * Monta o plano de corte. Cartas travadas (por chave de nome) nunca saem.
 */
export function planDeckTrim(
  deck: Deck,
  locked: Set<string>,
  targetOverride?: number,
  edhData?: TrimEdhData
): TrimPlan {
  const target = targetOverride ?? deckTargetSize(deck.format);
  const cards = deck.cards.map((c) => ({ ...c }));
  const total = mainCount(deck);
  const cuts = new Map<string, TrimCut>();
  const addCut = (dc: DeckCard, qty: number, reason: string, value: number, forced: boolean) => {
    const key = cardKey(dc.card);
    const prev = cuts.get(key);
    if (prev) prev.qty += qty;
    else cuts.set(key, { key, name: dc.card.name, qty, reason, value, forced });
  };
  const current = () =>
    cards.filter((c) => c.section === 'main' || c.section === 'commander').reduce((s, c) => s + c.count, 0);
  const main = cards.filter((c) => c.section === 'main');

  // 1) Cópias acima do permitido (obrigatório, ignora travas).
  const maxCopies = isSingletonFormat(deck.format) ? 1 : 4;
  for (const dc of main) {
    if (isBasicLand(dc.card) || dc.count <= maxCopies) continue;
    if (/any number of cards named/i.test(dc.card.oracle_text || '')) continue;
    const excess = dc.count - maxCopies;
    dc.count = maxCopies;
    addCut(dc, excess, maxCopies === 1 ? 'Formato singleton: só 1 cópia.' : 'Máximo de 4 cópias.', -999, true);
  }

  // 2) Terrenos acima do ideal (básicos primeiro).
  // Com o deck médio do comandante, a meta de terrenos segue o que os decks dele jogam.
  const landGoal = edhData?.landAvg
    ? Math.max(idealLands(target) - 4, Math.min(idealLands(target) + 6, edhData.landAvg))
    : idealLands(target);
  let lands = main.filter((c) => isLandCard(c.card)).reduce((s, c) => s + c.count, 0);
  const landCands = main
    .filter((c) => isLandCard(c.card) && !locked.has(cardKey(c.card)))
    .sort((a, b) => Number(isBasicLand(b.card)) - Number(isBasicLand(a.card)) || b.count - a.count);
  while (current() > target && lands > landGoal) {
    const land = landCands.find((c) => c.count > (isBasicLand(c.card) ? 1 : 0));
    if (!land) break;
    land.count -= 1;
    lands -= 1;
    addCut(land, 1, `Terrenos acima do ideal (${landGoal} para ${target} cartas).`, -500, false);
    landCands.sort((a, b) => Number(isBasicLand(b.card)) - Number(isBasicLand(a.card)) || b.count - a.count);
  }

  // 3) Cartas de menor valor, uma de cada vez, recalculando o contexto.
  const colors = deckColors(deck);
  const commander = deckCommander(deck);
  const edh = commander && edhData?.stats ? { commander: commander.name, stats: edhData.stats } : undefined;
  let guard = 0;
  while (current() > target && guard++ < 400) {
    const ctx = buildDeckContext(cards, target, colors, { commander, edh, roleAvg: edhData?.roleAvg });
    let worst: { dc: DeckCard; ev: CardEval } | null = null;
    for (const dc of main) {
      if (dc.count <= 0 || isLandCard(dc.card) || locked.has(cardKey(dc.card))) continue;
      const ev = evaluateCard(dc.card, ctx);
      if (!worst || ev.value < worst.ev.value) worst = { dc, ev };
    }
    if (!worst) break;
    worst.dc.count -= 1;
    addCut(worst.dc, 1, reasonFrom(worst.ev), worst.ev.value, false);
  }

  // 4) Sobrou só terreno/travado: corta terreno destravado.
  while (current() > target) {
    const land = main.find((c) => c.count > 0 && isLandCard(c.card) && !locked.has(cardKey(c.card)));
    if (!land) break;
    land.count -= 1;
    addCut(land, 1, `Limite de ${target} cartas.`, -400, false);
  }

  return { target, total, cuts: Array.from(cuts.values()) };
}

export function applyTrimCuts(deck: Deck, cuts: TrimCut[]): DeckCard[] {
  const left = new Map(cuts.map((c) => [c.key, c.qty]));
  return deck.cards
    .map((dc) => {
      if (dc.section !== 'main') return dc;
      const key = cardKey(dc.card);
      const qty = left.get(key) || 0;
      if (!qty) return dc;
      const take = Math.min(qty, dc.count);
      left.set(key, qty - take);
      return { ...dc, count: dc.count - take };
    })
    .filter((dc) => dc.count > 0);
}

// --- Travas por deck (persistidas no aparelho) ---

const LOCK_KEY = (deckId: string) => `mtgatutor:deckLocks:${deckId}`;

export function loadDeckLocks(deckId: string): Set<string> {
  try {
    const raw = localStorage.getItem(LOCK_KEY(deckId));
    return new Set(raw ? (JSON.parse(raw) as string[]) : []);
  } catch {
    return new Set();
  }
}

export function saveDeckLocks(deckId: string, locks: Set<string>): void {
  try {
    localStorage.setItem(LOCK_KEY(deckId), JSON.stringify(Array.from(locks)));
  } catch {
    // armazenamento cheio: travas ficam só na sessão
  }
}
