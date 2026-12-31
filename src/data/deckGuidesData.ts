import type { MTGAFormat } from '../types';

export type GuideDifficulty = 'Fácil' | 'Médio' | 'Difícil';

/**
 * Guia curado de arquétipo para iniciantes. O texto é atemporal (não cita cartas que rotacionam);
 * as listas atuais do arquétipo vêm do Moxfield via `search`.
 */
export interface BeginnerDeckGuide {
  id: string;
  name: string;
  colors: string[];
  difficulty: GuideDifficulty;
  style: 'Aggro' | 'Midrange' | 'Controle' | 'Tempo' | 'Sinergia';
  summary: string;
  howToWin: string;
  gamePlan: { early: string; mid: string; late: string };
  mulligan: string[];
  commonMistakes: string[];
  budgetTips: string;
  search: { format: MTGAFormat; colors: string[]; query: string };
}

export const BEGINNER_DECK_GUIDES: BeginnerDeckGuide[] = [
  {
    id: 'mono_red_aggro',
    name: 'Mono-Vermelho Aggro',
    colors: ['R'],
    difficulty: 'Fácil',
    style: 'Aggro',
    summary:
      'Criaturas baratas e mágicas de dano direto para zerar a vida do oponente antes que ele estabilize. Base de mana simples e decisões diretas.',
    howToWin: 'Atacar todo turno e usar queimas para remover bloqueadores ou finalizar os últimos pontos de vida.',
    gamePlan: {
      early: 'Baixe uma criatura de 1 ou 2 manas já no turno 1-2 e ataque. Cada ponto de dano cedo conta.',
      mid: 'Use queimas nos bloqueadores que travam seu ataque; mantenha a pressão em vez de guardar cartas.',
      late: 'Se a mesa travar, aponte as queimas direto para o rosto do oponente e conte o dano letal.',
    },
    mulligan: [
      'Mantenha mãos com 2-3 terrenos e pelo menos 2 jogadas de 1-2 manas.',
      'Mão com 5+ terrenos é mulligan: o deck precisa de ação, não de mana.',
    ],
    commonMistakes: [
      'Queimar criaturas pequenas demais em vez de bater na cara quando o dano letal está perto.',
      'Atacar sem pensar em trocas ruins contra bloqueadores maiores.',
    ],
    budgetTips: 'É o arquétipo mais barato do Arena: a maioria das peças é comum/incomum e a base de mana é só Montanha.',
    search: { format: 'standard', colors: ['R'], query: 'aggro' },
  },
  {
    id: 'mono_white_aggro',
    name: 'Mono-Branco Aggro',
    colors: ['W'],
    difficulty: 'Fácil',
    style: 'Aggro',
    summary:
      'Várias criaturas pequenas que crescem juntas com efeitos de "suas criaturas recebem +1/+1". Ensina a ler o combate.',
    howToWin: 'Montar uma mesa larga e atacar com tudo depois de um bônus em massa.',
    gamePlan: {
      early: 'Ocupe a mesa com criaturas de 1-2 manas; espalhar ameaças dificulta a remoção pontual.',
      mid: 'Baixe os "lordes" e bônus em massa, depois ataque com tudo que for vantajoso.',
      late: 'Segure uma criatura para bloquear se o oponente tiver voadores; finalize com ataques largos.',
    },
    mulligan: [
      'Ideal: 2-3 terrenos e 3 criaturas baratas.',
      'Mão só com bônus e sem criaturas é mulligan.',
    ],
    commonMistakes: [
      'Colocar tudo na mesa contra deck com limpador de mesa: guarde 1-2 ameaças na mão.',
      'Esquecer que criaturas com voar e vínculo com a vida podem decidir a corrida.',
    ],
    budgetTips: 'Barato e eficiente; troque terrenos raros por Planícies sem perda grande.',
    search: { format: 'standard', colors: ['W'], query: 'aggro' },
  },
  {
    id: 'mono_green_stompy',
    name: 'Mono-Verde Stompy',
    colors: ['G'],
    difficulty: 'Fácil',
    style: 'Midrange',
    summary:
      'Criaturas maiores que as do oponente pelo mesmo custo, aceleração de mana e lutas para remover ameaças.',
    howToWin: 'Ganhar no tamanho: bloqueadores do oponente simplesmente não seguram suas criaturas.',
    gamePlan: {
      early: 'Use aceleradores de mana para pular um turno na curva.',
      mid: 'Baixe criaturas grandes e use efeitos de "lutar" para tirar as ameaças do oponente.',
      late: 'Criaturas com atropelar fecham o jogo mesmo contra bloqueios.',
    },
    mulligan: ['Mantenha mãos com acelerador + criaturas de 3-4 manas.', 'Sem terreno verde suficiente: mulligan.'],
    commonMistakes: [
      'Lutar com criatura que morre na troca; confira poder e resistência antes.',
      'Ignorar voadores: verde tem poucas respostas a eles, use as que tiver.',
    ],
    budgetTips: 'Muitas criaturas fortes são incomuns; as raras são upgrades, não requisitos.',
    search: { format: 'standard', colors: ['G'], query: 'stompy' },
  },
  {
    id: 'bg_midrange',
    name: 'Preto-Verde Midrange',
    colors: ['B', 'G'],
    difficulty: 'Médio',
    style: 'Midrange',
    summary:
      'Remoções eficientes do preto com criaturas resistentes do verde. Joga bem contra quase tudo e ensina a trocar cartas.',
    howToWin: 'Trocar 1-por-1 até sobrar com ameaças melhores que as do oponente.',
    gamePlan: {
      early: 'Remova as primeiras ameaças do oponente ou baixe uma criatura que gera valor.',
      mid: 'Alterne remoção e ameaça; criaturas que voltam do cemitério ou compram cartas são ouro aqui.',
      late: 'Sua mão e mesa devem ser melhores; não arrisque ataques ruins, a vantagem já é sua.',
    },
    mulligan: [
      'Mantenha mão com as duas cores de mana, 1 remoção e 1 ameaça.',
      'Mão de 2 terrenos com cartas de 4 manas é arriscada no play.',
    ],
    commonMistakes: [
      'Gastar remoção forte em criatura irrelevante e ficar sem resposta para a bomba.',
      'Jogar no automático: o deck premia pensar no que o oponente pode ter.',
    ],
    budgetTips: 'Os terrenos duplos são o maior custo; troque por terrenos que entram virados no começo.',
    search: { format: 'standard', colors: ['B', 'G'], query: 'midrange' },
  },
  {
    id: 'wu_flyers',
    name: 'Branco-Azul Voadores',
    colors: ['W', 'U'],
    difficulty: 'Médio',
    style: 'Tempo',
    summary:
      'Criaturas com voar que passam por cima dos bloqueadores, com mágicas de proteção ou contramágicas leves.',
    howToWin: 'Pressão aérea constante enquanto protege as ameaças principais.',
    gamePlan: {
      early: 'Baixe voadores baratos e comece a bater.',
      mid: 'Segure mana aberta para proteger sua melhor criatura ou anular a resposta do oponente.',
      late: 'Feche com voadores; bloqueie no chão só quando necessário.',
    },
    mulligan: ['Mantenha 2-3 terrenos com as duas cores e 2 voadores.', 'Mão só de contramágicas é mulligan.'],
    commonMistakes: [
      'Deixar mana aberta e não usar: se o oponente não fez nada relevante, desenvolva a mesa.',
      'Não contar o dano: voadores costumam vencer a corrida, calcule antes de bloquear.',
    ],
    budgetTips: 'Os voadores comuns/incomuns já fazem o trabalho; raras melhoram a consistência.',
    search: { format: 'standard', colors: ['W', 'U'], query: 'flyers' },
  },
  {
    id: 'br_sacrifice',
    name: 'Preto-Vermelho Sacrifício',
    colors: ['B', 'R'],
    difficulty: 'Médio',
    style: 'Sinergia',
    summary:
      'Criaturas descartáveis que geram valor ao morrer, sacrificadas por efeitos que drenam a vida do oponente.',
    howToWin: 'Drenar vida e gerar vantagem a cada criatura que sai da mesa.',
    gamePlan: {
      early: 'Baixe criaturas que deixam fichas ou efeitos ao morrer.',
      mid: 'Monte a peça que ganha valor com sacrifício e use as criaturas como recurso.',
      late: 'Drene o oponente com sacrifícios em cadeia; o oponente perde mesmo sem combate.',
    },
    mulligan: ['Mantenha mão com uma peça de sacrifício e criaturas baratas.', 'Sem as duas cores: mulligan.'],
    commonMistakes: [
      'Sacrificar sem motivo: cada sacrifício deve gerar valor ou impedir uma perda.',
      'Esquecer a ordem dos gatilhos; resolva os que dão mais valor primeiro.',
    ],
    budgetTips: 'Muitas peças de sinergia são incomuns; ótimo para aprender combo sem gastar raras.',
    search: { format: 'standard', colors: ['B', 'R'], query: 'sacrifice' },
  },
  {
    id: 'ub_control',
    name: 'Azul-Preto Controle',
    colors: ['U', 'B'],
    difficulty: 'Difícil',
    style: 'Controle',
    summary:
      'Responde a tudo que o oponente faz (contramágicas, remoções, limpa-mesa) e vence com poucas ameaças grandes.',
    howToWin: 'Esgotar os recursos do oponente e fechar com uma ameaça que ele não consegue remover.',
    gamePlan: {
      early: 'Sobreviva: remova as primeiras criaturas e faça seus terrenos na curva.',
      mid: 'Use compra de cartas para ficar à frente; limpe a mesa quando o oponente investir demais.',
      late: 'Baixe sua ameaça só com mana para protegê-la.',
    },
    mulligan: [
      'Precisa de 3+ terrenos e respostas baratas.',
      'Contra aggro, mão sem resposta de 1-2 manas é mulligan.',
    ],
    commonMistakes: [
      'Gastar contramágica em mágica pequena e deixar passar a bomba.',
      'Baixar a ameaça cedo demais, sem proteção.',
    ],
    budgetTips: 'É o arquétipo mais caro: limpadores de mesa e terrenos duplos são raros. Monte depois de aprender o básico.',
    search: { format: 'standard', colors: ['U', 'B'], query: 'control' },
  },
  {
    id: 'brawl_starter',
    name: 'Brawl para Iniciantes',
    colors: ['W', 'U', 'B', 'R', 'G'],
    difficulty: 'Fácil',
    style: 'Sinergia',
    summary:
      'Formato de 100 cartas singleton com comandante. Escolha um comandante que você já tenha e construa em volta da habilidade dele.',
    howToWin: 'A estratégia segue o comandante: pense em "o que ele faz melhor" e encha o deck disso.',
    gamePlan: {
      early: 'Rampe mana e baixe o comandante na curva.',
      mid: 'Use as cartas que conversam com o comandante; proteja-o se for a peça central.',
      late: 'Feche com as sinergias montadas; lembre que o comandante volta à zona de comando.',
    },
    mulligan: ['Mantenha 3-4 terrenos e pelo menos um acelerador ou remoção.', 'Mão de 7 terrenos ou 1 terreno é mulligan.'],
    commonMistakes: [
      'Colocar poucos terrenos: 40-42 em 100 cartas é o padrão.',
      'Encher o deck de cartas boas soltas em vez de cartas que funcionam com o comandante.',
    ],
    budgetTips: 'Singleton gasta 1 curinga por carta, não 4: decks de Brawl budget ficam bem acessíveis.',
    search: { format: 'brawl', colors: [], query: 'budget' },
  },
];

/** Faixas de orçamento em curingas (raras + míticas totais do deck). */
export interface BudgetTier {
  id: string;
  label: string;
  description: string;
  maxRare: number;
  maxMythic: number;
}

export const BUDGET_TIERS: BudgetTier[] = [
  { id: 'ultra', label: 'Ultra budget', description: 'Até 4 raras e nenhuma mítica', maxRare: 4, maxMythic: 0 },
  { id: 'budget', label: 'Budget', description: 'Até 12 raras e 4 míticas', maxRare: 12, maxMythic: 4 },
  { id: 'mid', label: 'Intermediário', description: 'Até 24 raras e 8 míticas', maxRare: 24, maxMythic: 8 },
];

export const GUIDE_FORMATS: { id: MTGAFormat; label: string }[] = [
  { id: 'standard', label: 'Standard' },
  { id: 'historic', label: 'Historic' },
  { id: 'explorer', label: 'Pioneer / Explorer' },
  { id: 'timeless', label: 'Timeless' },
  { id: 'brawl', label: 'Brawl' },
  { id: 'standard_brawl', label: 'Standard Brawl' },
];
