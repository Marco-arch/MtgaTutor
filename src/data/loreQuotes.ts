/**
 * Citações dos personagens: só a referência da impressão cujo texto de ambientação é assinado por eles.
 * O texto vem do Scryfall (ver fetchCharacterQuote); nunca escrever a citação aqui.
 * Personagem sem carta assinada fica sem citação.
 */
export interface LoreQuoteRef {
  card: string;
  set: string;
  number: string;
  /** Sem impressão em português: mostra o original em inglês. */
  enOnly?: boolean;
}

export const LORE_QUOTE_REFS: Record<string, LoreQuoteRef> = {
  jace: { card: 'Comparative Analysis', set: 'ogw', number: '51' },
  chandra: { card: 'By Force', set: 'akh', number: '123' },
  liliana: { card: 'Duress', set: 'dmr', number: '81' },
  nissa: { card: 'Eyeblight Massacre', set: 'khc', number: '49' },
  gideon: { card: 'Deft Dismissal', set: 'aer', number: '17' },
  ajani: { card: 'Corrupted Conviction', set: 'mom', number: '98' },
  elspeth: { card: 'Archetype of Courage', set: 'bng', number: '4' },
  teferi: { card: 'Essence Scatter', set: 'dmu', number: '49' },
  urza: { card: 'Angelic Curator', set: 'mh2', number: '262' },
  karn: { card: 'Argent Mutation', set: 'nph', number: '27' },
  nicol_bolas: { card: 'Cower in Fear', set: 'm13', number: '84' },
  ugin: { card: 'Ugin\'s Insight', set: 'bfz', number: '87' },
  sorin: { card: 'Bloodflow Connoisseur', set: 'avr', number: '87' },
  nahiri: { card: 'Structural Distortion', set: 'soi', number: '185' },
  vraska: { card: 'Night\'s Whisper', set: 'moc', number: '259' },
  ral: { card: 'Shock', set: 'sta', number: '44' },
  kaya: { card: 'Spark Reaper', set: 'mic', number: '128' },
  kaito: { card: 'Idyllic Tutor', set: 'sld', number: '1020', enOnly: true },
  tamiyo: { card: 'Tamiyo\'s Logbook', set: 'one', number: '70' },
  tezzeret: { card: 'Psychic Barrier', set: 'nph', number: '43' },
  garruk: { card: 'Garruk\'s Packleader', set: 'c19', number: '168' },
  sarkhan: { card: 'Hellkite Overlord', set: 'ala', number: '172' },
  narset: { card: 'Learn from the Past', set: 'dtk', number: '60' },
  vivien: { card: 'Bristling Boar', set: 'm19', number: '170' },
  wrenn: { card: 'Splendid Reclamation', set: 'vow', number: '221' },
  oko: { card: 'Fleeting Reflection', set: 'otj', number: '49' },
  tyvar: { card: 'Blazing Crescendo', set: 'one', number: '123' },
  quintorius: { card: 'Wake the Past', set: 'c21', number: '75' },
  ashiok: { card: 'Ashiok\'s Skulker', set: 'war', number: '40' },
  freyalise: { card: 'Quiet Disrepair', set: 'fut', number: '134' },
  serra: { card: 'Healing Salve', set: 'usg', number: '16', enOnly: true },
  jeska: { card: 'Browbeat', set: 'tsb', number: '56' },
  venser: { card: 'Phyrexian Revoker', set: 'brr', number: '103' },
  koth: { card: 'Geosurge', set: 'nph', number: '85' },
  arlinn: { card: 'Arlinn\'s Wolf', set: 'war', number: '151' },
  saheeli: { card: 'Whirlermaker', set: 'kld', number: '239' },
  huatli: { card: 'Imperial Ceratops', set: 'rix', number: '10' },
  ob_nixilis: { card: 'Demon\'s Grasp', set: 'bfz', number: '108' },
  dovin: { card: 'Azorius Guildgate', set: 'rna', number: '243' },
  tibalt: { card: 'Icebind Pillar', set: 'khm', number: '62' },
  rowan_kenrith: { card: 'Claim the Firstborn', set: 'sta', number: '37' },
  lukka: { card: 'Spawning Kraken', set: 'c21', number: '33' },
  jaya: { card: 'Inferno', set: '8ed', number: '196' },
  kiora: { card: 'Cryptic Cruiser', set: 'bfz', number: '56' },
  samut: { card: 'Crash Through', set: 'hou', number: '88' },
  angrath: { card: 'Cinder Barrens', set: 'rix', number: '205' },
  dack: { card: 'Artificer\'s Hex', set: 'm14', number: '85' },
  kasmina: { card: 'Compulsive Research', set: 'sta', number: '14' },
  domri: { card: 'Gravel-Hide Goblin', set: 'rna', number: '105' },
  daretti: { card: 'Lightning Strike', set: 'dft', number: '136', enOnly: true },
  niko: { card: 'Void Mirror', set: 'mh2', number: '242' },
  tam: { card: 'Evolving Wilds', set: 'ecl', number: '264', enOnly: true },
  yawgmoth: { card: 'Ichor Wellspring', set: 'brr', number: '84' },
  elesh_norn: { card: 'Due Respect', set: 'nph', number: '8' },
  gerrard: { card: 'Iron Lance', set: 'mmq', number: '300', enOnly: true },
  niv_mizzet: { card: 'Skinbrand Goblin', set: 'gtc', number: '105' },
  valgavoth: { card: 'Live or Die', set: 'dsk', number: '107', enOnly: true },
};
