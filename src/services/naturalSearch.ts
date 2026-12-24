/**
 * Busca em linguagem natural (PT/EN) → sintaxe do Scryfall, sem serviço externo.
 * Ex.: "encantamentos verdes que compram cartas e não são auras"
 *   → c:g t:enchantment -t:aura otag:draw
 */

export interface NaturalQueryResult {
  query: string;
  /** Palavras que não foram entendidas (mostradas como dica). */
  ignored: string[];
}

const STOP = new Set(
  'a o as os um uma uns umas de do da dos das e ou que com para por em no na nos nas se é sao são the of and or that with for in to is are which who card cards carta cartas me quero mostrar show find busca buscar procuro'.split(' ')
);

type Rule = { re: RegExp; clause: string | ((m: RegExpMatchArray) => string); negatable?: boolean };

const COLOR: Record<string, string> = {
  branc: 'w', white: 'w', azu: 'u', blue: 'u', pret: 'b', negr: 'b', black: 'b',
  vermelh: 'r', red: 'r', verde: 'g', green: 'g',
};

const TYPES: [RegExp, string][] = [
  [/^(criaturas?|creatures?)$/, 't:creature'],
  [/^(encantamentos?|enchantments?)$/, 't:enchantment'],
  [/^(artefatos?|artifacts?)$/, 't:artifact'],
  [/^(instant[aâ]neas?|instants?|m[aá]gicas? instant[aâ]neas?)$/, 't:instant'],
  [/^(feiti[cç]os?|sorcery|sorceries)$/, 't:sorcery'],
  [/^(terrenos?|lands?)$/, 't:land'],
  [/^(planeswalkers?)$/, 't:planeswalker'],
  [/^(lend[aá]rias?|lend[aá]rios?|legendary|legends?)$/, 't:legendary'],
  [/^(auras?)$/, 't:aura'],
  [/^(equipamentos?|equipments?|equipment)$/, 't:equipment'],
  [/^(ve[ií]culos?|vehicles?)$/, 't:vehicle'],
  [/^(sagas?)$/, 't:saga'],
  [/^(batalhas?|battles?)$/, 't:battle'],
];

const TRIBES: [RegExp, string][] = [
  [/^(elfos?|elves|elf)$/, 'elf'], [/^(goblins?)$/, 'goblin'], [/^(zumbis?|zombies?)$/, 'zombie'],
  [/^(drag[õo]es|drag[aã]o|dragons?)$/, 'dragon'], [/^(anjos?|angels?)$/, 'angel'],
  [/^(vampiros?|vampires?)$/, 'vampire'], [/^(humanos?|humans?)$/, 'human'],
  [/^(trit[õo]es|trit[aã]o|merfolk)$/, 'merfolk'], [/^(esp[ií]ritos?|spirits?)$/, 'spirit'],
  [/^(soldados?|soldiers?)$/, 'soldier'], [/^(guerreiros?|warriors?)$/, 'warrior'],
  [/^(magos?|wizards?)$/, 'wizard'], [/^(dinossauros?|dinosaurs?)$/, 'dinosaur'],
  [/^(gatos?|cats?)$/, 'cat'], [/^(dem[oô]nios?|demons?)$/, 'demon'], [/^(fadas?|faeries?)$/, 'faerie'],
  [/^(ratos?|rats?)$/, 'rat'], [/^(coelhos?|rabbits?)$/, 'rabbit'], [/^(p[aá]ssaros?|birds?)$/, 'bird'],
  [/^(clerigos?|cl[eé]rigos?|clerics?)$/, 'cleric'], [/^(ladinos?|rogues?)$/, 'rogue'],
  [/^(art[ií]fices?|artificers?)$/, 'artificer'], [/^(esfinges?|sphinx(es)?)$/, 'sphinx'],
  [/^(construtos?|constructs?)$/, 'construct'], [/^(golens?|golems?)$/, 'golem'],
  [/^(servos?)$/, 'servo'], [/^(t[oó]pteros?|thopters?)$/, 'thopter'], [/^(myr)$/, 'myr'],
  [/^(cavaleiros?|knights?)$/, 'knight'], [/^(batedores?|scouts?)$/, 'scout'],
  [/^(assassinos?|assassins?)$/, 'assassin'], [/^(piratas?|pirates?)$/, 'pirate'],
  [/^(bestas?|ferais?|beasts?)$/, 'beast'], [/^(elementa(?:l|is)|elementals?)$/, 'elemental'],
  [/^(lobos?|wolves?|wolf)$/, 'wolf'], [/^(phyrexian[oa]?s?)$/, 'phyrexian'],
  [/^(eldrazi)$/, 'eldrazi'], [/^(fractius|slivers?)$/, 'sliver'],
];

