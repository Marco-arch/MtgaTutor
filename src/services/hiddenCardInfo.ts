import type { Card } from '../types';

/**
 * Informações que o MTGA usa durante a partida mas que NÃO estão impressas na carta
 * (nem no Scryfall): pools aleatórios (ofertas/condições), e mecânicas digitais ou
 * "externas" cujo texto de lembrete não aparece no oracle.
 */

export interface HiddenInfoList {
  title: string;
  note?: string;
  items: string[];
}

export interface HiddenMechanicInfo {
  key: string;
  label: string;
  description: string;
}

export interface HiddenCardInfo {
  lists: HiddenInfoList[];
  mechanics: HiddenMechanicInfo[];
}

/** Pools fixos de cartas específicas, indexados pelo nome normalizado (sem prefixo A-). */
const CARD_POOLS: Record<string, HiddenInfoList[]> = {
  'davriel, soul broker': [
    {
      title: 'Ofertas de Davriel',
      note: 'No −2 o jogo mostra 3 ofertas aleatórias destas 8; você escolhe 1.',
      items: [
        'Você compra três cards.',
        'Conjura um card Manor Guardian na sua mão.',
        'Devolve dois cards de criatura aleatórios do seu cemitério para a mão. Eles perpetuamente recebem +1/+1.',
        'Devolve ao campo de batalha um card de criatura aleatório com o maior valor de mana entre os do seu cemitério.',
        'Você recebe um emblema com "Criaturas que você controla recebem +2/+0."',
        'Você recebe um emblema com "Mágicas que você conjura custam {B} a menos."',
        'Você recebe um emblema com "Planeswalkers Davriel que você controla têm \'+2: Compre um card.\'"',
        'Você recebe um emblema com "Sempre que você comprar um card, ganhe 2 de vida."',
      ],
    },
    {
      title: 'Condições de Davriel',
      note: 'Depois da oferta, o jogo mostra 3 condições aleatórias destas 8; você aceita 1.',
      items: [
        'Você perde 6 de vida.',
        'Exile dois cards da sua mão. Se menos de dois forem exilados, cada oponente compra a diferença.',
        'Sacrifique duas permanentes.',
        'Cada criatura que você não controla perpetuamente recebe +1/+1.',
        'Você recebe um emblema com "Criaturas que você controla recebem −1/−0."',
        'Você recebe um emblema com "Mágicas que você conjura custam {B} a mais."',
        'Você recebe um emblema com "Sempre que você comprar um card, exile os dois cards do topo do seu grimório."',
        'Você recebe um emblema com "No início da sua manutenção, você perde 1 de vida para cada criatura que você controla."',
      ],
    },
  ],
};

