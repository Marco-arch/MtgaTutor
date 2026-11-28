import type { SelectOption } from '../components/CustomSelect';
import { scryfallFetch } from './scryfallClient';

const MECHANICS_CACHE_KEY = 'mtgatutor_scryfall_mechanics_v7';

const KEYWORD_DESCRIPTIONS: Record<string, string> = {
  wither: 'Dano causado a criaturas por esta fonte é aplicado na forma de marcadores -1/-1.',
  wizardcycling: 'Permite descartar a carta pagando o custo para buscar um Mago (Wizard) no deck.',
  scry: 'Olha cartas do topo do deck e escolhe deixá-las no topo ou colocá-las no fundo.',
  surveil: 'Olha cartas do topo e escolhe mantê-las no topo ou enviá-las ao cemitério.',
  cycling: 'Descarta a carta pagando o custo indicado para comprar uma nova carta.',
  flashback: 'Permite conjurar a mágica novamente direto do cemitério pagando o custo de Flashback.',
  kicker: 'Custo adicional opcional ao conjurar que libera um efeito bônus.',
  convoke: 'Suas criaturas podem ser viradas para ajudar a pagar o custo de mana da mágica.',
  delve: 'Permite exilar cartas do cemitério para pagar mana incolor do custo da mágica.',
  madness: 'Se descartada, permite conjurá-la do exílio pelo custo de Madness.',
  cascade: 'Ao conjurar, exila cartas do topo até achar uma mágica mais barata para conjurar de graça.',
  affinity: 'Reduz o custo da mágica para cada permanente do tipo indicado que você controla.',
  prowess: 'Ganha +1/+1 até o fim do turno sempre que você conjura uma mágica não-criatura.',
  ward: 'Exige que o oponente pague um custo extra ao dar alvo nesta permanente, ou a mágica é anulada.',
  discover: 'Exila cartas do topo até achar uma mágica de custo igual ou menor para conjurar de graça ou pôr na mão.',
  explore: 'Revela o topo: se for terreno vai para a mão; senão, coloca marcador +1/+1 e pode ir ao cemitério.',
  connive: 'Compra uma carta e descarta uma; se descartar não-terreno, coloca marcador +1/+1.',
  toxic: 'Causa marcadores de veneno ao jogador além do dano de combate.',
  plot: 'Exila a carta pagando o custo de Plot para conjurá-la de graça em um turno futuro.',
  saddle: 'Permite virar criaturas (somando poder) para ativar bônus da Montaria ao atacar.',
  offspring: 'Custo adicional que cria uma ficha cópia 1/1 da criatura ao entrar em campo.',
  forage: 'Permite exilar 3 cartas do cemitério ou sacrificar uma Comida para ativar efeitos.',
  impending: 'Entra mais barato com marcadores de tempo como encantamento até se tornar criatura.',
  'manifest dread': 'Olha 2 cartas do topo, coloca uma virada para baixo como criatura 2/2 e a outra no cemitério.',
  delirium: 'Ativa bônus quando há 4 ou mais tipos de carta diferentes no seu cemitério.',
  threshold: 'Ativa bônus quando há 7 ou mais cartas no seu cemitério.',
  descend: 'Desencadeia efeitos com base na quantidade de permanentes no seu cemitério.',
  domain: 'Escala efeitos conforme a quantidade de tipos de terreno básico que você controla.',
  revolt: 'Ativa efeitos bônus se uma permanente sua deixou o campo neste turno.',
  raid: 'Ativa bônus se você atacou com uma criatura neste turno.',
  equip: 'Anexa o equipamento a uma criatura sua pagando o custo (como feitiço).',
  mutate: 'Funde a criatura com outra não-humana em campo, somando todas as habilidades.',
  ninjutsu: 'Troca um atacante não bloqueado pela carta na mão pagando o custo de Ninjutsu.',
  morph: 'Permite conjurar a criatura virada para baixo como 2/2 por {3} e virá-la depois.',
  disguise: 'Permite conjurar virada para baixo como 2/2 com Ward {2} por {3} e revelá-la depois.',
  persist: 'Quando morre sem marcadores -1/-1, volta ao campo com um marcador -1/-1.',
  undying: 'Quando morre sem marcadores +1/+1, volta ao campo com um marcador +1/+1.',
  dredge: 'Permite substituir uma compra triturando cartas do topo para recuperar esta do cemitério.',
  evoke: 'Conjura por um custo menor apenas pelo efeito de entrada, sacrificando-a em seguida.',
  extort: 'Ao conjurar mágicas, pode pagar {W/B} para drenar 1 de vida de cada oponente.',
  exalted: 'Sempre que uma criatura sua ataca sozinha, ela ganha +1/+1 até o fim do turno.',
  storm: 'Copia a mágica para cada outra mágica conjurada antes dela neste turno.',
  flying: 'Só pode ser bloqueada por criaturas com Voar (Flying) ou Alcance (Reach).',
  'first strike': 'Causa dano de combate antes das criaturas sem Iniciativa.',
  'double strike': 'Causa dano de combate duas vezes (no passo de Iniciativa e no normal).',
  deathtouch: 'Qualquer quantidade de dano causada a uma criatura é suficiente para destruí-la.',
  lifelink: 'Dano causado por esta carta também faz você ganhar a mesma quantidade de vida.',
  trample: 'O excesso de dano acima da resistência dos bloqueadores passa para o jogador defensor.',
  haste: 'Pode atacar e usar habilidades de virar no mesmo turno em que entra em campo.',
  hexproof: 'Não pode ser alvo de mágicas ou habilidades controladas pelos oponentes.',
  indestructible: 'Não pode ser destruída por dano nem por efeitos que dizem "destrua".',
  menace: 'Só pode ser bloqueada por duas ou mais criaturas ao mesmo tempo.',
  vigilance: 'Ataca sem precisar virar, ficando disponível para bloquear depois.',
  flash: 'Pode ser conjurada a qualquer momento em que você poderia conjurar uma mágica instantânea.',
  reach: 'Permite bloquear criaturas com Voar (Flying).',
  defender: 'Criaturas com Defensor não podem atacar.',
  crew: 'Permite virar criaturas com poder total igual ou maior ao valor para transformar o Veículo em criatura.',
  adapt: 'Coloca marcadores +1/+1 na criatura caso ela ainda não possua nenhum.',
  amass: 'Cria ou fortalece um exército de fichas acumulando marcadores +1/+1.',
  bargain: 'Permite sacrificar um artefato, encantamento ou ficha ao conjurar para ganhar um bônus.',
  craft: 'Exila materiais do campo ou cemitério para transformar a permanente em sua face mais forte.',
  disturb: 'Permite conjurar a carta transformada direto do cemitério.',
  escape: 'Permite conjurar do cemitério exilando outras cartas do próprio cemitério.',
  foretell: 'Paga {2} para exilar da mão virada para baixo e conjurá-la mais barato em turnos futuros.',
  learn: 'Permite pegar uma Lição (Lesson) de fora do jogo ou descartar para comprar uma carta.',
  prototype: 'Permite conjurar um artefato gigante por um custo menor com status reduzidos.',
  squad: 'Custo adicional que pode ser pago várias vezes para criar fichas cópias da criatura.',
  unearth: 'Retorna a criatura do cemitério com Ímpeto por um turno antes de exilá-la.',
  cloak: 'Coloca uma carta virada para baixo como criatura 2/2 com Ward {2}.',
  conjure: 'Mecânica digital do Arena que cria cartas reais diretamente na sua mão, deck ou campo.',
  seek: 'Mecânica digital do Arena que busca aleatoriamente uma carta do deck que atenda aos critérios.',
  intensity: 'Mecânica digital do Arena que aumenta permanentemente um contador da carta durante a partida.',
};

