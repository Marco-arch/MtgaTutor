/**
 * Relatório de impacto de coleção nova: confere cada carta de um set contra os decks salvos
 * e diz quais valem um teste, e no lugar de qual carta. A avaliação roda no aparelho.
 */
import type { Card, Deck } from '../types';
import { fetchScryfallSets, type ScryfallSetInfo } from './scryfallSets';
import { scryfallFetch } from './scryfallClient';
import { isCardLegalForFormat, normalizeScryfallRaw, type LegalCard, type RecommenderFormat } from './deckLegality';
import { MECHANICS_BY_ID } from './cardMechanics';
import { buildDeckContext, cardKey, deckTargetSize, evaluateCard, isLandCard, loadDeckLocks } from './deckTrimmer';

const RELEVANT_TYPES = new Set(['expansion', 'core', 'draft_innovation', 'alchemy']);
const SET_CACHE = (code: string) => `mtgatutor:setCards:${code.toLowerCase()}`;
const REPORT_SEEN_KEY = 'mtgatutor:setImpact:lastSeen';

export async function recentArenaSets(limit = 6): Promise<ScryfallSetInfo[]> {
  const today = new Date().toISOString().slice(0, 10);
  const sets = await fetchScryfallSets();
  return sets
    .filter((s) => RELEVANT_TYPES.has(s.set_type) && (s.released_at || '') <= today && (s.card_count || 0) >= 40)
    .sort((a, b) => (b.released_at || '').localeCompare(a.released_at || ''))
    .slice(0, limit);
}

export async function fetchSetCards(code: string): Promise<LegalCard[]> {
  try {
    const raw = localStorage.getItem(SET_CACHE(code));
    if (raw) return JSON.parse(raw) as LegalCard[];
  } catch {
    // cache inválido: busca de novo
  }
  const out: LegalCard[] = [];
  let url: string | null =
    `https://api.scryfall.com/cards/search?q=${encodeURIComponent(`e:${code} game:arena -t:basic`)}&unique=cards`;
  let pages = 0;
  while (url && pages++ < 6) {
    const res = await scryfallFetch(url);
    if (res.status === 404) break;
    if (!res.ok) throw new Error(`Scryfall respondeu ${res.status}`);
    const json = await res.json();
    for (const raw of json.data || []) {
      const c = normalizeScryfallRaw(raw) as LegalCard;
      out.push({
        id: c.id, arena_id: c.arena_id, name: c.name, mana_cost: c.mana_cost, cmc: c.cmc,
        type_line: c.type_line, oracle_text: c.oracle_text, colors: c.colors, color_identity: c.color_identity,
        rarity: c.rarity, set: c.set, collector_number: c.collector_number, image_uris: c.image_uris,
        card_faces: c.card_faces, legalities: c.legalities, edhrec_rank: c.edhrec_rank, keywords: c.keywords,
        games: c.games,
      });
    }
    url = json.has_more ? json.next_page : null;
  }
  try {
    localStorage.setItem(SET_CACHE(code), JSON.stringify(out));
  } catch {
    // sem espaço: fica só em memória nesta sessão
  }
  return out;
}

export interface ImpactHit {
  card: Card;
  replaces: Card | null;
  reason: string;
}

export interface DeckImpact {
  deck: Deck;
  hits: ImpactHit[];
}

function deckIdentity(deck: Deck): string[] {
  const cmd = deck.cards.filter((c) => c.section === 'commander');
  if (cmd.length) return Array.from(new Set(cmd.flatMap((c) => c.card.color_identity || [])));
  return Array.from(new Set(deck.cards.flatMap((c) => c.card.colors || [])));
}

function recFormat(deck: Deck): RecommenderFormat | null {
  const ok: RecommenderFormat[] = ['brawl', 'standard_brawl', 'standard', 'historic', 'explorer', 'timeless', 'alchemy', 'commander', 'modern'];
  return ok.includes(deck.format as RecommenderFormat) ? (deck.format as RecommenderFormat) : null;
}

export function analyzeSetImpact(decks: Deck[], setCards: LegalCard[], perDeck = 3): DeckImpact[] {
  return decks.map((deck) => {
    const fmt = recFormat(deck);
    if (!fmt) return { deck, hits: [] };
    const identity = deckIdentity(deck);
    const hasCommander = deck.cards.some((c) => c.section === 'commander');
    const ctx = buildDeckContext(deck.cards, deckTargetSize(deck.format), identity);
    const inDeck = new Set(deck.cards.map((c) => cardKey(c.card)));
    const locks = loadDeckLocks(deck.id);
    const weakest = deck.cards
      .filter((c) => c.section === 'main' && !isLandCard(c.card) && !locks.has(cardKey(c.card)))
      .map((c) => ({ card: c.card, ev: evaluateCard(c.card, ctx) }))
      .sort((a, b) => a.ev.value - b.ev.value);
    const floor = weakest[0]?.ev.value ?? 0;

    const scored: { card: LegalCard; value: number; why: string }[] = [];
    for (const card of setCards) {
      if (inDeck.has(cardKey(card)) || isLandCard(card)) continue;
      if (!hasCommander && !(card.colors || []).every((c) => identity.includes(c))) continue;
      if (!isCardLegalForFormat(card, fmt, true, hasCommander ? identity : undefined)) continue;
      const ev = evaluateCard(card, ctx);
      if (ev.value < floor + 10) continue;
      const themed = ev.roles.find((r) => ctx.themes.includes(r.id));
      const fills = ev.roles.find((r) => {
        const t = ctx.targets.find((x) => x.id === r.id);
        return t && (ctx.roleCounts.get(r.id) || 0) < t.min;
      });
      if (!themed && !fills && ev.value < floor + 25) continue;
      const why = themed
        ? `reforça o tema do deck (${MECHANICS_BY_ID[themed.id].label.toLowerCase()})`
        : fills
        ? `cobre uma função em falta (${MECHANICS_BY_ID[fills.id].label.toLowerCase()})`
        : 'mais forte que as cartas mais fracas do deck';
      scored.push({ card, value: ev.value, why });
    }
    scored.sort((a, b) => b.value - a.value);
    const hits = scored.slice(0, perDeck).map((s, i) => {
      const out = weakest[i]?.card ?? null;
      return {
        card: s.card,
        replaces: out,
        reason: out ? `${capital(s.why)}; testar no lugar de ${out.name}.` : `${capital(s.why)}.`,
      };
    });
    return { deck, hits };
  });
}

function capital(s: string): string {
  return s.charAt(0).toUpperCase() + s.slice(1);
}

export function getLastSeenSet(): string | null {
  return localStorage.getItem(REPORT_SEEN_KEY);
}

export function markSetSeen(code: string): void {
  localStorage.setItem(REPORT_SEEN_KEY, code.toLowerCase());
}