/** Mecânicas cujo funcionamento não está explicado no texto da carta. */
const MECHANIC_RULES: { key: string; label: string; test: RegExp; description: string }[] = [
  {
    key: 'perpetually',
    label: 'Perpetuamente',
    test: /\bperpetual(ly)?\b/i,
    description:
      'Mecânica digital: a alteração acompanha o card em qualquer zona (mão, cemitério, exílio, grimório) até o fim da partida — não some quando o card muda de zona.',
  },
  {
    key: 'seek',
    label: 'Buscar (Seek)',
    test: /\bseeks?\b/i,
    description:
      'Mecânica digital: coloca na mão um card ALEATÓRIO do seu grimório que atenda ao critério. Não revela, não embaralha e não é escolha sua. Se não houver card válido, nada acontece.',
  },
  {
    key: 'conjure',
    label: 'Conjurar (Conjure)',
    test: /\bconjures?\b/i,
    description:
      'Mecânica digital: cria um card do nada na zona indicada (mão, grimório, campo). Ele é um card de verdade (não ficha) e funciona como qualquer outro, mas não é seu de coleção.',
  },
  {
    key: 'spellbook',
    label: 'Grimório de Feitiços (Spellbook)',
    test: /\b(spellbook|draft a card)\b/i,
    description:
      'Mecânica digital: "draftar do spellbook" mostra 3 cards aleatórios de uma lista fixa da carta; você escolhe 1. A lista completa aparece na seção Spellbook abaixo.',
  },
  {
    key: 'specialize',
    label: 'Especializar (Specialize)',
    test: /\bspecialize\b/i,
    description:
      'Mecânica digital (Alchemy: Baldur\'s Gate): pagando o custo e descartando um card, a criatura vira uma versão nova conforme a COR do card descartado (5 versões possíveis, uma por cor). Cada versão tem texto próprio que não aparece aqui.',
  },
  {
    key: 'intensity',
    label: 'Intensidade (Intensity)',
    test: /\bintensity\b|\bintensif(y|ies)\b/i,
    description:
      'Mecânica digital: a carta tem um valor de intensidade inicial; "intensificar" aumenta esse valor perpetuamente (vale para todas as cópias com esse nome que você possui, em qualquer zona).',
  },
  {
    key: 'boon',
    label: 'Bênção (Boon)',
    test: /\bboon\b/i,
    description:
      'Mecânica digital: uma habilidade desencadeada que fica com você (fora do jogo) e dispara uma única vez quando a condição ocorrer, depois desaparece. Não pode ser removida.',
  },
  {
    key: 'incorporate',
    label: 'Incorporar (Incorporate)',
    test: /\bincorporates?\b/i,
    description:
      'Mecânica digital: adiciona perpetuamente o custo de mana e o texto indicado ao card (ele passa a custar mais e ganhar a habilidade em qualquer zona).',
  },
  {
    key: 'heist',
    label: 'Roubo (Heist)',
    test: /\bheist\b/i,
    description:
      'Mecânica digital: olha 3 cards de não-terreno aleatórios do grimório de um oponente, exila um deles virado para baixo; você pode conjurá-lo enquanto estiver exilado, gastando mana como se fosse de qualquer tipo.',
  },
  {
    key: 'double_team',
    label: 'Formar Dupla (Double Team)',
    test: /\bdouble team\b/i,
    description:
      'Mecânica digital: quando a criatura ataca (se não for ficha), conjura uma cópia dela na sua mão; depois ambas perdem Double Team.',
  },
  {
    key: 'venture',
    label: 'Aventurar-se na masmorra',
    test: /\bventure into the (dungeon|undercity)\b|\binitiative\b|\bdungeon\b/i,
    description:
      'Entra numa masmorra (carta fora do deck) e avança uma sala a cada vez; cada sala tem um efeito. Masmorras: Lost Mine of Phandelver (4 andares), Dungeon of the Mad Mage (7), Tomb of Annihilation (3, mais curta e punitiva) e Undercity (só via Iniciativa). Concluir a masmorra conta para várias cartas.',
  },
  {
    key: 'initiative',
    label: 'Iniciativa',
    test: /\binitiative\b/i,
    description:
      'Quem tem a iniciativa entra na Undercity ao receber e no início da manutenção. Se um jogador causar dano de combate a você, ele toma a iniciativa.',
  },
  {
    key: 'monarch',
    label: 'Monarca',
    test: /\bmonarch\b/i,
    description:
      'O monarca compra 1 card extra na etapa final. Quem causar dano de combate ao monarca se torna o novo monarca.',
  },
  {
    key: 'ring',
    label: 'O Anel te tenta',
    test: /\bring tempts you\b/i,
    description:
      'Escolha uma criatura para ser seu Portador do Anel; o emblema do Anel ganha um nível a cada tentação (4 níveis): lendária e não pode ser bloqueada por poder maior → loot ao atacar → oponente bloqueador sacrifica no fim do combate → cada oponente perde 3 de vida ao causar dano.',
  },
  {
    key: 'daynight',
    label: 'Dia / Noite',
    test: /\bdaybound\b|\bnightbound\b|\bit becomes (day|night)\b/i,
    description:
      'Se for dia e o jogador ativo não conjurar mágicas no turno, vira noite no próximo. Se for noite e o jogador ativo conjurar 2+ mágicas num turno, vira dia. Cartas daybound/nightbound transformam com isso.',
  },
  {
    key: 'max_speed',
    label: 'Velocidade (Start your engines!)',
    test: /\bstart your engines\b|\bmax speed\b/i,
    description:
      'Você ganha velocidade 1. Uma vez por turno, ao fazer um oponente perder vida no seu turno, a velocidade sobe 1 (máx. 4). Habilidades "Max speed" só ligam com velocidade 4, e ela nunca diminui.',
  },
  {
    key: 'emblem',
    label: 'Emblema',
    test: /\bemblem\b/i,
    description:
      'Emblemas ficam na zona de comando: não podem ser destruídos, removidos ou copiados e duram a partida inteira.',
  },
];

function normalizeName(name: string): string {
  return (name || '').split(' // ')[0].replace(/^A-/i, '').trim().toLowerCase();
}

function getFullOracleText(card: Card): string {
  const parts: string[] = [];
  if (card.oracle_text) parts.push(card.oracle_text);
  for (const f of card.card_faces || []) if (f.oracle_text) parts.push(f.oracle_text);
  return parts.join('\n');
}

export function getHiddenCardInfo(card: Card | null | undefined): HiddenCardInfo {
  if (!card) return { lists: [], mechanics: [] };
  const oracle = getFullOracleText(card);
  const lists = CARD_POOLS[normalizeName(card.name)] || [];
  const mechanics = MECHANIC_RULES.filter((m) => m.test.test(oracle)).map(
    ({ key, label, description }) => ({ key, label, description })
  );
  return { lists, mechanics };
}
