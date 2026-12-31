/**
 * Classificação de cartas por mecânica/função de deck (wipe, ramp, remoção...).
 *
 * Híbrida:
 *  - Tags da comunidade do Scryfall Tagger (`otag:`), quando o índice já foi baixado
 *    (ver `mechanicTagIndex.ts`) — mais precisas para dizer SE a carta tem a função.
 *  - Regras sobre o texto oracle — dão os subtipos (sacrifício, exílio, mana rock...)
 *    e cobrem o que as tags não têm (ou quando não há rede).
 */
import type { Card } from '../types';

export type MechanicId =
  | 'board_wipe'
  | 'removal'
  | 'counterspell'
  | 'ramp'
  | 'card_draw'
  | 'tutor'
  | 'protection'
  | 'blink'
  | 'recursion'
  | 'tokens'
  | 'sac_outlet'
  | 'lifegain'
  | 'lands';

export interface MechanicSubtypeDef {
  id: string;
  label: string;
}

export interface MechanicDef {
  id: MechanicId;
  label: string;
  short: string;
  /** Tags `otag:` que confirmam a mecânica. */
  otags: string[];
  /** Tags `otag:` que confirmam um subtipo específico. */
  subtypeOtags?: Record<string, string>;
  subtypes: MechanicSubtypeDef[];
}

export const MECHANICS: MechanicDef[] = [
  {
    id: 'board_wipe',
    label: 'Remoção em massa',
    short: 'Remoção em massa',
    otags: ['sweeper'],
    subtypes: [
      { id: 'destroy', label: 'Destruir' },
      { id: 'exile', label: 'Exilar' },
      { id: 'damage', label: 'Dano em área' },
      { id: 'minus', label: '-X/-X' },
      { id: 'sacrifice', label: 'Sacrifício' },
      { id: 'bounce', label: 'Devolver à mão' },
      { id: 'asymmetric', label: 'Só do oponente' },
    ],
  },
  {
    id: 'removal',
    label: 'Remoção pontual',
    short: 'Remoção',
    otags: ['removal'],
    subtypeOtags: { edict: 'edict', bounce: 'bounce' },
    subtypes: [
      { id: 'creature', label: 'Criatura' },
      { id: 'artifact_enchantment', label: 'Artefato/Encantamento' },
      { id: 'planeswalker', label: 'Planeswalker' },
      { id: 'any_permanent', label: 'Qualquer permanente' },
      { id: 'destroy', label: 'Destruir' },
      { id: 'exile', label: 'Exilar' },
      { id: 'damage', label: 'Dano' },
      { id: 'minus', label: '-X/-X' },
      { id: 'edict', label: 'Sacrifício (edict)' },
      { id: 'bounce', label: 'Devolver à mão' },
      { id: 'fight', label: 'Luta/Mordida' },
      { id: 'instant', label: 'Velocidade de mágica instantânea' },
    ],
  },
  {
    id: 'counterspell',
    label: 'Anulação',
    short: 'Anular',
    otags: ['counterspell'],
    subtypes: [
      { id: 'hard', label: 'Anula qualquer mágica' },
      { id: 'conditional', label: 'Condicional' },
      { id: 'ability', label: 'Anula habilidade' },
    ],
  },
  {
    id: 'ramp',
    label: 'Ramp / aceleração',
    short: 'Ramp',
    otags: ['ramp'],
    subtypeOtags: {
      rock: 'mana-rock',
      dork: 'mana-dork',
      land: 'land-ramp',
      reducer: 'cost-reducer',
      ritual: 'ritual',
    },
    subtypes: [
      { id: 'land', label: 'Busca/coloca terreno' },
      { id: 'rock', label: 'Mana rock' },
      { id: 'dork', label: 'Mana dork' },
      { id: 'treasure', label: 'Tesouro' },
      { id: 'ritual', label: 'Ritual' },
      { id: 'reducer', label: 'Redução de custo' },
    ],
  },
  {
    id: 'card_draw',
    label: 'Compra / vantagem',
    short: 'Compra',
    otags: ['draw', 'impulse-draw'],
    subtypeOtags: { impulse: 'impulse-draw' },
    subtypes: [
      { id: 'draw', label: 'Compra direta' },
      { id: 'impulse', label: 'Exila e joga' },
      { id: 'loot', label: 'Compra e descarta' },
      { id: 'selection', label: 'Olha o topo e pega' },
      { id: 'repeatable', label: 'Recorrente' },
    ],
  },
  {
    id: 'tutor',
    label: 'Tutor',
    short: 'Tutor',
    otags: ['tutor'],
    subtypes: [
      { id: 'any', label: 'Qualquer carta' },
      { id: 'typed', label: 'Tipo específico' },
      { id: 'to_hand', label: 'Para a mão' },
      { id: 'to_battlefield', label: 'Direto ao campo' },
    ],
  },
  {
    id: 'protection',
    label: 'Proteção',
    short: 'Proteção',
    otags: ['protection'],
    subtypes: [
      { id: 'hexproof', label: 'Hexproof/Shroud' },
      { id: 'indestructible', label: 'Indestrutível' },
      { id: 'protection_from', label: 'Proteção de' },
      { id: 'phasing', label: 'Fase/Blink' },
      { id: 'team', label: 'Protege o time' },
    ],
  },
  {
    id: 'blink',
    label: 'Blink / Flicker',
    short: 'Blink',
    otags: [],
    subtypes: [
      { id: 'instant', label: 'Retorno imediato' },
      { id: 'delayed', label: 'Retorno no fim do turno' },
      { id: 'repeatable', label: 'Recorrente / Engine' },
      { id: 'other', label: 'Alvo / Outras permanentes' },
      { id: 'self', label: 'Em si mesmo' },
    ],
  },
  {
    id: 'recursion',
    label: 'Recursão / reanimação',
    short: 'Recursão',
    otags: ['recursion', 'reanimate'],
    subtypeOtags: { reanimate: 'reanimate' },
    subtypes: [
      { id: 'reanimate', label: 'Reanimar ao campo' },
      { id: 'to_hand', label: 'Volta para a mão' },
    ],
  },
  {
    id: 'tokens',
    label: 'Gera fichas',
    short: 'Fichas',
    otags: [],
    subtypes: [
      { id: 'creature', label: 'Fichas de criatura' },
      { id: 'treasure', label: 'Tesouro/Pista/Comida' },
    ],
  },
  {
    id: 'sac_outlet',
    label: 'Sacrifício (outlet)',
    short: 'Sac outlet',
    otags: ['sacrifice-outlet'],
    subtypes: [
      { id: 'free', label: 'Sem custo de mana' },
    ],
  },
  {
    id: 'lifegain',
    label: 'Ganho de vida',
    short: 'Vida',
    otags: [],
    subtypes: [],
  },
  {
    id: 'lands',
    label: 'Terrenos',
    short: 'Terreno',
    otags: [],
    subtypes: [
      { id: 'fixing', label: 'Correção (2+ cores)' },
      { id: 'utility', label: 'Utilitário' },
      { id: 'mono', label: 'Uma cor/incolor' },
    ],
  },
];

