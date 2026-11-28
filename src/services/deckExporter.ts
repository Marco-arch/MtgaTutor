import type { Deck } from '../types';
import { analyzeDeck } from './analysisEngine';
import { getDeckMatchStats, loadMatchHistoryStore } from './matchHistoryStorage';

/**
 * Formats a deck as rich Discord/Markdown summary with commander, curve, winrate, and full list.
 */
export function exportToDiscordMarkdown(deck: Deck): string {
  const ana = analyzeDeck(deck);
  const stats = getDeckMatchStats(deck, loadMatchHistoryStore());
  const lines: string[] = [];

  lines.push(`## ${deck.name}`);
  const winStr =
    stats.total > 0 && stats.winratePct !== null
      ? ` • **Winrate:** ${stats.winratePct}% (${stats.wins}V-${stats.losses}D)`
      : '';
  lines.push(
    `**Formato:** \`${deck.format.toUpperCase()}\` • **Cartas:** ${ana.totalCards} • **CMC Médio:** ${ana.averageCmc}${winStr}`
  );
  if (deck.commander) {
    lines.push(`**Comandante:** ${deck.commander.name}`);
  }
  lines.push('');

  const main = deck.cards.filter((c) => c.section === 'main');
  const lands = main.filter((c) => (c.card.type_line || '').toLowerCase().includes('land'));
  const spells = main.filter((c) => !(c.card.type_line || '').toLowerCase().includes('land'));

  if (spells.length > 0) {
    lines.push(`**Mágicas (${spells.reduce((s, c) => s + c.count, 0)})**`);
    lines.push('```');
    for (const item of spells) {
      lines.push(`${item.count}x ${item.card.name}`);
    }
    lines.push('```');
  }

  if (lands.length > 0) {
    lines.push(`**Terrenos (${lands.reduce((s, c) => s + c.count, 0)})**`);
    lines.push('```');
    for (const item of lands) {
      lines.push(`${item.count}x ${item.card.name}`);
    }
    lines.push('```');
  }

  return lines.join('\n');
}

/**
 * Formats a deck in Moxfield/Archidekt-friendly text format (with Commander and Sideboard sections).
 */
export function exportToMoxfieldText(deck: Deck): string {
  const lines: string[] = [];
  const cmd = deck.cards.filter((c) => c.section === 'commander');
  const main = deck.cards.filter((c) => c.section === 'main');
  const side = deck.cards.filter((c) => c.section === 'sideboard');

  for (const c of main) {
    lines.push(`${c.count} ${c.card.name}`);
  }
  if (cmd.length > 0) {
    lines.push('');
    for (const c of cmd) {
      lines.push(`${c.count} ${c.card.name} *CMDR*`);
    }
  }
  if (side.length > 0) {
    lines.push('');
    lines.push('SIDEBOARD:');
    for (const c of side) {
      lines.push(`${c.count} ${c.card.name}`);
    }
  }
  return lines.join('\n');
}

/**
 * Formats a deck as Archidekt-compatible CSV.
 */
export function exportToArchidektCsv(deck: Deck): string {
  const rows = ['Quantity,Name,Section,Set'];
  for (const item of deck.cards) {
    const sec =
      item.section === 'commander'
        ? 'Commander'
        : item.section === 'sideboard'
        ? 'Sideboard'
        : 'Mainboard';
    const safeName = `"${item.card.name.replace(/"/g, '""')}"`;
    rows.push(`${item.count},${safeName},${sec},${(item.card.set || '').toUpperCase()}`);
  }
  return rows.join('\n');
}