export const MTG_MECHANICS: SelectOption[] = [
  { value: '', label: 'Todos' },
  // Complete Moxfield-aligned Themes & Archetypes with (i) explanations
  {
    value: '+1/+1 counter',
    label: '+1/+1 Counters',
    description: 'Cartas que colocam ou interagem com marcadores +1/+1 em criaturas.',
  },
  {
    value: '-1/-1 counter',
    label: '-1/-1 Counters',
    description: 'Cartas que distribuem ou exploram marcadores -1/-1 para enfraquecer criaturas.',
  },
  {
    value: 'create a',
    label: 'Tokens / Fichas',
    description: 'Estratégias focadas em gerar várias fichas de criatura e efeitos de go-wide.',
  },
  {
    value: 'Treasure',
    label: 'Treasure (Tesouros)',
    description: 'Geração e sacrifício de fichas de Tesouro para gerar mana e sinergia com artefatos.',
  },
  {
    value: 'Food',
    label: 'Food (Comida)',
    description: 'Fichas de Comida para ganho de vida, sacrifício e valor contínuo.',
  },
  {
    value: 'Clue',
    label: 'Clue (Pistas)',
    description: 'Investigação e fichas de Pista para comprar cartas e gerar artefatos.',
  },
  {
    value: 'Blood',
    label: 'Blood (Sangue)',
    description: 'Fichas de Sangue para filtrar a mão (descarte/compra) e sinergia de artefatos.',
  },
  {
    value: 'sacrifice',
    label: 'Aristocrats / Sacrifice',
    description: 'Sacrifica suas próprias criaturas para drenar vida dos oponentes e gerar valor.',
  },
  {
    value: 'exile',
    label: 'Blink / Flicker',
    description: 'Exila e retorna permanentes ao campo para repetir efeitos de entrada (ETB).',
  },
  {
    value: 'landfall',
    label: 'Landfall / Lands Matter',
    description: 'Desencadeia habilidades poderosas toda vez que um terreno entra no campo.',
  },
  {
    value: 'copy',
    label: 'Spellslinger / Copy',
    description: 'Focado em conjurar e copiar muitas instantâneas e feitiços.',
  },
  {
    value: 'equipment',
    label: 'Voltron / Equipment',
    description: 'Fortalece uma única criatura (geralmente o Comandante) com equipamentos.',
  },
  {
    value: 'aura',
    label: 'Auras / Enchantress',
    description: 'Encantamentos que protegem ou fortalecem criaturas e compram cartas ao entrar.',
  },
  {
    value: 'enchantment',
    label: 'Enchantments',
    description: 'Sinergia ampla com encantamentos, constelação e custos reduzidos.',
  },
  {
    value: 'artifact',
    label: 'Artifacts',
    description: 'Decks centrados em artefatos, afinidade, redução de custo e recorrência.',
  },
  {
    value: 'planeswalker',
    label: 'Superfriends (Planeswalkers)',
    description: 'Usa vários Planeswalkers protegidos por remoções e proliferação de lealdade.',
  },
  {
    value: 'graveyard',
    label: 'Graveyard / Reanimator',
    description: 'Enche o cemitério para reanimar criaturas grandes ou jogar cartas do cemitério.',
  },
  {
    value: 'mill',
    label: 'Mill / Self-Mill',
    description: 'Tritura cartas do grimório (seu ou dos oponentes) para vencer ou alimentar o cemitério.',
  },
  {
    value: 'gain',
    label: 'Lifegain',
    description: 'Ganha vida continuamente para ativar recompensas e marcadores.',
  },
  {
    value: 'counter target',
    label: 'Control / Counterspells',
    description: 'Controla a partida anulando mágicas importantes e respondendo ameaças.',
  },
  {
    value: 'destroy',
    label: 'Removal / Board Wipes',
    description: 'Foco em remoções pontuais e limpezas globais de mesa.',
  },
  {
    value: 'damage',
    label: 'Burn / Direct Damage',
    description: 'Dano direto rápido em criaturas e jogadores para fechar o jogo cedo.',
  },
  {
    value: 'discard',
    label: 'Discard / Madness',
    description: 'Força descarte nos oponentes ou usa descarte próprio para gerar vantagem.',
  },
  {
    value: 'add {',
    label: 'Ramp / Big Mana',
    description: 'Acelera a geração de mana para jogar bombas de custo alto antes do normal.',
  },
  {
    value: 'draw',
    label: 'Card Draw / Wheels',
    description: 'Compra constante de cartas ou efeitos que fazem todos descartarem e comprarem novas mãos.',
  },
  {
    value: 'search your library',
    label: 'Tutors',
    description: 'Busca cartas específicas diretamente do grimório para aumentar a consistência.',
  },
  {
    value: 'extra turn',
    label: 'Extra Turns',
    description: 'Ganha turnos adicionais em sequência para acumular vantagem decisiva.',
  },
  {
    value: 'extra combat',
    label: 'Extra Combats',
    description: 'Adiciona fases de combate extras no mesmo turno para multiplicar dano.',
  },
  {
    value: 'proliferate',
    label: 'Proliferate',
    description: 'Multiplica marcadores (+1/+1, lealdade, veneno, energia) já presentes.',
  },
  {
    value: 'energy',
    label: 'Energy Counters',
    description: 'Gera e gasta marcadores de Energia do jogador para habilidades especiais.',
  },
  {
    value: 'poison',
    label: 'Infect / Toxic / Poison',
    description: 'Vence aplicando 10 marcadores de veneno diretamente nos oponentes.',
  },
  {
    value: 'storm',
    label: 'Storm',
    description: 'Conjura várias mágicas no mesmo turno para copiar efeitos com Storm.',
  },
  {
    value: 'vehicle',
    label: 'Vehicles',
    description: 'Sinergia com Veículos e criaturas que os tripulam.',
  },
  {
    value: 'saga',
    label: 'Sagas',
    description: 'Encantamentos de Saga que avançam capítulos e manipulam marcadores de conhecimento.',
  },
  {
    value: 'legendary',
    label: 'Legends Matter (Historic)',
    description: 'Recompensa jogar mágicas lendárias, artefatos e sagas.',
  },
  {
    value: 'each opponent',
    label: 'Group Slug / Drain',
    description: 'Causa dano ou perda de vida contínua a todos os oponentes.',
  },
  {
    value: 'each player draws',
    label: 'Group Hug',
    description: 'Dá recursos/compras para toda a mesa enquanto tira maior proveito disso.',
  },
  {
    value: "can't",
    label: 'Stax / Tax',
    description: 'Restringe mana, ataques ou conjurações dos oponentes para desacelerar o jogo.',
  },
  {
    value: "token that's a copy",
    label: 'Clones / Copies',
    description: 'Cria cópias das melhores criaturas ou permanentes em campo.',
  },
  {
    value: 'snow',
    label: 'Snow',
    description: 'Usa permanentes e mana de Neve (Snow) para efeitos exclusivos.',
  },
  {
    value: 'heist',
    label: 'Heist (Alchemy)',
    description: 'Mecânica digital do Arena que exila opções do deck do oponente para você conjurar.',
  },
  {
    value: 'Draft from a spellbook',
    label: 'Spellbook (Alchemy)',
    description: 'Cartas digitais que permitem escolher (draft) uma carta de um livro de magias próprio.',
  },
];