export const MECHANICS_BY_ID: Record<MechanicId, MechanicDef> = Object.fromEntries(
  MECHANICS.map((m) => [m.id, m])
) as Record<MechanicId, MechanicDef>;

/** Todas as tags `otag:` usadas pela config (para baixar o índice). */
export const ALL_MECHANIC_OTAGS: string[] = Array.from(
  new Set(
    MECHANICS.flatMap((m) => [...m.otags, ...Object.values(m.subtypeOtags || {})])
  )
);

export type MechanicSource = 'tag' | 'regra' | 'ambos';

export interface CardMechanic {
  id: MechanicId;
  subtypes: string[];
  source: MechanicSource;
}

/** Nomes (normalizados) de cartas por tag `otag:`. */
export type TagLookup = (otag: string, nameKey: string) => boolean;

// ---------------------------------------------------------------------------
// Texto
// ---------------------------------------------------------------------------

export function mechanicNameKey(name: string): string {
  return (name || '').split(' // ')[0].replace(/^a-/i, '').trim().toLowerCase();
}

function frontTypeLine(card: Card): string {
  return ((card.card_faces?.[0]?.type_line || card.type_line || '').split('//')[0]).toLowerCase();
}

function allTypeLines(card: Card): string {
  const faces = card.card_faces?.map((f) => f.type_line).filter(Boolean) || [];
  return (faces.length ? faces.join(' // ') : card.type_line || '').toLowerCase();
}