/** Frases (aplicadas na frase inteira, antes das palavras soltas). */
const PHRASES: Rule[] = [
  { re: /\b(compram?|comprar|draw(s)?|que compra[mn]?) (de )?(cartas?|cards?)\b|\bcard draw\b|\bcompra de cartas\b/, clause: 'otag:draw', negatable: true },
  { re: /\bremo[cç](ao|ão|oes|ões)( pontual| de criaturas?)?\b|\bremoval\b|\bremovem\b|\bremove\b/, clause: '(otag:removal -otag:sweeper)', negatable: true },
  { re: /\b(board ?wipes?|wraths?|sweepers?|remo[cç][aã]o em massa|destr[oó]i(em)? todas?|limpa(m)? a mesa)\b/, clause: 'otag:sweeper', negatable: true },
  { re: /\b(anula[mr]?|anula[cç][aã]o|anula[cç][oõ]es|counterspells?|counters? (a |target )?spells?)\b/, clause: 'otag:counterspell', negatable: true },
  { re: /\b(ramp|acelera[mr]?( mana)?|acelera[cç][aã]o de mana|mana rocks?|pedras? de mana)\b/, clause: 'otag:ramp', negatable: true },
  { re: /\b(tutor(es)?|tutors?|buscam? (no|o) (grim[oó]rio|deck)|search(es)? (your )?library)\b/, clause: 'otag:tutor', negatable: true },
  { re: /\b(fichas?|tokens?|criam? fichas?|create tokens?)\b/, clause: '(o:create o:token)', negatable: true },
  { re: /\b(ganh(o|am|a) de vida|ganham vida|lifegain|gain life)\b/, clause: '(o:"gain" o:"life" OR kw:lifelink)', negatable: true },
  { re: /\b(recurs[aã]o|reanima[mr]?|reanimation|recursion|do cemit[eé]rio|from (your )?graveyard)\b/, clause: 'otag:recursion', negatable: true },
  { re: /\b(sacrif[ií]cio|sacrificam?|sac outlets?|sacrifice)\b/, clause: 'o:sacrifice', negatable: true },
  { re: /\b(prote[cç][aã]o|protegem?|protection|hexproof|resist[eê]ncia)\b/, clause: '(otag:protection OR kw:hexproof)', negatable: true },
  { re: /\b(blink(s|a|ar|am)?|flicker(s|ing)?)\b/, clause: '(o:exile o:return o:battlefield)', negatable: true },
  { re: /\b(voam?|voar|voadoras?|flying|fly(ers)?)\b/, clause: 'kw:flying', negatable: true },
  { re: /\b(atropelar|trample)\b/, clause: 'kw:trample', negatable: true },
  { re: /\b([ií]mpeto|pressa|haste)\b/, clause: 'kw:haste', negatable: true },
  { re: /\b(toque mort[ií]fero|deathtouch)\b/, clause: 'kw:deathtouch', negatable: true },
  { re: /\b(v[ií]nculo com a vida|lifelink)\b/, clause: 'kw:lifelink', negatable: true },
  { re: /\b(vigil[aâ]ncia|vigilance)\b/, clause: 'kw:vigilance', negatable: true },
  { re: /\b(amea[cç]ar|menace)\b/, clause: 'kw:menace', negatable: true },
  { re: /\b(indestrut[ií]ve(l|is)|indestructible)\b/, clause: 'kw:indestructible', negatable: true },
  { re: /\bflash\b/, clause: 'kw:flash', negatable: true },
  { re: /\bward\b/, clause: 'kw:ward', negatable: true },
  { re: /\b(comandantes?|commanders?)\b/, clause: 'is:commander' },
  { re: /\b(incolor(es)?|colorless|sem cor)\b/, clause: 'c:c' },
  { re: /\b(multicolor(idas?|es)?|multicolored|gold)\b/, clause: 'c:m' },
  // custo
  { re: /\b(?:custo|cmc|mv|mana value|custam?|custando)?\s*(?:at[eé]|no m[aá]ximo|<=)\s*(\d+)\b|\b(\d+) ou menos\b|\b(\d+) or less\b/, clause: (m) => `mv<=${m[1] || m[2] || m[3]}` },
  { re: /\b(\d+) ou mais\b|\b(\d+) or more\b|\b(?:custo|cmc|mv)\s*(?:a partir de|>=)\s*(\d+)\b/, clause: (m) => `mv>=${m[1] || m[2] || m[3]}` },
  { re: /\b(?:custo|cmc|mv|mana value|custam?)\s*(?:de\s*)?(\d+)\b/, clause: (m) => `mv=${m[1]}` },
  { re: /\b(baratas?|baratos?|cheap|custo baixo)\b/, clause: 'mv<=2' },
  // raridade
  { re: /\b(m[ií]tic[oa]s?|mythics?)\b/, clause: 'r:mythic' },
  { re: /\b(incomuns?|uncommons?)\b/, clause: 'r:uncommon' },
  { re: /\b(rar[oa]s?|rares?)\b/, clause: 'r:rare' },
  { re: /\b(comuns?|commons?)\b/, clause: 'r:common' },
  // formato
  { re: /\b(brawl)\b/, clause: 'f:brawl' },
  { re: /\b(standard|padr[aã]o)\b/, clause: 'f:standard' },
  { re: /\b(hist[oó]rico|historic)\b/, clause: 'f:historic' },
  { re: /\b(edh|commander format|formato commander)\b/, clause: 'f:commander' },
  { re: /\b(arena|mtga)\b/, clause: 'game:arena' },
];