/**
 * Converts a selected theme/mechanic value into an accurate Scryfall query clause.
 */
export function mechanicToScryfallQuery(mechanic: string): string {
  const m = mechanic.trim();
  if (!m) return '';
  if (m.toLowerCase() === 'draft from a spellbook') {
    return '(o:spellbook AND o:draft)';
  }
  if (m.toLowerCase() === 'heist') {
    return '(o:heist OR kw:heist)';
  }
  if (m.includes(' ') || m.includes('{') || m.includes("'")) {
    return `o:"${m}"`;
  }
  return `(o:"${m}" OR kw:"${m}")`;
}

/**
 * Fetches ALL official MTG keyword abilities, keyword actions, and ability words
 * from Scryfall's catalog API (cached in localStorage for 24h) and merges with Moxfield themes.
 */
export async function fetchAllMtgMechanics(): Promise<SelectOption[]> {
  try {
    const cached = localStorage.getItem(MECHANICS_CACHE_KEY);
    if (cached) {
      const parsed = JSON.parse(cached);
      if (Date.now() - parsed.ts < 24 * 60 * 60 * 1000 && Array.isArray(parsed.options)) {
        return parsed.options;
      }
    }
  } catch {
    // ignore cache errors
  }

  try {
    const [abilitiesRes, actionsRes, wordsRes] = await Promise.all([
      scryfallFetch('https://api.scryfall.com/catalog/keyword-abilities'),
      scryfallFetch('https://api.scryfall.com/catalog/keyword-actions'),
      scryfallFetch('https://api.scryfall.com/catalog/ability-words'),
    ]);

    const [abilities, actions, words] = await Promise.all([
      abilitiesRes.ok ? abilitiesRes.json() : { data: [] },
      actionsRes.ok ? actionsRes.json() : { data: [] },
      wordsRes.ok ? wordsRes.json() : { data: [] },
    ]);

    const allKeywords = new Set<string>([
      ...(abilities.data || []),
      ...(actions.data || []),
      ...(words.data || []),
    ]);

    const existingValues = new Set(MTG_MECHANICS.map((m) => m.value.toLowerCase()));
    const existingLabels = new Set(MTG_MECHANICS.map((m) => m.label.toLowerCase()));
    const keywordOptions: SelectOption[] = Array.from(allKeywords)
      .filter((kw) => kw && !existingValues.has(kw.toLowerCase()) && !existingLabels.has(kw.toLowerCase()))
      .filter((kw) => Boolean(KEYWORD_DESCRIPTIONS[kw.toLowerCase()]))
      .sort((a, b) => a.localeCompare(b))
      .map((kw) => ({
        value: kw,
        label: kw,
        description: KEYWORD_DESCRIPTIONS[kw.toLowerCase()],
      }));

    const merged = [...MTG_MECHANICS, ...keywordOptions];
    try {
      localStorage.setItem(
        MECHANICS_CACHE_KEY,
        JSON.stringify({ ts: Date.now(), options: merged })
      );
    } catch {
      // ignore storage quota
    }
    return merged;
  } catch {
    return MTG_MECHANICS;
  }
}
