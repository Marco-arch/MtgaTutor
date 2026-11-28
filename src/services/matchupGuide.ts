import type { Card, Deck } from '../types';
import { getDeckMatchStats, loadMatchHistoryStore } from './matchHistoryStorage';

export type MatchupArchetypeId = 'aggro' | 'control' | 'graveyard' | 'artifacts_enchantments';

export interface MatchupAnalysisItem {
  id: MatchupArchetypeId;
  title: string;
  subtitle: string;
  readiness: 'strong' | 'moderate' | 'vulnerable';
  score: number;
  toolsPresent: string[];
  gaps: string[];
  sideboardIn: string[];
  sideboardOut: string[];
}

export interface MatchupGuideReport {
  hasSideboard: boolean;
  archetypes: MatchupAnalysisItem[];
  weakestRealMatchup: {
    colorIdentity: string;
    wins: number;
    losses: number;
    winratePct: number;
  } | null;
}

function cardText(card: Card): string {
  const faces = (card.card_faces || []).map((f) => `${f.type_line || ''} ${f.oracle_text || ''}`).join(' ');
  return `${card.type_line || ''} ${card.oracle_text || ''} ${faces}`.toLowerCase();
}

function isCheapInteraction(card: Card): boolean {
  const t = cardText(card);
  return (
    (card.cmc || 0) <= 2 &&
    (t.includes('destroy target') ||
      t.includes('exile target') ||
      t.includes('damage to any target') ||
      t.includes('damage to target creature') ||
      t.includes('-2/-2') ||
      t.includes('-3/-3') ||
      t.includes('gets -'))
  );
}

function isSweeper(card: Card): boolean {
  const t = cardText(card);
  return (
    t.includes('destroy all') ||
    t.includes('exile all') ||
    t.includes('each creature') ||
    t.includes('all creatures get -')
  );
}

function isLifegainOrBlocker(card: Card): boolean {
  const t = cardText(card);
  return t.includes('gain ') && t.includes(' life') || t.includes('lifelink');
}

function isControlHate(card: Card): boolean {
  const t = cardText(card);
  return (
    t.includes('counter target') ||
    t.includes('target player discards') ||
    t.includes('opponent reveals') ||
    t.includes("can't be countered") ||
    t.includes('hexproof') ||
    t.includes('ward') ||
    t.includes('flash')
  );
}

function isGraveyardHate(card: Card): boolean {
  const t = cardText(card);
  return (
    (t.includes('exile') && t.includes('graveyard')) ||
    t.includes('cards in graveyards') ||
    t.includes('exile target card from a graveyard')
  );
}

function isArtifactEnchantmentHate(card: Card): boolean {
  const t = cardText(card);
  return (
    (t.includes('destroy') || t.includes('exile')) &&
    (t.includes('artifact') || t.includes('enchantment') || t.includes('nonland permanent'))
  );
}

function uniqueNames(cards: Card[], limit = 5): string[] {
  return Array.from(new Set(cards.map((c) => c.name))).slice(0, limit);
}

/**
 * Generates an actionable Matchup & Sideboard guide based on the deck's cards and recorded match history.
 */