const NEG = /\b(n[aã]o|not|sem|exceto|except|menos|without|non)\s+(?:s[aã]o\s+|is\s+|are\s+|tem\s+|t[eê]m\s+|have\s+)?$/;

/** Frases que claramente buscam texto de regras (ex.: "all lands are island", "target creature"), não tipo da carta. */
const RULES_TEXT_CONTEXT =
  /\b(all|each|every|target|whenever|when|other|another|you|your|opponent|opponents|control|controls|controlled|enter|enters|entered|die|dies|died|become|becomes|became|instead|unless|addition|gains?|loses?|deals?|prevent|exile|destroy|return|sacrifice|discard|mill|cada|todos|todas|alvo|sempre|quando|outro|outra|outros|outras|oponente|oponentes|controla|controlam|entra|entram|morre|morrem|torna|tornam|causa|causam|recebe|recebem)\b/i;

function norm(s: string): string {
  return s.toLowerCase().replace(/[“”"']/g, ' ').replace(/[,.;!?]/g, ' ').replace(/\s+/g, ' ').trim();
}

/** A consulta já está em sintaxe Scryfall? */
export function looksLikeScryfallSyntax(q: string): boolean {
  return /[a-z]+[:<>=!]/i.test(q) || /^\s*[-(]/.test(q);
}

export function translateNaturalQuery(input: string): NaturalQueryResult | null {
  const raw = (input || '').trim();
  if (!raw || looksLikeScryfallSyntax(raw)) return null;
  if (RULES_TEXT_CONTEXT.test(raw)) return null;
  let text = ` ${norm(raw)} `;
  const clauses: string[] = [];
  const push = (c: string, negated: boolean) => {
    const v = negated ? `-${c}` : c;
    if (!clauses.includes(v)) clauses.push(v);
  };

  for (const rule of PHRASES) {
    let m: RegExpMatchArray | null;
    let guard = 0;
    while ((m = text.match(rule.re)) && guard++ < 4) {
      const idx = m.index ?? 0;
      const before = text.slice(0, idx);
      const negated = Boolean(rule.negatable && NEG.test(before));
      push(typeof rule.clause === 'string' ? rule.clause : rule.clause(m), negated);
      const cut = negated ? before.replace(NEG, ' ') : before;
      text = `${cut} ${text.slice(idx + m[0].length)}`;
    }
  }

  const words = text.split(' ').filter(Boolean);
  const colors: string[] = [];
  const ignored: string[] = [];
  for (let i = 0; i < words.length; i++) {
    const w = words[i];
    const negated = i > 0 && /^(n[aã]o|not|sem|exceto|except|non)$/.test(words[i - 1]) ||
      (i > 1 && /^(n[aã]o|not)$/.test(words[i - 2]) && /^(s[aã]o|are|is|sejam)$/.test(words[i - 1]));
    const color = Object.entries(COLOR).find(([k]) => w.startsWith(k));
    if (color) {
      if (!colors.includes(color[1])) colors.push(color[1]);
      continue;
    }
    const type = TYPES.find(([re]) => re.test(w));
    if (type) {
      push(type[1], negated);
      continue;
    }
    const tribe = TRIBES.find(([re]) => re.test(w));
    if (tribe) {
      push(`t:${tribe[1]}`, negated);
      continue;
    }
    if (STOP.has(w) || /^(n[aã]o|not|sem|exceto|except|non|s[aã]o|sejam|tem|t[eê]m|have)$/.test(w)) continue;
    ignored.push(w);
  }
  if (colors.length) clauses.unshift(`c:${colors.join('')}`);
  if (!clauses.length) return null;
  // Uma única palavra de tipo/tribo (ex.: "planeswalker", "dragon") sem outros filtros:
  // busca também no texto de regras (o:), não só no tipo (t:), para não esconder cartas que citam o termo.
  if (clauses.length === 1 && !ignored.length && /^t:[a-z]+$/.test(clauses[0])) {
    const term = clauses[0].slice(2);
    if (norm(raw) === term) return null;
    return { query: `(t:${term} OR o:${term})`, ignored };
  }
  return { query: clauses.join(' '), ignored };
}

/**
 * Converte busca livre (PT/EN, com suporte a "ou" / "or") para sintaxe Scryfall,
 * preservando termos livres não reconhecidos quando `keepIgnoredAsText` está ativo.
 */
export function resolveNaturalOrScryfallQuery(input: string, keepIgnoredAsText = false): string {
  const raw = (input || '').trim();
  if (!raw) return '';
  if (looksLikeScryfallSyntax(raw)) return raw;

  const branches = raw.split(/\s+(?:ou|or)\s+/i).map((b) => b.trim()).filter(Boolean);
  const resolved: string[] = [];

  for (const branch of branches) {
    const tr = translateNaturalQuery(branch);
    if (tr) {
      const parts = [tr.query];
      if (keepIgnoredAsText && tr.ignored.length) parts.push(...tr.ignored);
      resolved.push(parts.join(' '));
    } else if (keepIgnoredAsText) {
      const words = norm(branch).split(' ').filter((w) => w && !STOP.has(w));
      if (words.length) resolved.push(words.join(' '));
    }
  }

  if (!resolved.length) return '';
  if (resolved.length === 1) return resolved[0];
  return resolved.map((b) => (b.includes(' ') ? `(${b})` : b)).join(' OR ');
}
