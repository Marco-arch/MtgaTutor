import type { Card, Deck } from '../types';
import { detectCardRoles } from './cardSubstitutions';

export interface SynergyCluster {
  id: string;
  label: string;
  cards: string[];
  strength: 'core' | 'secondary';
}

export interface SynergyClusterReport {
  clusters: SynergyCluster[];
  isolatedCards: { name: string; cmc: number; reason: string }[];
}

interface AxisDef {
  id: string;
  label: string;
  match: (text: string, typeLine: string) => boolean;
}

const SYNERGY_AXES: AxisDef[] = [
  {
    id: 'etb_blink',
    label: 'ETB & Blink',
    match: (t) =>
      t.includes('when ') && t.includes('enters') ||
      (t.includes('exile') && t.includes('return') && t.includes('battlefield')),
  },
  {
    id: 'sacrifice',
    label: 'Sacrifício & Death Triggers',
    match: (t) =>
      t.includes('sacrifice') ||
      t.includes('dies') ||
      t.includes('when a creature you control dies'),
  },
  {
    id: 'counters',
    label: 'Marcadores +1/+1 & Proliferate',
    match: (t) => t.includes('+1/+1 counter') || t.includes('proliferate'),
  },
  {
    id: 'tokens',
    label: 'Tokens & Go-Wide',
    match: (t) =>
      (t.includes('create') && t.includes('token')) ||
      t.includes('creatures you control get +'),
  },
  {
    id: 'graveyard',
    label: 'Cemitério & Recursão',
    match: (t) =>
      t.includes('graveyard') || t.includes('mill ') || t.includes('flashback') || t.includes('escape'),
  },
  {
    id: 'spellslinger',
    label: 'Spellslinger (Instant / Sorcery)',
    match: (t, tl) =>
      tl.includes('instant') ||
      tl.includes('sorcery') ||
      t.includes('instant or sorcery') ||
      t.includes('noncreature spell') ||
      t.includes('prowess'),
  },
  {
    id: 'artifacts',
    label: 'Artefatos & Sinergia',
    match: (t, tl) => tl.includes('artifact') || t.includes('artifact'),
  },
  {
    id: 'enchantments',
    label: 'Encantamentos & Auras',
    match: (t, tl) => tl.includes('enchantment') || t.includes('enchantment'),
  },
  {
    id: 'lifegain',
    label: 'Ganho de Vida & Dreno',
    match: (t) =>
      (t.includes('gain') && t.includes('life')) ||
      t.includes('lifelink') ||
      t.includes('each opponent loses'),
  },
  {
    id: 'landfall',
    label: 'Landfall & Ramp de Terrenos',
    match: (t) =>
      t.includes('landfall') ||
      (t.includes('whenever a land') && t.includes('enters')) ||
      (t.includes('search your library') && t.includes('land')),
  },
];

function fullCardText(card: Card): string {
  const faces = (card.card_faces || []).map((f) => f.oracle_text || '').join(' ');
  return `${card.oracle_text || ''} ${faces}`.toLowerCase();
}

/**
 * Analyzes internal synergy engines (clusters) and identifies isolated non-utility cards.
 */
export function analyzeSynergyClusters(deck: Deck): SynergyClusterReport {
  const active = deck.cards.filter((c) => c.section === 'main' || c.section === 'commander');
  const cardMembership = new Map<string, number>();

  const clusters: SynergyCluster[] = [];

  for (const axis of SYNERGY_AXES) {
    const matchedNames: string[] = [];
    for (const item of active) {
      const tl = (item.card.type_line || '').split('//')[0].toLowerCase();
      if (tl.includes('land')) continue;
      const txt = fullCardText(item.card);
      if (axis.match(txt, tl)) {
        matchedNames.push(item.card.name);
      }
    }
    const unique = Array.from(new Set(matchedNames));
    if (unique.length >= 4) {
      clusters.push({
        id: axis.id,
        label: axis.label,
        cards: unique,
        strength: unique.length >= 10 ? 'core' : 'secondary',
      });
      for (const n of unique) {
        cardMembership.set(n, (cardMembership.get(n) || 0) + 1);
      }
    }
  }

  clusters.sort((a, b) => b.cards.length - a.cards.length);

  // Identify isolated non-land, non-utility cards not participating in any active engine
  const isolatedCards: SynergyClusterReport['isolatedCards'] = [];
  const seenIso = new Set<string>();
  for (const item of active) {
    if (item.section === 'commander') continue;
    const card = item.card;
    const tl = (card.type_line || '').split('//')[0].toLowerCase();
    if (tl.includes('land')) continue;
    if (seenIso.has(card.name)) continue;
    if ((cardMembership.get(card.name) || 0) > 0) continue;

    const roleIds = detectCardRoles(card).map((r) => r.id);
    if (
      roleIds.includes('ramp') ||
      roleIds.includes('removal') ||
      roleIds.includes('sweeper') ||
      roleIds.includes('counterspell') ||
      roleIds.includes('card_draw') ||
      roleIds.includes('tutor')
    ) {
      continue;
    }

    seenIso.add(card.name);
    isolatedCards.push({
      name: card.name,
      cmc: card.cmc || 0,
      reason: 'Não integra os motores principais e não é remoção/ramp/compra.',
    });
  }

  return {
    clusters: clusters.slice(0, 6),
    isolatedCards: isolatedCards.slice(0, 10),
  };
}