/** Texto oracle de todas as faces, minúsculo, sem lembretes e com o nome trocado por "~". */
export function mechanicText(card: Card): string {
  const faceTexts = card.card_faces?.map((f) => f.oracle_text || '').filter(Boolean) || [];
  let text = faceTexts.length > 0 ? faceTexts.join('\n') : card.oracle_text || '';
  text = text.replace(/\([^)]*\)/g, ' ');
  const names = [card.name, ...(card.card_faces?.map((f) => f.name) || [])]
    .flatMap((n) => (n || '').split(' // '))
    .map((n) => n.replace(/^A-/, '').trim())
    .filter((n) => n.length > 2);
  const asWord = (s: string) => new RegExp(`(?<![A-Za-z])${s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}(?![A-Za-z])`, 'g');
  for (const n of names) {
    text = text.replace(asWord(n), '~');
    const short = n.split(',')[0];
    if (short.length > 3 && short !== n) text = text.replace(asWord(short), '~');
  }
  return text.toLowerCase().replace(/[ \t]+/g, ' ');
}

/** Frases (por ponto final ou quebra de linha), sem perder o "•" de modais. */
function sentences(text: string): string[] {
  return text
    .split(/(?<=[.])\s+|\n+|•/)
    .map((s) => s.trim())
    .filter(Boolean);
}

const NUM = '(?:\\d+|x|one|two|three|four|five|six|seven|that much|twice x)';

// ---------------------------------------------------------------------------
// Regras por mecânica
// ---------------------------------------------------------------------------

const MASS_OBJECTS =
  '(?:[a-z\\-, ]*?)(?:creatures?|permanents?|artifacts?|enchantments?|planeswalkers?|tokens?|lands?|battles?)';