export function buildMatchupGuide(deck: Deck): MatchupGuideReport {
  const main = deck.cards.filter((c) => c.section === 'main').map((c) => c.card);
  const side = deck.cards.filter((c) => c.section === 'sideboard').map((c) => c.card);

  const slowMainCards = uniqueNames(
    main.filter((c) => !(c.type_line || '').toLowerCase().includes('land') && (c.cmc || 0) >= 5),
    4
  );
  const deadRemovalMain = uniqueNames(
    main.filter((c) => {
      const t = cardText(c);
      return t.includes('destroy target creature') || t.includes('damage to target creature');
    }),
    4
  );

  // 1. vs Aggro
  const aggroTools = main.filter((c) => isCheapInteraction(c) || isSweeper(c) || isLifegainOrBlocker(c));
  const aggroSideIn = side.filter((c) => isCheapInteraction(c) || isSweeper(c) || isLifegainOrBlocker(c));
  const aggroScore = Math.min(100, aggroTools.length * 10);

  // 2. vs Control
  const controlTools = main.filter(isControlHate);
  const controlSideIn = side.filter(isControlHate);
  const controlScore = Math.min(100, controlTools.length * 14);

  // 3. vs Graveyard
  const gyTools = main.filter(isGraveyardHate);
  const gySideIn = side.filter(isGraveyardHate);
  const gyScore = Math.min(100, gyTools.length * 25);

  // 4. vs Artifacts & Enchantments
  const aeTools = main.filter(isArtifactEnchantmentHate);
  const aeSideIn = side.filter(isArtifactEnchantmentHate);
  const aeScore = Math.min(100, aeTools.length * 18);

  const toReadiness = (score: number): MatchupAnalysisItem['readiness'] =>
    score >= 65 ? 'strong' : score >= 35 ? 'moderate' : 'vulnerable';

  const archetypes: MatchupAnalysisItem[] = [
    {
      id: 'aggro',
      title: 'vs Aggro / Criaturas Rápidas',
      subtitle: 'Mono Red, Boros, Gruul e decks de curva baixa',
      readiness: toReadiness(aggroScore),
      score: aggroScore,
      toolsPresent: uniqueNames(aggroTools),
      gaps:
        aggroTools.length < 5
          ? ['Pouca interação de CMC ≤ 2 ou sweepers para segurar os turnos 1–3.']
          : [],
      sideboardIn: uniqueNames(aggroSideIn),
      sideboardOut: slowMainCards,
    },
    {
      id: 'control',
      title: 'vs Control / Ramp Lento',
      subtitle: 'Azorius/Esper Control, Simic/Domain Ramp',
      readiness: toReadiness(controlScore),
      score: controlScore,
      toolsPresent: uniqueNames(controlTools),
      gaps:
        controlTools.length < 3
          ? ['Poucas respostas contra mágicas de controle (descarte, anulações ou ameaças com Flash/Ward).']
          : [],
      sideboardIn: uniqueNames(controlSideIn),
      sideboardOut: deadRemovalMain,
    },
    {
      id: 'graveyard',
      title: 'vs Cemitério / Reanimator',
      subtitle: 'Decks de Self-Mill, Reanimate e Escapar',
      readiness: toReadiness(gyScore),
      score: gyScore,
      toolsPresent: uniqueNames(gyTools),
      gaps:
        gyTools.length === 0
          ? ['Nenhuma carta de exílio de cemitério detectada (ex.: Rest in Peace, Soul-Guide Lantern, Bojuka Bog).']
          : [],
      sideboardIn: uniqueNames(gySideIn),
      sideboardOut: slowMainCards.slice(0, 2),
    },
    {
      id: 'artifacts_enchantments',
      title: 'vs Artefatos & Encantamentos',
      subtitle: 'Motores de valor, Auras, Shrines e Manarocks',
      readiness: toReadiness(aeScore),
      score: aeScore,
      toolsPresent: uniqueNames(aeTools),
      gaps:
        aeTools.length < 2
          ? ['Pouca remoção para permanentes não-criatura (artefatos/encantamentos).']
          : [],
      sideboardIn: uniqueNames(aeSideIn),
      sideboardOut: deadRemovalMain.slice(0, 2),
    },
  ];

  // Cross with real Match History from Module 1
  const stats = getDeckMatchStats(deck, loadMatchHistoryStore());
  let weakestRealMatchup: MatchupGuideReport['weakestRealMatchup'] = null;
  for (const [colorKey, rec] of Object.entries(stats.byOpponentColor)) {
    if (rec.total >= 2 && rec.winratePct < 50) {
      if (!weakestRealMatchup || rec.winratePct < weakestRealMatchup.winratePct) {
        weakestRealMatchup = {
          colorIdentity: colorKey,
          wins: rec.wins,
          losses: rec.losses,
          winratePct: rec.winratePct,
        };
      }
    }
  }

  return {
    hasSideboard: side.length > 0,
    archetypes,
    weakestRealMatchup,
  };
}
