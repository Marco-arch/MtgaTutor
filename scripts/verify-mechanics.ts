/**
 * Verifica o classificador de mecânicas (só regras de texto, sem tags do Scryfall).
 * Rodar: npx tsx scripts/verify-mechanics.ts
 */
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';
import { classifyCard, type MechanicId } from '../src/services/cardMechanics';
import type { Card } from '../src/types';

const here = dirname(fileURLToPath(import.meta.url));
const cards: Card[] = JSON.parse(readFileSync(join(here, 'fixtures', 'mechanics-cards.json'), 'utf8'));
const byName = new Map(cards.map((c) => [c.name, c]));

type Expect = { has?: Partial<Record<MechanicId, string[]>>; not?: MechanicId[] };

const CASES: Record<string, Expect> = {
  'Wrath of God': { has: { board_wipe: ['destroy'] }, not: ['removal'] },
  Damnation: { has: { board_wipe: ['destroy'] }, not: ['removal'] },
  'Blasphemous Act': { has: { board_wipe: ['damage'] }, not: ['removal'] },
  Farewell: { has: { board_wipe: ['exile'] }, not: ['removal'] },
  'Crux of Fate': { has: { board_wipe: ['destroy'] } },
  Sunfall: { has: { board_wipe: ['exile'] } },
  'Toxic Deluge': { has: { board_wipe: ['minus'] } },
  'Cyclonic Rift': { has: { board_wipe: ['bounce', 'asymmetric'], removal: ['bounce'] } },
  Evacuation: { has: { board_wipe: ['bounce'] } },
  'Massacre Wurm': { has: { board_wipe: ['minus', 'asymmetric'] } },
  'Extinction Event': { has: { board_wipe: ['exile'] } },
  'Deadly Tempest': { has: { board_wipe: ['destroy'] } },
  'Kindred Dominance': { has: { board_wipe: ['destroy'] } },
  'Ruinous Ultimatum': { has: { board_wipe: ['destroy', 'asymmetric'] } },
  'Anger of the Gods': { has: { board_wipe: ['damage'] } },

  'Swords to Plowshares': { has: { removal: ['exile', 'creature', 'instant'] }, not: ['board_wipe', 'lifegain'] },
  Murder: { has: { removal: ['destroy', 'creature'] }, not: ['board_wipe'] },
  'Lightning Bolt': { has: { removal: ['damage', 'creature', 'planeswalker'] } },
  'Go for the Throat': { has: { removal: ['destroy', 'creature'] } },
  'Infernal Grasp': { has: { removal: ['destroy'] } },
  "Chainer's Edict": { has: { removal: ['edict'] }, not: ['board_wipe'] },
  'Beast Within': { has: { removal: ['destroy', 'any_permanent'], tokens: ['creature'] } },
  'Feed the Swarm': { has: { removal: ['destroy', 'creature', 'artifact_enchantment'] } },
  Unsummon: { has: { removal: ['bounce'] } },
  'Prey Upon': { has: { removal: ['fight'] } },
  Abrade: { has: { removal: ['damage'] } },
  'Heartless Act': { has: { removal: ['destroy'] } },
  "Bloodchief's Thirst": { has: { removal: ['destroy'] } },
  'Path to Exile': { has: { removal: ['exile'] }, not: ['ramp', 'tutor'] },
  "Assassin's Trophy": { has: { removal: ['destroy', 'any_permanent'] }, not: ['tutor'] },
  Shock: { has: { removal: ['damage'] } },

  Counterspell: { has: { counterspell: ['hard'] } },
  Negate: { has: { counterspell: ['conditional'] } },
  'Essence Scatter': { has: { counterspell: ['conditional'] } },
  Stifle: { has: { counterspell: ['ability'] } },
  'Mana Leak': { has: { counterspell: ['conditional'] } },
  "Dovin's Veto": { has: { counterspell: ['conditional'] } },

  Cultivate: { has: { ramp: ['land'] }, not: ['tutor'] },
  'Arcane Signet': { has: { ramp: ['rock'] } },
  'Mind Stone': { has: { ramp: ['rock'], card_draw: ['draw'] } },
  'Sol Ring': { has: { ramp: ['rock'] } },
  'Llanowar Elves': { has: { ramp: ['dork'] } },
  'Birds of Paradise': { has: { ramp: ['dork'] } },
  'Smothering Tithe': { has: { ramp: ['treasure'] } },
  'Rampant Growth': { has: { ramp: ['land'] }, not: ['tutor'] },
  'Three Visits': { has: { ramp: ['land'] }, not: ['tutor'] },
  "Nature's Lore": { has: { ramp: ['land'] }, not: ['tutor'] },
  Explore: { has: { ramp: ['land'], card_draw: ['draw'] } },
  'Dark Ritual': { has: { ramp: ['ritual'] } },
  'Goblin Electromancer': { has: { ramp: ['reducer'] } },
  'Llanowar Visionary': { has: { ramp: ['dork'], card_draw: ['draw'] } },

  'Rhystic Study': { has: { card_draw: ['draw'] } },
  'Phyrexian Arena': { has: { card_draw: ['draw', 'repeatable'] } },
  "Night's Whisper": { has: { card_draw: ['draw'] } },
  'Faithless Looting': { has: { card_draw: ['loot'] } },
  'Light Up the Stage': { has: { card_draw: ['impulse'] } },
  'Fact or Fiction': { has: { card_draw: ['selection'] } },
  Impulse: { has: { card_draw: ['selection'] } },
  Opt: { has: { card_draw: ['draw'] } },

  'Demonic Tutor': { has: { tutor: ['any', 'to_hand'] } },
  'Enlightened Tutor': { has: { tutor: ['typed'] } },
  'Worldly Tutor': { has: { tutor: ['typed'] } },
  'Diabolic Intent': { has: { tutor: ['any'] }, not: ['sac_outlet'] },

  'Heroic Intervention': { has: { protection: ['hexproof', 'indestructible', 'team'] } },
  "Teferi's Protection": { has: { protection: ['phasing'] } },
  'Lightning Greaves': { has: { protection: ['hexproof'] } },
  'Flawless Maneuver': { has: { protection: ['indestructible', 'team'] } },

  Reanimate: { has: { recursion: ['reanimate'] } },
  'Animate Dead': { has: { recursion: ['reanimate'] } },
  'Eternal Witness': { has: { recursion: ['to_hand'] } },
  'Raise Dead': { has: { recursion: ['to_hand'] } },

  'Raise the Alarm': { has: { tokens: ['creature'] } },
  'Viscera Seer': { has: { sac_outlet: ['free'] } },
  'Carrion Feeder': { has: { sac_outlet: ['free'] } },
  "Ashnod's Altar": { has: { sac_outlet: ['free'], ramp: [] } },
  'Soul Warden': { has: { lifegain: [] } },

  'Hallowed Fountain': { has: { lands: ['fixing'] }, not: ['ramp'] },
  'Command Tower': { has: { lands: ['fixing'] }, not: ['ramp'] },
  'Evolving Wilds': { has: { lands: ['fixing'] }, not: ['ramp', 'tutor'] },
  'Fabled Passage': { has: { lands: ['fixing'] } },
  Mutavault: { has: { lands: ['utility'] } },
  Plains: { has: { lands: ['mono'] } },
  'Bojuka Bog': { has: { lands: ['mono'] }, not: ['board_wipe'] },

  Pacifism: { has: {}, not: ['board_wipe', 'removal'] },
  'Grizzly Bears': { has: {}, not: ['board_wipe', 'removal', 'ramp', 'card_draw'] },
  Tarmogoyf: { has: {}, not: ['board_wipe', 'removal'] },
};

let fail = 0;
let pass = 0;
for (const [name, exp] of Object.entries(CASES)) {
  const card = byName.get(name);
  if (!card) {
    console.log(`?? fixture ausente: ${name}`);
    fail++;
    continue;
  }
  const got = classifyCard(card);
  const errs: string[] = [];
  for (const [id, subs] of Object.entries(exp.has || {})) {
    const m = got.find((g) => g.id === id);
    if (!m) errs.push(`falta ${id}`);
    else for (const s of subs || []) if (!m.subtypes.includes(s)) errs.push(`${id} sem subtipo ${s} (tem: ${m.subtypes.join(',')})`);
  }
  for (const id of exp.not || []) if (got.some((g) => g.id === id)) errs.push(`não devia ter ${id}`);
  if (errs.length) {
    fail++;
    console.log(`FALHA ${name}: ${errs.join('; ')} | obtido: ${got.map((g) => `${g.id}[${g.subtypes.join(',')}]`).join(' ')}`);
  } else pass++;
}
console.log(`\n${pass} ok, ${fail} falhas`);
process.exit(fail ? 1 : 0);