function ruleBoardWipe(sents: string[]): string[] | null {
  const subs = new Set<string>();
  let hit = false;
  for (const s of sents) {
    if (/graveyard|from (?:your|a|their|target player's) hand/.test(s) && !/creatures?|permanents?/.test(s)) continue;
    const destroyAll = new RegExp(`\\b(destroy|exile) (?:all|each)(?! cards?\\b)${MASS_OBJECTS}`).exec(s);
    if (destroyAll && !/\byou control\b(?! don't)/.test(s.replace(/you don't control/g, ''))) {
      hit = true;
      subs.add(destroyAll[1] === 'destroy' ? 'destroy' : 'exile');
    }
    if (new RegExp(`deals? ${NUM}? ?damage to each (?:other )?(?:creature|non[a-z]+ creature|creature and|creature your opponents control|creature you don't control|opponent and each creature)`).test(s)
      || /deals? damage equal to [^.]* to each (?:other )?creature/.test(s)) {
      hit = true;
      subs.add('damage');
    }
    if (/\b(?:all|each) (?:other )?(?:non[a-z]+ )?creatures?(?: [a-z' ]+)? gets? -/.test(s) || /creatures (?:your opponents control|you don't control) get -/.test(s)) {
      hit = true;
      subs.add('minus');
    }
    // Sacrifício em massa precisa atingir outros jogadores ("sacrifice all creatures you control" é desvantagem).
    if (/\beach (?:player|opponent) sacrifices (?:all|each|x|that many|the rest|[a-z]+ (?:creatures|permanents|nonland permanents))/.test(s)
      || /\b(?:players|opponents|each player|each opponent)\b[^.]*\bsacrifices? (?:all|the rest)/.test(s)) {
      hit = true;
      subs.add('sacrifice');
    }
    if (/return (?:all|each) (?:other )?(?:nonland |non-?[a-z]+ )?(?:creatures?|permanents?|artifacts?|enchantments?)[^.]* to (?:their|its) owners?'? hands?/.test(s)) {
      hit = true;
      subs.add('bounce');
    }
    if (hit && /(you don't control|your opponents control|each opponent sacrifices|creatures? an opponent controls|opponents? (?:sacrifices?|controls?))/.test(s)) {
      subs.add('asymmetric');
    }
  }
  return hit ? Array.from(subs) : null;
}

const TARGET_OBJ =
  "target (?:attacking |blocking |tapped |untapped |nonland |nontoken |non-?[a-z]+ |legendary |another |other |creature or |artifact or |enchantment or |artifact, enchantment, or |noncreature )*(creature|permanent|artifact|enchantment|planeswalker|battle|nonland permanent|spell)";

function classifyTargetType(obj: string, s: string): string[] {
  const out: string[] = [];
  if (/permanent/.test(obj)) out.push('any_permanent');
  if (/creature/.test(obj) || /target creature/.test(s)) out.push('creature');
  if (/artifact|enchantment/.test(obj) || /target (?:artifact|enchantment)/.test(s)) out.push('artifact_enchantment');
  if (/planeswalker/.test(obj) || /target planeswalker|creature or planeswalker/.test(s)) out.push('planeswalker');
  return out;
}

function ruleRemoval(sents: string[], typeLine: string): string[] | null {
  const subs = new Set<string>();
  let hit = false;
  for (const s of sents) {
    // Remoção contra o próprio jogador não conta.
    const ownOnly = /target [a-z ]*you control/.test(s) && !/you don't control/.test(s);

    const destroy = new RegExp(`\\b(destroy|exile) (?:up to (?:one|two|three|x) )?(?:another )?${TARGET_OBJ}`).exec(s);
    if (destroy && destroy[2] !== 'spell' && !ownOnly && !/target card|from (?:a|your|their) graveyard/.test(s.slice(destroy.index, destroy.index + 60))) {
      hit = true;
      subs.add(destroy[1]);
      classifyTargetType(destroy[2], s).forEach((t) => subs.add(t));
    }

    const dmg = new RegExp(`deals? (?:${NUM} )?damage (?:equal to [^.]*? )?to (?:up to (?:one|two|three|x) )?(?:any target|${TARGET_OBJ}|target creature or planeswalker)`).exec(s);
    if (dmg && !/to (?:target player|each opponent|target opponent)/.test(dmg[0]) && !ownOnly) {
      hit = true;
      subs.add('damage');
      if (/any target/.test(dmg[0])) {
        subs.add('creature');
        subs.add('planeswalker');
      } else if (dmg[1]) {
        classifyTargetType(dmg[1], dmg[0]).forEach((t) => subs.add(t));
      }
      if (/damage equal to (?:its|their|that creature's) power/.test(s)) subs.add('fight');
    }

    if (/target creature (?:an opponent controls |you don't control )?gets -\d+\/-\d+|target creature (?:an opponent controls )?gets -x\/-x/.test(s)
      || /put (?:a|x|\w+) -1\/-1 counters? on target creature/.test(s)) {
      if (!ownOnly) {
        hit = true;
        subs.add('minus');
        subs.add('creature');
      }
    }

    if (/(?:target (?:player|opponent)|each opponent) sacrifices (?:a|an|one|two|x|that many) (?:[a-z]+ )*(?:creatures?|permanents?|planeswalkers?|artifacts?|enchantments?)/.test(s)
      && !/sacrifices? (?:all|the rest)/.test(s)) {
      hit = true;
      subs.add('edict');
      subs.add(/permanent/.test(s) ? 'any_permanent' : 'creature');
    }

    if (new RegExp(`return (?:up to (?:one|two) )?${TARGET_OBJ}[^.]* to (?:its|their) owner'?s'? hand`).test(s) && !ownOnly) {
      const m = new RegExp(`return (?:up to (?:one|two) )?${TARGET_OBJ}`).exec(s);
      if (m && m[1] !== 'spell') {
        hit = true;
        subs.add('bounce');
        classifyTargetType(m[1], s).forEach((t) => subs.add(t));
      }
    }

    if (/\bfights? (?:target|another target|up to one target) creature/.test(s)) {
      hit = true;
      subs.add('fight');
      subs.add('creature');
    }
  }
  if (!hit) return null;
  if (/\binstant\b/.test(typeLine) || /\bflash\b/.test(sents.join(' '))) subs.add('instant');
  return Array.from(subs);
}

function ruleCounterspell(sents: string[]): string[] | null {
  const subs = new Set<string>();
  for (const s of sents) {
    const m = /\bcounter (?:up to one )?target ([a-z, ]*?)(spell|activated ability|triggered ability|ability|activated or triggered ability)/.exec(s);
    if (!m) continue;
    if (/ability/.test(m[2])) {
      subs.add('ability');
      continue;
    }
    const qualifier = m[1].trim();
    if (!qualifier && !/unless/.test(s)) subs.add('hard');
    else subs.add('conditional');
  }
  return subs.size ? Array.from(subs) : null;
}

function ruleRamp(sents: string[], typeLine: string, text: string): string[] | null {
  if (/\bland\b/.test(typeLine) && !/creature/.test(typeLine)) return null;
  const subs = new Set<string>();
  const isCreature = /creature/.test(typeLine);
  const isArtifact = /artifact/.test(typeLine);
  const isSpell = /\b(instant|sorcery)\b/.test(typeLine);

  for (const s of sents) {
    if (/search your library for (?:a|an|up to (?:one|two|three|x)|two|x)[^.]*\b(?:land|forest|plains|island|swamp|mountain) cards?\b/.test(s)
      && /(?:onto the battlefield|put (?:one|that card|them|those cards) onto the battlefield)/.test(text)) {
      subs.add('land');
    }
    if (/put (?:a|up to (?:one|two)) land cards? from your hand onto the battlefield/.test(s) || /you may play (?:an additional|two additional|x additional) lands?/.test(s)) {
      subs.add('land');
    }
    const addsMana = /\badd (?:\{[wubrgcxs0-9/]+\}|one mana|two mana|three mana|x mana|mana|an amount of)/.test(s);
    if (addsMana && (/\{t\}[^:]*:/.test(s) || /:\s*add\b/.test(s))) {
      if (isCreature) subs.add('dork');
      else if (isArtifact) subs.add('rock');
    } else if (addsMana && isSpell && !/until end of turn, you don't lose/.test(s)) {
      subs.add('ritual');
    } else if (addsMana && (isArtifact || /enchantment/.test(typeLine)) && /(?:at the beginning|whenever|for each)/.test(s)) {
      subs.add('rock');
    }
    if (/create (?:a|an|one|two|three|x|that many)[^.]*treasure tokens?/.test(s)) subs.add('treasure');
    if (/spells? you cast cost \{\d\} less|costs? \{\d\} less to cast/.test(s) && !/this spell costs/.test(s)) subs.add('reducer');
  }
  return subs.size ? Array.from(subs) : null;
}

function ruleCardDraw(sents: string[], text: string): string[] | null {
  const subs = new Set<string>();
  for (const s of sents) {
    if (new RegExp(`\\b(?:you )?draws? (?:a card|${NUM} cards|cards equal to|that many cards|an additional card)`).test(s)
      && !/target (?:player|opponent) draws/.test(s) && !/each opponent draws/.test(s)) {
      if (/draws? [^.]*?,? then discards?|discard (?:a|one|two) cards?(?:, then|\. if you do,) draw/.test(s)) subs.add('loot');
      else subs.add('draw');
    }
    if (/exile the top (?:card|\w+ cards) of your library[^.]*\./.test(s) || /exile the top/.test(s)) {
      if (/you may (?:play|cast) (?:it|that card|them|those cards|cards exiled)/.test(text)) subs.add('impulse');
    }
  }
  if (/(?:look at|reveal) the top (?:\w+ )?cards? of your library[^\n]{0,220}?(?:put|choose)[^\n.]*?(?:into|in) your hand/.test(text)) {
    subs.add('selection');
  }
  if (!subs.size) return null;
  if (/\b(?:whenever|at the beginning of)\b/.test(text) && (subs.has('draw') || subs.has('impulse'))) subs.add('repeatable');
  return Array.from(subs);
}

function ruleTutor(sents: string[]): string[] | null {
  const subs = new Set<string>();
  for (const s of sents) {
    const m = /search your library for (?:a|an|up to (?:one|two|three)|two|three)? ?([a-z\-, ]*?)cards?\b/.exec(s);
    if (!m) continue;
    const what = m[1].trim();
    if (/\bland\b|basic|plains|island|swamp|mountain|forest/.test(what)) continue;
    if (/\bnamed\b|with the same name/.test(s)) continue;
    subs.add(what === '' ? 'any' : 'typed');
    if (/onto the battlefield/.test(s)) subs.add('to_battlefield');
    else if (/into your hand|in your hand/.test(s)) subs.add('to_hand');
  }
  return subs.size ? Array.from(subs) : null;
}

function ruleProtection(sents: string[]): string[] | null {
  const subs = new Set<string>();
  for (const s of sents) {
    const grant = /\b(?:gains?|has|have|get|gets)\b/.test(s) && /(you control|target creature|target permanent|equipped creature|enchanted creature|other creatures|your commander)/.test(s);
    if (grant) {
      if (/hexproof|shroud/.test(s)) subs.add('hexproof');
      if (/indestructible/.test(s)) subs.add('indestructible');
      if (/protection from/.test(s)) subs.add('protection_from');
      if ((/hexproof|shroud|indestructible|protection from/.test(s)) && /creatures you control|permanents you control|other creatures you control/.test(s)) subs.add('team');
    }
    if (/phases? out/.test(s) && /you control/.test(s)) subs.add('phasing');
    if (/exile (?:target|another target|up to one target) (?:creature|permanent|nonland permanent)s? you control[^.]*, then return (?:it|that card|them)/.test(s)) subs.add('phasing');
  }
  return subs.size ? Array.from(subs) : null;
}

function ruleBlink(sents: string[]): string[] | null {
  const subs = new Set<string>();
  const returnRe = /\breturn (?:it|them|that card|those cards|all cards exiled|each card exiled|the exiled cards?)\b[^.]*\bto the battlefield\b/;
  const nonBlinkSource = /from (?:a|any|your|an opponent's) graveyard|from your hand|the top (?:\w+ )?cards? of|until [^.]* leaves the battlefield/;

  for (let i = 0; i < sents.length; i++) {
    const s = sents[i];
    if (!/\bexile\b/.test(s) || nonBlinkSource.test(s)) continue;

    // Blink na mesma frase ("exile ..., then return it to the battlefield")
    // ou na frase imediatamente seguinte ("exile ... . return that card to the battlefield at the beginning of the next end step")
    const next = sents[i + 1] || '';
    const sameSentence = returnRe.test(s);
    const nextSentence = !sameSentence && returnRe.test(next);
    if (!sameSentence && !nextSentence) continue;

    const combined = sameSentence ? s : `${s} ${next}`;
    const isDelayed = /\b(?:next end step|end of turn|beginning of (?:the|your) next (?:end step|upkeep)|next turn)\b/.test(combined);
    subs.add(isDelayed ? 'delayed' : 'instant');

    if (/\b(?:whenever|at the beginning of)\b/.test(combined) || /:[^.]*\bexile\b/.test(s)) {
      subs.add('repeatable');
    }

    const exilePart = s.slice(s.indexOf('exile'));
    if (/\b(?:target|another|any number of|each|all)\b/.test(exilePart)) {
      subs.add('other');
    } else {
      subs.add('self');
    }
  }
  return subs.size ? Array.from(subs) : null;
}

function ruleRecursion(sents: string[]): string[] | null {
  const subs = new Set<string>();
  for (const s of sents) {
    if (/return enchanted creature card to the battlefield/.test(s)) subs.add('reanimate');
    if (!/graveyard/.test(s)) continue;
    if (/(?:return|put) [^.]*from (?:your|a|any|an opponent's) graveyards? (?:onto|to) the battlefield/.test(s)
      || /return [^.]*card[^.]* from (?:your|a) graveyard to the battlefield/.test(s)) {
      subs.add('reanimate');
    } else if (/return [^.]*cards? from your graveyard to your hand/.test(s) || /put [^.]*cards? from your graveyard into your hand/.test(s)) {
      subs.add('to_hand');
    }
  }
  return subs.size ? Array.from(subs) : null;
}

function ruleTokens(sents: string[]): string[] | null {
  const subs = new Set<string>();
  for (const s of sents) {
    if (!/\bcreates?\b/.test(s) || !/tokens?/.test(s)) continue;
    if (/\d+\/\d+|x\/x|creature tokens?|tokens? that's a copy/.test(s)) subs.add('creature');
    if (/treasure|clue|food|blood|map|powerstone|gold/.test(s)) subs.add('treasure');
  }
  return subs.size ? Array.from(subs) : null;
}

function ruleSacOutlet(sents: string[]): string[] | null {
  for (const s of sents) {
    const m = /^([^:"]*?)\bsacrifice (?:a|an|another|one or more|x) (?:other )?(?:nontoken )?(?:creature|permanent|artifact|token|nonland permanent)s?\b([^:]*):/.exec(s);
    if (m) {
      const cost = `${m[1]}${m[2]}`;
      return /\{[0-9xwubrgc]\}/.test(cost) || /\{t\}/.test(cost) ? [] : ['free'];
    }
  }
  return null;
}

function ruleLifegain(text: string, keywords?: string[]): string[] | null {
  if (keywords?.some((k) => k.toLowerCase() === 'lifelink')) return [];
  if (/\blifelink\b/.test(text) && /(?:gains?|has|have) lifelink|^lifelink|\nlifelink/.test(text)) return [];
  if (/\byou gain (?:\d+|x|that much|life equal)|\bgain \d+ life\b|gains? \d+ life/.test(text)) return [];
  return null;
}

const COLOR_SYMBOL = /\{([wubrg])\}/g;

function ruleLand(card: Card, typeLine: string, text: string): string[] | null {
  if (!/\bland\b/.test(typeLine)) return null;
  if (/\bbasic\b/.test(typeLine)) return ['mono'];
  const colors = new Set<string>();
  for (const m of text.matchAll(COLOR_SYMBOL)) colors.add(m[1]);
  const anyColor = /mana of any (?:one )?colou?r|mana of any type|any color/.test(text);
  const fetch = /search your library for (?:a|an|up to one|a basic)[^.]*land/.test(text);
  const subs: string[] = [];
  if (anyColor || fetch || colors.size >= 2 || (card.color_identity || []).length >= 2) subs.push('fixing');
  else subs.push('mono');
  const nonManaText = text
    .split('\n')
    .filter((l) => !/^\{t\}(?:, pay \d+ life)?: add/.test(l.trim()) && !/enters (?:the battlefield )?tapped/.test(l) && l.trim())
    .join(' ');
  if (nonManaText.replace(/[^a-z]/g, '').length > 30 && !fetch) subs.push('utility');
  return subs;
}

// ---------------------------------------------------------------------------
// API
// ---------------------------------------------------------------------------

interface RuleAnalysis {
  nameKey: string;
  isLandFront: boolean;
  text: string;
  rules: Partial<Record<MechanicId, string[] | null>>;
}

/** Resultado das regras de texto: não depende das tags, então fica em cache para sempre. */
const ruleCache = new Map<string, RuleAnalysis>();
/** Junção regras + tags: barata, refeita quando o índice de tags muda. */
const classifyCache = new Map<string, CardMechanic[]>();
let classifyCacheTagVersion = -1;

function analyzeRules(card: Card & { keywords?: string[] }): RuleAnalysis {
  const cacheKey = `${card.id}|${card.name}`;
  const hit = ruleCache.get(cacheKey);
  if (hit) return hit;

  const typeFront = frontTypeLine(card);
  const typeAll = allTypeLines(card);
  const text = mechanicText(card);
  const sents = sentences(text);
  const isLandFront = /\bland\b/.test(typeFront) && !/creature/.test(typeFront);

  const rules: Partial<Record<MechanicId, string[] | null>> = {
    lands: ruleLand(card, typeFront, text),
  };
  if (!isLandFront) {
    rules.board_wipe = ruleBoardWipe(sents);
    rules.removal = ruleRemoval(sents, typeAll);
    rules.counterspell = ruleCounterspell(sents);
    // MDFC com terreno no verso: o "{T}: Add" do verso é o terreno, não ramp.
    const backIsLand = (card.card_faces?.length || 0) > 1 && /\bland\b/i.test(card.card_faces![1].type_line || '');
    if (backIsLand) {
      const frontText = mechanicText({ ...card, card_faces: undefined, oracle_text: card.card_faces![0].oracle_text || '' });
      rules.ramp = ruleRamp(sentences(frontText), typeFront, frontText);
    } else {
      rules.ramp = ruleRamp(sents, typeFront, text);
    }
    rules.card_draw = ruleCardDraw(sents, text);
    rules.tutor = ruleTutor(sents);
    rules.protection = ruleProtection(sents);
    rules.blink = ruleBlink(sents);
    rules.recursion = ruleRecursion(sents);
    rules.tokens = ruleTokens(sents);
    rules.sac_outlet = ruleSacOutlet(sents);
    rules.lifegain = ruleLifegain(text, card.keywords);
    // Overload troca "target" por "each": a remoção pontual vira wipe.
    if (/(?:^|\n)overload\b/i.test(card.oracle_text || '') && rules.removal && !rules.board_wipe) {
      const wipeSubs = rules.removal.filter((x) => ['destroy', 'exile', 'damage', 'minus', 'bounce'].includes(x));
      if (/you don't control|an opponent controls/.test(text)) wipeSubs.push('asymmetric');
      rules.board_wipe = wipeSubs;
    }
  } else {
    // Terreno com habilidade relevante (ex.: terreno que compra, que reanima).
    rules.card_draw = ruleCardDraw(sents, text);
    rules.recursion = ruleRecursion(sents);
    rules.sac_outlet = ruleSacOutlet(sents);
  }

  const analysis: RuleAnalysis = { nameKey: mechanicNameKey(card.name), isLandFront, text, rules };
  ruleCache.set(cacheKey, analysis);
  return analysis;
}

/**
 * Classifica uma carta. `tagLookup` é opcional: sem ele, só regras de texto.
 * `tagVersion` invalida a junção em memória quando o índice de tags muda.
 */
export function classifyCard(
  card: Card & { keywords?: string[] },
  tagLookup?: TagLookup,
  tagVersion = 0
): CardMechanic[] {
  if (tagVersion !== classifyCacheTagVersion) {
    classifyCache.clear();
    classifyCacheTagVersion = tagVersion;
  }
  // O texto entra na chave: a mesma carta pode chegar sem texto (deck do Arena) e depois completa.
  const textLen = (card.oracle_text?.length || 0) + (card.card_faces || []).reduce((s, f) => s + (f.oracle_text?.length || 0), 0);
  const cacheKey = `${card.id}|${card.name}|${textLen}|${tagLookup ? 1 : 0}`;
  const cached = classifyCache.get(cacheKey);
  if (cached) return cached;

  const { nameKey, isLandFront, text, rules } = analyzeRules(card);
  const useTags = Boolean(tagLookup) && !isLandFront;
  const isSweeper = Boolean(rules.board_wipe) || (useTags && MECHANICS_BY_ID.board_wipe.otags.some((t) => tagLookup!(t, nameKey)));

  const out: CardMechanic[] = [];
  for (const def of MECHANICS) {
    const rule = rules[def.id] ?? null;
    let tagged = false;
    const tagSubs: string[] = [];
    if (useTags) {
      tagged = def.otags.some((t) => tagLookup!(t, nameKey));
      for (const [sub, tag] of Object.entries(def.subtypeOtags || {})) {
        if (tagLookup!(tag, nameKey)) {
          tagSubs.push(sub);
          tagged = true;
        }
      }
    }

    // O Tagger também marca wipes como "removal": sem alvo único pelo texto, fica só como wipe.
    if (def.id === 'removal' && tagged && !rule && isSweeper) tagged = false;
    // Tutor só de terreno é ramp, não tutor.
    if (def.id === 'tutor' && tagged && !rule && /search your library for[^.]*land/.test(text) && !/search your library for (?:a|an) card/.test(text)) tagged = false;

    if (!tagged && !rule) continue;
    out.push({
      id: def.id,
      subtypes: Array.from(new Set([...(rule || []), ...tagSubs])),
      source: tagged && rule ? 'ambos' : tagged ? 'tag' : 'regra',
    });
  }

  classifyCache.set(cacheKey, out);
  return out;
}

export function cardHasMechanic(
  mechanics: CardMechanic[],
  id: MechanicId,
  subtypes: string[] = []
): boolean {
  const m = mechanics.find((x) => x.id === id);
  if (!m) return false;
  return subtypes.every((s) => m.subtypes.includes(s));
}

// ---------------------------------------------------------------------------
// Metas competitivas de Brawl 100
// ---------------------------------------------------------------------------

export interface MechanicTarget {
  id: MechanicId;
  min: number;
  max: number;
  /** Só faz sentido com essas cores na identidade do comandante. */
  colors?: string[];
}

export const BRAWL_COMPETITIVE_TARGETS: MechanicTarget[] = [
  { id: 'lands', min: 34, max: 37 },
  { id: 'ramp', min: 10, max: 13 },
  { id: 'card_draw', min: 10, max: 14 },
  { id: 'removal', min: 8, max: 12 },
  { id: 'board_wipe', min: 2, max: 4 },
  { id: 'counterspell', min: 3, max: 7, colors: ['U'] },
  { id: 'protection', min: 2, max: 5 },
  { id: 'tutor', min: 0, max: 4 },
  { id: 'recursion', min: 0, max: 4 },
];
