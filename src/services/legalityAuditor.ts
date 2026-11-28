import type { Deck, DeckCard } from '../types';
import { getFormatDeckSpec, isBasicLandCard, type RecommenderFormat } from './deckLegality';

export interface LegalityIssue {
  cardName: string;
  count: number;
  kind: 'banned' | 'not_legal' | 'alchemy_rebalanced' | 'singleton_violation';
  message: string;
}

export interface DeckLegalityAudit {
  format: string;
  isClean: boolean;
  issues: LegalityIssue[];
}

const MULTI_COPY_ALLOWED = new Set([
  'slime against humanity',
  'hare apparent',
  'rat colony',
  'persistent petitioners',
  'relentless rats',
  'shadowborn apostle',
  "dragon's approach",
  'seven dwarves',
  'nazgul',
  'nazgûl',
  'tempest hawk',
]);

/**
 * Audits all cards in a deck for bans, format illegality, Alchemy rebalanced versions (A-),
 * and singleton violations.
 */
export function auditDeckLegality(deck: Deck): DeckLegalityAudit {
  const fmt = (deck.format || 'brawl') as RecommenderFormat;
  const spec = getFormatDeckSpec(fmt);
  const issues: LegalityIssue[] = [];

  const mainCounts = new Map<string, { item: DeckCard; total: number }>();
  for (const item of deck.cards) {
    if (item.section === 'sideboard') continue;
    const key = item.card.name.toLowerCase();
    const cur = mainCounts.get(key);
    if (cur) cur.total += item.count;
    else mainCounts.set(key, { item, total: item.count });
  }

  for (const { item, total } of mainCounts.values()) {
    const c = item.card;
    const lowerName = c.name.toLowerCase();
    const isBasic = isBasicLandCard(c);

    if (spec.isSingleton && !isBasic && total > 1 && !MULTI_COPY_ALLOWED.has(lowerName)) {
      issues.push({
        cardName: c.name,
        count: total,
        kind: 'singleton_violation',
        message: `Formato singleton (${fmt}) permite apenas 1 cópia (encontradas ${total}).`,
      });
    }

    if (c.is_alchemy || /^a-/i.test(c.name)) {
      const isAlchemyFmt =
        fmt === 'alchemy' || fmt === 'historic' || fmt === 'brawl' || fmt === 'timeless';
      if (!isAlchemyFmt) {
        issues.push({
          cardName: c.name,
          count: total,
          kind: 'alchemy_rebalanced',
          message: `Carta rebalanceada Alchemy (A-) não permitida em ${fmt}.`,
        });
      }
    }

    const leg = c.legalities?.[spec.scryfallKey];
    if (leg === 'banned') {
      issues.push({
        cardName: c.name,
        count: total,
        kind: 'banned',
        message: `Banida no formato ${fmt}.`,
      });
    } else if (leg === 'not_legal') {
      issues.push({
        cardName: c.name,
        count: total,
        kind: 'not_legal',
        message: `Não é legal no formato ${fmt}.`,
      });
    }
  }

  return {
    format: fmt,
    isClean: issues.length === 0,
    issues,
  };
}
