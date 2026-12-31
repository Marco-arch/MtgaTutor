import { LORE_CHARACTER_SOUL, LORE_LEGENDS } from './loreSoulData';
import { applyVerified } from './loreVerified';
import { EXTRA_LEGENDS, EXTRA_ERA_CHARACTERS } from './loreLegendsExtra';

export type LorePhase = 'classic' | 'modern' | 'gatewatch' | 'phyrexia' | 'omenpaths';

export interface LoreEraEvent {
  title: string;
  detail: string;
}

export interface LoreSceneCard {
  cardName: string;
  caption: string;
}

export interface LoreSource {
  label: string;
  url: string;
}

export type LoreVerification = 'verificado' | 'parcial' | 'nao_verificado';

export const LORE_LAST_REVIEW = '2026-11-28';

export interface LoreEra {
  id: string;
  order: number;
  phase: LorePhase;
  title: string;
  periodLabel: string;
  epigraph?: string;
  epigraphAuthor?: string;
  summary: string;
  storyChronicle: string[];
  sceneCards: LoreSceneCard[];
  events: LoreEraEvent[];
  impact: string;
  keyPlaneswalkers: string[]; // IDs matching LORE_PLANESWALKERS
  iconicCards: string[];
  sources?: LoreSource[];
  lastVerified?: string;
  verification?: LoreVerification;
  unverifiedNotes?: string[];
}

export interface LoreRelation {
  id?: string;
  name: string;
  relation: string;
  reason: string;
}

export interface LoreDeed {
  era: string;
  title: string;
  description: string;
}

export interface LorePlaneswalker {
  id: string;
  name: string;
  title: string;
  characterType?: 'Planeswalker' | 'Lenda do Multiverso';
  homePlane: string;
  colors: string[];
  sparkStatus:
    | 'Ativa'
    | 'Desacesa (Omenpaths)'
    | 'Falecido / Sacrificada'
    | 'Artificial / Ascendida'
    | 'Sem Centelha (Lenda)'
    | 'Desconhecido';
  personality?: string;
  currentDilemma?: string;
  bio: string;
  deeds: LoreDeed[];
  allies: LoreRelation[];
  rivals: LoreRelation[];
  signatureCards: string[];
  scryfallQuery: string;
  matchKeywords: string[];
  sources?: LoreSource[];
  lastVerified?: string;
}

const RAW_LORE_ERAS: LoreEra[] = [
  {
    id: 'creation_elder_dragons_thran',
    order: 1,
    phase: 'classic',
    title: 'Criação do Multiverso, Guerra dos Dragões Anciãos & Império Thran',
    periodLabel: 'Era Primordial (~ -20.000 – -5.000 AR)',
    epigraph: 'A carne é fraca, passageira e cheia de dor. Apenas a perfeição do metal é eterna.',
    epigraphAuthor: 'Epígrafe do app, na voz de Yawgmoth (não oficial)',
    summary:
      'Das Eternidades Cegas nascem os primeiros planos e o Ur-Dragão, cujas asas geram os Dragões Anciãos em Dominária. Milênios depois, o avançado Império Thran floresce até que o médico Yawgmoth descobre Phyrexia e provoca o colapso da civilização.',
    storyChronicle: [
      'Antes da história mortal, o bater de asas do Ur-Dragão pelas Eternidades Cegas semeou dragões por todo o Multiverso. Em Dominária, uma ninhada primordial de Dragões Anciãos — incluindo os gêmeos Nicol Bolas e Ugin, além de Chromium, Palladia-Mors, Vaevictis Asmadi e Arcades Sabboth — travou a devastadora Guerra dos Dragões Anciãos. Apenas cinco sobreviveram com asas e mente intactas; os derrotados perderam suas asas e degeneraram nos primeiros Wurms.',
      'Milênios depois, na capital Halcyon, ergueu-se o Império Thran, uma civilização tecnologicamente avançada movida por pedras de poder (powerstones). Quando o gênio artífice Glacian adoeceu com tísica causada pela radiação das pedras, sua esposa Rebbec recorreu ao médico eugenista exilado Yawgmoth. Ao mesmo tempo, a Planeswalker Dyfed apresentou a Yawgmoth um plano artificial vazio de óleo vivo e metal — Phyrexia.',
      'Obcecado pela "perfeição" biológica-mecânica, Yawgmoth assassinou Dyfed, assumiu o controle de Phyrexia como Pai das Máquinas e usou uma praga fabricada para desencadear uma guerra civil contra a aliança das cidades Thran. No clímax em Halcyon, Rebbec usou as duas metades da pedra de poder contendo a centelha latente de Glacian para selar o portal de Phyrexia nas Cavernas de Koilos, condenando o Império Thran mas aprisionando Yawgmoth por cinco mil anos.',
    ],
    sceneCards: [
      { cardName: 'The Ur-Dragon', caption: 'O Ur-Dragão primordial atravessando as Eternidades Cegas.' },
      { cardName: 'Nicol Bolas', caption: 'Nicol Bolas emergindo como o sobrevivente mais astuto dos Dragões Anciãos.' },
      { cardName: 'Yawgmoth, Thran Physician', caption: 'Yawgmoth em sua forma humana antes de se fundir a Phyrexia.' },
      { cardName: 'Thran Dynamo', caption: 'A engenharia das pedras de poder que sustentou o Império Thran.' },
    ],
    events: [
      { title: 'A Guerra dos Dragões Anciãos', detail: 'Nicol Bolas e seu irmão gêmeo Ugin nascem do mesmo ovo em Dominária. Uma guerra brutal entre os Dragões Anciãos deixa apenas cinco sobreviventes (incluindo Bolas e Ugin), enquanto os derrotados perdem suas asas e se tornam os Wurms.' },
      { title: 'Ascensão do Império Thran', detail: 'Sob liderança do artífice Glacian e de Rebbec, os Thran dominam a energia das pedras de poder (powerstones) em Dominária.' },
      { title: 'Yawgmoth e o Despertar de Phyrexia', detail: 'O médico exilado Yawgmoth é chamado para curar Glacian (que sofria de tísica por radiação de pedra de poder). Yawgmoth usa um portal aberto pela Planeswalker Dyfed para acessar um plano artificial de óleo vivo e metal — Phyrexia — assumindo seu controle como "Pai das Máquinas".' },
      { title: 'Queda dos Thran e Selo das Cavernas de Koilos', detail: 'Yawgmoth envenena Glacian e desencadeia uma guerra civil. Rebbec sela o portal de Phyrexia nas Cavernas de Koilos usando a pedra de poder dividida (Poder e Fraqueza) com a essência de Glacian, aprisionando Yawgmoth por milênios.' },
    ],
    impact: 'Origem de Nicol Bolas, Ugin e Phyrexia; o selo de Koilos guarda a semente da futura Guerra dos Irmãos.',
    keyPlaneswalkers: ['nicol_bolas', 'ugin', 'urza', 'yawgmoth'],
    iconicCards: ['The Ur-Dragon', 'Nicol Bolas', 'Ugin, the Spirit Dragon', 'Thran Dynamo'],
  },
  {
    id: 'brothers_war',
    order: 2,
    phase: 'classic',
    title: 'A Guerra dos Irmãos (Urza vs. Mishra)',
    periodLabel: '0 – 64 AR',
    epigraph: 'Dois irmãos dividiram uma pedra ao meio — e o mundo inteiro pagou o preço de sua ambição.',
    epigraphAuthor: 'Epígrafe do app (não oficial)',
    summary:
      'Os irmãos artífices Urza e Mishra encontram as metades da pedra Thran em Koilos. A ambição os separa em uma guerra continental de máquinas que destrói Argoth, desperta a centelha de Urza e mergulha Dominária na Era Glacial.',
    storyChronicle: [
      'Nascidos no mesmo ano em Terisiare, os irmãos Urza e Mishra foram aprendizes da arqueóloga Tocasia. Durante uma escavação nas Cavernas de Koilos, encontraram o antigo selo Thran: uma pedra de poder partida em duas — a Mightstone (que aumenta força) e a Weakstone (que drena energia). A disputa pelas metades terminou em tragédia quando Tocasia morreu tentando separá-los, e Mishra fugiu para o deserto.',
      'Urza casou-se com a princesa Kayla bin-Kroog apenas para acessar o Tomo de Thran e tornou-se o Artífice-Chefe de Yotia; Mishra ascendeu entre os nômades Fallaji e foi secretamente seduzido pela Irmandade de Gix, um culto phyrexiano que começou a substituir sua carne por metal. Durante décadas, os exércitos de autômatos de ambos devastaram o continente, secando oceanos e queimando florestas.',
      'A batalha final ocorreu na ilha-continente élfica de Argoth, defendida em vão por Titania. Ao perceber que Mishra não era mais humano e sim um avatar phyrexiano, Urza, tomado por fúria e pesar, ativou o Sylex Golgothiano — um cálice ancestral cheio de memórias de dor. A explosão vaporizou Argoth, matou Mishra, afundou continentes e fundiu as duas pedras de poder nos olhos de Urza, acendendo sua centelha de Planeswalker.',
    ],
    sceneCards: [
      { cardName: 'Urza, Lord High Artificer', caption: 'Urza no auge de seu gênio mecânico durante a Guerra dos Irmãos.' },
      { cardName: 'Mishra, Claimed by Gix', caption: 'Mishra corrompido pela carne metálica e pela influência de Gix.' },
      { cardName: 'The Mightstone and Weakstone', caption: 'As duas metades da pedra Thran que dividiram os irmãos.' },
      { cardName: 'Golgothian Sylex', caption: 'O artefato cataclísmico que destruiu Argoth e iniciou a Era Glacial.' },
    ],
    events: [
      { title: 'Descoberta em Koilos', detail: 'Urza e Mishra encontram a pedra Poder e Fraqueza. Na disputa, a pedra se parte em duas (Mightstone e Weakstone), e Mishra foge para o deserto.' },
      { title: 'Escalada Industrial & Corrupção de Mishra', detail: 'Urza casa-se com Kayla bin-Kroog para obter o Tomo de Thran; Mishra une-se aos Fallaji e é gradualmente corrompido pelo demônio phyrexiano Gix.' },
      { title: 'Batalha de Argoth e o Sylex Golgothiano', detail: 'As máquinas de ambos os irmãos devastam o continente élfico de Argoth. Ao ver Mishra totalmente transformado em máquina phyrexiana, Urza ativa o Sylex Golgothiano, obliterando Argoth e matando Mishra.' },
      { title: 'Ignição da Centelha de Urza', detail: 'As duas pedras de poder fundem-se nos olhos de Urza, acendendo sua centelha de Planeswalker (Oldwalker) e iniciando sua cruzada milenar contra Phyrexia.' },
    ],
    impact: 'Ignição da centelha de Urza, destruição de Argoth e início da Era Glacial em Dominária.',
    keyPlaneswalkers: ['urza'],
    iconicCards: ['Urza, Lord High Artificer', 'Mishra, Claimed by Gix', 'Golgothian Sylex', 'The Mightstone and Weakstone'],
  },
  {
    id: 'fallen_empires_homelands',
    order: 3,
    phase: 'classic',
    title: 'Impérios Caídos (Fallen Empires) & Terras Natais (Homelands)',
    periodLabel: 'Era Clássica (~200 – 450 AR)',
    epigraph: 'Quando o céu esfriou e as colheitas morreram, os impérios descobriram que seus próprios servos eram sua ruína.',
    epigraphAuthor: 'Epígrafe do app (não oficial)',
    summary:
      'Enquanto Dominária esfria após o Sylex, o continente de Sarpadia entra em colapso ecológico e social. Paralelamente, no plano isolado de Ulgrotha, o vampiro Barão Sengir domina terras sombrias enquanto a Igreja de Serra e os anões de Ironroot resistem.',
    storyChronicle: [
      'A queda de temperatura global provocada pelo Sylex atingiu primeiro o continente de Sarpadia. Sem colheitas suficientes, o próspero império humano de Icatia entrou em guerra civil religiosa, enquanto o culto da Ordem da Mão Ébano criava exércitos de Thrulls sacrificiais que eventualmente se rebelaram contra seus próprios mestres.',
      'Ao mesmo tempo, anões nas montanhas travaram guerras de extermínio contra hordas de orcs e goblins famintos; tritões lutaram desesperadamente contra o congelamento dos mares; e os elfos de Havenwood criaram fungos Thallids para gerar alimento — mas os fungos mutaram e engoliram a própria civilização élfica.',
      'Longe dali, no plano isolado de Ulgrotha, o antigo Planeswalker Feroz ergueu uma barreira mágica (Feroz\'s Ban) para proteger o mundo de sua esposa Serra contra invasores, mas morreu em um acidente. Sem ele, o vampiro tirano Barão Sengir consolidou seu domínio sombrio a partir do Castelo Sengir sobre as ruínas da igreja local.',
    ],
    sceneCards: [
      { cardName: 'Baron Sengir', caption: 'O senhor vampiro de Ulgrotha governando das sombras de Homelands.' },
      { cardName: 'Hymn to Tourach', caption: 'Os rituais sombrios da Ordem da Mão Ébano em Sarpadia.' },
      { cardName: 'Apocalypse Chime', caption: 'A relíquia capaz de devastar todo o plano de Ulgrotha.' },
    ],
    events: [
      { title: 'Colapso de Sarpadia (Fallen Empires)', detail: 'A escassez de recursos e o resfriamento climático destroem o império humano de Icatia (dividido pela Ordem da Mão Ébano e seus Thrulls), levam anões e orcs à guerra nas montanhas e fazem os elfos de Havenwood serem tomados por enxames de Thallids e Saprolings.' },
      { title: 'A Barreira de Feroz em Ulgrotha', detail: 'O Planeswalker Feroz ergue o feitiço Feroz\'s Ban ao redor de Ulgrotha para proteger o mundo de sua esposa Serra contra viajantes planares hostis, antes de morrer em um acidente mágico.' },
      { title: 'O Domínio do Barão Sengir (Homelands)', detail: 'Sem a proteção de Feroz e após o plano quase ser destruído pelo Sino do Apocalipse (Apocalypse Chime), o vampiro Barão Sengir consolida seu domínio tirânico a partir do Castelo Sengir sobre as ruínas da Igreja de Serra.' },
    ],
    impact: 'Queda total das civilizações de Sarpadia e introdução da linhagem Sengir e da herança de Serra.',
    keyPlaneswalkers: ['serra', 'freyalise'],
    iconicCards: ['Baron Sengir', 'Hymn to Tourach', 'Ihsan\'s Shade', 'Apocalypse Chime'],
  },
  {
    id: 'ice_age_tolaria',
    order: 4,
    phase: 'classic',
    title: 'A Era Glacial, Alianças, Coldsnap & Academia Tolariana',
    periodLabel: '450 – 3300 AR',
    epigraph: 'O tempo não é um rio manso; quando quebrado, ele afoga até os próprios deuses.',
    epigraphAuthor: 'Epígrafe do app, na voz de Barrin (não oficial)',
    summary:
      'A explosão do Sylex mergulha Dominária em milênios de inverno e isola o plano com a Fragmentação dos Doze Mundos. Freyalise encerra o gelo, Jodah e Heidar enfrentam o degelo (Coldsnap), e Urza funda a Academia Tolariana, criando Karn e treinando Teferi.',
    storyChronicle: [
      'Por quase três milênios, a Era Glacial cobriu Terisiare sob neve perpétua e a Fragmentação dos Doze Mundos impediu viagens planares. A Planeswalker Freyalise reuniu o mana necessário para conjurar o Feitiço Mundial (World Spell), derretendo o gelo e rompendo a barreira — mas enfrentando os exércitos mortos-vivos de Lim-Dûl e, séculos depois, o degelo turbulento de Coldsnap guiado pelo imortal Jodah.',
      'Livre para retornar a Dominária e obcecado em derrotar Phyrexia, Urza fundou a Academia Tolariana ao lado do arquimago Barrin. Lá, criou o golem de prata Karn usando o coração da phyrexiana rebelde Xantcha para viajar no tempo, e treinou o jovem prodígio Teferi. Quando agentes de Phyrexia invadiram a ilha, a máquina do tempo explodiu, espalhando bolhas temporais caóticas — prendendo Teferi em câmera lenta por décadas.',
      'Paralelamente, em Jamuraa, Teferi e a feiticeira Jolrael uniram forças para deter o mago Kaervek (que havia aprisionado o diplomata Mangara em âmbar) durante a Guerra da Miragem. Por fim, para construir o motor planar do navio Bons Ventos (Weatherlight), Urza visitou o plano artificial de Serra — moribundo após a partida da arcanja — e o colapsou em uma única pedra de poder, resgatando seus anjos para Dominária.',
    ],
    sceneCards: [
      { cardName: 'Freyalise, Llanowar\'s Fury', caption: 'Freyalise, a salvadora élfica que encerrou a Era Glacial.' },
      { cardName: 'Tolarian Academy', caption: 'A academia onde Urza, Barrin, Teferi e Karn prepararam armas contra Phyrexia.' },
      { cardName: 'Karn, Silver Golem', caption: 'Karn recém-forjado em prata para suportar viagens no tempo.' },
      { cardName: 'Serra\'s Sanctum', caption: 'O santuário celestial do Reino de Serra antes de seu colapso.' },
    ],
    events: [
      { title: 'Fragmentação dos Doze Mundos', detail: 'A explosão do Sylex cria uma barreira mágica que isola Dominária e onze planos vizinhos por séculos.' },
      { title: 'O Feitiço Mundial de Freyalise & Coldsnap', detail: 'A Planeswalker elfa Freyalise realiza o World Spell, derretendo as geleiras e rompendo a barreira planar. Séculos depois, durante o degelo tardio (Coldsnap), os reinos de Kjeldor e Balduvia enfrentam cultistas de Stromgald enquanto o arquimago Jodah e Heidar lidam com as sequelas climáticas.' },
      { title: 'Fundação da Academia Tolariana', detail: 'Urza e o arquimago Barrin fundam a academia em Tolaria para criar armas temporais contra Phyrexia. Lá estuda o jovem prodígio Teferi e nasce o golem de prata Karn, construído com o coração da agente phyrexiana rebelde Xantcha.' },
      { title: 'Desastre Temporal de Tolaria', detail: 'Agentes phyrexianos atacam a ilha; a máquina do tempo explode, congelando Teferi em uma bolha temporal lenta e destruindo a academia original.' },
      { title: 'Guerra da Miragem em Jamuraa (Mirage & Visions)', detail: 'No continente de Jamuraa, o mago corrompido Kaervek aprisiona o diplomata Mangara em âmbar. Teferi, Jolrael e Asmira lideram a resistência para libertar Mangara e derrotar Kaervek.' },
      { title: 'Colapso do Reino de Serra', detail: 'Para alimentar o núcleo do navio voador Bons Ventos (Weatherlight), Urza colapsa o plano artificial da arcanja Serra em uma única pedra de poder, resgatando seus habitantes para Dominária.' },
    ],
    impact: 'Fim da Era Glacial, criação de Karn, colapso do Reino de Serra e início do Projeto Linhagem.',
    keyPlaneswalkers: ['urza', 'karn', 'teferi', 'freyalise', 'serra'],
    iconicCards: ['Freyalise, Llanowar\'s Fury', 'Tolarian Academy', 'Karn, Silver Golem', 'Jokulhaups'],
  },
  {
    id: 'weatherlight_rath_invasion',
    order: 5,
    phase: 'classic',
    title: 'Saga do Bons Ventos, Rath & Invasão Phyrexiana',
    periodLabel: '4204 – 4205 AR',
    epigraph: 'Não lutamos porque esperamos vencer. Lutamos porque este mundo ainda merece existir.',
    epigraphAuthor: 'Epígrafe do app, na voz de Gerrard Capashen (não oficial)',
    summary:
      'Yawgmoth constrói o plano artificial de Rath para sobrepor Dominária e lançar a invasão total. Urza reúne os Nove Titãs e a tripulação do navio Bons Ventos (Weatherlight) para ativar a Arma do Legado.',
    storyChronicle: [
      'Por séculos, Urza conduziu o controverso Projeto Linhagem, cruzando linhagens humanas para gerar o guerreiro perfeito: Gerrard Capashen. Ao lado da capitã Sisay, da artífice Hanna (filha de Barrin), do goblin imortal Squee, do minotauro Tahngarth e de Karn, Gerrard percorreu o plano sombrio de Rath e o mundo comercial de Mercádia reunindo as peças da Arma do Legado contra o Evincar Volrath e Crovax.',
      'Quando Yawgmoth lançou a Invasão Phyrexiana usando o Rathi Overlay — fundindo Rath fisicamente sobre Dominária —, Teferi tomou uma decisão drástica: removeu sua nação inteira de Zhalfir e o continente de Shiv do fluxo temporal para salvá-los, desaparecendo do mundo. Enquanto os Keldons invadiam Jamuraa e a praga phyrexiana matava Hanna, o devastado arquimago Barrin conjurou "Obliterate", vaporizando toda a ilha de Tolaria e a si mesmo.',
      'Urza liderou os Nove Titãs em armaduras gigantes para destruir Phyrexia por dentro, mas sucumbiu brevemente à genialidade de Yawgmoth até ser confrontado por Gerrard. Na batalha final em Urborg, quando Yawgmoth assumiu a forma de uma nuvem mortal sobre o planeta, Gerrard e Karn uniram as pedras de poder dos olhos de Urza ao núcleo do navio Bons Ventos, disparando um feixe de mana branco que desintegrou Yawgmoth. Gerrard morreu na explosão, e Karn herdou a centelha de Urza.',
    ],
    sceneCards: [
      { cardName: 'Weatherlight', caption: 'O navio voador construído por Urza para carregar o Legado.' },
      { cardName: 'Legacy Weapon', caption: 'A união final dos artefatos que destruiu Yawgmoth.' },
      { cardName: 'Vindicate', caption: 'Gerrard e o golpe decisivo contra a invasão em Dominária.' },
      { cardName: 'Phyrexian Arena', caption: 'As arenas de combate e corrupção em Rath e Phyrexia.' },
    ],
    events: [
      { title: 'A Tripulação do Bons Ventos', detail: 'Gerrard Capashen (herdeiro genético do Projeto Linhagem de Urza), Sisay, Hanna, Squee, Crovax e Karn reúnem os artefatos do Legado através de Rath e Mercádia (onde enfrentam os esquemas de Volrath e de Ramos).' },
      { title: 'Invasão Keldon & Sacrifício de Barrin (Profecia)', detail: 'Enquanto Greven e Crovax assumem Rath, os Keldons liderados por Latulla invadem Jamuraa. Após perder sua esposa Rayne e sua filha Hanna (vítima da praga phyrexiana), o arquimago Barrin conjura "Obliterate", destruindo Tolaria e a si mesmo.' },
      { title: 'Sobreposição de Rath (Rathi Overlay)', detail: 'Phyrexia funde Rath diretamente sobre a superfície de Dominária, despejando milhões de horrores mecânicos liderados por Volrath e Crovax.' },
      { title: 'Os Nove Titãs & Traição em Phyrexia', detail: 'Urza lidera oito outros Planeswalkers em armaduras titânicas para atacar o coração de Phyrexia, mas sucumbe brevemente à sedução intelectual de Yawgmoth até ser confrontado por Gerrard.' },
      { title: 'Ativação da Arma do Legado', detail: 'Teferi salva sua terra natal Zhalfir removendo-a do fluxo temporal. Na batalha final, Gerrard e Karn unem a cabeça de Urza (com as pedras de poder) aos artefatos do Bons Ventos, disparando um feixe de mana branco puro que desintegra Yawgmoth. Karn herda a centelha de Urza.' },
    ],
    impact: 'Destruição da Phyrexia original de Yawgmoth, desaparecimento de Zhalfir e ascensão de Karn como Planeswalker.',
    keyPlaneswalkers: ['urza', 'karn', 'teferi', 'gerrard', 'yawgmoth'],
    iconicCards: ['Legacy Weapon', 'Weatherlight', 'Vindicate', 'Phyrexian Arena'],
  },
  {
    id: 'odyssey_onslaught_mirrodin',
    order: 6,
    phase: 'classic',
    title: 'Odisseia, Investida, Mirrodin Original & Kamigawa Antiga',
    periodLabel: '4305 – 4400 AR',
    epigraph: 'Todo mundo perfeito esconde uma rachadura. Em Mirrodin, a rachadura brilhava em óleo negro.',
    epigraphAuthor: 'Epígrafe do app (não oficial)',
    summary:
      'Em Dominária, a esfera Mirari desencadeia guerras que culminam em Karona. Paralelamente, Karn cria o plano metálico de Argentum, sem saber que uma gota de óleo phyrexiano corromperá Memnarch e transformará o mundo em Mirrodin.',
    storyChronicle: [
      'Após a Invasão, Karn criou uma sonda observadora chamada Mirari, que acabou caindo no continente de Otária e amplificando a ambição de todos que a tocavam — levando o bárbaro Kamahl e sua irmã Jeska (corrompida na letal Phage) à guerra contra a Cabala. Quando Phage, a anja Akroma e Zagorka se fundiram acidentalmente, nasceu Karona, a falsa deusa da magia, que quase destruiu Dominária até ser abatida e ter sua essência purificada por Karn.',
      'Buscando um refúgio pacífico, Karn moldou o plano artificial metálico de Argentum e deixou o golem Memnarch como guardião. Porém, uma única gota de óleo phyrexiano no coração de Karn contaminou o núcleo do plano: Memnarch enlouqueceu, rebatizou o mundo como Mirrodin e passou séculos sequestrando seres de outros planos na esperança de criar uma centelha para si. A elfa Glissa Sunseeker e o goblin Slobad frustraram seu plano no núcleo metálico.',
      'Em outra região distante do Multiverso (Kamigawa), séculos antes da era moderna, o ambicioso senhor da guerra Takeshi Konda roubou um fragmento do grande espírito O-Kagachi para garantir imortalidade e poder, desencadeando a sangrenta Guerra dos Kami. Apenas quando sua filha Michiko Konda e o espírito Kyodai se uniram ao anti-herói Toshiro Umezawa a paz retornou ao plano.',
    ],
    sceneCards: [
      { cardName: 'Mirari', caption: 'A sonda de Karn que enlouqueceu Otária.' },
      { cardName: 'Memnarch', caption: 'O guardião corrompido de Argentum que transformou o mundo em Mirrodin.' },
      { cardName: 'Umezawa\'s Jitte', caption: 'A arma lendária de Toshiro Umezawa durante a Guerra dos Kami.' },
      { cardName: 'Aether Vial', caption: 'Tecnologia de éter e metal das profundezas de Mirrodin.' },
    ],
    events: [
      { title: 'O Mirari e Karona', detail: 'Uma sonda criada por Karn (Mirari) cai em Otária, enlouquecendo facções até gerar a falsa deusa Karona, que altera a realidade antes de ser destruída.' },
      { title: 'Criação de Argentum / Mirrodin', detail: 'Karn cria um plano artificial perfeito e deixa o golem Memnarch como guardião. Uma gota de óleo phyrexiano nas botas de Karn enlouquece Memnarch, que sequestra seres de outros planos para tentar roubar uma centelha.' },
      { title: 'A Guerra dos Kami em Kamigawa', detail: 'Séculos antes (em paralelo histórico), o daimyo Takeshi Konda rouba um fragmento do espírito O-Kagachi (Isso que Foi Capturado), provocando uma guerra brutal entre mortais e espíritos até Michiko Konda e Kyodai restaurarem o equilíbrio.' },
    ],
    impact: 'Origem da contaminação phyrexiana em Mirrodin e nascimento da lenda dos Umezawa.',
    keyPlaneswalkers: ['karn', 'teferi', 'kaito'],
    iconicCards: ['Mirari', 'Memnarch', 'Umezawa\'s Jitte', 'Aether Vial'],
  },
  {
    id: 'ravnica_guildpact_lorwyn',
    order: 7,
    phase: 'classic',
    title: 'Ravnica Original & A Grande Aurora de Lorwyn',
    periodLabel: '4450 – 4500 AR',
    epigraph: 'Em Ravnica, a lei é escrita em pedra; em Lorwyn, a memória é apagada a cada aurora.',
    epigraphAuthor: 'Epígrafe do app, na voz de Agrus Kos (não oficial)',
    summary:
      'Em Ravnica, o antigo Pacto das Guildas que manteve a paz por dez mil anos é quebrado. Em Lorwyn, a rainha feérica Oona manipula a Grande Aurora para alternar o plano entre o dia eterno (Lorwyn) e a noite sombria (Shadowmoor).',
    storyChronicle: [
      'No plano-metrópole de Ravnica, dez guildas dividiam o poder sob um feitiço cósmico milenar conhecido como o Pacto das Guildas. Durante o Decamilênio, o veterano inspetor Boros Agrus Kos descobriu uma conspiração orquestrada pelo vampiro Szadek (líder secreto dos Dimir) que culminou na morte dos líderes antigos e na quebra do Pacto mágico, deixando as guildas em conflito aberto.',
      'Com a dissolução do Pacto, facções como os Izzet (liderados pelo dragão Niv-Mizzet), os Golgari e os Gruul disputaram vácuos de poder pelas ruas da Cidade das Guildas, preparando o terreno político instável que décadas depois exigiria a criação de um novo Pacto das Guildas Vivo.',
      'Enquanto isso, no plano idílico de Lorwyn, os povos viviam sob um verão eterno sem saber que, a cada trezentos anos, a rainha feérica Oona disparava a Grande Aurora — um cataclismo mágico que transformava o mundo em Shadowmoor, uma terra sombria de crepúsculo perpétuo, apagando as memórias de todos os habitantes. Quando a elfa Maralen descobriu a farsa e derrotou Oona, o ciclo rígido se quebrou pela primeira vez.',
    ],
    sceneCards: [
      { cardName: 'Szadek, Lord of Secrets', caption: 'O mestre Dimir por trás da queda do Pacto das Guildas original.' },
      { cardName: 'Oona, Queen of the Fae', caption: 'A rainha feérica que manipulava o ciclo entre Lorwyn e Shadowmoor.' },
      { cardName: 'Bitterblossom', caption: 'A beleza sombria das fadas de Lorwyn-Shadowmoor.' },
    ],
    events: [
      { title: 'Quebra do Pacto das Guildas', detail: 'O inspetor Agrus Kos descobre uma conspiração do líder Dimir Szadek, levando à dissolução do Pacto mágico original das dez guildas.' },
      { title: 'Vácuo de Poder na Cidade das Guildas', detail: 'Sem a magia vinculante do Pacto, as dez guildas entram em disputas políticas e territoriais abertas em Ravnica.' },
      { title: 'O Ciclo de Lorwyn-Shadowmoor', detail: 'Oona usa a Grande Aurora para apagar as memórias dos habitantes a cada 300 anos, mantendo o controle absoluto até que Maralen e seus aliados a derrotam.' },
    ],
    impact: 'Ravnica entra em crise política; a queda de Oona enfraquece a barreira entre Lorwyn e Shadowmoor.',
    keyPlaneswalkers: ['jace', 'ral', 'vraska', 'oko'],
    iconicCards: ['Szadek, Lord of Secrets', 'Oona, Queen of the Fae', 'Bitterblossom', 'Cryptic Command'],
  },
  {
    id: 'time_spiral_mending',
    order: 8,
    phase: 'modern',
    title: 'Espiral Temporal & A Emenda (The Mending)',
    periodLabel: '4500 AR',
    epigraph: 'Antes éramos deuses. Hoje sangramos como mortais — e pela primeira vez, entendemos o peso do mundo.',
    epigraphAuthor: 'Epígrafe do app, na voz de Teferi Akosa (não oficial)',
    summary:
      'Fendas temporais abertas por séculos de guerras ameaçam destruir todo o Multiverso. Planeswalkers antigos sacrificam seus poderes para selar as fendas, alterando para sempre a natureza da centelha.',
    storyChronicle: [
      'O peso acumulado de explosões planares — o Sylex de Urza, o Rathi Overlay, o Feitiço Mundial e a Guerra dos Irmãos — rasgou o tecido espaço-temporal de Dominária. Fendas gigantescas começaram a sugar o mana de todo o Multiverso, ameaçando colapsar a própria existência e trazendo realidades alternativas e futuros possíveis para o presente.',
      'Ao retornar com Shiv e perceber o desastre, Teferi sacrificou sua própria centelha para fechar a fenda de Shiv (embora Zhalfir tenha permanecido perdida no vazio temporal). Em seguida, Freyalise doou sua vida para selar Skyshroud; Lorde Windgrace morreu para fechar a fenda de Urborg; e Karn viajou de volta no tempo até Tolaria para selar a fenda original — sentindo o óleo phyrexiano despertar em seu peito e fugindo para o núcleo de Mirrodin.',
      'A crise atingiu seu clímax em Otária, onde Nicol Bolas derrotou Leshrac e tentou manipular a última fenda. Jeska interveio, sacrificando sua vida e centelha para selar a última brecha. Esse evento — A Emenda (The Mending) — curou o Multiverso, mas alterou para sempre as regras da centelha: Planeswalkers deixaram de ser deuses imortais (Oldwalkers) e tornaram-se mortais poderosos (Neowalkers). Furioso por perder sua onipotência, Nicol Bolas iniciou uma trama secular para recuperá-la.',
    ],
    sceneCards: [
      { cardName: 'Time Spiral', caption: 'As fendas temporais rasgando o céu de Dominária.' },
      { cardName: 'Teferi, Mage of Zhalfir', caption: 'Teferi antes de sacrificar sua centelha original para selar Shiv.' },
      { cardName: 'Nicol Bolas, Planeswalker', caption: 'Nicol Bolas após A Emenda, planejando recuperar seu poder divino.' },
    ],
    events: [
      { title: 'Colapso Temporal em Dominária', detail: 'Passado, presente e futuro colidem em Dominária, sugando mana de todo o Multiverso através de fendas em Tolaria, Shiv, Madara e Urborg.' },
      { title: 'Sacrifícios dos Oldwalkers', detail: 'Teferi perde sua centelha fechando a fenda de Shiv; Freyalise e Lorde Windgrace morrem selando suas terras; Karn viaja ao passado para fechar a fenda de Tolaria, sentindo o óleo phyrexiano despertar nele e fugindo para Mirrodin.' },
      { title: 'A Emenda por Jeska', detail: 'Jeska sacrifica sua vida e centelha para selar a última fenda em Otária, curando o Multiverso e reduzindo todas as centelhas existentes.' },
      { title: 'Nascimento dos Neowalkers', detail: 'Planeswalkers deixam de ser deuses imortais que moldam mundos à vontade e passam a ser magos mortais poderosos — enfurecendo Nicol Bolas.' },
    ],
    impact: 'Redefinição cósmica do Multiverso; Nicol Bolas inicia seu plano secular para recuperar a divindade.',
    keyPlaneswalkers: ['teferi', 'karn', 'nicol_bolas', 'liliana', 'sorin', 'nahiri', 'freyalise', 'windgrace', 'jeska', 'venser', 'jaya'],
    iconicCards: ['Teferi, Mage of Zhalfir', 'Time Spiral', 'Karn Liberated', 'Nicol Bolas, Planeswalker'],
  },
  {
    id: 'alara_eldrazi_awakening',
    order: 9,
    phase: 'modern',
    title: 'Confluência de Alara & Despertar dos Eldrazi em Zendikar',
    periodLabel: '4555 – 4557 AR',
    epigraph: 'Eles não são demônios nem deuses. São a fome pura entre os mundos.',
    epigraphAuthor: 'Epígrafe do app, na voz de Ugin (não oficial)',
    summary:
      'Nicol Bolas força a fusão dos cinco estilhaços de Alara para absorver seu mana, sendo impedido por Ajani. Pouco depois, Bolas manipula Chandra, Jace e Sarkhan para libertar os titãs Eldrazi em Zendikar.',
    storyChronicle: [
      'No plano fragmentado de Alara — dividido em cinco estilhaços (Bant, Esper, Grixis, Jund e Naya) —, Nicol Bolas enviou agentes como Tezzeret e Sarkhan Vol para acelerar a Confluência, o momento em que os mundos se chocariam em uma tempestade de mana puro (o Redemoinho). Quando Bolas tentou devorar toda aquela energia para restaurar sua divindade pré-Emenda, o leonino Ajani Goldmane invocou um reflexo da própria alma do dragão no Redemoinho, expulsando-o de Alara.',
      'Derrotado ali, Bolas ativou seu próximo plano: libertar os Eldrazi, titãs devoradores de mundos das Eternidades Cegas que haviam sido aprisionados em Zendikar há seis milênios por Ugin, Sorin Markov e a litomante kor Nahiri através de uma rede de edros.',
      'Atraídos por pistas manipuladas por Bolas, Chandra Nalaar, Jace Beleren e Sarkhan Vol se enfrentaram dentro da câmara do Olho de Ugin. O uso simultâneo de magia de três Planeswalkers quebrou o selo antigo. Tempos depois, a elfa Nissa Revane destruiu o último grande edro acreditando que os titãs partiriam de seu mundo — mas Ulamog, Kozilek e Emrakul permaneceram para devorar Zendikar.',
    ],
    sceneCards: [
      { cardName: 'Conflux', caption: 'A colisão dos cinco estilhaços de Alara.' },
      { cardName: 'Ajani Vengeant', caption: 'Ajani enfrentando Nicol Bolas na Confluência.' },
      { cardName: 'Ulamog, the Infinite Gyre', caption: 'Um dos três titãs Eldrazi despertando em Zendikar.' },
      { cardName: 'Eye of Ugin', caption: 'A câmara antiga onde o selo dos Eldrazi foi quebrado.' },
    ],
    events: [
      { title: 'A Confluência de Alara', detail: 'Bant, Esper, Grixis, Jund e Naya colidem. Ajani invoca o reflexo da própria alma de Bolas no Redemoinho para expulsá-lo antes que ele absorva todo o poder.' },
      { title: 'O Olho de Ugin', detail: 'Há milênios, Ugin, Sorin e Nahiri aprisionaram Ulamog, Kozilek e Emrakul em Zendikar. Bolas atrai Chandra, Jace e Sarkhan até o Olho de Ugin; a batalha entre eles quebra a tranca mágica.' },
      { title: 'Ascensão dos Titãs Eldrazi', detail: 'Ulamog, Kozilek e Emrakul despertam e começam a devorar a energia vital de Zendikar; Nissa quebra o último edro principal esperando que os titãs partissem, mas eles permanecem para consumir o plano.' },
    ],
    impact: 'Os Eldrazi estão livres; Nissa carrega a culpa pela destruição de sua terra natal.',
    keyPlaneswalkers: ['ajani', 'nicol_bolas', 'jace', 'chandra', 'nissa', 'sarkhan', 'ugin', 'nahiri', 'sorin', 'kiora', 'ob_nixilis'],
    iconicCards: ['Ulamog, the Infinite Gyre', 'Emrakul, the Aeons Torn', 'Ajani Vengeant', 'Conflux'],
  },
  {
    id: 'new_phyrexia_birth',
    order: 10,
    phase: 'modern',
    title: 'Cicatrizes de Mirrodin & Ascensão de Nova Phyrexia',
    periodLabel: '4558 AR',
    epigraph: 'O metal de Mirrodin não resistiu ao próprio sangue; o que era refúgio tornou-se catedral do horror.',
    epigraphAuthor: 'Epígrafe do app, na voz de Koth (não oficial)',
    summary:
      'O óleo phyrexiano toma conta do núcleo de Mirrodin, dando origem aos cinco Pretores liderados por Elesh Norn. Venser sacrifica sua centelha para curar Karn, mas o plano cai e torna-se Nova Phyrexia.',
    storyChronicle: [
      'A gota de óleo deixada por Karn no coração metálico de Mirrodin floresceu em silêncio por décadas, transformando a ecosfera do plano e gerando cinco facções phyrexianas — uma para cada cor de mana — comandadas pelos Pretores Elesh Norn, Jin-Gitaxias, Sheoldred, Vorinclex e Urabrask.',
      'Vendo seu povo ser massacrado e completado, o geomante mirraniano Koth of the Hammer recrutou a paladina Elspeth Tirel e o artífice Venser para resgatar Karn, que estava preso no núcleo e enlouquecido pelo óleo. Para salvar o golem de prata, Venser usou sua magia de teleporte para transferir seu próprio coração imune e sua centelha para dentro de Karn, morrendo no processo.',
      'Purificado, Karn escapou para proteger outros planos, mas Mirrodin sucumbiu: Elesh Norn unificou as facções (com exceção da forja rebelde de Urabrask) e proclamou o nascimento de Nova Phyrexia, enquanto Tezzeret observava tudo a mando de Nicol Bolas.',
    ],
    sceneCards: [
      { cardName: 'Elesh Norn, Grand Cenobite', caption: 'Elesh Norn ascendendo como líder suprema de Nova Phyrexia.' },
      { cardName: 'Karn Liberated', caption: 'Karn purificado após o sacrifício de Venser.' },
      { cardName: 'Blightsteel Colossus', caption: 'A força imparável da infecção phyrexiana sobre Mirrodin.' },
    ],
    events: [
      { title: 'Corrupção de Mirrodin', detail: 'Os Pretores Elesh Norn, Jin-Gitaxias, Sheoldred, Vorinclex e Urabrask emergem das cinco cores de mana e iniciam a guerra de completação contra os mirranianos.' },
      { title: 'Resgate de Karn e Sacrifício de Venser', detail: 'Elspeth, Koth e Venser invadem o núcleo. Venser usa sua magia de teleporte para transferir sua própria centelha e coração imune para dentro de Karn, purificando-o ao custo de sua vida.' },
      { title: 'Queda para Nova Phyrexia', detail: 'Elesh Norn triunfa e proclama a criação de Nova Phyrexia; Koth permanece liderando a resistência oculta.' },
    ],
    impact: 'Nascimento da maior ameaça biológica-mecânica do Multiverso moderno.',
    keyPlaneswalkers: ['karn', 'elspeth', 'tezzeret', 'koth', 'venser'],
    iconicCards: ['Elesh Norn, Grand Cenobite', 'Karn Liberated', 'Blightsteel Colossus', 'Phyrexian Obliterator'],
  },
  {
    id: 'innistrad_ravnica_theros',
    order: 11,
    phase: 'modern',
    title: 'Innistrad, Labirinto Implícito de Ravnica & Theros',
    periodLabel: '4558 – 4559 AR',
    epigraph: 'Deuses nascem da fé e anjos caem em desespero, mas é o peso da escolha que define os mortais.',
    epigraphAuthor: 'Epígrafe do app, na voz de Elspeth Tirel (não oficial)',
    summary:
      'Liliana conquista o Véu Metálico em Innistrad e amaldiçoa Garruk; Jace torna-se o Pacto das Guildas Vivo em Ravnica; Elspeth derrota Xenagos em Theros, mas é traída e morta por Heliod.',
    storyChronicle: [
      'Em Innistrad, o vampiro Sorin Markov havia criado há séculos o arcanjo Avacyn e a prisão de prata Helvault para evitar que os monstros exterminassem a humanidade. Quando Avacyn desapareceu dentro do Helvault junto com o demônio Griselbrand, Liliana Vess — buscando matar os quatro demônios de seu pacto — forçou a guerreira Thalia a quebrar o Helvault. Avacyn e Griselbrand foram soltos (e Liliana matou Griselbrand com o Véu Metálico, além de amaldiçoar o caçador Garruk Wildspeaker), mas também libertou a antiga litomante Nahiri, presa lá por Sorin havia mil anos.',
      'Em Ravnica, as dez guildas correram pelo Labirinto Implícito deixado por Azor para evitar a destruição da cidade. Jace Beleren decifrou o enigma unindo as mentes dos campeões das guildas e tornou-se o Pacto das Guildas Vivo.',
      'Em Theros, o sátiro Planeswalker Xenagos realizou uma grande folia para ascender como deus, abalando a fé no panteão de Nyx. O deus do sol Heliod nomeou Elspeth Tirel sua campeã com a espada Godsend para matar Xenagos. Após Elspeth triunfar, Heliod — temendo que o poder dela eclipsasse o seu — a apunhalou pelas costas, enviando sua alma para o Submundo.',
    ],
    sceneCards: [
      { cardName: 'Liliana of the Veil', caption: 'Liliana empunhando o Véu Metálico em Innistrad.' },
      { cardName: 'Avacyn, Angel of Hope', caption: 'Avacyn liberta do Helvault para proteger a humanidade.' },
      { cardName: 'Jace, Architect of Thought', caption: 'Jace assumindo o papel de Pacto das Guildas Vivo em Ravnica.' },
      { cardName: 'Elspeth, Sun\'s Champion', caption: 'Elspeth antes da traição fatal de Heliod em Theros.' },
    ],
    events: [
      { title: 'O Véu Metálico e o Helvault', detail: 'Liliana força Thalia a quebrar o Helvault de prata para matar o demônio Griselbrand, libertando também o arcanjo Avacyn e Nahiri.' },
      { title: 'O Labirinto Implícito', detail: 'Jace Beleren resolve o enigma deixado por Azor e assume o papel de Pacto das Guildas Vivo de Ravnica.' },
      { title: 'Tragédia em Theros', detail: 'Xenagos ascende à divindade através de rituais de folia; Elspeth o derrota em Nyx com a espada Godsend, mas Heliod a apunhala pelas costas por inveja, enviando-a ao Submundo.' },
    ],
    impact: 'Jace ganha autoridade sobre Ravnica; Elspeth morre e Ajani veste sua capa em luto.',
    keyPlaneswalkers: ['liliana', 'sorin', 'nahiri', 'jace', 'elspeth', 'ajani', 'garruk', 'ral', 'vraska', 'kiora', 'domri'],
    iconicCards: ['Liliana of the Veil', 'Avacyn, Angel of Hope', 'Jace, Architect of Thought', 'Elspeth, Sun\'s Champion'],
  },
  {
    id: 'tarkir_gatewatch',
    order: 12,
    phase: 'gatewatch',
    title: 'Khans de Tarkir & A Formação da Sentinela (Gatewatch)',
    periodLabel: '4560 AR',
    epigraph: 'Se jamais desistirmos de lutar juntos, nenhum mundo precisará cair sozinho.',
    epigraphAuthor: 'Epígrafe do app, na voz de Gideon Jura (não oficial)',
    summary:
      'Sarkhan Vol altera o passado de Tarkir para salvar Ugin da morte causada por Bolas. Em Zendikar, Gideon, Jace, Chandra e Nissa derrotam Ulamog e Kozilek e fundam a Sentinela.',
    storyChronicle: [
      'Guiado pelos sussurros de Ugin — que havia sido morto por Nicol Bolas em Tarkir mais de mil anos antes —, o xamã Sarkhan Vol contou com a ajuda da monge Narset para encontrar o Nexus de Ugin e viajar no tempo até o passado de Tarkir. No instante em que Bolas derrubava Ugin, Sarkhan usou um fragmento de edro para envolver Ugin em um casulo regenerativo. Ao retornar ao presente, Tarkir havia mudado: os dragões nunca haviam sido extintos, os Senhores Dragões governavam o plano e Ugin estava vivo.',
      'Enquanto isso, Zendikar estava à beira do colapso sob os ataques de Ulamog e Kozilek (Emrakul havia partido do plano). Gideon Jura reuniu os sobreviventes em Portal Marinho e convocou Jace, Chandra e Nissa.',
      'Após Ulamog e Kozilek emergirem juntos, os quatro Planeswalkers pronunciaram o Juramento da Sentinela (Gatewatch), comprometendo-se a proteger o Multiverso em equipe. Jace e Nissa alinharam a rede de edros e as linhas de força do planeta para ancorar fisicamente os dois titãs no plano, permitindo que Chandra canalizasse todo o mana de Zendikar em uma explosão solar que incinerou Ulamog e Kozilek.',
    ],
    sceneCards: [
      { cardName: 'Ugin, the Spirit Dragon', caption: 'Ugin despertando na nova linha temporal de Tarkir.' },
      { cardName: 'Sarkhan Unbroken', caption: 'Sarkhan Vol após reescrever a história dos dragões.' },
      { cardName: 'Oath of Gideon', caption: 'A fundação oficial da Sentinela em Portal Marinho.' },
    ],
    events: [
      { title: 'Viagem Temporal em Tarkir', detail: 'Com ajuda de Narset, Sarkhan usa o Nexus de Ugin para voltar 1.280 anos e encerrar o dragão espírito em um casulo de edros após sua derrota para Nicol Bolas, salvando sua vida.' },
      { title: 'O Juramento da Sentinela', detail: 'Em Portal Marinho (Sea Gate), Gideon, Jace, Chandra e Nissa juram proteger o Multiverso unidos.' },
      { title: 'Queda de Ulamog e Kozilek', detail: 'Jace e Nissa redirecionam as linhas de mana de Zendikar para prender os dois titãs no plano físico, permitindo que Chandra os incinere com chamas canalizadas pelo mundo inteiro.' },
    ],
    impact: 'Ressurreição de Ugin e criação da principal equipe de heróis do Multiverso.',
    keyPlaneswalkers: ['sarkhan', 'narset', 'ugin', 'jace', 'gideon', 'chandra', 'nissa'],
    iconicCards: ['Ugin, the Spirit Dragon', 'Sarkhan Unbroken', 'Narset Transcendent', 'Oath of Gideon'],
  },
  {
    id: 'shadows_kaladesh_amonkhet',
    order: 13,
    phase: 'gatewatch',
    title: 'Sombras em Innistrad, Kaladesh & Amonkhet',
    periodLabel: '4560 AR',
    epigraph: 'Vocês achavam que eram heróis. Eu apenas deixei que acreditassem nisso até a hora exata.',
    epigraphAuthor: 'Epígrafe do app, na voz de Nicol Bolas (não oficial)',
    summary:
      'Nahiri atrai Emrakul para Innistrad para se vingar de Sorin; em Kaladesh, a Sentinela descobre a Ponte Planar; em Amonkhet, Nicol Bolas derrota a Sentinela facilmente e revela seu exército de Eternos.',
    storyChronicle: [
      'Furiosa com Sorin por tê-la aprisionado no Helvault e ignorado o despertar dos Eldrazi em Zendikar, Nahiri viajou para Innistrad e ergueu criptólitos de pedra para distorcer o mana do plano e atrair a titã restante, Emrakul. A presença de Emrakul enlouqueceu anjos e humanos — obrigando Sorin a desfazer sua própria criação, Avacyn — antes de Nahiri prender Sorin em pedra na Mansão Markov. Com ajuda de Liliana e da estudiosa Tamiyo, a Sentinela confrontou Emrakul, que revelou não ser o momento de consumir Innistrad e manipulou Tamiyo para selar a si mesma dentro da lua de prata.',
      'Em seguida, Chandra e Nissa lideraram os renegados de Kaladesh (incluindo Pia Nalaar e a inventora Saheeli Rai) contra o autoritário Consulado de Baral e Tezzeret, descobrindo que Tezzeret havia confiscado a Ponte Planar — um portal capaz de transportar matéria inorgânica entre planos — para Nicol Bolas.',
      'Seguindo o rastro de Tezzeret até o plano desértico de Amonkhet, a Sentinela descobriu que Bolas havia reescrito a religião local há décadas para forjar guerreiros de elite revestidos de lazotep (os Eternos). Quando a Hora da Devastação chegou, Bolas destruiu os deuses locais, humilhou Gideon, Chandra, Nissa e Liliana em combate direto e estilhaçou a mente de Jace, que planejou às cegas e caiu sem memória em Ixalan.',
    ],
    sceneCards: [
      { cardName: 'Emrakul, the Promised End', caption: 'Emrakul distorcendo a mente e a matéria de Innistrad.' },
      { cardName: 'Chandra, Torch of Defiance', caption: 'Chandra liderando a revolução contra o Consulado em Kaladesh.' },
      { cardName: 'Planar Bridge', caption: 'O portal criado por Rashmi e roubado por Tezzeret.' },
      { cardName: 'Nicol Bolas, the Deceiver', caption: 'Nicol Bolas esmagando a Sentinela em Amonkhet.' },
    ],
    events: [
      { title: 'Emrakul na Lua de Prata', detail: 'Nahiri ergue criptólitos em Innistrad, atraindo Emrakul e enlouquecendo Avacyn (obrigando Sorin a destruí-la). Emrakul, percebendo que o plano ainda não está "pronto", manipula Tamiyo para selar a si mesma na lua de Innistrad.' },
      { title: 'Revolução de Kaladesh', detail: 'Chandra, Nissa e Ajani ajudam os renegados contra Baral e Tezzeret, descobrindo o protótipo da Ponte Planar criada por Rashmi.' },
      { title: 'A Hora da Devastação em Amonkhet', detail: 'Bolas ativa a Hora da Devastação, mata os deuses de Amonkhet, transforma os guerreiros em Eternos revestidos de lazotep e destrói a mente de Jace, forçando a Sentinela a fugir derrotada.' },
    ],
    impact: 'Emrakul aprisionada por vontade própria; Bolas possui a Ponte Planar e os Eternos.',
    keyPlaneswalkers: ['nahiri', 'sorin', 'tamiyo', 'chandra', 'ajani', 'tezzeret', 'nicol_bolas', 'jace', 'vraska', 'samut', 'saheeli'],
    iconicCards: ['Emrakul, the Promised End', 'Chandra, Torch of Defiance', 'Planar Bridge', 'Nicol Bolas, the Deceiver'],
  },
  {
    id: 'ixalan_dominaria_war_of_the_spark',
    order: 14,
    phase: 'gatewatch',
    title: 'Ixalan, Dominária & A Guerra da Centelha (War of the Spark)',
    periodLabel: '4560 – 4561 AR',
    epigraph: 'Não sou a heroína que vocês queriam. Mas hoje, por ele, eu pago minha dívida.',
    epigraphAuthor: 'Epígrafe do app, na voz de Liliana Vess (não oficial)',
    summary:
      'Jace recupera a memória em Ixalan ao lado de Vraska. Em Ravnica, Nicol Bolas atrai dezenas de Planeswalkers para colher suas centelhas com o Feitiço dos Anciões, mas é derrotado pelo sacrifício de Gideon e pela traição de Liliana.',
    storyChronicle: [
      'Sem memórias em Ixalan, Jace fez amizade com a pirata górgona Vraska, descobrindo nela lealdade e empatia genuínas enquanto buscavam a cidade dourada de Orazca ao lado de Huatli. Ao recuperar suas lembranças, Jace e Vraska descobriram o Sol Imortal (um artefato de Azor que impede Planeswalkers de deixar o plano), mas Tezzeret o transportou pela Ponte Planar para Bolas. Enquanto isso, em Dominária (2018), Jhoira reconstruiu o navio Bons Ventos, Gideon empunhou a Espada Negra (Blackblade), Karn desenterrou o Sylex e Liliana matou seu último demônio, Belzenlok — apenas para descobrir que seu contrato fora transferido para Nicol Bolas.',
      'No clímax da Guerra da Centelha, Ral Zarek foi enganado para ativar o Farol Interplanar em Ravnica, atraindo dezenas de Planeswalkers. Bolas fechou o plano com o Sol Imortal e enviou a Horda Medonha de Eternos liderada à força por Liliana para colher centelhas usando o Feitiço dos Anciões.',
      'Quando a derrota parecia inevitável, Liliana decidiu enfrentar a morte e voltou os Eternos contra Bolas. Ao ver o contrato demoníaco começar a desintegrar Liliana, Gideon Jura montou em seu pégaso, entregou sua invulnerabilidade para absorver a maldição mortal e morreu em seu lugar para salvá-la. Aproveitando a brecha, a deusa-crocodilo Bontu e os Eternos drenaram a centelha de Bolas; Ugin então removeu o nome e os poderes do irmão gêmeo, aprisionando-o consigo para sempre no Reino da Meditação.',
    ],
    sceneCards: [
      { cardName: 'Nicol Bolas, Dragon-God', caption: 'Bolas no auge do Feitiço dos Anciões em Ravnica.' },
      { cardName: 'Gideon Blackblade', caption: 'Gideon empunhando a Blackblade antes de seu sacrifício final.' },
      { cardName: 'Liliana, Dreadhorde General', caption: 'Liliana voltando a Horda Medonha contra Nicol Bolas.' },
      { cardName: 'Finale of Devastation', caption: 'A batalha desesperada dos defensores de Ravnica.' },
    ],
    events: [
      { title: 'O Sol Imortal em Ixalan', detail: 'Sem memória, Jace forma aliança e se apaixona por Vraska. Ao recuperar suas lembranças, descobre o Sol Imortal (artefato capaz de prender Planeswalkers), mas Tezzeret o rouba para Bolas.' },
      { title: 'Retorno a Dominária (2018)', detail: 'Jhoira restaura o navio Bons Ventos; Gideon empunha a Espada Negra (Blackblade), Karn desenterra o Sylex e Liliana mata seu último demônio, Belzenlok — apenas para descobrir que seu contrato foi transferido para Nicol Bolas.' },
      { title: 'Cerco a Ravnica & Farol Interplanar', detail: 'Ral Zarek ativa o Farol Interplanar sem saber da armadilha. Bolas usa o Sol Imortal para prender dezenas de Planeswalkers em Ravnica enquanto os Eternos colhem suas centelhas.' },
      { title: 'Sacrifício de Gideon & Queda de Bolas', detail: 'Liliana desobedece Bolas e volta os Eternos contra ele; Gideon absorve a maldição letal do contrato demoníaco de Liliana, morrendo em seu lugar. Bontu e os Eternos drenam a centelha de Bolas, e Ugin o sela sem nome nem poder no Reino da Meditação.' },
    ],
    impact: 'Morte heroica de Gideon Jura, derrota e prisão de Nicol Bolas, e liberdade de Liliana.',
    keyPlaneswalkers: ['nicol_bolas', 'gideon', 'liliana', 'jace', 'vraska', 'ugin', 'teferi', 'kaya', 'ral', 'vivien', 'huatli', 'angrath', 'dack', 'domri', 'kasmina'],
    iconicCards: ['Nicol Bolas, Dragon-God', 'Gideon Blackblade', 'Liliana, Dreadhorde General', 'Teferi, Time Raveler'],
  },
  {
    id: 'war_of_the_spark_forsaken',
    order: 15,
    phase: 'gatewatch',
    title: 'Forsaken — O Epílogo da Guerra da Centelha',
    periodLabel: '4561 AR',
    epigraph: 'Vencemos a guerra, mas cada um de nós voltou para casa carregando um fantasma diferente.',
    epigraphAuthor: 'Epígrafe do app, na voz de Chandra Nalaar (não oficial)',
    summary:
      'Após a prisão de Nicol Bolas, Niv-Mizzet assume como o novo Pacto das Guildas Vivo de Ravnica e ordena a caça aos conspiradores. Kaya recebe a missão de capturar Liliana, Vraska persegue Dovin Baan, e a Sentinela se fragmenta pelo luto de Gideon.',
    storyChronicle: [
      'Com a queda de Nicol Bolas, Ravnica ficou em ruínas e o dragão Izzet Niv-Mizzet — ressuscitado durante a guerra com ajuda de Ral Zarek — tornou-se o novo Pacto das Guildas Vivo. Para restaurar a justiça, as guildas ordenaram a captura dos Planeswalkers que haviam servido a Bolas.',
      'Kaya Cassir foi encarregada de caçar Liliana Vess, mas ao encontrá-la em Dominária e testemunhar seu remorso genuíno pelo sacrifício de Gideon, Kaya decidiu poupá-la e simular sua morte entregando apenas a armadura do Véu. Enquanto isso, Vraska localizou e eliminou Dovin Baan, e Ral Zarek seguiu as pistas da fuga de Tezzeret.',
      'O luto por Gideon e as cicatrizes da guerra fragmentaram a Sentinela original: Jace e Chandra seguiram caminhos separados e Liliana partiu para um exílio solitário antes de assumir o cargo de professora em Strixhaven.',
    ],
    sceneCards: [
      { cardName: 'Niv-Mizzet Reborn', caption: 'Niv-Mizzet ressuscitado como o novo Pacto das Guildas Vivo.' },
      { cardName: 'Kaya\'s Ghostform', caption: 'Kaya rastreando os fugitivos da Guerra da Centelha.' },
      { cardName: 'Dovin, Hand of Control', caption: 'Dovin Baan antes de sua queda após a guerra.' },
    ],
    events: [
      { title: 'Niv-Mizzet, Pacto das Guildas Vivo', detail: 'Ressuscitado com ajuda de Ral Zarek e das guildas, Niv-Mizzet torna-se o novo Pacto das Guildas Vivo e envia agentes atrás dos aliados de Bolas.' },
      { title: 'A Fuga de Liliana & Caçada a Dovin Baan', detail: 'Kaya persegue Liliana (que foge para Dominária assombrada pelo sacrifício de Gideon, sendo eventualmente poupada), enquanto Vraska elimina Dovin Baan.' },
      { title: 'Fragmentação da Sentinela', detail: 'Devastados pela morte de Gideon e pelo desgaste da guerra, Jace, Chandra e os demais membros da Sentinela seguem caminhos separados pelo Multiverso.' },
    ],
    impact: 'Dissolução prática da Sentinela original e exílio voluntário de Liliana antes de Strixhaven.',
    keyPlaneswalkers: ['liliana', 'kaya', 'vraska', 'dovin', 'ral', 'jace', 'chandra', 'niv_mizzet'],
    iconicCards: ['Niv-Mizzet Reborn', 'Dovin, Hand of Control', 'Kaya\'s Ghostform', 'Planewide Celebration'],
  },
  {
    id: 'eldraine_theros_kaldheim_strixhaven',
    order: 16,
    phase: 'phyrexia',
    title: 'Eldraine, Theros Além da Morte, Ikoria, Kaldheim & Strixhaven',
    periodLabel: '4561 – 4562 AR',
    epigraph: 'O primeiro aviso não veio com exércitos, mas com uma gota de óleo em um mundo que não deveria ser tocado.',
    epigraphAuthor: 'Epígrafe do app, na voz de Kaya Cassir (não oficial)',
    summary:
      'Oko agita Eldraine enquanto Garruk é curado; Elspeth escapa do Submundo de Theros; Vorinclex aparece em Kaldheim revelando que Phyrexia está invadindo outros planos; Liliana leciona em Strixhaven como Professora Ônix.',
    storyChronicle: [
      'No plano de contos de fadas Eldraine, o metamorfo Oko transformou o Alto Rei Kenrith em um alce e escravizou Garruk Wildspeaker. Os gêmeos Will e Rowan Kenrith derrotaram Oko, e Garruk foi mergulhado no Caldeirão da Eternidade — finalmente curado da maldição do Véu Metálico de Liliana.',
      'Em Theros, com auxílio indireto de Ashiok manipulando seus pesadelos, Elspeth Tirel forjou a Lança Sombria (Shadowspear), escapou do Submundo e derrotou Heliod diante de seus seguidores. Em Ikoria, o militar Lukka corrompeu monstros através do Ozolith até ser confrontado por Vivien Reid.',
      'Os primeiros sinais de uma nova crise surgiram em Zendikar Ressurgida (onde Nahiri e Nissa se chocaram pelo Núcleo Litomântico) e em Kaldheim: lá, Kaya enfrentou o pretor Vorinclex — provando que Nova Phyrexia havia conseguido atravessar planos para roubar a seiva da Árvore-Mundo. Enquanto isso, em Strixhaven (Arcavios), Liliana adotou o disfarce de Professora Ônix, protegendo os estudantes contra os cultistas Oriq e o antigo dragãoExtus Narr.',
    ],
    sceneCards: [
      { cardName: 'Oko, Thief of Crowns', caption: 'Oko causando caos nas cortes de Eldraine.' },
      { cardName: 'Elspeth Conquers Death', caption: 'Elspeth derrotando Heliod após escapar do Submundo.' },
      { cardName: 'Vorinclex, Monstrous Raider', caption: 'Vorinclex infiltrado em Kaldheim atrás da seiva da Árvore-Mundo.' },
      { cardName: 'Professor Onyx', caption: 'Liliana lecionando e buscando redenção em Strixhaven.' },
    ],
    events: [
      { title: 'Cura de Garruk em Eldraine', detail: 'Oko transforma o Rei Kenrith em alce; Will e Rowan derrotam Oko, e Garruk é mergulhado no Caldeirão da Eternidade, livrando-se da maldição do Véu.' },
      { title: 'Fuga de Elspeth em Theros', detail: 'Com auxílio de Ashiok em seus pesadelos, Elspeth forja a Lança Sombria, escapa do Submundo e derrota Heliod.' },
      { title: 'Ikoria & Zendikar Ressurgida (2020)', detail: 'Em Ikoria, Lukka corrompe monstros com o Ozolith até ser confrontado por Vivien. Em Zendikar, Nahiri e Nissa entram em conflito pelo Núcleo Litomântico, enquanto Jace tenta manter a paz.' },
      { title: 'Infiltração Phyrexiana em Kaldheim', detail: 'Kaya enfrenta Vorinclex, que rouba a seiva da Árvore-Mundo para Nova Phyrexia — primeiro alerta da invasão multiversal.' },
      { title: 'Professora Ônix em Strixhaven', detail: 'Liliana assume a identidade de Professora Ônix em Arcavios, enfrentando o grupo Oriq e aceitando sua nova vida.' },
    ],
    impact: 'Retorno de Elspeth e descoberta de que Phyrexia encontrou meios de atravessar planos.',
    keyPlaneswalkers: ['oko', 'garruk', 'elspeth', 'kaya', 'liliana', 'vivien', 'ashiok', 'tyvar', 'quintorius', 'will_kenrith', 'rowan_kenrith', 'tibalt', 'lukka', 'niko', 'calix', 'kasmina'],
    iconicCards: ['Oko, Thief of Crowns', 'Elspeth Conquers Death', 'Vorinclex, Monstrous Raider', 'Professor Onyx'],
  },
  {
    id: 'innistrad_midnight_crimson',
    order: 17,
    phase: 'phyrexia',
    title: 'Innistrad: Caçada da Meia-Noite & Voto Carmesim',
    periodLabel: '4561 – 4562 AR',
    epigraph: 'A noite em Innistrad sempre teve dentes. Desta vez, ameaçava nunca mais soltar o sol.',
    epigraphAuthor: 'Epígrafe do app, na voz de Arlinn Kord (não oficial)',
    summary:
      'Com a lua de prata desequilibrada, a noite ameaça engolir Innistrad para sempre. Arlinn Kord, Teferi, Wrenn, Chandra e Kaya buscam a Chave de Prata Lunar para restaurar o ciclo dia-noite, mesmo enquanto Olivia Voldaren tenta usurpar o poder vampírico.',
    storyChronicle: [
      'A presença de Emrakul na lua de prata desregulou as estações de Innistrad, fazendo a noite crescer até ameaçar congelar o plano em trevas eternas. A lobisomem Planeswalker Arlinn Kord reuniu Teferi, Chandra, Kaya e a dríade Wrenn (unida ao elemental Seven) para ativar o antigo observatório Celestus usando a Chave de Prata Lunar.',
      'Durante o Festival da Colheita em Kessig, cultistas e lobisomens liderados por Tovolar atacaram os defensores para impedir a volta do dia. Mesmo em meio ao cerco, o grupo conseguiu recuperar o controle do Celestus, mas a vampira Olivia Voldaren aproveitou o caos para roubar a Chave de Prata Lunar antes da conclusão do ritual.',
      'Olivia sequestrou Edgar Markov, planejando um casamento forçado para dominar todas as linhagens vampíricas de Innistrad. Sorin Markov uniu forças com Arlinn, Kaya, Chandra e o espírito de Sigarda para invadir a Mansão Voldaren, recuperar a Chave de Prata Lunar e completar o ritual no Celestus, devolvendo o ciclo solar ao plano.',
    ],
    sceneCards: [
      { cardName: 'Wrenn and Seven', caption: 'Wrenn e Seven defendendo o ritual da Colheita em Innistrad.' },
      { cardName: 'The Celestus', caption: 'O observatório solar capaz de restaurar o ciclo dia-noite.' },
      { cardName: 'Edgar, Charmed Groom', caption: 'O casamento vampírico orquestrado por Olivia Voldaren.' },
    ],
    events: [
      { title: 'O Ritual da Colheita (Caçada da Meia-Noite)', detail: 'Arlinn Kord reúne Teferi, Chandra, Kaya e Wrenn & Seven para ativar o Celestus com a Chave de Prata Lunar, mas Olivia Voldaren rouba o artefato antes da conclusão.' },
      { title: 'Ascensão de Tovolar e os Lobisomens', detail: 'Sob a noite prolongada, a matilha Dire-Strain de Tovolar quase sobrepuja os humanos e anjos de Innistrad durante o cerco ao Festival da Colheita.' },
      { title: 'O Casamento de Voto Carmesim', detail: 'Olivia Voldaren sequestra Edgar Markov para forçar um casamento que lhe daria controle sobre todos os vampiros de Innistrad. Sorin, Kaya, Chandra e Arlinn invadem a Mansão Voldaren, recuperam a Chave e restauram o equilíbrio solar.' },
    ],
    impact: 'Ciclo dia-noite de Innistrad restaurado e estreia da parceria entre Wrenn e Teferi.',
    keyPlaneswalkers: ['teferi', 'chandra', 'kaya', 'wrenn', 'sorin', 'arlinn'],
    iconicCards: ['Wrenn and Seven', 'The Celestus', 'Edgar, Charmed Groom', 'Sorin the Mirthless'],
  },
  {
    id: 'kamigawa_capenna_dominaria_united',
    order: 18,
    phase: 'phyrexia',
    title: 'Kamigawa, Nova Capenna, Dominária Unida & Guerra dos Irmãos (Âncora)',
    periodLabel: '4562 AR',
    epigraph: 'Para salvar o futuro, tive que olhar nos olhos da tragédia que criou tudo o que somos.',
    epigraphAuthor: 'Epígrafe do app, na voz de Teferi Akosa (não oficial)',
    summary:
      'Jin-Gitaxias completa Tamiyo em Kamigawa; Elspeth descobre o Halo em Nova Capenna; Ajani trai Dominária; e Teferi viaja ao passado na Âncora Temporal para aprender a ativar o Sylex contra Nova Phyrexia.',
    storyChronicle: [
      'Em Kamigawa: Dinastia Neon, o jovem ninja Kaito Shizuki e sua amiga de infância, a Imperatriz Errante (cuja centelha instável a fazia saltar aleatoriamente entre planos), enfrentaram Jin-Gitaxias e Tezzeret para estabilizar o Chip da Realidade. Apesar da vitória parcial, Tezzeret capturou a estudiosa Tamiyo e a entregou a Jin-Gitaxias — que usou o Chip da Realidade para completar Tamiyo sem destruir sua centelha, inaugurando uma arma aterrorizante.',
      'Em Nova Capenna, Elspeth descobriu sua origem angelical e o Halo — uma substância sagrada que repele o óleo phyrexiano — enquanto enfrentava Ob Nixilis e Urabrask. Logo depois, em Dominária Unida, Sheoldred invadiu o plano com agentes adormecidos: Ajani Goldmane revelou ter sido completado em segredo, matou a veterana Jaya Ballard, destruiu o Sylex recuperado e capturou Karn.',
      'Para encontrar outra forma de deter Phyrexia, Saheeli Rai construiu uma réplica do Sylex e a Âncora Temporal. Teferi projetou sua consciência de volta à Guerra dos Irmãos original (A Guerra dos Irmãos, 2022) para descobrir com Urza como o Sylex funcionava — mas o ataque phyrexiano em Dominária danificou a máquina, deixando Teferi preso fora do fluxo temporal.',
    ],
    sceneCards: [
      { cardName: 'The Wandering Emperor', caption: 'A Imperatriz Errante estabilizando sua centelha em Kamigawa.' },
      { cardName: 'Tamiyo, Compleated Sage', caption: 'Tamiyo como a primeira Planeswalker completada por Phyrexia.' },
      { cardName: 'Ajani, Sleeper Agent', caption: 'A revelação trágica de Ajani como agente adormecido em Dominária.' },
      { cardName: 'Temporal Anchor', caption: 'A máquina que enviou a mente de Teferi de volta à Guerra dos Irmãos.' },
    ],
    events: [
      { title: 'Primeira Planeswalker Completada', detail: 'Em Kamigawa, Kaito Shizuki e a Imperatriz Errante estabilizam a centelha dela, mas Tezzeret entrega Tamiyo a Jin-Gitaxias, que descobre como completar Planeswalkers mantendo suas centelhas.' },
      { title: 'O Halo de Nova Capenna', detail: 'Elspeth descobre que o Halo (essência angelical) repele o óleo phyrexiano e conhece suas origens.' },
      { title: 'Traição de Ajani em Dominária', detail: 'Sheoldred captura Karn e ativa o agente adormecido Ajani, que mata Jaya Ballard e destrói o Sylex recuperado antes de fugir para Nova Phyrexia.' },
      { title: 'A Guerra dos Irmãos (Âncora Temporal)', detail: 'Saheeli reconstrói uma réplica do Sylex, e Teferi usa a Âncora Temporal para projetar sua mente até a Guerra dos Irmãos original e descobrir como ativá-lo — ficando preso fora do fluxo temporal até a batalha final.' },
    ],
    impact: 'Morte de Jaya Ballard, captura de Karn e preparação da réplica do Sylex.',
    keyPlaneswalkers: ['kaito', 'wanderer', 'tamiyo', 'elspeth', 'ajani', 'karn', 'teferi', 'vivien', 'jaya', 'ob_nixilis', 'saheeli'],
    iconicCards: ['The Wandering Emperor', 'Tamiyo, Compleated Sage', 'Ajani, Sleeper Agent', 'Temporal Anchor'],
  },
  {
    id: 'phyrexia_march_of_the_machine',
    order: 19,
    phase: 'phyrexia',
    title: 'Phyrexia: Tudo Será Um & Marcha das Máquinas',
    periodLabel: '4562 – 4563 AR',
    epigraph: 'Todos os mundos sangraram sob a mesma árvore. E ainda assim, nenhum deles se ajoelhou.',
    epigraphAuthor: 'Epígrafe do app, na voz de Elspeth Tirel (não oficial)',
    summary:
      'Elesh Norn completa Jace, Nissa, Vraska e Nahiri e usa o Quebra-Reinos para invadir todos os planos. Elspeth ascende como Arcanja e derrota Norn; Wrenn conecta Zhalfir com Teferi, isolando Nova Phyrexia fora do tempo.',
    storyChronicle: [
      'Dez Planeswalkers (Jace, Chandra, Elspeth, Kaya, Kaito, Tyvar, Nahiri, Nissa, Vraska e Lukka) invadiram Nova Phyrexia para detonar a réplica do Sylex antes que o Quebra-Reinos fosse ativado. O ataque deu errado: Nahiri, Vraska, Jace, Lukka e Nissa foram infectados e completados. No último segundo, quando Jace tentou ativar o Sylex dentro de Nova Phyrexia (o que teria destruído dezenas de planos conectados), Elspeth atravessou-o com sua espada e carregou o Sylex prestes a explodir para as Eternidades Cegas.',
      'Elesh Norn abriu o Quebra-Reinos, perfurando todos os planos do Multiverso simultaneamente: deuses de Theros e Kaldheim foram completados, Ravnica e Ikoria lutaram pela sobrevivência, e Tamiyo atacou sua própria terra natal, Kamigawa, onde caiu diante de Kaito e da Imperatriz Errante deixando um pergaminho vivo para seu filho Nashi.',
      'No clímax, Elspeth renasceu das Eternidades Cegas como Arcanja e retornou a Nova Phyrexia, executando Elesh Norn (enquanto Karn estilhaçava os restos dela). Paralelamente, Chandra protegeu a dríade Wrenn até a raiz do Quebra-Reinos: Wrenn fundiu-se à árvore-mundo e trocou a posição de Nova Phyrexia pela nação perdida de Zhalfir. Teferi liderou os cavaleiros zhalfirianos para esmagar os Pretores restantes, e Nova Phyrexia ficou presa fora do fluxo temporal. Karn então sacrificou sua própria centelha para purificar Ajani e Nissa — mas o trauma cósmico desligou a centelha da maioria dos Planeswalkers e abriu os Omenpaths.',
    ],
    sceneCards: [
      { cardName: 'Elesh Norn, Mother of Machines', caption: 'Elesh Norn liderando a invasão total através do Quebra-Reinos.' },
      { cardName: 'Archangel Elspeth', caption: 'Elspeth ascendida como Arcanja para derrotar Nova Phyrexia.' },
      { cardName: 'Wrenn and Realmbreaker', caption: 'O sacrifício de Wrenn para trazer Zhalfir de volta.' },
      { cardName: 'Invasion of New Phyrexia', caption: 'A ofensiva final liderada por Teferi e os cavaleiros de Zhalfir.' },
    ],
    events: [
      { title: 'Desastre na Força de Ataque', detail: 'Dez Planeswalkers invadem Nova Phyrexia para detonar o Sylex. Jace, Nissa, Vraska e Nahiri são completados. Elspeth foge com o Sylex prestes a explodir para as Eternidades Cegas.' },
      { title: 'A Invasão Multiversal', detail: 'O Quebra-Reinos perfura dezenas de planos simultaneamente. Planos inteiros — incluindo Ravnica, Zendikar, Ikoria, Theros e Kamigawa — lutam pela sobrevivência enquanto deuses e heróis são completados.' },
      { title: 'Ascensão de Elspeth & Retorno de Zhalfir', detail: 'Elspeth renasce como Arcanja e atravessa Elesh Norn com sua espada. Wrenn funde-se ao Quebra-Reinos, trocando o lugar de Nova Phyrexia com Zhalfir no espaço-tempo: Teferi e os cavaleiros zhalfirianos esmagam o resto dos Pretores, e Nova Phyrexia fica presa fora do tempo.' },
      { title: 'Cura e Ruptura da Centelha', detail: 'Karn sacrifica sua própria centelha (e a de Venser) para purificar Ajani e Nissa. O trauma cósmico do Quebra-Reinos desliga a centelha da maioria dos Planeswalkers, abrindo os Omenpaths.' },
    ],
    impact: 'Fim da invasão phyrexiana, morte de Elesh Norn, Wrenn e Tamiyo, retorno de Zhalfir e surgimento dos Omenpaths.',
    keyPlaneswalkers: ['elspeth', 'wrenn', 'teferi', 'karn', 'ajani', 'nissa', 'chandra', 'jace', 'vraska', 'kaito', 'kaya', 'elesh_norn'],
    iconicCards: ['Elesh Norn, Mother of Machines', 'Archangel Elspeth', 'Invasion of New Phyrexia', 'Wrenn and Realmbreaker'],
  },
  {
    id: 'omenpaths_thunder_junction',
    order: 20,
    phase: 'omenpaths',
    title: 'Era dos Omenpaths: Eldraine, Ixalan, Ravnica & Thunder Junction',
    periodLabel: '4563 AR (sets de 2023–2024)',
    epigraph: 'Quando as fronteiras entre os mundos se rasgaram, até quem nunca teve asas aprendeu a atravessar o céu.',
    epigraphAuthor: 'Epígrafe do app (não oficial)',
    summary:
      'Após a Marcha das Máquinas, as centelhas da maioria dos planeswalkers se apagaram e os Omenpaths passaram a ligar planos fisicamente. Eldraine, Ixalan e Ravnica lidam com as cicatrizes da invasão; em Thunder Junction, Jace (disfarçado de Ashiok) contrata a gangue de Oko para roubar o Cofre Fomori e sai de lá com Vraska e Loot.',
    storyChronicle: [
      'Com o desligamento das centelhas e a abertura dos Omenpaths, qualquer criatura passou a poder viajar entre mundos. Em Wilds of Eldraine, a bruxa Eriette mergulhou o reino no Sono Amaldiçoado; Will e Rowan Kenrith seguiram caminhos opostos e o jovem Kellan partiu pelos Omenpaths em busca do pai, Oko.',
      'Em The Lost Caverns of Ixalan, o loxodon Quintorius Kand, de Lorehold, cuja centelha havia acendido durante a invasão phyrexiana a Arcavios, explorou as cavernas de Ixalan — um dos raros novos planeswalkers do pós-invasão. Em Murders at Karlov Manor, uma série de assassinatos em Ravnica foi ligada ao trauma da invasão phyrexiana.',
      'Em Outlaws of Thunder Junction, Oko e "Ashiok" reuniram uma gangue (Vraska, Eriette, Gisa e Geralf, Kaervek, Rakdos, Satoru Umezawa, Tinybones, Breeches e Malcolm, além de Kellan e Annie Flash, que via através de ilusões) para roubar Maag Taranau, o cofre do dragão Akul. O contratante "Ashiok" era Jace Beleren disfarçado — Jace havia protegido a própria mente e a de Vraska da phyresis. O alvo real era Loot, uma pequena criatura cuja mente contém um mapa do Multiverso, incluindo os Omenpaths. No epílogo, Jace e Vraska concluem que os Omenpaths são uma ameaça existencial que precisa ser fechada.',
    ],
    sceneCards: [
      { cardName: 'Jace Reawakened', caption: 'Jace ressurgindo em Thunder Junction após sobreviver à invasão.' },
      { cardName: 'Quintorius Kand', caption: 'Quintorius, cuja centelha acendeu na invasão a Arcavios.' },
      { cardName: 'Oko, the Ringleader', caption: 'Oko lidera a gangue do assalto a Maag Taranau.' },
    ],
    events: [
      { title: 'Wilds of Eldraine', detail: 'Eriette lança o Sono Amaldiçoado; Rowan e Will Kenrith divergem; Kellan parte pelos Omenpaths.' },
      { title: 'The Lost Caverns of Ixalan', detail: 'Quintorius Kand, planeswalker desde a invasão a Arcavios, explora as cavernas de Ixalan.' },
      { title: 'Murders at Karlov Manor', detail: 'Assassinatos em Ravnica expõem o trauma da invasão phyrexiana.' },
      { title: 'O Assalto a Maag Taranau', detail: 'Jace, disfarçado de Ashiok, contrata Oko; ao fim, Jace e Vraska partem com Loot.' },
    ],
    impact: 'Início do arco de Jace: com Loot, ele e Vraska passam a buscar uma forma de fechar os Omenpaths.',
    keyPlaneswalkers: ['quintorius', 'jace', 'vraska', 'oko', 'ashiok', 'kaya', 'loot'],
    iconicCards: ['Jace Reawakened', 'Quintorius Kand', 'Oko, the Ringleader', 'Vraska, the Silencer'],
    verification: 'verificado',
    lastVerified: '2026-11-28',
    sources: [
      { label: 'Magic Story — OTJ Epílogo (Wizards)', url: 'https://magic.wizards.com/en/news/magic-story/epilogue-2-bring-the-end-part-2' },
      { label: 'MTG Wiki — Jace Beleren', url: 'https://mtg.fandom.com/wiki/Jace_Beleren' },
      { label: 'Draftsim — Recap até Reality Fracture', url: 'https://draftsim.com/mtg-reality-fracture-story-recap/' },
    ],
  },
  {
    id: 'bloomburrow_duskmourn',
    order: 21,
    phase: 'omenpaths',
    title: 'Bloomburrow & Duskmourn: A Casa dos Horrores',
    periodLabel: '4564 AR (sets de 2024)',
    epigraph: 'Algumas portas levam a vales de esperança. Outras abrem para uma casa que nunca esquece o gosto do medo.',
    epigraphAuthor: 'Epígrafe do app (não oficial)',
    summary:
      'Ral Zarek persegue pistas do assalto de Thunder Junction até Bloomburrow e recebe a profecia de Helga sobre o "mago de azul". Em Duskmourn, Kaito, a Errante, Tyvar, Niko e Zimone resgatam Nashi da Casa do demônio Valgavoth, enquanto Jace aparece caçando Vraska e Loot.',
    storyChronicle: [
      'Em Bloomburrow, um plano de animais, Ral Zarek buscava respostas sobre o assalto de Thunder Junction. Não encontrou Jace, mas ouviu a profecia de Helga: os reis no escuro voltarão e o mago de azul trará o fim (episódio "Nightfall in Fountainport"). Jace, Vraska e Loot são apenas mencionados.',
      'Em Duskmourn, um plano inteiro devorado pela Casa viva do demônio Valgavoth, Nashi ficou preso. Uma equipe organizada por Niv-Mizzet — Kaito Shizuki, a Errante, Tyvar Kell, Niko Aris e Zimone Wola, com Aminatou dando apoio de fora — entrou na Casa guiada pela sobrevivente Winter.',
      'Nashi foi resgatado por Winter, Niko e a Errante. Jace apareceu dentro da Casa caçando Vraska e Loot e abandonou Kaito em uma armadilha. Winter traiu o grupo para escapar e acabou tomada por Valgavoth. Kaito mantém a centelha; Niko e Aminatou estão sem centelha; a Errante finalmente se livrou de sua centelha instável.',
    ],
    sceneCards: [
      { cardName: 'Mabel, Heir to Cragflame', caption: 'Mabel, heroína de Valley em Bloomburrow.' },
      { cardName: 'Kaito, Bane of Nightmares', caption: 'Kaito nos corredores da Casa de Valgavoth.' },
      { cardName: 'Valgavoth, Terror Eater', caption: 'O demônio ancião que devorou Duskmourn.' },
    ],
    events: [
      { title: 'A Profecia de Helga', detail: 'Ral Zarek ouve em Bloomburrow que "o mago de azul trará o fim".' },
      { title: 'Resgate de Nashi', detail: 'Kaito, a Errante, Tyvar, Niko e Zimone invadem a Casa; Nashi é salvo.' },
      { title: 'Jace na Casa', detail: 'Jace persegue Vraska e Loot e abandona Kaito numa armadilha.' },
      { title: 'Traição de Winter', detail: 'Winter trai o grupo e é tomada por Valgavoth.' },
    ],
    impact: 'Jace passa a ser visto como ameaça; Valgavoth continua ativo.',
    keyPlaneswalkers: ['ral', 'kaito', 'wanderer', 'tyvar', 'niko', 'valgavoth', 'jace'],
    iconicCards: ['Kaito, Bane of Nightmares', 'Valgavoth, Terror Eater', 'Mabel, Heir to Cragflame'],
    verification: 'parcial',
    lastVerified: '2026-11-28',
    unverifiedNotes: [
      'Corrigido: Valgavoth não captura Loot em Duskmourn. Ele entrega Loot a Winter no Grande Prêmio de Ghirapur, e Winter o perde (MTG Wiki — Valgavoth).',
    ],
    sources: [
      { label: 'Draftsim — História de Duskmourn', url: 'https://draftsim.com/mtg-duskmourn-house-of-horror-story/' },
      { label: 'Draftsim — Recap até Reality Fracture', url: 'https://draftsim.com/mtg-reality-fracture-story-recap/' },
    ],
  },
  {
    id: 'aetherdrift_tarkir_dragonstorm',
    order: 22,
    phase: 'omenpaths',
    title: 'Aetherdrift & Tarkir: Dragonstorm',
    periodLabel: '4564–4565 AR (sets de 2025)',
    epigraph: 'Chamas, motores e tempestades de dragões — o Multiverso nunca correu tão rápido para o desconhecido.',
    epigraphAuthor: 'Epígrafe do app (não oficial)',
    summary:
      'Chandra corre o Grande Prêmio de Ghirapur pelo Aetherspark para devolver o poder a Nissa; Jace e Vraska sabotam a corrida para recuperar Loot. Em Tarkir, Jace usa Loot para chegar ao Reino de Meditação, arranca a gema dos chifres de Ugin e é dado como morto.',
    storyChronicle: [
      'Aetherdrift (fevereiro de 2025) acontece em Avishkar (antiga Kaladesh), Amonkhet e Muraganda: o Grande Prêmio de Ghirapur é uma corrida interplanar pelos Omenpaths, e o prêmio é o Aetherspark, que guardaria uma centelha. Chandra corre para devolver a Nissa o poder perdido na invasão; a equipe de Duskmourn, liderada por Winter, planeja usar Loot para trapacear.',
      'No fim da corrida, Jace e Vraska sabotam a chegada para recuperar Loot. Jace domina mentalmente os outros líderes de equipe para atacar Chandra — o ataque mental que a deixa ferida até Strixhaven — e leva Loot. Um ataque de dragão encerra a corrida, e Elspeth enfrenta a criatura.',
      'Em Tarkir: Dragonstorm (abril de 2025), Narset e Elspeth investigam a origem das tempestades de dragões que agora atravessam os Omenpaths. Jace, com Vraska, usa o mapa mental de Loot para alcançar o Reino de Meditação — onde Ugin e Nicol Bolas jazem — e arranca a gema dos chifres de Ugin dizendo que ela vai consertar o Multiverso. O feitiço falha e parece desfazê-lo; quase todos acreditam que Jace morreu. Pior: Nicol Bolas, que havia sobrevivido em segredo à Guerra da Centelha preso no Reino, escapa. Em Tarkir, Ajani, refugiado entre os Abzan, alerta Narset e Elspeth quando Sarkhan Vol vira um dragão corrompido que enlouquece outros dragões, e ajuda a derrotá-lo.',
    ],
    sceneCards: [
      { cardName: 'The Aetherspark', caption: 'O prêmio do Grande Prêmio de Ghirapur.' },
      { cardName: 'Ugin, Eye of the Storms', caption: 'Ugin no Reino de Meditação.' },
      { cardName: 'Elspeth, Storm Slayer', caption: 'Elspeth enfrentando dragões nas tempestades.' },
    ],
    events: [
      { title: 'O Grande Prêmio de Ghirapur', detail: 'Corrida por Avishkar, Amonkhet e Muraganda pelo Aetherspark; Chandra corre por Nissa.' },
      { title: 'Sabotagem de Jace', detail: 'Jace domina os líderes de equipe, fere Chandra mentalmente e leva Loot.' },
      { title: 'Tempestades de Dragões', detail: 'Narset e Elspeth investigam as tempestades em Tarkir.' },
      { title: 'A Gema de Ugin', detail: 'Jace rouba a gema dos chifres de Ugin; o feitiço falha e ele é dado como morto.' },
      { title: 'Bolas Escapa', detail: 'Nicol Bolas, sobrevivente secreto preso no Reino de Meditação, escapa no caos.' },
    ],
    impact: 'Jace vira antagonista declarado e é dado como morto; Nicol Bolas está livre.',
    keyPlaneswalkers: ['chandra', 'nissa', 'elspeth', 'narset', 'sarkhan', 'ajani', 'ugin', 'nicol_bolas', 'jace', 'vraska', 'loot'],
    iconicCards: ['The Aetherspark', 'Ugin, Eye of the Storms', 'Elspeth, Storm Slayer', 'Sarkhan, Dragon Ascendant'],
    verification: 'parcial',
    lastVerified: '2026-11-28',
    unverifiedNotes: ['Quem venceu a corrida e o destino do Aetherspark não foram confirmados nas fontes lidas.'],
    sources: [
      { label: 'Draftsim — Aetherdrift', url: 'https://draftsim.com/mtg-aetherdrift/' },
      { label: 'MTG Wiki — Ajani Goldmane', url: 'https://mtg.wiki/page/Ajani_Goldmane' },
      { label: 'MTG Wiki — Elspeth Tirel', url: 'https://mtg.wiki/page/Elspeth_Tirel' },
      { label: 'Draftsim — Recap até Reality Fracture', url: 'https://draftsim.com/mtg-reality-fracture-story-recap/' },
    ],
  },
  {
    id: 'edge_of_eternities',
    order: 23,
    phase: 'omenpaths',
    title: 'Edge of Eternities — Sothera e a Pedra do Fim',
    periodLabel: 'Agosto de 2025',
    epigraph: 'Onde os mapas terminam e a luz dobra diante do vazio, antigos impérios ainda sussurram entre as estrelas.',
    epigraphAuthor: 'Epígrafe do app (não oficial)',
    summary:
      'Na Borda (The Edge), um plano espacial que cerca o Multiverso e faz fronteira com as Eternidades Cegas, o sol do sistema Sothera vira um supervazio. Tezzeret contrata os catadores Sami e Tannuk para buscar a Endstone, em meio à guerra religiosa entre Monoístas e Somistas e à chegada dos Eldrazi.',
    storyChronicle: [
      'A Borda é um plano espacial ao redor do Multiverso conhecido, vizinho das Eternidades Cegas, lar dos Eldrazi. A história se passa no sistema Sothera, cujo sol está se tornando um supervazio, e opõe o Palatinado Celestial e o Monasteriat em uma guerra religiosa (Monoístas contra Somistas).',
      'Tezzeret, expulso das Eternidades Cegas por meios ainda desconhecidos, prospera na Borda. Ele contrata os catadores Sami e Tannuk para recuperar a Endstone na colônia mineira abandonada de Sigma\'s Reach.',
      'No clímax, os Eldrazi surgem durante a batalha na estação Infinite Guideline. Sami, Tannuk e Mantis fogem; a coluna abre suas comportas, e a nave Seriema salta em dobra rumo à borda de Sothera, a Wurmwall. Tezzeret e Sami alcançam seus objetivos. O set tem pouca ligação direta com o arco de Jace.',
    ],
    sceneCards: [
      { cardName: 'Sothera, the Supervoid', caption: 'O supervazio no centro do sistema.' },
      { cardName: 'Tezzeret, Cruel Captain', caption: 'Tezzeret, contratante da missão pela Endstone.' },
      { cardName: 'The Eternity Elevator', caption: 'Arquitetura cósmica da Borda.' },
    ],
    events: [
      { title: 'O Supervazio de Sothera', detail: 'O sol de Sothera vira um supervazio.' },
      { title: 'Missão pela Endstone', detail: 'Tezzeret contrata Sami e Tannuk para buscar a Endstone em Sigma\'s Reach.' },
      { title: 'Guerra Religiosa', detail: 'Palatinado Celestial contra Monasteriat (Monoístas contra Somistas).' },
      { title: 'Os Eldrazi na Infinite Guideline', detail: 'Eldrazi atacam no clímax; a Seriema foge em dobra rumo à Wurmwall.' },
    ],
    impact: 'Expansão cósmica da lore; Tezzeret volta a operar com objetivos próprios.',
    keyPlaneswalkers: ['tezzeret'],
    iconicCards: ['Sothera, the Supervoid', 'Tezzeret, Cruel Captain', 'The Eternity Elevator'],
    verification: 'verificado',
    lastVerified: '2026-11-28',
    sources: [
      { label: 'Planeswalker\'s Guide to Edge of Eternities (Wizards)', url: 'https://magic.wizards.com/en/news/magic-story/planeswalkers-guide-to-edge-of-eternities' },
      { label: 'The Legends of Edge of Eternities (Wizards)', url: 'https://magic.wizards.com/en/news/magic-story/the-legends-of-edge-of-eternities' },
      { label: 'MTG Wiki — Mission for the Endstone', url: 'https://mtg.wiki/page/Mission_for_the_Endstone' },
      { label: 'Card Kingdom — História de EOE', url: 'https://blog.cardkingdom.com/what-happens-in-the-edge-of-the-eternities-story' },
    ],
  },
  {
    id: 'lorwyn_eclipsed',
    order: 24,
    phase: 'omenpaths',
    title: 'Lorwyn Eclipsed — Os Calouros e a Liliana de Branco',
    periodLabel: 'Janeiro de 2026',
    epigraph: 'O sol e a sombra não se alternam mais. Agora ambos disputam o mesmo instante.',
    epigraphAuthor: 'Epígrafe do app (não oficial)',
    summary:
      'O retorno a Lorwyn-Shadowmoor apresenta cinco calouros de Strixhaven — Abigale, Lluwen, Kirol, Sanar e Tam — e reúne pela primeira vez os cinco planeswalkers originais de Lorwyn na mesma história. No episódio final, Liliana encontra uma versão de si mesma vestida de branco.',
    storyChronicle: [
      'Lorwyn Eclipsed retorna ao plano de Lorwyn-Shadowmoor. A história apresenta cinco estudantes de primeiro ano de Strixhaven: Abigale, Lluwen, Kirol, Sanar e Tam.',
      'Oko voltou a Lorwyn-Shadowmoor ao saber que Oona havia caído, encontrou Maralen reinando em Glen Elendra e, para pregar uma peça nela, atraiu por um Omenpath os calouros Tam, Abigale, Kirol e Sanar, que coletavam flores em Harrier\'s Wood com a monitora Dina. Os estudantes despertaram Isilu antes da hora, fazendo Shadowmoor se espalhar de forma antinatural pelo plano. Pela primeira vez, os cinco planeswalkers originais de Lorwyn (Jace, Chandra, Liliana, Garruk e Ajani) aparecem na mesma história de um set.',
      'No episódio 7 ("The Charm Dissolves Apace"), os estudantes voltam para casa e levam bronca de Liliana; em seguida surge uma segunda Liliana vestida de branco — a primeira pista do Echoverse.',
    ],
    sceneCards: [
      { cardName: 'Tam, Mindful First-Year', caption: 'Tam, a caloura de Strixhaven ligada ao destino de Jace.' },
      { cardName: 'Oona, Queen of the Fae', caption: 'Lorwyn-Shadowmoor, o plano revisitado.' },
      { cardName: 'Bitterblossom', caption: 'A dualidade de luz e sombra do plano.' },
    ],
    events: [
      { title: 'Os Cinco Calouros', detail: 'Abigale, Lluwen, Kirol, Sanar e Tam são apresentados.' },
      { title: 'Os Cinco de Lorwyn', detail: 'Jace, Chandra, Liliana, Garruk e Ajani na mesma história pela primeira vez.' },
      { title: 'A Liliana de Branco', detail: 'Uma segunda Liliana, vestida de branco, aparece no fim.' },
    ],
    impact: 'Prepara Secrets of Strixhaven e o Echoverse.',
    keyPlaneswalkers: ['oko', 'liliana', 'jace', 'chandra', 'ajani', 'garruk', 'tam'],
    iconicCards: ['Tam, Mindful First-Year', 'Oona, Queen of the Fae', 'Bitterblossom'],
    verification: 'parcial',
    lastVerified: '2026-11-28',
    unverifiedNotes: [
      'Removido: "eclipse permanente fundindo Lorwyn e Shadowmoor" e "dualidade de Oko" — não encontrados em fonte.',
    ],
    sources: [
      { label: 'MTG Wiki — Oko', url: 'https://mtg.wiki/page/Oko' },
      { label: 'MTG Wiki — Tam', url: 'https://mtg.wiki/page/Tam' },
      { label: 'Draftsim — Planeswalkers em Lorwyn Eclipsed', url: 'https://draftsim.com/lorwyn-eclipsed-story-planeswalkers/' },
      { label: 'Wargamer — A Liliana de branco', url: 'https://www.wargamer.com/magic-the-gathering/white-liliana-teased' },
    ],
  },
  {
    id: 'secrets_of_strixhaven',
    order: 25,
    phase: 'omenpaths',
    title: 'Secrets of Strixhaven — Os Arcaicos e a Escolha de Tam',
    periodLabel: 'Abril de 2026',
    epigraph: 'Até o pensamento mais brilhante pode gerar uma criatura que aprende a duvidar do próprio criador.',
    epigraphAuthor: 'Epígrafe do app (não oficial)',
    summary:
      'Os Arcaicos de Strixhaven saem de controle. Os cinco calouros se reúnem quando um Arcaico ataca Lluwen e leva a oráculo Jadzi. Chandra e Ajani entram em choque; no fim, descobre-se que os Arcaicos são anomalias temporais causadas por Jace reescrevendo o passado, e Tam sequestra Jadzi para ajudá-lo.',
    storyChronicle: [
      'Em Strixhaven, os Arcaicos se tornam imprevisíveis. Os cinco estudantes de Lorwyn Eclipsed se reencontram quando um Arcaico ataca Lluwen e leva a oráculo Jadzi.',
      'Tam, já na faculdade Quandrix, acompanhou Lluwen até o Túmulo do Titã para falar com Jadzi, sob o olhar do rígido professor Dellian Fel. Lluwen interrompeu um ritual de seis Arcaicos, e o Arcaico da Aurora (Dawning Archaic) atacou o Túmulo e levou Jadzi.',
      'Chandra, com dores de cabeça desde o ataque mental de Jace em Aetherdrift, foi a Arcavios procurá-lo e acolheu os Shattered, ex-piromantes da Oriq. Convencida de que Jace estava por trás do Arcaico da Aurora, caçou-o e confrontou Ajani (em Strixhaven ajudando Liliana a procurar estudantes desaparecidos) e os calouros. No novo ataque, estudantes e planeswalkers caíram com o Arcaico num abismo sob o Túmulo do Titã.',
      'A revelação: os Arcaicos são anomalias temporais causadas pela tentativa de Jace de reescrever o passado. Tam sequestra Jadzi para ajudar Jace; estudantes e planeswalkers saem feridos, e Tam se sente culpada enquanto Jace começa a "consertar" o Multiverso. Na história paralela "Off the Record", um Ral de cores invertidas ("Professor Zerak") manipula estudantes a roubar um tomo proibido.',
    ],
    sceneCards: [
      { cardName: 'Tam, Mindful First-Year', caption: 'Tam, que escolhe ajudar Jace.' },
      { cardName: 'Chandra, Hope\'s Beacon', caption: 'Chandra culpando Jace pelos Arcaicos.' },
      { cardName: 'Ajani, Nacatl Pariah', caption: 'Ajani, convencido de que Jace morreu.' },
    ],
    events: [
      { title: 'O Ataque a Lluwen', detail: 'Um Arcaico ataca Lluwen e leva a oráculo Jadzi; os calouros se reúnem.' },
      { title: 'Chandra contra Ajani', detail: 'Chandra culpa Jace; Ajani o crê morto; os dois se enfrentam.' },
      { title: 'Anomalias Temporais', detail: 'Os Arcaicos enlouquecem por causa de Jace reescrevendo o passado.' },
      { title: 'A Escolha de Tam', detail: 'Tam sequestra Jadzi para ajudar Jace.' },
    ],
    impact: 'Leva direto a Reality Fracture.',
    keyPlaneswalkers: ['chandra', 'ajani', 'jace', 'tam'],
    iconicCards: ['Tam, Mindful First-Year', 'Chandra, Hope\'s Beacon', 'Ajani, Nacatl Pariah'],
    verification: 'parcial',
    lastVerified: '2026-11-28',
    unverifiedNotes: [
      'Corrigido: Tam não "empurra Jadzi numa fenda"; ela leva Jadzi ao Echoverse a mando de Jace.',
    ],
    sources: [
      { label: 'Draftsim — Recap até Reality Fracture', url: 'https://draftsim.com/mtg-reality-fracture-story-recap/' },
      { label: 'Draftsim — Hexhaven e Reality Fracture', url: 'https://draftsim.com/mtg-hexhaven-reality-fracture/' },
      { label: 'MTG Wiki — Chandra Nalaar', url: 'https://mtg.wiki/page/Chandra_Nalaar' },
      { label: 'MTG Wiki — Tam', url: 'https://mtg.wiki/page/Tam' },
    ],
  },
  {
    id: 'reality_fracture',
    order: 26,
    phase: 'omenpaths',
    title: 'Reality Fracture — O Teórico & O Echoverse',
    periodLabel: 'Outubro de 2026',
    epigraph: 'Para apagar toda a dor do Multiverso, ele estava disposto a quebrar a própria realidade. Coube a quem o amava detê-lo.',
    epigraphAuthor: 'Epígrafe do app (não oficial)',
    summary:
      'Jace, como "o Teórico", cria o Echoverse, um Multiverso alternativo com versões distorcidas dos heróis (como a Liliana de branco e a escola sombria Hexhaven). A colisão entre os dois Multiversos só termina quando Vraska, a pedido de Jace, o mata com uma adaga ochrana. A centelha de Jace passa para Tam, que convoca Emrakul para devorar o Echoverse.',
    storyChronicle: [
      'Convencido de que os Omenpaths levariam a uma guerra sem fim, Jace — agora chamado de "o Teórico" — usou o que obteve com Loot e com a gema de Ugin para criar o Echoverse, um Multiverso alternativo moldado à sua visão, com contrapartes distorcidas dos personagens e Hexhaven, um espelho sombrio de Strixhaven.',
      'Uma Liliana do Echoverse, vestida de branco, capturou a original e a levou ao Arcavios do Echoverse, onde o Teórico queria explorar seu conhecimento sobre morte e almas. Enquanto isso, Zimone Wola detectou uma anomalia centrada em Arcavios; Chandra e Ajani levaram a notícia a Vraska em Vryn, buscaram Garruk em Muraganda (o único capaz de ver através das ilusões de Jace) e os quatro atravessaram um Omenpath até o Echoverse.',
      'O Echoverse precisaria suplantar e destruir o Multiverso original para existir. Tam, ao saber disso pela Liliana presa, passou a duvidar do plano. No episódio 7, Liliana se liberta e Vraska passa a reunir os fragmentos de Jace, que havia se partido em várias personalidades, das quais o Teórico se tornou a dominante.',
      'No episódio 9 ("Unafraid"), Jace pede a Vraska que o mate para impedir a colisão. Ela crava uma adaga ochrana no coração dele; os fragmentos se reúnem e ele morre como Jace Beleren. No episódio 10 ("Happy Birthday"), Jace é enterrado em Vryn; sua centelha passa para Tam, criada por ele como salvaguarda e sucessora. Tam, agora planeswalker, convoca Emrakul para devorar o Echoverse, e a história termina em Vryn com Tam reunida a Vraska e Loot.',
    ],
    sceneCards: [
      { cardName: 'Jace Reawakened', caption: 'Jace, o Teórico, arquiteto do Echoverse.' },
      { cardName: 'Vraska, the Silencer', caption: 'Vraska, quem dá a Jace o fim que ele pediu.' },
      { cardName: 'Emrakul, the Promised End', caption: 'Emrakul, chamada por Tam para devorar o Echoverse.' },
    ],
    events: [
      { title: 'O Teórico & o Echoverse', detail: 'Jace cria um Multiverso alternativo com versões distorcidas dos heróis.' },
      { title: 'Liliana se Liberta', detail: 'No episódio 7, Liliana se liberta e Vraska reúne os fragmentos de Jace.' },
      { title: 'A Morte de Jace', detail: 'No episódio 9, Vraska mata Jace a pedido dele, com uma adaga ochrana.' },
      { title: 'A Centelha de Tam', detail: 'No episódio 10, Tam herda a centelha de Jace e usa Emrakul para devorar o Echoverse.' },
    ],
    impact: 'Morte de Jace Beleren; Tam torna-se a nova planeswalker; o Echoverse é destruído.',
    keyPlaneswalkers: ['jace', 'vraska', 'liliana', 'tam', 'loot', 'chandra', 'ajani', 'garruk'],
    iconicCards: ['Jace Reawakened', 'Vraska, the Silencer', 'Emrakul, the Promised End'],
    verification: 'verificado',
    lastVerified: '2026-11-28',
    unverifiedNotes: [
      'Removido: "arco Metronome" e "Pares Ecoados (Echoed Pairs)" — termos não encontrados em fonte. O arco é tratado aqui como "arco de Jace / Omenpaths".',
      'Removido: "Echoverse sem Phyrexia, Eldrazi e Bolas" e "Tamiyo viva" — não confirmados.',
    ],
    sources: [
      { label: 'Magic Story — Reality Fracture ep. 9 "Unafraid" (Wizards)', url: 'https://magic.wizards.com/en/news/magic-story/reality-fracture-episode-9-unafraid' },
      { label: 'Magic Story — Reality Fracture ep. 10 "Happy Birthday" (Wizards)', url: 'https://magic.wizards.com/en/news/magic-story/reality-fracture-episode-10-happy-birthday' },
      { label: 'Star City Games — Episódio 7', url: 'https://articles.starcitygames.com/magic-the-gathering/liliana-breaks-free-vraska-collects-jaces-in-magics-reality-fracture-episode-7/' },
      { label: 'Card Kingdom — O que aconteceu em Reality Fracture', url: 'https://blog.cardkingdom.com/what-happened-in-reality-fracture/' },
      { label: 'MTG Wiki — Liliana Vess', url: 'https://mtg.wiki/page/Liliana_Vess' },
      { label: 'MTG Wiki — Garruk Wildspeaker', url: 'https://mtg.wiki/page/Garruk_Wildspeaker' },
    ],
  },
];

const DEFAULT_ERA_SOURCES: LoreSource[] = [
  { label: 'MTG Wiki — Timeline', url: 'https://mtg.fandom.com/wiki/Timeline' },
  { label: 'Magic Story (Wizards)', url: 'https://magic.wizards.com/en/news/magic-story' },
];

export const LORE_ERAS: LoreEra[] = RAW_LORE_ERAS.map((era) => ({
  ...era,
  keyPlaneswalkers: [...new Set([...era.keyPlaneswalkers, ...(EXTRA_ERA_CHARACTERS[era.id] ?? [])])],
  sources: era.sources ?? DEFAULT_ERA_SOURCES,
  verification: era.verification ?? 'nao_verificado',
}));

const BASE_LORE_PLANESWALKERS: LorePlaneswalker[] = [
  {
    id: 'jace',
    name: 'Jace Beleren',
    title: 'O Escultor de Mentes',
    homePlane: 'Vryn',
    colors: ['U'],
    sparkStatus: 'Falecido / Sacrificada',
    bio: 'Telepata prodígio de Vryn que perdeu suas memórias múltiplas vezes. Foi o Pacto das Guildas Vivo de Ravnica e um dos fundadores da Sentinela, sempre buscando controle lógico mesmo quando suas emoções o traem.',
    deeds: [
      { era: 'Ravnica', title: 'Pacto das Guildas Vivo', description: 'Decifrou o Labirinto Implícito e tornou-se a encarnação mágica da paz entre as dez guildas de Ravnica.' },
      { era: 'Ixalan', title: 'Recuperação da Memória', description: 'Após ser derrotado por Bolas em Amonkhet, recuperou suas memórias suprimidas em Ixalan e se apaixonou por Vraska.' },
      { era: 'Outlaws of Thunder Junction (2024)', title: 'O Falso Ashiok e Loot', description: 'Protegeu a própria mente e a de Vraska da phyresis; disfarçado de Ashiok, contratou Oko para roubar o cofre Maag Taranau e saiu com Vraska e Loot.' },
      { era: 'Duskmourn (2024)', title: 'Caçada na Casa', description: 'Entrou na Casa de Valgavoth atrás de Vraska e Loot e abandonou Kaito numa armadilha.' },
      { era: 'Aetherdrift (2025)', title: 'Sabotagem do Grande Prêmio', description: 'Dominou mentalmente os líderes de equipe para atacar Chandra e tomou Loot.' },
      { era: 'Tarkir: Dragonstorm (2025)', title: 'A Gema de Ugin', description: 'Usou Loot para chegar ao Reino de Meditação, arrancou a gema dos chifres de Ugin e foi dado como morto.' },
      { era: 'Secrets of Strixhaven (2026)', title: 'Reescrevendo o Passado', description: 'Suas tentativas de reescrever o passado geraram as anomalias temporais que enlouqueceram os Arcaicos.' },
      { era: 'Reality Fracture (2026)', title: 'O Teórico, o Echoverse e a Morte', description: 'Como "o Teórico", criou o Echoverse. Para impedir a colisão dos Multiversos, pediu a Vraska que o matasse; foi enterrado em Vryn e sua centelha passou para Tam.' },
    ],
    allies: [
      { id: 'vraska', name: 'Vraska', relation: 'Parceira & Amor', reason: 'Em Ixalan, sem memórias, Jace descobriu a verdadeira bondade de Vraska além de sua reputação de assassina, formando um vínculo inquebrável.' },
      { id: 'liliana', name: 'Liliana Vess', relation: 'Ex-amante & Aliada', reason: 'Tiveram um romance turbulento; apesar das manipulações de Liliana, Jace reconhece sua importância na derrota de Bolas.' },
      { id: 'gideon', name: 'Gideon Jura', relation: 'Irmão de Armas', reason: 'Co-fundou a Sentinela com Gideon, equilibrando o idealismo do guerreiro com sua estratégia mental.' },
    ],
    rivals: [
      { id: 'nicol_bolas', name: 'Nicol Bolas', relation: 'Arquienimigo', reason: 'Bolas destruiu a mente de Jace em Amonkhet e manipulou toda a criação da Sentinela.' },
      { id: 'tezzeret', name: 'Tezzeret', relation: 'Rival Mortal', reason: 'Como líder do Consórcio Infinito, Tezzeret explorou e torturou Jace para usar sua telepatia como arma.' },
    ],
    signatureCards: ['Jace, the Mind Sculptor', 'Jace, Vryn\'s Prodigy', 'Jace Reawakened'],
    scryfallQuery: '(t:planeswalker t:jace) OR name:"Jace, Vryn\'s Prodigy"',
    matchKeywords: ['jace'],
  },
  {
    id: 'chandra',
    name: 'Chandra Nalaar',
    title: 'A Piromante Impulsiva',
    homePlane: 'Avishkar (Kaladesh)',
    colors: ['R'],
    sparkStatus: 'Ativa',
    bio: 'Nascida em Kaladesh (hoje Avishkar), teve sua centelha acesa ao ser perseguida pelo Consulado por usar magia de fogo. Impulsiva, leal e apaixonada, é uma das poucas Planeswalkers que manteve sua centelha ativa após os Omenpaths.',
    deeds: [
      { era: 'Zendikar', title: 'Chama contra os Eldrazi', description: 'Canalizou uma explosão colossal junto com Nissa usando as linhas de força de Zendikar para incinerar Ulamog e Kozilek.' },
      { era: 'Kaladesh', title: 'Revolução Renegada', description: 'Reencontrou sua mãe Pia Nalaar e liderou a rebelião contra o tirânico Baral e o Consulado.' },
      { era: 'Marcha das Máquinas & Aetherdrift', title: 'Resgate de Nissa', description: 'Lutou em Nova Phyrexia até purificar Nissa e depois competiu na Grande Corrida pelo Aetherspark para ajudá-la.' },
    ],
    allies: [
      { id: 'nissa', name: 'Nissa Revane', relation: 'Parceira & Alma Gêmea', reason: 'Conectadas pelo contraste entre fogo e natureza, enfrentaram juntas a morte em Zendikar e a completação em Nova Phyrexia.' },
      { id: 'gideon', name: 'Gideon Jura', relation: 'Mentor e Amigo', reason: 'Gideon sempre acreditou no coração nobre de Chandra mesmo quando ela perdia o controle de suas chamas.' },
      { id: 'ajani', name: 'Ajani Goldmane', relation: 'Aliado Próximo', reason: 'Ajani a treinou e a apoiou nos momentos mais sombrios da Sentinela.' },
    ],
    rivals: [
      { id: 'nicol_bolas', name: 'Nicol Bolas', relation: 'Inimigo da Sentinela', reason: 'Manipulou Chandra para abrir o Olho de Ugin e quase destruiu seus amigos em Amonkhet.' },
      { name: 'Baral', relation: 'Algoz Pessoal', reason: 'Matou seu pai Kiran Nalaar, incendiou sua vila e tentou executá-la por ser piromante.' },
    ],
    signatureCards: ['Chandra, Torch of Defiance', 'Chandra, Awakened Inferno', 'Chandra, Hope\'s Beacon'],
    scryfallQuery: '(t:planeswalker t:chandra) OR name:"Chandra, Fire of Kaladesh"',
    matchKeywords: ['chandra'],
  },
  {
    id: 'liliana',
    name: 'Liliana Vess',
    title: 'A Necromante do Véu',
    homePlane: 'Dominária',
    colors: ['B'],
    sparkStatus: 'Desacesa (Omenpaths)',
    bio: 'Buscando reverter seu envelhecimento após A Emenda, fez um pacto com quatro demônios através de Nicol Bolas. Após trair Bolas na Guerra da Centelha graças ao sacrifício de Gideon, hoje busca redenção ensinando em Strixhaven.',
    deeds: [
      { era: 'Innistrad', title: 'O Véu Metálico', description: 'Reivindicou o Véu Metálico e quebrou o Helvault, libertando tanto Avacyn quanto Griselbrand.' },
      { era: 'Guerra da Centelha', title: 'A Traição contra Bolas', description: 'Desafiou o contrato de morte de Bolas e comandou a Horda Medonha contra o próprio Deus-Dragão.' },
    ],
    allies: [
      { id: 'gideon', name: 'Gideon Jura', relation: 'Salvador & Redentor', reason: 'Gideon transferiu para si o preço fatal do contrato de Liliana na Guerra da Centelha, morrendo para que ela pudesse viver livre.' },
      { id: 'jace', name: 'Jace Beleren', relation: 'Ex-amante & Aliado', reason: 'Compartilharam segredos, traições e a defesa de Innistrad na Sentinela.' },
    ],
    rivals: [
      { id: 'nicol_bolas', name: 'Nicol Bolas', relation: 'Manipulador Mortal', reason: 'Intermediou seu pacto demoníaco justamente para escravizá-la como general de seu exército.' },
      { id: 'garruk', name: 'Garruk Wildspeaker', relation: 'Vítima & Perseguidor', reason: 'Liliana amaldiçoou Garruk com o Véu Metálico para escapar dele, transformando-o em um caçador de Planeswalkers.' },
    ],
    signatureCards: ['Liliana of the Veil', 'Liliana, Dreadhorde General', 'Liliana, the Last Hope'],
    scryfallQuery: '(t:planeswalker t:liliana) OR name:"Liliana, Heretical Healer"',
    matchKeywords: ['liliana'],
  },
  {
    id: 'nissa',
    name: 'Nissa Revane',
    title: 'A Animista de Zendikar',
    homePlane: 'Zendikar',
    colors: ['G'],
    sparkStatus: 'Desacesa (Omenpaths)',
    bio: 'Elfa animista com uma conexão visceral às linhas de mana dos mundos. Carrega a culpa de ter libertado os Eldrazi em busca de salvar Zendikar, mas provou sua coragem ao purificar seu plano e sobreviver à completação phyrexiana.',
    deeds: [
      { era: 'Zendikar', title: 'Canalização de Ashaya', description: 'Despertou a alma elemental de Zendikar e canalizou o mana do plano para destruir Ulamog e Kozilek.' },
      { era: 'Marcha das Máquinas', title: 'Purificação após Completação', description: 'Foi completada por Vorinclex, mas recuperou sua humanidade graças a Chandra, Karn e Melira.' },
    ],
    allies: [
      { id: 'chandra', name: 'Chandra Nalaar', relation: 'Parceira & Amor', reason: 'Chandra nunca desistiu de resgatá-la mesmo quando todos a davam como perdida para Phyrexia.' },
      { id: 'jace', name: 'Jace Beleren', relation: 'Colega de Sentinela', reason: 'Jace a ajudou a compreender a lógica das linhas de força de Zendikar.' },
    ],
    rivals: [
      { id: 'nahiri', name: 'Nahiri', relation: 'Antagonista Ideológica', reason: 'Nahiri tentou usar o Núcleo Litomântico para drenar e remodelar a natureza viva de Zendikar.' },
      { id: 'nicol_bolas', name: 'Nicol Bolas', relation: 'Inimigo', reason: 'Bolas orquestrou a manipulação que levou à destruição de grande parte de Zendikar.' },
    ],
    signatureCards: ['Nissa, Who Shakes the World', 'Nissa, Voice of Zendikar', 'Nissa, Resurgent Animist'],
    scryfallQuery: '(t:planeswalker t:nissa) OR name:"Nissa, Vastwood Seer" OR name:"Nissa, Resurgent Animist"',
    matchKeywords: ['nissa'],
  },
  {
    id: 'gideon',
    name: 'Gideon Jura',
    title: 'O Campeão da Sentinela',
    homePlane: 'Theros',
    colors: ['W'],
    sparkStatus: 'Falecido / Sacrificada',
    bio: 'Nascido Kytheon Iora em Theros, carregava a culpa pela morte de seus amigos nas mãos de Erebos. Dedicou sua vida a proteger os inocentes em Ravnica, Zendikar e Amonkhet até seu sacrifício final na Guerra da Centelha.',
    deeds: [
      { era: 'Zendikar', title: 'Liderança contra os Eldrazi', description: 'Organizou a resistência dos habitantes de Zendikar e liderou o ataque direto contra Ulamog.' },
      { era: 'Guerra da Centelha', title: 'O Sacrifício Supremo', description: 'Usou sua invulnerabilidade para absorver o castigo letal do contrato demoníaco de Liliana, salvando o Multiverso.' },
    ],
    allies: [
      { id: 'liliana', name: 'Liliana Vess', relation: 'Protegida & Redimida', reason: 'Viu que a única chance de vencer Bolas era libertar Liliana do pacto, pagando com a própria vida.' },
      { id: 'chandra', name: 'Chandra Nalaar', relation: 'Amiga & Aliada', reason: 'Apoiou Chandra desde os tempos de Regatha, acreditando em sua bondade.' },
      { id: 'jace', name: 'Jace Beleren', relation: 'Parceiro de Sentinela', reason: 'Formaram o núcleo de liderança da Sentinela.' },
    ],
    rivals: [
      { id: 'nicol_bolas', name: 'Nicol Bolas', relation: 'Inimigo Final', reason: 'Bolas humilhou Gideon em Amonkhet e ameaçou destruir todos os mundos que ele jurou proteger.' },
    ],
    signatureCards: ['Gideon, Ally of Zendikar', 'Gideon Blackblade', 'Gideon of the Trials'],
    scryfallQuery: '(t:planeswalker t:gideon) OR name:"Kytheon, Hero of Akros"',
    matchKeywords: ['gideon', 'kytheon'],
  },
  {
    id: 'ajani',
    name: 'Ajani Goldmane',
    title: 'O Mentor Leonino',
    homePlane: 'Alara (Naya)',
    colors: ['W', 'G'],
    sparkStatus: 'Ativa',
    bio: 'Leonino albino rejeitado por seu clã, acendeu sua centelha ao vingar a morte de seu irmão Jazal. Tornou-se o maior mentor e curador entre os Planeswalkers, sobrevivendo até mesmo à completação phyrexiana.',
    deeds: [
      { era: 'Alara', title: 'Derrota de Bolas na Confluência', description: 'Invocou o próprio reflexo da alma de Nicol Bolas no Redemoinho para expulsar o dragão de Alara.' },
      { era: 'Marcha das Máquinas', title: 'Completação e Cura', description: 'Capturado como agente adormecido em Dominária, foi posteriormente curado por Karn e Melira.' },
    ],
    allies: [
      { id: 'elspeth', name: 'Elspeth Tirel', relation: 'Irmã de Alma', reason: 'Conheceu Elspeth em Alara e a reencontrou em Theros; carregou sua capa como luto até seu retorno triunfal.' },
      { id: 'chandra', name: 'Chandra Nalaar', relation: 'Pupila & Amiga', reason: 'Ajudou Chandra a focar seu fogo para proteger pessoas em vez de apenas destruir.' },
    ],
    rivals: [
      { id: 'nicol_bolas', name: 'Nicol Bolas', relation: 'Arquienimigo', reason: 'Bolas orquestrou o assassinato de Jazal, irmão de Ajani, em Alara.' },
    ],
    signatureCards: ['Ajani, Mentor of Heroes', 'Ajani Goldmane', 'Ajani, Nacatl Pariah'],
    scryfallQuery: '(t:planeswalker t:ajani) OR name:"Ajani, Nacatl Pariah"',
    matchKeywords: ['ajani'],
  },
  {
    id: 'elspeth',
    name: 'Elspeth Tirel',
    title: 'A Arcanja Errante',
    homePlane: 'Nova Capenna',
    colors: ['W'],
    sparkStatus: 'Ativa',
    bio: 'Traumatizada por crescer em um mundo oprimido por Phyrexia, buscou um lar em Bant, Theros e Nova Capenna. Foi traída por Heliod e morta, mas retornou do Submundo e ascendeu como Arcanja para derrotar Elesh Norn.',
    deeds: [
      { era: 'Theros', title: 'Campeã do Sol e Retorno', description: 'Derrotou Xenagos, foi morta por Heliod, e escapou do Submundo com a Lança Sombria.' },
      { era: 'Marcha das Máquinas', title: 'Ascensão Angelical', description: 'Despertou nas Eternidades Cegas, recebeu de Serra o poder de arcanjo e derrotou Elesh Norn.' },
    ],
    allies: [
      { id: 'ajani', name: 'Ajani Goldmane', relation: 'Melhor Amigo', reason: 'Ajani foi sua âncora emocional em Bant e Theros e lutou por sua memória quando ela morreu.' },
      { id: 'kaito', name: 'Kaito Shizuki', relation: 'Aliado de Batalha', reason: 'Lutaram lado a lado na infiltração em Nova Phyrexia.' },
    ],
    rivals: [
      { name: 'Elesh Norn', relation: 'Arquienimiga', reason: 'Norn personificava todo o terror phyrexiano da infância de Elspeth; Elspeth a executou pessoalmente.' },
      { name: 'Heliod', relation: 'Traidor', reason: 'O deus do sol de Theros a apunhalou pelas costas por temer que a fama de Elspeth superasse a sua.' },
    ],
    signatureCards: ['Elspeth, Sun\'s Champion', 'Elspeth, Knight-Errant', 'Archangel Elspeth'],
    scryfallQuery: 't:planeswalker t:elspeth',
    matchKeywords: ['elspeth'],
  },
  {
    id: 'teferi',
    name: 'Teferi Akosa',
    title: 'O Mestre do Tempo',
    homePlane: 'Dominária (Zhalfir)',
    colors: ['W', 'U'],
    sparkStatus: 'Desacesa (Omenpaths)',
    bio: 'Discípulo brilhante de Urza na Academia Tolariana. Para salvar sua pátria Zhalfir da Invasão Phyrexiana, removeu-a do fluxo temporal — um erro que custou séculos até conseguir trazê-la de volta na Marcha das Máquinas.',
    deeds: [
      { era: 'Espiral Temporal', title: 'Selagem das Fendas', description: 'Sacrificou sua centelha original para fechar a fenda temporal de Shiv durante A Emenda.' },
      { era: 'Marcha das Máquinas', title: 'O Retorno de Zhalfir', description: 'Com ajuda de Wrenn, trouxe Zhalfir de volta ao presente para esmagar as forças de Nova Phyrexia.' },
    ],
    allies: [
      { id: 'karn', name: 'Karn', relation: 'Amigo Milenar', reason: 'Estudaram juntos em Tolaria com Urza e compartilharam séculos de culpa e esperança.' },
      { id: 'urza', name: 'Urza', relation: 'Mentor Severo', reason: 'Urza o treinou, embora Teferi frequentemente questionasse os métodos frios de seu mestre.' },
      { id: 'wrenn', name: 'Wrenn', relation: 'Aliada Vital', reason: 'Wrenn sacrificou-se conectando Zhalfir ao Quebra-Reinos para que Teferi pudesse salvar seu povo.' },
    ],
    rivals: [
      { id: 'nicol_bolas', name: 'Nicol Bolas', relation: 'Inimigo', reason: 'Bolas tentou destruir a linha do tempo e matar todos os Planeswalkers em Ravnica.' },
    ],
    signatureCards: ['Teferi, Hero of Dominaria', 'Teferi, Time Raveler', 'Teferi, Temporal Pilgrim'],
    scryfallQuery: '(t:planeswalker t:teferi) OR name:"Teferi, Mage of Zhalfir"',
    matchKeywords: ['teferi'],
  },
  {
    id: 'urza',
    name: 'Urza',
    title: 'O Artífice Supremo',
    homePlane: 'Dominária',
    colors: ['W', 'U'],
    sparkStatus: 'Falecido / Sacrificada',
    bio: 'O mais famoso dos antigos Planeswalkers (Oldwalkers). Genial, frio e implacável, dedicou 4.000 anos à criação do Legado e da linhagem genética para destruir Phyrexia, muitas vezes sacrificando inocentes pelo bem maior.',
    deeds: [
      { era: 'Guerra dos Irmãos', title: 'Ativação do Sylex', description: 'Destruiu Argoth para vencer Mishra, acendendo sua centelha com as pedras Poder e Fraqueza.' },
      { era: 'Invasão Phyrexiana', title: 'Os Nove Titãs & O Legado', description: 'Construiu o navio Bons Ventos e o golem Karn para compor a Arma do Legado contra Yawgmoth.' },
    ],
    allies: [
      { id: 'karn', name: 'Karn', relation: 'Criação & Herdeiro', reason: 'Urza criou Karn como golem de prata para viajar no tempo; Karn herdou sua centelha após a morte de Urza.' },
      { id: 'teferi', name: 'Teferi Akosa', relation: 'Pupilo', reason: 'Viu em Teferi um dos maiores magos temporais de Tolaria.' },
    ],
    rivals: [
      { name: 'Mishra', relation: 'Irmão & Rival Trágico', reason: 'Irmão que foi corrompido por Phyrexia; sua guerra destruiu um continente inteiro.' },
      { name: 'Yawgmoth', relation: 'Arquienimigo Eterno', reason: 'O Pai das Máquinas foi a obsessão de toda a existência imortal de Urza.' },
    ],
    signatureCards: ['Urza, Lord High Artificer', 'Urza, Planeswalker', 'Urza, Prince of Kroog'],
    scryfallQuery: '(t:planeswalker t:urza) OR name:"Urza, Lord High Artificer" OR name:"Urza, Chief Artificer" OR name:"Urza, Lord Protector" OR name:"Urza, Prince of Kroog"',
    matchKeywords: ['urza'],
  },
  {
    id: 'karn',
    name: 'Karn',
    title: 'O Golem de Prata Libertado',
    homePlane: 'Dominária (Criado por Urza)',
    colors: ['C'],
    sparkStatus: 'Desacesa (Omenpaths)',
    bio: 'Golem de prata criado por Urza com o coração de Xantcha. Pacifista por natureza, criou o plano artificial de Argentum (depois Mirrodin), que acabou corrompido pela gota de óleo phyrexiano que carregava sem saber.',
    deeds: [
      { era: 'Invasão Phyrexiana', title: 'Arma do Legado', description: 'Uniu as peças do Legado para destruir Yawgmoth.' },
      { era: 'Nova Phyrexia', title: 'Sacrifício de Centelhas', description: 'Venser morreu salvando Karn e lhe deixou a centelha. Karn foi planeswalker duas vezes (centelhas de Urza e de Venser) e, nas duas, acabou abrindo mão dela pelo bem maior.' },
    ],
    allies: [
      { id: 'teferi', name: 'Teferi Akosa', relation: 'Amigo de Infância', reason: 'Companheiros desde os dias da Academia Tolariana.' },
      { id: 'urza', name: 'Urza', relation: 'Criador', reason: 'Embora criticasse a frieza de Urza, herdou sua missão de proteger o Multiverso.' },
      { id: 'ajani', name: 'Ajani Goldmane', relation: 'Aliado Curado', reason: 'Karn sacrificou sua centelha para restaurar Ajani e Nissa.' },
    ],
    rivals: [
      { name: 'Elesh Norn', relation: 'Usurpadora', reason: 'Elesh Norn transformou o mundo criado por Karn (Mirrodin) na Nova Phyrexia e o manteve cativo.' },
    ],
    signatureCards: ['Karn Liberated', 'Karn, Scion of Urza', 'Karn, the Great Creator'],
    scryfallQuery: '(t:planeswalker t:karn) OR name:"Karn, Silver Golem" OR name:"Karn, Legacy Reforged"',
    matchKeywords: ['karn'],
  },
  {
    id: 'nicol_bolas',
    name: 'Nicol Bolas',
    title: 'O Deus-Dragão Ancião',
    homePlane: 'Dominária',
    colors: ['U', 'B', 'R'],
    sparkStatus: 'Desacesa (Omenpaths)',
    bio: 'O mais jovem dos sete Dragões Anciãos que sobreviveram à Guerra dos Dragões Anciãos. Após A Emenda reduzir seu poder divino, passou séculos tramando a Guerra da Centelha para recuperar sua onipotência perdida.',
    deeds: [
      { era: 'Amonkhet', title: 'Subjugação de Amonkhet', description: 'Massacrou os adultos, reescreveu os deuses e transformou o plano em uma fábrica de guerreiros Eternos.' },
      { era: 'Guerra da Centelha', title: 'O Feitiço dos Anciões', description: 'Quase alcançou a divindade absoluta antes de ser traído por Liliana e aprisionado por Ugin.' },
    ],
    allies: [
      { id: 'tezzeret', name: 'Tezzeret', relation: 'Servo Forçado', reason: 'Bolas reconstruiu Tezzeret após sua derrota contra Jace e o manteve sob controle para operar a Ponte Planar.' },
    ],
    rivals: [
      { id: 'ugin', name: 'Ugin', relation: 'Irmão Gêmeo & Arquienimigo', reason: 'Irmãos nascidos do mesmo ovo em Dominária; Ugin sempre se opôs à tirania de Bolas e foi quem o selou no Reino da Meditação.' },
      { id: 'jace', name: 'Jace Beleren', relation: 'Inimigo Estratégico', reason: 'Liderou a Sentinela contra os planos de Bolas.' },
      { id: 'ajani', name: 'Ajani Goldmane', relation: 'Nêmesis em Alara', reason: 'Ajani impediu Bolas de absorver todo o mana da Confluência de Alara.' },
    ],
    signatureCards: ['Nicol Bolas, Dragon-God', 'Nicol Bolas, the Ravager', 'Nicol Bolas, Planeswalker'],
    scryfallQuery: '(t:planeswalker t:bolas) OR name:"Nicol Bolas, the Ravager" OR name:"Nicol Bolas"',
    matchKeywords: ['nicol bolas'],
  },
  {
    id: 'ugin',
    name: 'Ugin',
    title: 'O Dragão Espírito',
    homePlane: 'Dominária',
    colors: ['C'],
    sparkStatus: 'Ativa',
    bio: 'Irmão gêmeo de Nicol Bolas e mestre da magia incolor. Junto com Sorin e Nahiri, aprisionou os Eldrazi em Zendikar. Após sua morte em Tarkir ser revertida por Sarkhan Vol, tornou-se o carcereiro eterno de Bolas.',
    deeds: [
      { era: 'Zendikar Antiga', title: 'Prisão dos Eldrazi', description: 'Projetou a rede de edros que manteve os três titãs Eldrazi adormecidos por milênios.' },
      { era: 'Guerra da Centelha', title: 'Carcereiro de Bolas', description: 'Removeu o nome e o poder de Bolas, prendendo-o consigo no Reino da Meditação.' },
    ],
    allies: [
      { id: 'sorin', name: 'Sorin Markov', relation: 'Antigo Aliado', reason: 'Colaboraram juntos no aprisionamento dos Eldrazi, apesar das divergências posteriores.' },
      { id: 'sarkhan', name: 'Sarkhan Vol', relation: 'Salvador Temporal', reason: 'Sarkhan voltou no tempo em Tarkir para salvar a vida de Ugin.' },
    ],
    rivals: [
      { id: 'nicol_bolas', name: 'Nicol Bolas', relation: 'Irmão Gêmeo & Rival Eterno', reason: 'Bolas matou Ugin em Tarkir no passado original e tentou dominar todo o Multiverso.' },
    ],
    signatureCards: ['Ugin, the Spirit Dragon', 'Ugin, the Ineffable', 'Ugin, Eye of the Storms'],
    scryfallQuery: 't:planeswalker t:ugin',
    matchKeywords: ['ugin'],
  },
  {
    id: 'sorin',
    name: 'Sorin Markov',
    title: 'O Senhor Vampiro de Innistrad',
    homePlane: 'Innistrad',
    colors: ['W', 'B'],
    sparkStatus: 'Desacesa (Omenpaths)',
    bio: 'Vampiro milenar de Innistrad que criou o anjo Avacyn para evitar que os vampiros exterminassem a humanidade. Frio e pragmático, acabou tendo que destruir sua própria criação quando Emrakul a corrompeu.',
    deeds: [
      { era: 'Innistrad', title: 'Criação e Destruição de Avacyn', description: 'Forjou Avacyn e o Helvault para proteger o equilíbrio de Innistrad; mais tarde a desfez quando enlouquecida por Emrakul.' },
      { era: 'Zendikar & Voto Carmesim', title: 'Selo Eldrazi & Resgate de Edgar', description: 'Ajudou Ugin e Nahiri a selar os Titãs Eldrazi milênios atrás e, na era moderna, invadiu a Mansão Voldaren para impedir o casamento forçado de Edgar Markov.' },
    ],
    allies: [
      { id: 'ugin', name: 'Ugin', relation: 'Aliado Pragmático', reason: 'Trabalharam juntos para selar os Eldrazi e impedir catástrofes planares.' },
    ],
    rivals: [
      { id: 'nahiri', name: 'Nahiri', relation: 'Nêmesis Mortal', reason: 'Sorin aprisionou Nahiri no Helvault por mil anos quando ela o cobrou sobre os Eldrazi; em vingança, Nahiri atraiu Emrakul para Innistrad.' },
    ],
    signatureCards: ['Sorin, Imperious Bloodlord', 'Sorin Markov', 'Sorin the Mirthless'],
    scryfallQuery: '(t:planeswalker t:sorin) OR name:"Sorin of House Markov"',
    matchKeywords: ['sorin'],
  },
  {
    id: 'nahiri',
    name: 'Nahiri',
    title: 'A Litomante',
    homePlane: 'Zendikar',
    colors: ['W', 'R'],
    sparkStatus: 'Desacesa (Omenpaths)',
    bio: 'Kor antiga Planeswalker que dedicou sua imortalidade a vigiar a prisão dos Eldrazi em Zendikar. Após ser traída e presa por Sorin no Helvault, consumiu-se em uma guerra de vingança.',
    deeds: [
      { era: 'Zendikar Antiga', title: 'Guardiã da Rede de Edros', description: 'Moldou milhares de edros litomânticos por séculos para conter Ulamog, Kozilek e Emrakul sob a superfície de Zendikar.' },
      { era: 'Sombras em Innistrad', title: 'Vingança contra Sorin', description: 'Alinhou linhas de força com criptólitos em Innistrad para atrair Emrakul e destruir a mansão Markov.' },
      { era: 'Marcha das Máquinas', title: 'Completação e Queda do Núcleo', description: 'Foi completada pelos phyrexianos em Zendikar, mas recuperou sua humanidade após ter sua centelha removida, jurando expulsar todos os Planeswalkers de seu plano.' },
    ],
    allies: [
      { id: 'ugin', name: 'Ugin', relation: 'Mentor', reason: 'Ugin a escolheu como guardiã da rede de edros em Zendikar.' },
    ],
    rivals: [
      { id: 'sorin', name: 'Sorin Markov', relation: 'Inimigo Jurado', reason: 'Sentiu-se traída quando Sorin ignorou o despertar dos Eldrazi e a prendeu no Helvault por séculos.' },
      { id: 'nissa', name: 'Nissa Revane', relation: 'Rival em Zendikar', reason: 'Entraram em conflito direto sobre como curar Zendikar após os Eldrazi.' },
    ],
    signatureCards: ['Nahiri, the Harbinger', 'Nahiri, Heir of the Ancients', 'Nahiri, Forged in Fury'],
    scryfallQuery: 't:planeswalker t:nahiri',
    matchKeywords: ['nahiri'],
  },
  {
    id: 'vraska',
    name: 'Vraska',
    title: 'A Rainha Górgona',
    homePlane: 'Ravnica',
    colors: ['B', 'G'],
    sparkStatus: 'Desacesa (Omenpaths)',
    bio: 'Górgona dos Golgari de Ravnica que despertou sua centelha após ser brutalmente perseguida pelos Azorius. Embora tenha servido a Nicol Bolas sob promessas de poder, apaixonou-se por Jace e ajudou a salvar Ravnica.',
    deeds: [
      { era: 'Ixalan', title: 'Capitã Pirata & Aliança', description: 'Comandou o navio Beligerante e construiu uma confiança genuína com Jace antes da Guerra da Centelha.' },
      { era: 'Marcha das Máquinas & Thunder Junction', title: 'Completação, Cura e Ruptura', description: 'Foi completada em Nova Phyrexia, mas curada pelo Halo de Jace e Elspeth. Desiludida com o Multiverso pós-Omenpaths, uniu-se a Jace para buscar Loot.' },
    ],
    allies: [
      { id: 'jace', name: 'Jace Beleren', relation: 'Parceiro & Amor', reason: 'Jace aceitou quem ela era sem julgamentos e nunca abandonou sua busca por ela após a invasão phyrexiana.' },
      { id: 'ral', name: 'Ral Zarek', relation: 'Aliado em Ravnica', reason: 'Ajudou na resistência contra os planos de Bolas após recuperar suas memórias.' },
    ],
    rivals: [
      { id: 'nicol_bolas', name: 'Nicol Bolas', relation: 'Ex-Mestre Traído', reason: 'Bolas a usou para matar Isperia e assumir os Golgari como peão na Guerra da Centelha.' },
    ],
    signatureCards: ['Vraska, Golgari Queen', 'Vraska, Relic Seeker', 'Vraska, Betrayal\'s Sting'],
    scryfallQuery: '(t:planeswalker t:vraska) OR name:"Vraska, the Silencer"',
    matchKeywords: ['vraska'],
  },
  {
    id: 'ral',
    name: 'Ral Zarek',
    title: 'O Mago das Tempestades Izzet',
    homePlane: 'Ravnica',
    colors: ['U', 'R'],
    sparkStatus: 'Ativa',
    bio: 'Gênio tempestuoso da Liga Izzet em Ravnica e sucessor de Niv-Mizzet como líder de guilda. Manteve sua centelha ativa na Era dos Omenpaths e viajou para Bloomburrow.',
    deeds: [
      { era: 'Guerra da Centelha', title: 'Projeto Relâmpago', description: 'Construiu o Farol Interplanar sem saber da armadilha de Bolas, mas depois ajudou a ressuscitar Niv-Mizzet.' },
      { era: 'Bloomburrow', title: 'Investigação dos Omenpaths', description: 'Atravessou um Omenpath para Bloomburrow, assumindo a forma de uma lontra elemental para rastrear anomalias.' },
    ],
    allies: [
      { id: 'jace', name: 'Jace Beleren', relation: 'Rivalidade Amigável', reason: 'Apesar de competir pelo Pacto das Guildas, respeita Jace e lutou ao seu lado.' },
      { name: 'Tomik Vrona', relation: 'Marido', reason: 'Seu relacionamento secreto entre guildas (Izzet e Orzhov) tornou-se símbolo de união em Ravnica.' },
    ],
    rivals: [
      { id: 'tezzeret', name: 'Tezzeret', relation: 'Inimigo', reason: 'Tezzeret roubou segredos tecnológicos de Ravnica para Bolas.' },
    ],
    signatureCards: ['Ral, Izzet Viceroy', 'Ral, Storm Conduit', 'Ral, Crackling Wit'],
    scryfallQuery: '(t:planeswalker t:ral) OR name:"Ral, Monsoon Mage"',
    matchKeywords: ['ral'],
  },
  {
    id: 'kaya',
    name: 'Kaya Cassir',
    title: 'A Assassina de Fantasmas',
    homePlane: 'Tolvada',
    colors: ['W', 'B'],
    sparkStatus: 'Desacesa (Omenpaths)',
    bio: 'Assassina capaz de atravessar matéria sólida e matar espíritos. Tornou-se líder da guilda Orzhov para libertar os endividados após a morte do Obzedat e atuou na linha de frente contra Nova Phyrexia.',
    deeds: [
      { era: 'Ravnica', title: 'Queda do Obzedat', description: 'Eliminou os fantasmas do Conselho Fantasma Orzhov e assumiu o comando da guilda.' },
      { era: 'Kaldheim & Phyrexia', title: 'Caçadora de Ameaças', description: 'Enfrentou Vorinclex em Kaldheim e liderou a força de ataque em Nova Phyrexia.' },
    ],
    allies: [
      { id: 'teferi', name: 'Teferi Akosa', relation: 'Aliado Próximo', reason: 'Parceiros de confiança em múltiplas missões entre planos.' },
      { id: 'kaito', name: 'Kaito Shizuki', relation: 'Aliado', reason: 'Lutaram juntos em Kamigawa e Nova Phyrexia.' },
    ],
    rivals: [
      { id: 'tezzeret', name: 'Tezzeret', relation: 'Alvo', reason: 'Perseguiu o envolvimento de Tezzeret com os pretores phyrexianos.' },
    ],
    signatureCards: ['Kaya, Orzhov Usurper', 'Kaya, Intangible Slayer', 'Kaya, Spirits\' Justice'],
    scryfallQuery: 't:planeswalker t:kaya',
    matchKeywords: ['kaya'],
  },
  {
    id: 'kaito',
    name: 'Kaito Shizuki',
    title: 'O Ninja Cibernético de Kamigawa',
    homePlane: 'Kamigawa',
    colors: ['U', 'B'],
    sparkStatus: 'Ativa',
    bio: 'Jovem ninja de Kamigawa com um drone tanuki chamado Himoto. Acendeu sua centelha ao tentar salvar sua amiga de infância, a Imperatriz Errante, e manteve sua centelha na Era dos Omenpaths.',
    deeds: [
      { era: 'Kamigawa: Dinastia Neon', title: 'Resgate da Imperatriz', description: 'Enfrentou Jin-Gitaxias e Tezzeret para estabilizar a centelha instável da Imperatriz Errante.' },
      { era: 'Duskmourn', title: 'Infiltração na Casa', description: 'Liderou o resgate de Nashi dentro do plano de terror de Duskmourn.' },
    ],
    allies: [
      { id: 'wanderer', name: 'A Imperatriz Errante', relation: 'Amiga de Infância', reason: 'Protegeu sua melhor amiga desde a infância em Kamigawa, mesmo quando ela perdeu o controle de sua centelha.' },
      { id: 'elspeth', name: 'Elspeth Tirel', relation: 'Aliada', reason: 'Combateram lado a lado em Nova Phyrexia.' },
    ],
    rivals: [
      { id: 'tezzeret', name: 'Tezzeret', relation: 'Inimigo', reason: 'Tezzeret traiu Kaito e capturou Tamiyo em Kamigawa para entregá-la a Jin-Gitaxias.' },
    ],
    signatureCards: ['Kaito Shizuki', 'Kaito, Dancing Shadow', 'Kaito, Bane of Nightmares'],
    scryfallQuery: 't:planeswalker t:kaito',
    matchKeywords: ['kaito'],
  },
  {
    id: 'wanderer',
    name: 'A Imperatriz Errante',
    title: 'A Espadachim Sem Nome',
    homePlane: 'Kamigawa',
    colors: ['W'],
    sparkStatus: 'Desacesa (Omenpaths)',
    bio: 'Imperatriz de Kamigawa cuja centelha defeituosa a fazia saltar aleatoriamente entre planos até ser estabilizada pelo Chip da Realidade. Após perder a centelha na Era dos Omenpaths, finalmente pôde descansar e governar seu povo.',
    deeds: [
      { era: 'Kamigawa: Dinastia Neon', title: 'Estabilização da Centelha', description: 'Enfrentou Jin-Gitaxias e salvou Kamigawa ao lado de Kaito.' },
      { era: 'Duskmourn', title: 'Resgate em Duskmourn', description: 'Entrou na Casa viva de Valgavoth para resgatar Nashi.' },
    ],
    allies: [
      { id: 'kaito', name: 'Kaito Shizuki', relation: 'Amigo & Protetor', reason: 'Kaito nunca desistiu de encontrá-la e salvá-la de seu exílio planar involuntário.' },
      { id: 'tyvar', name: 'Tyvar Kell', relation: 'Aliado de Batalha', reason: 'Lutaram juntos em Nova Phyrexia e Duskmourn.' },
    ],
    rivals: [
      { id: 'tezzeret', name: 'Tezzeret', relation: 'Inimigo', reason: 'Tezzeret manipulou o Chip da Realidade para seus próprios fins em Kamigawa.' },
    ],
    signatureCards: ['The Wandering Emperor', 'The Eternal Wanderer', 'The Wanderer'],
    scryfallQuery: 't:planeswalker t:wanderer OR name:"The Wandering Rescuer"',
    matchKeywords: ['wandering emperor', 'eternal wanderer', 'the wanderer'],
  },
  {
    id: 'tamiyo',
    name: 'Tamiyo',
    title: 'A Sábia da Lua',
    homePlane: 'Kamigawa',
    colors: ['W', 'U', 'G'],
    sparkStatus: 'Falecido / Sacrificada',
    bio: 'Estudiosa soratami de Kamigawa que viajava pelos planos apenas para observar e registrar histórias em seus pergaminhos. Foi a primeira Planeswalker completada por Phyrexia, mas deixou um pergaminho-memória vivo para proteger sua família e Nashi.',
    deeds: [
      { era: 'Innistrad', title: 'Selo da Lua de Prata', description: 'Ajudou a Sentinela a selar Emrakul na lua de Innistrad usando seus pergaminhos proibidos.' },
      { era: 'Kamigawa & Phyrexia', title: 'Legado de Histórias', description: 'Mesmo após cair em Nova Phyrexia, sua essência espiritual sobreviveu como uma história viva ao lado de seu filho adotivo Nashi.' },
    ],
    allies: [
      { id: 'jace', name: 'Jace Beleren', relation: 'Colega Estudioso', reason: 'Trabalharam juntos para desvendar os mistérios lunares de Innistrad.' },
      { id: 'narset', name: 'Narset', relation: 'Amiga do Círculo de Histórias', reason: 'Narset fazia parte do círculo literário de Tamiyo em Kamigawa.' },
    ],
    rivals: [
      { id: 'tezzeret', name: 'Tezzeret', relation: 'Algoz', reason: 'Tezzeret a capturou em Kamigawa e a entregou para Jin-Gitaxias completá-la.' },
    ],
    signatureCards: ['Tamiyo, the Moon Sage', 'Tamiyo, Field Researcher', 'Tamiyo, Compleated Sage'],
    scryfallQuery: '(t:planeswalker t:tamiyo) OR name:"Tamiyo, Inquisitive Student"',
    matchKeywords: ['tamiyo'],
  },
  {
    id: 'tezzeret',
    name: 'Tezzeret',
    title: 'O Artífice da Ponte Planar',
    homePlane: 'Alara (Esper)',
    colors: ['U', 'B'],
    sparkStatus: 'Ativa',
    bio: 'Mago artífice de Esper obcecado por poder e aprimoramento metálico. Serviu a Nicol Bolas e depois aos Phyrexianos, mas sempre tramando sua própria liberdade — chegando a obter um novo corpo de darksteel indestrutível.',
    deeds: [
      { era: 'Kaladesh & Guerra', title: 'Ponte Planar', description: 'Incorporou a Ponte Planar em seu próprio corpo para transportar o exército Eterno de Bolas entre planos.' },
      { era: 'Nova Phyrexia', title: 'Corpo de Darksteel', description: 'Negociou com Elesh Norn para receber um corpo indestrutível de darksteel antes de abandonar Phyrexia à própria sorte.' },
    ],
    allies: [
      { id: 'nicol_bolas', name: 'Nicol Bolas', relation: 'Ex-Mestre', reason: 'Tezzeret o serviu por sobrevivência, mas celebrou em segredo a derrota do dragão.' },
    ],
    rivals: [
      { id: 'jace', name: 'Jace Beleren', relation: 'Arquienimigo', reason: 'Jace destruiu a mente de Tezzeret no Consórcio Infinito, iniciando uma rivalidade eterna.' },
      { id: 'kaito', name: 'Kaito Shizuki', relation: 'Inimigo', reason: 'Entrou em conflito direto em Kamigawa ao capturar Tamiyo.' },
    ],
    signatureCards: ['Tezzeret, Agent of Bolas', 'Tezzeret, Master of the Bridge', 'Tezzeret the Seeker'],
    scryfallQuery: 't:planeswalker t:tezzeret',
    matchKeywords: ['tezzeret'],
  },
  {
    id: 'garruk',
    name: 'Garruk Wildspeaker',
    title: 'O Predador Supremo',
    homePlane: 'Desconhecido',
    colors: ['G', 'B'],
    sparkStatus: 'Desacesa (Omenpaths)',
    bio: 'Um dos maiores predadores do Multiverso, capaz de invocar feras colossais. Foi amaldiçoado por Liliana com o Véu Metálico até ser curado em Eldraine pelo Caldeirão da Eternidade.',
    deeds: [
      { era: 'Pós-Emenda', title: 'A Maldição do Véu Metálico', description: 'Após ser amaldiçoado por Liliana, tornou-se um caçador implacável de Planeswalkers por vários planos.' },
      { era: 'Trono de Eldraine', title: 'A Cura no Caldeirão', description: 'Após ser enfeitiçado por Oko, foi mergulhado no Caldeirão da Eternidade e finalmente purificado da maldição do Véu.' },
    ],
    allies: [
      { name: 'Will & Rowan Kenrith', relation: 'Protegidos', reason: 'Após ser curado em Eldraine, jurou proteger os gêmeos Kenrith.' },
    ],
    rivals: [
      { id: 'liliana', name: 'Liliana Vess', relation: 'Algoz', reason: 'Liliana usou o Véu Metálico contra Garruk, quase destruindo sua sanidade por anos.' },
      { id: 'oko', name: 'Oko', relation: 'Manipulador', reason: 'Oko o escravizou brevemente em Eldraine com magia feérica.' },
    ],
    signatureCards: ['Garruk Wildspeaker', 'Garruk, Apex Predator', 'Garruk, Cursed Huntsman'],
    scryfallQuery: 't:planeswalker t:garruk',
    matchKeywords: ['garruk'],
  },
  {
    id: 'sarkhan',
    name: 'Sarkhan Vol',
    title: 'O Xamã dos Dragões',
    homePlane: 'Tarkir',
    colors: ['U', 'R', 'G'],
    sparkStatus: 'Desacesa (Omenpaths)',
    bio: 'Guerreiro de Tarkir fascinado pela majestade dos dragões. Serviu a Nicol Bolas por anos, mas encontrou seu verdadeiro propósito ao viajar no tempo para salvar Ugin e restaurar os dragões em Tarkir.',
    deeds: [
      { era: 'Tarkir', title: 'Reescrita da História', description: 'Salvou Ugin no passado de Tarkir, permitindo a sobrevivência dos dragões no presente.' },
      { era: 'Guerra da Centelha & Dragonstorm', title: 'Fúria Dracônica', description: 'Lutou contra Nicol Bolas em Ravnica e, anos depois, enfrentou as tempestades dracônicas interplanares em Tarkir.' },
    ],
    allies: [
      { id: 'ugin', name: 'Ugin', relation: 'Ídolo & Mestre', reason: 'A voz de Ugin guiou Sarkhan de volta a Tarkir para corrigir a linha do tempo.' },
      { id: 'narset', name: 'Narset', relation: 'Aliada', reason: 'Narset o ajudou a alcançar o Nexus de Ugin em Tarkir.' },
    ],
    rivals: [
      { id: 'nicol_bolas', name: 'Nicol Bolas', relation: 'Ex-Mestre Abusivo', reason: 'Bolas o enlouqueceu e o usou para quebrar o selo do Olho de Ugin.' },
    ],
    signatureCards: ['Sarkhan Unbroken', 'Sarkhan, Fireblood', 'Sarkhan the Masterless'],
    scryfallQuery: '(t:planeswalker t:sarkhan) OR name:"Sarkhan, Soul Aflame"',
    matchKeywords: ['sarkhan'],
  },
  {
    id: 'narset',
    name: 'Narset',
    title: 'A Iluminada de Jeskai',
    homePlane: 'Tarkir',
    colors: ['W', 'U', 'R'],
    sparkStatus: 'Desacesa (Omenpaths)',
    bio: 'Mestra monge de Tarkir que alcançou a iluminação ao descobrir a verdade oculta sobre os dragões. Na nova linha do tempo, tornou-se Planeswalker e hoje lidera os esforços de reconstrução em Tarkir.',
    deeds: [
      { era: 'Tarkir', title: 'Caminho da Iluminação', description: 'Sacrificou-se na linha do tempo original para que Sarkhan pudesse salvar Ugin; na nova linha do tempo, ascendeu como Planeswalker.' },
      { era: 'Tarkir: Dragonstorm', title: 'Liderança dos Clãs & Tempestades', description: 'Sem sua centelha após a Era dos Omenpaths, guiou o povo de Tarkir em meio às tempestades dracônicas interplanares.' },
    ],
    allies: [
      { id: 'sarkhan', name: 'Sarkhan Vol', relation: 'Aliado', reason: 'Compartilharam a busca pela verdadeira história de Tarkir.' },
      { id: 'tamiyo', name: 'Tamiyo', relation: 'Amiga do Círculo', reason: 'Trocavam pergaminhos e sabedoria interplanar.' },
    ],
    rivals: [
      { id: 'nicol_bolas', name: 'Nicol Bolas', relation: 'Inimigo', reason: 'Lutou contra os exércitos de Bolas na Guerra da Centelha.' },
    ],
    signatureCards: ['Narset, Parter of Veils', 'Narset Transcendent', 'Narset of the Ancient Way'],
    scryfallQuery: '(t:planeswalker t:narset) OR name:"Narset, Enlightened Exile"',
    matchKeywords: ['narset'],
  },
  {
    id: 'vivien',
    name: 'Vivien Reid',
    title: 'A Guardiã do Arco-Arca',
    homePlane: 'Skalla',
    colors: ['G'],
    sparkStatus: 'Desacesa (Omenpaths)',
    bio: 'Sobrevivente de Skalla, plano destruído por Nicol Bolas. Carrega o Arco-Arca, capaz de invocar os espíritos das criaturas extintas de seu mundo natal.',
    deeds: [
      { era: 'Guerra da Centelha', title: 'Vingança por Skalla', description: 'Usou o Arco-Arca para liberar os espíritos extintos de seu mundo natal contra os Eternos de Nicol Bolas.' },
      { era: 'Ikoria & Nova Capenna', title: 'Defesa da Vida Selvagem', description: 'Ajudou a desvendar os segredos de Ikoria contra Lukka e lutou ao lado de Elspeth contra Urabrask em Nova Capenna.' },
    ],
    allies: [
      { id: 'elspeth', name: 'Elspeth Tirel', relation: 'Aliada', reason: 'Lutaram juntas contra Urabrask e os infiltrados phyrexianos em Nova Capenna.' },
    ],
    rivals: [
      { id: 'nicol_bolas', name: 'Nicol Bolas', relation: 'Destruidor de seu Mundo', reason: 'Bolas aniquilou Skalla, motivando a cruzada de Vivien.' },
    ],
    signatureCards: ['Vivien, Monsters\' Advocate', 'Vivien Reid', 'Vivien, Champion of the Wilds'],
    scryfallQuery: 't:planeswalker t:vivien',
    matchKeywords: ['vivien'],
  },
  {
    id: 'wrenn',
    name: 'Wrenn',
    title: 'A Dríade dos Bosques Flamejantes',
    homePlane: 'Desconhecido',
    colors: ['G', 'R'],
    sparkStatus: 'Falecido / Sacrificada',
    bio: 'Dríade capaz de se fundir com grandes elementais arbóreos (Six, Seven, Eight). Na Marcha das Máquinas, fundiu-se à Árvore-Mundo Quebra-Reinos para conectar Zhalfir e salvar o Multiverso, partindo como semente.',
    deeds: [
      { era: 'Innistrad: Caçada da Meia-Noite', title: 'Defesa do Celestus', description: 'Unida ao elemental Seven, protegeu o ritual do Celestus contra os lobisomens de Innistrad.' },
      { era: 'Marcha das Máquinas', title: 'Fusão com o Quebra-Reinos', description: 'Usou seu fogo interior para reconectar Zhalfir à realidade e isolar Nova Phyrexia.' },
    ],
    allies: [
      { id: 'teferi', name: 'Teferi Akosa', relation: 'Parceiro de Sacrifício', reason: 'Teferi confiou a ela a missão impossível de trazer Zhalfir de volta.' },
      { id: 'chandra', name: 'Chandra Nalaar', relation: 'Aliada', reason: 'Chandra a protegeu durante a investida final até o Quebra-Reinos.' },
    ],
    rivals: [
      { name: 'Elesh Norn', relation: 'Inimiga', reason: 'Wrenn destruiu os planos de invasão de Norn ao assumir o controle do Quebra-Reinos.' },
    ],
    signatureCards: ['Wrenn and Six', 'Wrenn and Seven', 'Wrenn and Realmbreaker'],
    scryfallQuery: 't:planeswalker t:wrenn',
    matchKeywords: ['wrenn'],
  },
  {
    id: 'oko',
    name: 'Oko',
    title: 'O Ladrão de Coroas',
    homePlane: 'Plano Feérico Desconhecido',
    colors: ['U', 'G'],
    sparkStatus: 'Desacesa (Omenpaths)',
    bio: 'Metamorfo feérico anarquista que odeia governantes e ordem rígida. Causou caos em Eldraine ao transformar o Rei Kenrith em um alce e depois liderou o assalto ao cofre Fomori em Thunder Junction.',
    deeds: [
      { era: 'Eldraine & Thunder Junction', title: 'Rei Alce & O Grande Assalto', description: 'Desencadeou uma guerra em Eldraine e reuniu uma gangue de vilões para roubar Maag Taranau, o cofre de Akul.' },
      { era: 'Lorwyn Eclipsed (2026)', title: 'A Peça em Maralen', description: 'Voltou a Lorwyn-Shadowmoor ao saber que Oona caíra, achou Maralen reinando em Glen Elendra e, para enganá-la, atraiu calouros de Strixhaven ao plano; eles despertaram Isilu antes da hora e Shadowmoor se espalhou de forma antinatural.' },
    ],
    allies: [
      { id: 'vraska', name: 'Vraska', relation: 'Parceira de Assalto', reason: 'Recrutou Vraska para sua equipe em Thunder Junction.' },
    ],
    rivals: [
      { id: 'garruk', name: 'Garruk Wildspeaker', relation: 'Ex-Vítima', reason: 'Escravizou Garruk como guarda-costas em Eldraine.' },
      { name: 'Kellan', relation: 'Filho Distante', reason: 'Seu próprio filho Kellan o enfrentou em Thunder Junction para impedir seus planos.' },
    ],
    signatureCards: ['Oko, Thief of Crowns', 'Oko, the Ringleader', 'Oko, the Trickster'],
    scryfallQuery: 't:planeswalker t:oko',
    matchKeywords: ['oko'],
  },
  {
    id: 'tyvar',
    name: 'Tyvar Kell',
    title: 'O Príncipe Elfo de Kaldheim',
    homePlane: 'Kaldheim',
    colors: ['B', 'G'],
    sparkStatus: 'Desacesa (Omenpaths)',
    bio: 'Elfo carismático, destemido e um tanto vaidoso de Kaldheim, capaz de transmutar seu corpo no material que toca. Lutou em Nova Phyrexia e ajudou a resgatar sobreviventes em Duskmourn.',
    deeds: [
      { era: 'Kaldheim', title: 'Duelo contra Tibalt', description: 'Enfrentou Tibalt e os invasores em Kaldheim para proteger os elfos e a Árvore-Mundo.' },
      { era: 'Marcha das Máquinas & Duskmourn', title: 'Campeão dos Reinos', description: 'Lutou na vanguarda da invasão em Nova Phyrexia e ajudou Kaito a resgatar sobreviventes nos corredores mortais de Duskmourn.' },
    ],
    allies: [
      { id: 'kaito', name: 'Kaito Shizuki', relation: 'Companheiro de Missão', reason: 'Lutaram lado a lado em Nova Phyrexia e Duskmourn.' },
      { id: 'wanderer', name: 'A Imperatriz Errante', relation: 'Aliada', reason: 'Formaram dupla de combate contra os horrores da Casa.' },
    ],
    rivals: [
      { name: 'Tibalt', relation: 'Rival em Kaldheim', reason: 'Tibalt espalhou o caos em Kaldheim usando a Espada dos Reinos.' },
    ],
    signatureCards: ['Tyvar Kell', 'Tyvar, Jubilant Brawler', 'Tyvar, the Pummeler'],
    scryfallQuery: '(t:planeswalker t:tyvar) OR name:"Tyvar, the Pummeler"',
    matchKeywords: ['tyvar'],
  },
  {
    id: 'quintorius',
    name: 'Quintorius Kand',
    title: 'O Arqueólogo Loxodon',
    homePlane: 'Arcavios (Strixhaven)',
    colors: ['W', 'R'],
    sparkStatus: 'Ativa',
    bio: 'Estudante de História de Lorehold em Strixhaven fascinado por ruínas antigas. Acendeu sua centelha nas profundezas das Cavernas Perdidas de Ixalan ao descobrir os segredos do Império Fomori.',
    deeds: [
      { era: 'Strixhaven', title: 'Defesa de Lorehold', description: 'Ajudou a defender a Universidade de Strixhaven contra o culto Oriq e a invasão phyrexiana.' },
      { era: 'Cavernas Perdidas de Ixalan', title: 'Ignição nas Profundezas', description: 'Despertou sua centelha ao desvendar tecnologia ancestral Fomori sob Ixalan.' },
    ],
    allies: [
      { id: 'liliana', name: 'Liliana Vess', relation: 'Professora', reason: 'Estudou em Strixhaven sob orientação do corpo docente incluindo a Professora Ônix.' },
    ],
    rivals: [
      { name: 'Aclazotz', relation: 'Ameaça Antiga', reason: 'Enfrentou os cultistas do deus-morcego nas profundezas de Ixalan.' },
    ],
    signatureCards: ['Quintorius Kand', 'Quintorius, Loremaster', 'Quintorius, Field Historian'],
    scryfallQuery: '(t:planeswalker t:quintorius) OR name:"Quintorius, Loremaster"',
    matchKeywords: ['quintorius'],
  },
  {
    id: 'ashiok',
    name: 'Ashiok',
    title: 'O Tecelão de Pesadelos',
    homePlane: 'Desconhecido',
    colors: ['U', 'B'],
    sparkStatus: 'Desacesa (Omenpaths)',
    bio: 'Ser enigmático de gênero indefinido que se alimenta do medo e dos pesadelos de mortais e deuses. Ajudou Elspeth acidentalmente em Theros ao invadir seus sonhos e depois explorou Nova Phyrexia para estudar Elesh Norn.',
    deeds: [
      { era: 'Theros: Além da Morte', title: 'Forja dos Pesadelos', description: 'Invadiu os sonhos de Elspeth no Submundo, permitindo que ela manifestasse a Lança Sombria.' },
      { era: 'Nova Phyrexia & Eldraine', title: 'Arquitetura do Medo', description: 'Criou pesadelos reais para Elesh Norn e, disfarçado em Eldraine, manipulou o Sono Amaldiçoado para colher medos.' },
    ],
    allies: [
      { name: 'Eriette (Aliança Temporária)', relation: 'Cúmplice em Eldraine', reason: 'Ashiok colaborou com a bruxa Eriette em Eldraine para amplificar o Sono Amaldiçoado e se alimentar dos pesadelos do reino.' },
    ],
    rivals: [
      { id: 'elspeth', name: 'Elspeth Tirel', relation: 'Alvo de Estudo', reason: 'Usou os pesadelos de Elspeth em Theros como experimento, forjando involuntariamente a Lança Sombria.' },
    ],
    signatureCards: ['Ashiok, Nightmare Weaver', 'Ashiok, Dream Render', 'Ashiok, Wicked Manipulator'],
    scryfallQuery: 't:planeswalker t:ashiok',
    matchKeywords: ['ashiok'],
  },
  {
    id: 'freyalise',
    name: 'Freyalise',
    title: 'A Deusa Elfa de Llanowar',
    homePlane: 'Dominária',
    colors: ['G'],
    sparkStatus: 'Falecido / Sacrificada',
    bio: 'Uma das antigas Planeswalkers (Oldwalkers) mais poderosas de Dominária. Encerrou a Era Glacial com o Feitiço Mundial, integrou os Nove Titãs de Urza contra Phyrexia e sacrificou sua vida em A Emenda para selar a fenda temporal de Skyshroud.',
    deeds: [
      { era: 'Era Glacial', title: 'O Feitiço Mundial', description: 'Derreteu as geleiras de Dominária e rompeu a Fragmentação dos Doze Mundos.' },
      { era: 'Espiral Temporal', title: 'Sacrifício em Skyshroud', description: 'Doou sua centelha e existência para fechar a fenda temporal sobre a floresta de Skyshroud.' },
    ],
    allies: [
      { id: 'urza', name: 'Urza', relation: 'Aliada nos Nove Titãs', reason: 'Uniu-se a Urza contra Yawgmoth, apesar de reprovar seus sacrifícios frios.' },
      { id: 'windgrace', name: 'Lorde Windgrace', relation: 'Companheiro Oldwalker', reason: 'Ambos lutaram pela proteção das terras selvagens de Dominária.' },
    ],
    rivals: [
      { name: 'Lim-Dûl', relation: 'Necromante Inimigo', reason: 'Enfrentou os exércitos mortos-vivos de Lim-Dûl durante a Era Glacial.' },
    ],
    signatureCards: ['Freyalise, Llanowar\'s Fury', 'Freyalise\'s Winds', 'Eladamri\'s Call'],
    scryfallQuery: 't:planeswalker t:freyalise OR name:"Freyalise"',
    matchKeywords: ['freyalise'],
  },
  {
    id: 'serra',
    name: 'Serra',
    title: 'A Criadora dos Anjos',
    homePlane: 'Desconhecido (Criadora do Reino de Serra)',
    colors: ['W'],
    sparkStatus: 'Falecido / Sacrificada',
    bio: 'Planeswalker benevolente da era antiga que forjou um plano artificial de mana branco puro habitado por anjos — o Reino de Serra. Após fugir da guerra com seu marido Feroz em Ulgrotha, decidiu partir em paz em Dominária após a morte dele.',
    deeds: [
      { era: 'Era Antiga', title: 'Criação do Reino de Serra', description: 'Moldou um santuário celestial sustentado por mana branco e habitado por anjos.' },
      { era: 'Ulgrotha', title: 'Proteção de Homelands', description: 'Ensinou os povos de Ulgrotha e inspirou a Igreja de Serra antes da queda do plano.' },
    ],
    allies: [
      { name: 'Feroz', relation: 'Marido', reason: 'Compartilhou seu ideal de paz e proteção em Ulgrotha até a morte dele.' },
    ],
    rivals: [
      { name: 'Barão Sengir', relation: 'Ameaça em Ulgrotha', reason: 'O domínio sombrio de Sengir opunha-se diretamente à luz ensinada por Serra.' },
    ],
    signatureCards: ['Serra the Benevolent', 'Serra Angel', 'Serra\'s Sanctum'],
    scryfallQuery: 't:planeswalker t:serra OR name:"Serra the Benevolent"',
    matchKeywords: ['serra the benevolent', 'serra angel'],
  },
  {
    id: 'windgrace',
    name: 'Lorde Windgrace',
    title: 'O Guardião de Urborg',
    homePlane: 'Dominária (Urborg)',
    colors: ['B', 'R', 'G'],
    sparkStatus: 'Falecido / Sacrificada',
    bio: 'Guerreiro pantera (viashino/cat-folk antigo) e um dos Nove Titãs de Urza. Protegeu os pântanos de Urborg contra Phyrexia e sacrificou sua própria essência durante A Emenda para selar a fenda temporal de Urborg.',
    deeds: [
      { era: 'Invasão Phyrexiana', title: 'Os Nove Titãs', description: 'Lutou dentro de Phyrexia contra as forças de Yawgmoth.' },
      { era: 'Espiral Temporal', title: 'Selo de Urborg', description: 'Deu sua vida e centelha para fechar a fenda de Urborg durante A Emenda.' },
    ],
    allies: [
      { id: 'freyalise', name: 'Freyalise', relation: 'Aliada', reason: 'Cooperaram na defesa de Dominária durante a Invasão e A Emenda.' },
    ],
    rivals: [
      { name: 'Yawgmoth', relation: 'Arquienimigo', reason: 'Odieou toda a corrupção mecânica de Phyrexia contra sua terra natal.' },
    ],
    signatureCards: ['Lord Windgrace', 'Soul of Windgrace', 'Windgrace\'s Judgment'],
    scryfallQuery: 't:planeswalker t:windgrace OR name:"Soul of Windgrace"',
    matchKeywords: ['windgrace'],
  },
  {
    id: 'jeska',
    name: 'Jeska',
    title: 'Phage, Karona & A Salvadora da Emenda',
    homePlane: 'Dominária (Otária)',
    colors: ['R'],
    sparkStatus: 'Falecido / Sacrificada',
    bio: 'Irmã de Kamahl em Otária. Foi transformada na intocável Phage pelo Braids e fundida à falsa deusa Karona antes de ascender como Planeswalker. No clímax de Espiral Temporal, sacrificou-se para selar a última fenda temporal do Multiverso.',
    deeds: [
      { era: 'Odisseia & Investida', title: 'Phage e Karona', description: 'Sobreviveu à corrupção da Cabala e emergiu com sua centelha acesa por Karn.' },
      { era: 'Espiral Temporal', title: 'A Emenda Final', description: 'Sacrificou sua vida para fechar a fenda de Otária, completando A Emenda e salvando o Multiverso.' },
    ],
    allies: [
      { id: 'karn', name: 'Karn', relation: 'Mentor', reason: 'Karn guiou Jeska após sua ascensão como Planeswalker.' },
      { id: 'teferi', name: 'Teferi Akosa', relation: 'Aliado em A Emenda', reason: 'Trabalharam juntos para estabilizar Dominária.' },
    ],
    rivals: [
      { name: 'Cabal / Braids', relation: 'Algozes', reason: 'A Cabala a transformou em Phage contra sua vontade.' },
    ],
    signatureCards: ['Jeska, Thrice Reborn', 'Phage the Untouchable', 'Jeska\'s Will'],
    scryfallQuery: 't:planeswalker t:jeska OR name:"Jeska, Warrior Adept" OR name:"Phage the Untouchable"',
    matchKeywords: ['jeska'],
  },
  {
    id: 'venser',
    name: 'Venser',
    title: 'O Artífice Peregrino',
    homePlane: 'Dominária (Urborg)',
    colors: ['W', 'U'],
    sparkStatus: 'Falecido / Sacrificada',
    bio: 'Jovem artífice genial de Urborg especializado em teleporte e motores planares. Acompanhou Elspeth e Koth até o núcleo de Nova Phyrexia e sacrificou sua própria vida e centelha para purificar o coração de Karn.',
    deeds: [
      { era: 'Espiral Temporal', title: 'Ignição da Centelha', description: 'Ajudou Teferi e Jhoira a fechar fendas usando sua máquina de teleporte.' },
      { era: 'Nova Phyrexia', title: 'O Sacrifício por Karn', description: 'Transferiu seu próprio coração imune e sua centelha para curar Karn da corrupção phyrexiana.' },
    ],
    allies: [
      { id: 'karn', name: 'Karn', relation: 'Salvo por Venser', reason: 'Venser deu a própria vida para libertar Karn do controle phyrexiano.' },
      { id: 'koth', name: 'Koth of the Hammer', relation: 'Parceiro de Missão', reason: 'Koth recrutou Venser para resgatar Karn em Mirrodin.' },
      { id: 'elspeth', name: 'Elspeth Tirel', relation: 'Aliada', reason: 'Lutaram juntos no núcleo de Nova Phyrexia.' },
    ],
    rivals: [
      { name: 'Elesh Norn', relation: 'Inimiga', reason: 'Os Pretores phyrexianos destruíram o mundo que ele tentou salvar.' },
    ],
    signatureCards: ['Venser, the Sojourner', 'Venser, Shaper Savant', 'Venser, Corpse Puppet'],
    scryfallQuery: '(t:planeswalker t:venser) OR name:"Venser, Shaper Savant" OR name:"Venser, Corpse Puppet"',
    matchKeywords: ['venser'],
  },
  {
    id: 'koth',
    name: 'Koth of the Hammer',
    title: 'O Geomante da Resistência',
    homePlane: 'Mirrodin (Nova Phyrexia)',
    colors: ['R'],
    sparkStatus: 'Desacesa (Omenpaths)',
    bio: 'Vulshok de Mirrodin cuja centelha acendeu ao ver sua terra natal ser corrompida pelo óleo phyrexiano. Recusou-se a abandonar seu povo, liderando a resistência mirraniana por anos até a queda final de Nova Phyrexia.',
    deeds: [
      { era: 'Cicatrizes de Mirrodin', title: 'Resgate de Karn', description: 'Recrutou Elspeth e Venser para libertar Karn do núcleo phyrexiano.' },
      { era: 'Marcha das Máquinas', title: 'Sobrevivente da Resistência', description: 'Guiou os heróis na invasão final e sobreviveu para reconstruir os sobreviventes mirranianos em Zhalfir.' },
    ],
    allies: [
      { id: 'elspeth', name: 'Elspeth Tirel', relation: 'Irmã de Batalha', reason: 'Lutaram lado a lado desde o cerco inicial de Mirrodin.' },
      { id: 'venser', name: 'Venser', relation: 'Amigo Sacrificado', reason: 'Nunca esqueceu o sacrifício de Venser por Karn.' },
      { id: 'karn', name: 'Karn', relation: 'Aliado', reason: 'Cooperaram para conter e destruir Nova Phyrexia.' },
    ],
    rivals: [
      { name: 'Elesh Norn & Urabrask', relation: 'Invasores', reason: 'Os Pretores exterminaram quase toda a população mirraniana.' },
    ],
    signatureCards: ['Koth of the Hammer', 'Koth, Fire of Resistance', 'Koth\'s Courier'],
    scryfallQuery: 't:planeswalker t:koth',
    matchKeywords: ['koth'],
  },
  {
    id: 'arlinn',
    name: 'Arlinn Kord',
    title: 'A Protetora Licantropa',
    homePlane: 'Innistrad',
    colors: ['R', 'G'],
    sparkStatus: 'Desacesa (Omenpaths)',
    bio: 'Arcanjo-devota humana de Innistrad que se tornou lobisomem e acendeu sua centelha. Dedicou-se a proteger tanto humanos quanto lobisomens, liderando a busca pela Chave de Prata Lunar em Caçada da Meia-Noite.',
    deeds: [
      { era: 'Sombras em Innistrad', title: 'Guardiã de Kessig', description: 'Defendeu vilarejos humanos e matilhas de lobisomens contra os horrores Eldrazi durante a loucura de Avacyn.' },
      { era: 'Innistrad: Caçada da Meia-Noite', title: 'Restauração do Celestus', description: 'Reuniu Teferi, Chandra, Kaya e Wrenn para impedir que a noite eterna consumisse Innistrad.' },
    ],
    allies: [
      { id: 'teferi', name: 'Teferi Akosa', relation: 'Aliado', reason: 'Teferi a ajudou a ativar o Celestus em Innistrad.' },
      { id: 'chandra', name: 'Chandra Nalaar', relation: 'Aliada', reason: 'Combateram juntas os cultistas e vampiros em Innistrad.' },
    ],
    rivals: [
      { name: 'Olivia Voldaren', relation: 'Inimiga', reason: 'Olivia roubou a Chave de Prata Lunar para seus próprios fins vampíricos.' },
    ],
    signatureCards: ['Arlinn Kord', 'Arlinn, the Pack\'s Hope', 'Arlinn, Voice of the Pack'],
    scryfallQuery: 't:planeswalker t:arlinn',
    matchKeywords: ['arlinn'],
  },
  {
    id: 'saheeli',
    name: 'Saheeli Rai',
    title: 'A Artífice de Avishkar',
    homePlane: 'Avishkar (Kaladesh)',
    colors: ['U', 'R'],
    sparkStatus: 'Desacesa (Omenpaths)',
    bio: 'Brilhante inventora de filigrana de Kaladesh. Apaixonada por Huatli, construiu a réplica do Sylex e a Âncora Temporal para ajudar Teferi contra Nova Phyrexia.',
    deeds: [
      { era: 'Kaladesh', title: 'Revolução & Filigrana', description: 'Ajudou os renegados e tornou-se aliada da Sentinela.' },
      { era: 'A Guerra dos Irmãos (2022)', title: 'Construção da Âncora Temporal', description: 'Projetou a máquina que permitiu a Teferi observar a ativação original do Sylex.' },
    ],
    allies: [
      { id: 'huatli', name: 'Huatli', relation: 'Parceira & Amor', reason: 'Formaram um dos casais mais queridos do Multiverso, unindo dinossauros de Ixalan e filigrana de Kaladesh.' },
      { id: 'teferi', name: 'Teferi Akosa', relation: 'Colaborador', reason: 'Construiu a Âncora Temporal para a missão de Teferi.' },
    ],
    rivals: [
      { id: 'tezzeret', name: 'Tezzeret', relation: 'Rival Artífice', reason: 'Tezzeret sequestrou invenções e oprimiu os inventores de Kaladesh.' },
    ],
    signatureCards: ['Saheeli Rai', 'Saheeli, Sublime Artificer', 'Saheeli, the Sun\'s Brilliance'],
    scryfallQuery: '(t:planeswalker t:saheeli) OR name:"Saheeli, the Sun\'s Brilliance" OR name:"Saheeli, Radiant Creator"',
    matchKeywords: ['saheeli'],
  },
  {
    id: 'huatli',
    name: 'Huatli',
    title: 'A Poeta Guerreira de Ixalan',
    homePlane: 'Ixalan',
    colors: ['W', 'R', 'G'],
    sparkStatus: 'Desacesa (Omenpaths)',
    bio: 'Guerreira-poeta do Império do Sol em Ixalan capaz de comandar dinossauros. Ao sair de Ixalan após a Guerra da Centelha, encontrou em Kaladesh e em Saheeli Rai seu verdadeiro lar.',
    deeds: [
      { era: 'Ixalan & Guerra da Centelha', title: 'Descoberta de Orazca', description: 'Ajudou a desvendar a cidade dourada e lutou em Ravnica contra Nicol Bolas.' },
      { era: 'Cavernas Perdidas de Ixalan', title: 'Defesa do Núcleo', description: 'Comandou dinossauros e exploradores ao lado de Quintorius contra os deuses sombrios das profundezas.' },
    ],
    allies: [
      { id: 'saheeli', name: 'Saheeli Rai', relation: 'Parceira & Amor', reason: 'Compartilham paixão por arte, dinossauros mecânicos e aventura.' },
      { id: 'quintorius', name: 'Quintorius Kand', relation: 'Aliado em Ixalan', reason: 'Ajudou Quintorius e os defensores contra a invasão nas cavernas.' },
    ],
    rivals: [
      { id: 'nicol_bolas', name: 'Nicol Bolas', relation: 'Inimigo', reason: 'Enfrentou os Eternos durante a Guerra da Centelha.' },
    ],
    signatureCards: ['Huatli, Warrior Poet', 'Huatli, Radiant Champion', 'Huatli, Poet of Unity'],
    scryfallQuery: '(t:planeswalker t:huatli) OR name:"Huatli, Poet of Unity"',
    matchKeywords: ['huatli'],
  },
  {
    id: 'ob_nixilis',
    name: 'Ob Nixilis',
    title: 'O Tirano Demoníaco',
    homePlane: 'Desconhecido',
    colors: ['B', 'R'],
    sparkStatus: 'Desacesa (Omenpaths)',
    bio: 'Senhor da guerra humano que conquistou mundos até ser transformado em demônio pelo Véu Metálico e aprisionado em Zendikar por um edro de Nahiri. Reacendeu sua centelha durante o despertar de Kozilek e tentou dominar Nova Capenna.',
    deeds: [
      { era: 'Batalha por Zendikar', title: 'Despertar de Kozilek', description: 'Drenou a energia de Zendikar para recuperar sua centelha, libertando Kozilek e quase destruindo a Sentinela.' },
      { era: 'Ruas de Nova Capenna', title: 'Guerra das Famílias', description: 'Assassinou Xander e tentou tomar o controle do Halo em Nova Capenna antes de ser repelido por Elspeth.' },
    ],
    allies: [
      { id: 'nicol_bolas', name: 'Nicol Bolas (Aliança Tática)', relation: 'Contratante em Ravnica', reason: 'Atuou ao lado dos Eternos de Bolas durante a Guerra da Centelha em troca de poder e destruição.' },
    ],
    rivals: [
      { id: 'nahiri', name: 'Nahiri', relation: 'Carcereira', reason: 'Nahiri implantou um edro em sua testa, tirando seus poderes por séculos em Zendikar.' },
      { id: 'elspeth', name: 'Elspeth Tirel', relation: 'Inimiga', reason: 'Elspeth frustrou seus planos de dominação em Nova Capenna.' },
      { id: 'gideon', name: 'Gideon Jura', relation: 'Rival', reason: 'Gideon o enfrentou repetidas vezes em Zendikar.' },
    ],
    signatureCards: ['Ob Nixilis Reignited', 'Ob Nixilis, the Adversary', 'Ob Nixilis, Captive Kingpin'],
    scryfallQuery: '(t:planeswalker t:nixilis) OR name:"Ob Nixilis, Unshackled" OR name:"Ob Nixilis, Captive Kingpin"',
    matchKeywords: ['ob nixilis'],
  },
  {
    id: 'dovin',
    name: 'Dovin Baan',
    title: 'O Inspetor da Ordem',
    homePlane: 'Avishkar (Kaladesh)',
    colors: ['W', 'U'],
    sparkStatus: 'Falecido / Sacrificada',
    bio: 'Vedalken de Kaladesh capaz de enxergar instantaneamente a falha em qualquer sistema. Serviu a Nicol Bolas liderando os Azorius na Guerra da Centelha, até ser cegado por Chandra e eliminado em Forsaken.',
    deeds: [
      { era: 'Kaladesh', title: 'Arquiteto do Consulado', description: 'Coordenou a segurança da Feira dos Inventores em Ghirapur e recrutou a Sentinela contra os renegados, antes de se aliar a Tezzeret.' },
      { era: 'Guerra da Centelha', title: 'Líder Azorius por Bolas', description: 'Tentou impedir a desativação do Sol Imortal antes de ser derrotado e cegado por Chandra.' },
    ],
    allies: [
      { id: 'nicol_bolas', name: 'Nicol Bolas', relation: 'Mestre', reason: 'Acreditava que a ordem absoluta de Bolas era superior ao caos.' },
    ],
    rivals: [
      { id: 'chandra', name: 'Chandra Nalaar', relation: 'Inimiga', reason: 'Perseguiu os renegados em Kaladesh e foi cegado por Chandra na guerra.' },
      { id: 'vraska', name: 'Vraska', relation: 'Algoz', reason: 'Vraska concluiu sua execução após os eventos de Guerra da Centelha.' },
    ],
    signatureCards: ['Dovin Baan', 'Dovin, Grand Arbiter', 'Dovin, Hand of Control'],
    scryfallQuery: 't:planeswalker t:dovin',
    matchKeywords: ['dovin'],
  },
  {
    id: 'tibalt',
    name: 'Tibalt',
    title: 'O Meio-Diabo Sádico',
    homePlane: 'Innistrad',
    colors: ['B', 'R'],
    sparkStatus: 'Falecido / Sacrificada',
    bio: 'Mago de Innistrad que se fundiu a demônios ao estudar magia de dor. Foi derrotado por Sorin, causou caos em Kaldheim aliado a Vorinclex disfarçado de Valki, e acabou morto por Tyvar Kell em Nova Phyrexia.',
    deeds: [
      { era: 'Innistrad & Guerra da Centelha', title: 'Agente do Caos', description: 'Causou destruição em Innistrad até ser expulso por Sorin e participou da batalha em Ravnica.' },
      { era: 'Kaldheim', title: 'Disfarce de Valki', description: 'Sequestrou o deus Valki e espalhou o caos pelos dez reinos de Kaldheim para abrir caminho para Vorinclex.' },
    ],
    allies: [
      { name: 'Vorinclex (Pacto Phyrexiano)', relation: 'Cúmplice em Kaldheim', reason: 'Tibalt aceitou semear o caos em Kaldheim para distrair os deuses enquanto Vorinclex roubava a seiva da Árvore-Mundo.' },
    ],
    rivals: [
      { id: 'sorin', name: 'Sorin Markov', relation: 'Inimigo', reason: 'Sorin o expulsou de Innistrad após seus experimentos sádicos.' },
      { id: 'tyvar', name: 'Tyvar Kell', relation: 'Algoz', reason: 'Tyvar enfrentou Tibalt em Kaldheim e o derrotou definitivamente.' },
    ],
    signatureCards: ['Tibalt, the Fiend-Blooded', 'Valki, God of Lies', 'Tibalt, Rakish Instigator'],
    scryfallQuery: 't:planeswalker t:tibalt OR name:"Valki, God of Lies"',
    matchKeywords: ['tibalt', 'valki'],
  },
  {
    id: 'will_kenrith',
    name: 'Will Kenrith',
    title: 'O Príncipe do Gelo de Eldraine',
    homePlane: 'Eldraine',
    colors: ['U'],
    sparkStatus: 'Desacesa (Omenpaths)',
    bio: 'Irmão gêmeo de Rowan que compartilhava uma única centelha com ela até o desligamento nos Omenpaths. Tornou-se o Alto Rei de Eldraine tentando unir o reino pela lei e diplomacia após o Sono Amaldiçoado.',
    deeds: [
      { era: 'Strixhaven', title: 'Estudante de Prismari', description: 'Estudou magia elemental em Arcavios ao lado de Rowan, onde perdeu uma perna enfrentando o culto Oriq.' },
      { era: 'Trono & Terras Selvagens de Eldraine', title: 'Coroação de Eldraine', description: 'Superou Oko para salvar seu pai e, após a invasão phyrexiana, assumiu o trono de Eldraine tentando restaurar a paz.' },
    ],
    allies: [
      { id: 'rowan_kenrith', name: 'Rowan Kenrith', relation: 'Irmã Gêmea (Distanciada)', reason: 'Dividiram a mesma centelha por anos, mas divergiram sobre como governar Eldraine.' },
      { id: 'garruk', name: 'Garruk Wildspeaker', relation: 'Protetor', reason: 'Garruk protegeu os gêmeos após ser curado.' },
    ],
    rivals: [
      { id: 'oko', name: 'Oko', relation: 'Inimigo', reason: 'Oko transformou seu pai em alce e desestabilizou Eldraine.' },
    ],
    signatureCards: ['Will Kenrith', 'Will, Scholar of Frost', 'Will, Scion of Peace'],
    scryfallQuery: '(t:planeswalker t:will) OR name:"Will, Scion of Peace"',
    matchKeywords: ['will kenrith', 'will, scholar', 'will, scion'],
  },
  {
    id: 'rowan_kenrith',
    name: 'Rowan Kenrith',
    title: 'A Centelha Tempestuosa',
    homePlane: 'Eldraine',
    colors: ['R'],
    sparkStatus: 'Desacesa (Omenpaths)',
    bio: 'Irmã gêmea de Will Kenrith. Após perder os pais na invasão phyrexiana, caiu sob a influência de sua tia bruxa Eriette durante o Sono Amaldiçoado, rompendo com Will por acreditar em soluções rápidas e radicais.',
    deeds: [
      { era: 'Trono de Eldraine & Strixhaven', title: 'Despertar em Duo', description: 'Compartilhou a mesma centelha com Will, libertando o Rei Kenrith de Oko e estudando em Prismari.' },
      { era: 'Terras Selvagens de Eldraine', title: 'Ruptura com Will', description: 'Aliou-se a Eriette buscando poder mágico para curar Eldraine, entrando em choque direto com seu irmão.' },
    ],
    allies: [
      { id: 'will_kenrith', name: 'Will Kenrith', relation: 'Irmão Gêmeo', reason: 'Apesar da ruptura ideológica, possuem ligação profunda de sangue e centelha.' },
    ],
    rivals: [
      { id: 'oko', name: 'Oko', relation: 'Inimigo', reason: 'Oko manipulou sua família em Eldraine.' },
    ],
    signatureCards: ['Rowan Kenrith', 'Rowan, Scholar of Sparks', 'Rowan, Scion of War'],
    scryfallQuery: '(t:planeswalker t:rowan) OR name:"Rowan, Scion of War"',
    matchKeywords: ['rowan kenrith', 'rowan, scholar', 'rowan, scion'],
  },
  {
    id: 'lukka',
    name: 'Lukka',
    title: 'O Vinculador Renegado',
    homePlane: 'Ikoria',
    colors: ['R', 'G'],
    sparkStatus: 'Falecido / Sacrificada',
    bio: 'Ex-militar de Drannith em Ikoria exilado após formar vínculo com um felino alado. Dominou o Ozolith, aliou-se aos Oriq em Strixhaven e acabou completado por Phyrexia ao tentar se vincular a uma besta phyrexiana, sendo morto por Vivien e Vadrok.',
    deeds: [
      { era: 'Ikoria & Strixhaven', title: 'Mestre do Ozolith', description: 'Vinculou-se a monstros em Ikoria com o poder do Ozolith e depois aliou-se ao grupo Oriq em Arcavios.' },
      { era: 'Marcha das Máquinas', title: 'Queda pelo Orgulho', description: 'Após tentar controlar monstros phyrexianos, foi completado e destruído durante a invasão a Ikoria.' },
    ],
    allies: [
      { name: 'Extus Narr & Oriq', relation: 'Aliados em Arcavios', reason: 'Lukka trabalhou com os magos renegados Oriq em Strixhaven na tentativa de invocar o Avatar Sanguíneo.' },
    ],
    rivals: [
      { id: 'vivien', name: 'Vivien Reid', relation: 'Inimiga', reason: 'Vivien se opôs à sua dominação brutal sobre os monstros de Ikoria.' },
    ],
    signatureCards: ['Lukka, Coppercoat Outcast', 'Lukka, Wayward Bonder', 'Lukka, Bound to Ruin'],
    scryfallQuery: 't:planeswalker t:lukka',
    matchKeywords: ['lukka'],
  },
  {
    id: 'jaya',
    name: 'Jaya Ballard',
    title: 'A Task Mage Lendária & Mentora de Chandra',
    homePlane: 'Dominária',
    colors: ['R'],
    sparkStatus: 'Falecido / Sacrificada',
    bio: 'Piromante sarcástica da Era Glacial que viajou com Jodah e despertou sua centelha antes da Emenda. Séculos depois, assumiu o disfarce de Madre Luti em Regatha para treinar Chandra Nalaar, morrendo heroicamente em Dominária Unida traída por Ajani.',
    deeds: [
      { era: 'Era Glacial & Alianças', title: 'A Task Mage de Terisiare', description: 'Enfrentou Lim-Dûl e os horrores do degelo em Dominária ao lado do arquimago Jodah.' },
      { era: 'Dominária & Dominária Unida', title: 'Mentora de Chandra & Sacrifício', description: 'Treinou Chandra em Keral Keep, ajudou contra Nicol Bolas e sacrificou-se enfrentando os infiltrados phyrexianos em Dominária.' },
    ],
    allies: [
      { id: 'chandra', name: 'Chandra Nalaar', relation: 'Discípula & Herdeira', reason: 'Guiou Chandra no controle de sua piromancia e confiou a ela o futuro do fogo vermelho.' },
      { id: 'teferi', name: 'Teferi Akosa', relation: 'Velho Companheiro', reason: 'Lutaram juntos em Dominária desde a era de A Emenda até a segunda invasão phyrexiana.' },
      { id: 'karn', name: 'Karn', relation: 'Aliado', reason: 'Cooperou na defesa de Dominária contra a Cabala e Nova Phyrexia.' },
    ],
    rivals: [
      { id: 'ajani', name: 'Ajani Goldmane (Completado)', relation: 'Algoz Involuntário', reason: 'Ajani, já corrompido como agente adormecido de Phyrexia, assassinou Jaya durante o ataque à Torre de Mana.' },
    ],
    signatureCards: ['Jaya Ballard', 'Jaya, Venerated Firemage', 'Jaya, Fiery Negotiator'],
    scryfallQuery: '(t:planeswalker t:jaya) OR name:"Jaya Ballard, Task Mage"',
    matchKeywords: ['jaya ballard', 'jaya, venerated', 'jaya, fiery'],
  },
  {
    id: 'kiora',
    name: 'Kiora',
    title: 'A Soberana das Profundezas',
    homePlane: 'Zendikar',
    colors: ['U', 'G'],
    sparkStatus: 'Desacesa (Omenpaths)',
    bio: 'Tritã de Zendikar obcecada em convocar os maiores leviatãs e krakens do Multiverso para defender seu plano natal dos Eldrazi. Roubou o Bidente de Thassa no plano dos deuses para enfrentar Ulamog e Kozilek em Porta do Mar.',
    deeds: [
      { era: 'Theros & Batalha por Zendikar', title: 'O Roubo do Bidente', description: 'Usurpou a arma da deusa Thassa em Theros para comandar as marés e monstros marinhos contra os Titãs Eldrazi.' },
      { era: 'Guerra da Centelha & Marcha das Máquinas', title: 'Marés de Resistência', description: 'Lutou em Ravnica contra Bolas e comandou leviatãs na defesa de Zendikar contra a invasão phyrexiana.' },
    ],
    allies: [
      { id: 'nissa', name: 'Nissa Revane', relation: 'Aliada por Zendikar', reason: 'Embora divergissem sobre métodos, uniram forças pelo futuro de Zendikar.' },
      { id: 'jace', name: 'Jace Beleren', relation: 'Aliado Tático', reason: 'Cooperaram na linha de frente da Batalha por Zendikar.' },
    ],
    rivals: [
      { id: 'nahiri', name: 'Nahiri', relation: 'Desacordo em Zendikar', reason: 'Discordavam sobre o destino da rede de edros e do equilíbrio natural de Zendikar.' },
    ],
    signatureCards: ['Kiora, the Crashing Wave', 'Kiora, Master of the Depths', 'Kiora, Behemoth Beckoner'],
    scryfallQuery: '(t:planeswalker t:kiora) OR name:"Kiora, the Rising Tide"',
    matchKeywords: ['kiora'],
  },
  {
    id: 'samut',
    name: 'Samut',
    title: 'A Campeã da Esperança de Amonkhet',
    homePlane: 'Amonkhet',
    colors: ['R', 'G', 'W'],
    sparkStatus: 'Desacesa (Omenpaths)',
    bio: 'Iniciada de Naktamun que descobriu a manipulação de Nicol Bolas sobre Amonkhet antes da Hora da Devastação. Acendeu sua centelha no colapso da cidade e hoje lidera os sobreviventes de Amonkhet ao lado da deusa Hazoret.',
    deeds: [
      { era: 'Amonkhet & Hora da Devastação', title: 'Despertar da Verdade', description: 'Libertou dissidentes em Naktamun, lutou contra os deuses corrompidos e despertou sua centelha em Theros antes de retornar para salvar sobreviventes.' },
      { era: 'Aetherdrift (2025)', title: 'Defensora de Amonkhet', description: 'Protegeu os sobreviventes e os novos deuses de Amonkhet durante a travessia do Grande Prêmio pelos Omenpaths.' },
    ],
    allies: [
      { id: 'chandra', name: 'Chandra Nalaar', relation: 'Aliada', reason: 'Lutaram juntas em Amonkhet e contra os Eternos na Guerra da Centelha.' },
      { id: 'gideon', name: 'Gideon Jura', relation: 'Companheiro de Provação', reason: 'Gideon inspirou sua coragem contra os deuses corrompidos de Amonkhet.' },
    ],
    rivals: [
      { id: 'nicol_bolas', name: 'Nicol Bolas', relation: 'Algoz de seu Povo', reason: 'Bolas escravizou e massacrou quase toda a civilização de Amonkhet para forjar os Eternos.' },
    ],
    signatureCards: ['Samut, the Tested', 'Samut, Tyrant Smasher', 'Samut, Vizier of Naktamun'],
    scryfallQuery: '(t:planeswalker t:samut) OR name:"Samut, Vizier of Naktamun" OR name:"Samut, the Driving Force"',
    matchKeywords: ['samut'],
  },
  {
    id: 'angrath',
    name: 'Angrath',
    title: 'O Minotauro das Correntes Flamejantes',
    homePlane: 'Desconhecido',
    colors: ['B', 'R'],
    sparkStatus: 'Desacesa (Omenpaths)',
    bio: 'Ferreiro minotauro de temperamento explosivo que ficou preso por quatorze anos em Ixalan por causa do Sol Imortal, separado de suas filhas. Após finalmente voltar para casa e sobreviver à Guerra da Centelha, abandonou conflitos planares pela família.',
    deeds: [
      { era: 'Ixalan', title: 'Fuga do Sol Imortal', description: 'Aterrorizou piratas em Ixalan buscando um meio de quebrar o bloqueio planar e retornar às suas filhas.' },
      { era: 'Guerra da Centelha', title: 'Fúria em Ravnica', description: 'Preso novamente pelo Farol Interplanar, lutou contra os Eternos até o colapso do Sol Imortal.' },
    ],
    allies: [
      { id: 'huatli', name: 'Huatli', relation: 'Companheira de Fuga', reason: 'Ajudou Huatli brevemente em Orazca quando ambos buscavam escapar do confinamento de Ixalan.' },
    ],
    rivals: [
      { id: 'nicol_bolas', name: 'Nicol Bolas', relation: 'Carcereiro Indireto', reason: 'O Sol Imortal roubado por Bolas o manteve longe de sua família duas vezes.' },
    ],
    signatureCards: ['Angrath, the Flame-Chained', 'Angrath, Captain of Chaos', 'Angrath, Minotaur Pirate'],
    scryfallQuery: 't:planeswalker t:angrath',
    matchKeywords: ['angrath'],
  },
  {
    id: 'dack',
    name: 'Dack Fayden',
    title: 'O Maior Ladrão do Multiverso',
    homePlane: 'Fiora',
    colors: ['U', 'R'],
    sparkStatus: 'Falecido / Sacrificada',
    bio: 'Ladrão carismático de Fiora com magia psicométrica que lhe permitia ler memórias de artefatos tocados. Atuou em Ravnica, Theros e Fiora antes de ter sua centelha colhida por um Eterno durante a Guerra da Centelha.',
    deeds: [
      { era: 'Fiora & Theros', title: 'Assaltos Planares', description: 'Desvendou conspirações em Paliano e escapou do Submundo de Theros com relíquias antigas.' },
      { era: 'Guerra da Centelha', title: 'Último Ato em Ravnica', description: 'Permaneceu em Ravnica tentando salvar civis e desativar o Sol Imortal até ser morto na batalha.' },
    ],
    allies: [
      { id: 'kaya', name: 'Kaya Cassir', relation: 'Conhecida em Fiora', reason: 'Ambos cruzaram caminhos nas intrigas políticas da Alta Cidade de Paliano.' },
    ],
    rivals: [
      { id: 'nicol_bolas', name: 'Nicol Bolas', relation: 'Algoz', reason: 'A armadilha de Bolas em Ravnica custou sua centelha e sua vida.' },
    ],
    signatureCards: ['Dack Fayden', 'Dack\'s Duplicate', 'Fayden\'s'],
    scryfallQuery: 't:planeswalker t:dack OR name:"Dack\'s Duplicate"',
    matchKeywords: ['dack fayden', 'dack\'s'],
  },
  {
    id: 'kasmina',
    name: 'Kasmina',
    title: 'A Recrutadora Enigmática',
    homePlane: 'Desconhecido',
    colors: ['U', 'G'],
    sparkStatus: 'Ativa',
    bio: 'Maga transmutadora misteriosa que manipula o despertar de novas centelhas e comanda uma sociedade secreta dedicada a preparar Planeswalkers para uma ameaça multiversal futura ainda maior que Nicol Bolas.',
    deeds: [
      { era: 'Guerra da Centelha', title: 'Avaliação em Ravnica', description: 'Lutou em Ravnica enquanto observava jovens Planeswalkers em potencial.' },
      { era: 'Strixhaven', title: 'A Ordem Secreta em Arcavios', description: 'Atuou nos bastidores da Universidade de Strixhaven recrutando os gêmeos Kenrith e outros talentos.' },
    ],
    allies: [
      { id: 'will_kenrith', name: 'Will Kenrith', relation: 'Recruta Potencial', reason: 'Tentou atrair os gêmeos Kenrith para sua organização secreta em Strixhaven.' },
    ],
    rivals: [
      { id: 'nicol_bolas', name: 'Nicol Bolas', relation: 'Obstáculo Superado', reason: 'Enfrentou os Eternos de Bolas para proteger seus futuros recrutas.' },
    ],
    signatureCards: ['Kasmina, Enigmatic Mentor', 'Kasmina, Enigma Sage', 'Kasmina\'s Transmutation'],
    scryfallQuery: 't:planeswalker t:kasmina',
    matchKeywords: ['kasmina'],
  },
  {
    id: 'domri',
    name: 'Domri Rade',
    title: 'O Anarquista Gruul',
    homePlane: 'Ravnica',
    colors: ['R', 'G'],
    sparkStatus: 'Falecido / Sacrificada',
    bio: 'Jovem rebelde dos clãs Gruul de Ravnica capaz de convocar feras gigantescas. Manipulado por Nicol Bolas com promessas de destruir a civilização de Ravnica, morreu ao ser traído pelos próprios Eternos durante a Guerra da Centelha.',
    deeds: [
      { era: 'Retorno a Ravnica', title: 'Ascensão nos Clãs Gruul', description: 'Sobreviveu ao Labirinto Implícito e tornou-se líder de guerra entre os clãs selvagens.' },
      { era: 'Guerra da Centelha', title: 'Queda do Líder Gruul', description: 'Alinhou os Gruul a Bolas, mas descobriu tarde demais que era descartável, tendo sua centelha ceifada pelos Eternos.' },
    ],
    allies: [
      { id: 'sarkhan', name: 'Sarkhan Vol', relation: 'Afinidade Selvagem', reason: 'Compartilhavam instintos xamânicos e desprezo pelas amarras urbanas.' },
    ],
    rivals: [
      { id: 'nicol_bolas', name: 'Nicol Bolas', relation: 'Traidor', reason: 'Bolas o usou como peão e ordenou a execução do jovem líder Gruul assim que a armadilha foi fechada.' },
    ],
    signatureCards: ['Domri Rade', 'Domri, Anarch of Bolas', 'Domri, Chaos Bringer'],
    scryfallQuery: 't:planeswalker t:domri',
    matchKeywords: ['domri'],
  },
  {
    id: 'daretti',
    name: 'Daretti',
    title: 'O Engenheiro Goblin de Fiora',
    homePlane: 'Fiora',
    colors: ['R', 'B'],
    sparkStatus: 'Desacesa (Omenpaths)',
    bio: 'Brilhante artífice goblin da Academia de Paliano em Fiora. Após perder as pernas em uma explosão causada por rivais elitistas, construiu uma cadeira mecânica aracnídea e despertou sua centelha, dedicando-se à engenharia e vingança.',
    deeds: [
      { era: 'Conspiracy (Fiora)', title: 'O Golpe da Academia', description: 'Sobreviveu ao atentado contra sua oficina e tornou-se um dos mais temidos artífices de Paliano.' },
      { era: 'Aetherdrift (2025)', title: 'Engenheiro nas Pistas', description: 'Participou com seus engenhos explosivos da corrida interplanar pelos Omenpaths.' },
    ],
    allies: [
      { id: 'saheeli', name: 'Saheeli Rai', relation: 'Respeito Técnico', reason: 'Embora de estilos opostos, ambos representam o auge da artífice criativa em seus planos.' },
    ],
    rivals: [
      { name: 'Conselho da Academia de Paliano', relation: 'Opone-se à Elite', reason: 'Os acadêmicos de Fiora tentaram destruir sua carreira e seu corpo por preconceito.' },
    ],
    signatureCards: ['Daretti, Scrap Savant', 'Daretti, Ingenious Iconoclast', 'Daretti, Rocketeer Engineer'],
    scryfallQuery: '(t:planeswalker t:daretti) OR name:"Daretti, Rocketeer Engineer"',
    matchKeywords: ['daretti'],
  },
  {
    id: 'niko',
    name: 'Niko Aris',
    title: 'O Oráculo que Desafiou o Destino',
    homePlane: 'Theros',
    colors: ['W', 'U'],
    sparkStatus: 'Desacesa (Omenpaths)',
    bio: 'Atleta de Theros cujo destino foi tecido por Klothys como invencível, mas que escolheu perder propositalmente para ser livre — acendendo sua centelha ao quebrar a profecia. Atuou em Kaldheim e ajudou a resgatar sobreviventes em Duskmourn.',
    deeds: [
      { era: 'Kaldheim', title: 'Fragmentos de Espelho', description: 'Viajou para Kaldheim logo após despertar sua centelha e usou estilhaços mágicos contra os invasores.' },
      { era: 'Duskmourn (2024)', title: 'Sobrevivência na Casa', description: 'Integrante da expedição de resgate dentro da mansão viva de Valgavoth, salvando aliados com magia de reflexão.' },
    ],
    allies: [
      { id: 'kaito', name: 'Kaito Shizuki', relation: 'Aliado em Duskmourn', reason: 'Colaboraram dentro dos corredores mortais da Casa de Valgavoth.' },
      { id: 'tyvar', name: 'Tyvar Kell', relation: 'Aliado', reason: 'Lutaram juntos em Kaldheim e Duskmourn.' },
    ],
    rivals: [
      { id: 'calix', name: 'Calix', relation: 'Perseguidor do Destino', reason: 'Calix foi criado por Klothys justamente para corrigir desvios de destino como o de Niko e Elspeth.' },
    ],
    signatureCards: ['Niko Aris', 'Niko, Light of Hope', 'Niko Defies Destiny'],
    scryfallQuery: '(t:planeswalker t:niko) OR name:"Niko, Light of Hope"',
    matchKeywords: ['niko aris', 'niko, light', 'niko defies'],
  },
  {
    id: 'calix',
    name: 'Calix',
    title: 'A Mão do Destino de Klothys',
    homePlane: 'Theros',
    colors: ['W', 'G'],
    sparkStatus: 'Desacesa (Omenpaths)',
    bio: 'Entidade Nyxborn forjada pela deusa Klothys com o único propósito de caçar Elspeth Tirel após ela escapar do Submundo de Theros. Sua obsessão pela missão foi tão intensa que acendeu uma centelha artificialmente para persegui-la pelo Multiverso.',
    deeds: [
      { era: 'Theros: Além da Morte', title: 'Caçada a Elspeth', description: 'Perseguiu Elspeth até a fronteira do Submundo, despertando sua centelha no instante em que ela escapou para outro plano.' },
      { era: 'Era dos Omenpaths', title: 'Guardião do Tecido do Destino', description: 'Sem sua centelha após a Desacensão, passou a vigiar desvios planares em Theros.' },
    ],
    allies: [
      { name: 'Klothys, Deusa do Destino', relation: 'Criadora', reason: 'Forjado diretamente dos fios do destino de Klothys para restaurar a ordem de Theros.' },
    ],
    rivals: [
      { id: 'elspeth', name: 'Elspeth Tirel', relation: 'Alvo Original', reason: 'A fuga de Elspeth do Submundo violou as leis do destino de Theros.' },
      { id: 'niko', name: 'Niko Aris', relation: 'Desafio ao Destino', reason: 'Niko representa a recusa em aceitar o destino imposto por Klothys.' },
    ],
    signatureCards: ['Calix, Destiny\'s Hand', 'Calix, Guided by Fate', 'Destiny Spinner'],
    scryfallQuery: '(t:planeswalker t:calix) OR name:"Calix, Guided by Fate"',
    matchKeywords: ['calix'],
  },
];

const wikiSource = (name: string): LoreSource => ({
  label: `MTG Wiki — ${name}`,
  url: `https://mtg.fandom.com/wiki/${encodeURIComponent(name.replace(/ /g, '_'))}`,
});

export const LORE_PLANESWALKERS: LorePlaneswalker[] = [...BASE_LORE_PLANESWALKERS, ...LORE_LEGENDS, ...EXTRA_LEGENDS].map(
  (pw) => {
    pw = { ...pw, sources: pw.sources ?? [wikiSource(pw.name)], lastVerified: pw.lastVerified };
    const soul = LORE_CHARACTER_SOUL[pw.id];
    if (!soul) {
      return {
        ...pw,
        characterType: pw.characterType ?? 'Planeswalker',
      };
    }
    return {
      ...pw,
      characterType: pw.characterType ?? 'Planeswalker',
      personality: pw.personality ?? soul.personality,
      currentDilemma: pw.currentDilemma ?? soul.currentDilemma,
      bio: soul.richBio || pw.bio,
    };
  }
).map(applyVerified);

export function findLorePlaneswalkerByCardName(cardName: string): LorePlaneswalker | null {
  if (!cardName) return null;
  const lower = cardName.toLowerCase().trim();

  // 1. Exact match against signatureCards first (avoids false positives like "Karn, Scion of Urza" -> Urza)
  for (const pw of LORE_PLANESWALKERS) {
    if (pw.signatureCards.some((sig) => sig.toLowerCase() === lower)) {
      return pw;
    }
  }

  // 2. Match by longest keyword first so specific names beat shorter substrings
  let bestMatch: { pw: LorePlaneswalker; len: number } | null = null;
  for (const pw of LORE_PLANESWALKERS) {
    for (const kw of pw.matchKeywords) {
      const k = kw.toLowerCase();
      if (lower.includes(k) && (!bestMatch || k.length > bestMatch.len)) {
        bestMatch = { pw, len: k.length };
      }
    }
  }
  return bestMatch ? bestMatch.pw : null;
}

export interface LorePlane {
  id: string;
  name: string;
  subtitle: string;
  status: 'Ativo (Omenpaths)' | 'Isolado / Selado' | 'Em Reconstrução' | 'Ameaça Cósmica';
  description: string;
  factions: string[];
  iconicCard: string;
  keyPlaneswalkers: string[];
}

export const LORE_PLANES: LorePlane[] = [
  {
    id: 'dominaria',
    name: 'Dominária',
    subtitle: 'O Plano Central do Multiverso',
    status: 'Ativo (Omenpaths)',
    description:
      'Berço dos Dragões Anciãos, do Império Thran, da Guerra dos Irmãos e palco da Invasão Phyrexiana original e da Emenda. Sua mana alimentou séculos de conflitos que moldaram todo o Multiverso.',
    factions: ['Nova Benália', 'Tolaria', 'Llanowar', 'Cabala', 'Keld', 'Zhalfir (retornada ao espaço-tempo)'],
    iconicCard: 'Tolarian Academy',
    keyPlaneswalkers: ['urza', 'teferi', 'karn', 'liliana', 'jaya', 'freyalise'],
  },
  {
    id: 'ravnica',
    name: 'Ravnica',
    subtitle: 'A Cidade das Guildas',
    status: 'Em Reconstrução',
    description:
      'Uma metrópole planetária governada por dez guildas bicolores ligadas pelo Pacto das Guildas. Foi o campo de batalha da Guerra da Centelha contra Nicol Bolas e hoje é governada por Niv-Mizzet como Pacto Vivo.',
    factions: ['Azorius', 'Dimir', 'Rakdos', 'Gruul', 'Selesnya', 'Orzhov', 'Izzet', 'Golgari', 'Boros', 'Simic'],
    iconicCard: 'Command Tower',
    keyPlaneswalkers: ['jace', 'ral', 'vraska', 'kaya', 'domri', 'gideon'],
  },
  {
    id: 'innistrad',
    name: 'Innistrad',
    subtitle: 'O Plano do Horror Gótico',
    status: 'Ativo (Omenpaths)',
    description:
      'Mundo sombrio assombrado por vampiros, lobisomens, geists e zumbis, protegido outrora pelo arcanjo Avacyn. Sobreviveu à chegada de Emrakul (selada na lua de prata) e ao desequilíbrio do ciclo solar.',
    factions: ['Igreja de Avacyn / Sigarda', 'Linhagens Vampíricas (Markov, Voldaren)', 'Lobisomens de Kessig', 'Necromantes'],
    iconicCard: 'The Celestus',
    keyPlaneswalkers: ['sorin', 'arlinn', 'liliana', 'tamiyo', 'tibalt'],
  },
  {
    id: 'zendikar',
    name: 'Zendikar',
    subtitle: 'O Mundo Selvagem do Turbilhão',
    status: 'Em Reconstrução',
    description:
      'Plano de paisagens flutuantes e mana turbulento (o Turbilhão), usado por Ugin, Sorin e Nahiri como prisão dos Titãs Eldrazi. Após a derrota de Ulamog e Kozilek, busca cicatrizar suas feridas.',
    factions: ['Expedicionários de Porta do Mar', 'Kor Litomantes', 'Elfos de Bala Ged', 'Vampiros de Malakir'],
    iconicCard: 'Hedron Archive',
    keyPlaneswalkers: ['nissa', 'nahiri', 'kiora', 'jace', 'gideon'],
  },
  {
    id: 'new_phyrexia',
    name: 'Mirrodin / Nova Phyrexia',
    subtitle: 'O Plano Metálico Corrompido',
    status: 'Isolado / Selado',
    description:
      'Criado originalmente por Karn como Argentum e batizado de Mirrodin, foi infectado pelo óleo brilhante até renascer como Nova Phyrexia. Após a Marcha das Máquinas, foi trocado de lugar com Zhalfir e selado fora do Multiverso.',
    factions: ['Ortopedia de Elesh Norn', 'Forja de Urabrask', 'Motor do Progresso (Jin-Gitaxias)', 'Resistência Mirraniana'],
    iconicCard: 'Phyrexian Arena',
    keyPlaneswalkers: ['karn', 'koth', 'elspeth', 'venser', 'tezzeret'],
  },
  {
    id: 'kamigawa',
    name: 'Kamigawa',
    subtitle: 'Reino dos Espíritos e da Tecnologia',
    status: 'Ativo (Omenpaths)',
    description:
      'Plano onde o mundo mortal (Utsushiyo) e o espiritual (Kakuriyo) coexistem. Séculos após a Guerra dos Kami, tornou-se uma sociedade cyberpunk iluminada por néon e magia espiritual.',
    factions: ['Império de Towashi', 'Futuristas de Saiba', 'Reckoners', 'Ordem de Jukai'],
    iconicCard: 'Boseiju, Who Endures',
    keyPlaneswalkers: ['kaito', 'wanderer', 'tamiyo'],
  },
  {
    id: 'tarkir',
    name: 'Tarkir',
    subtitle: 'Terra dos Clãs e das Tempestades Dracônicas',
    status: 'Ativo (Omenpaths)',
    description:
      'Plano moldado por paradoxos temporais envolvendo Ugin e Sarkhan Vol. Oscilou entre cinco clãs guerreiros e cinco ninhadas de dragões anciãos, sendo hoje epicentro das tempestades dracônicas dos Omenpaths.',
    factions: ['Abzan', 'Jeskai', 'Sultai', 'Mardu', 'Temur'],
    iconicCard: 'Ugin, Eye of the Storms',
    keyPlaneswalkers: ['sarkhan', 'narset', 'ugin', 'elspeth'],
  },
  {
    id: 'avishkar',
    name: 'Avishkar (Kaladesh)',
    subtitle: 'A Metrópole do Éter e da Invenção',
    status: 'Ativo (Omenpaths)',
    description:
      'Antigamente conhecida como Kaladesh, passou por uma revolução contra o Consulado e foi rebatizada como Avishkar. É o polo tecnológico dos Omenpaths e sede do Grande Prêmio de Aetherdrift.',
    factions: ['Renegados de Ghirapur', 'Conselho de Éter', 'Equipes de Aetherdrift'],
    iconicCard: 'The Aetherspark',
    keyPlaneswalkers: ['chandra', 'saheeli', 'dovin'],
  },
  {
    id: 'amonkhet',
    name: 'Amonkhet',
    subtitle: 'As Areias da Devastação e Renascimento',
    status: 'Em Reconstrução',
    description:
      'Mundo egípcio cujos oito deuses foram corrompidos por Nicol Bolas para cultivar guerreiros zumbis (Eternos). Após a Hora da Devastação, os sobreviventes liderados por Hazoret e Samut reconstroem Naktamun.',
    factions: ['Sobreviventes de Naktamun', 'Ordem de Hazoret', 'Eternos (histórico)'],
    iconicCard: 'Bolas\'s Citadel',
    keyPlaneswalkers: ['samut', 'gideon', 'nicol_bolas', 'nissa'],
  },
  {
    id: 'ixalan',
    name: 'Ixalan',
    subtitle: 'Continente Dourado & Cavernas Perdidas',
    status: 'Ativo (Omenpaths)',
    description:
      'Plano de selvas tropicais, dinossauros, vampiros conquistadores e ruínas de Orazca. Sob sua superfície esconde-se o Núcleo onde o antigo Império Fomori deixou tecnologias e o deus-morcego Aclazotz.',
    factions: ['Império do Sol', 'Arautos do Rio', 'Legião do Crepúsculo', 'Coalizão Brilhante', 'Oltec'],
    iconicCard: 'The Immortal Sun',
    keyPlaneswalkers: ['huatli', 'vraska', 'jace', 'angrath', 'quintorius'],
  },
  {
    id: 'eldraine',
    name: 'Eldraine',
    subtitle: 'O Reino dos Contos de Fadas e Terras Selvagens',
    status: 'Em Reconstrução',
    description:
      'Plano dividido entre as cinco Cortes humanas e as Terras Selvagens feéricas. Sofreu com as manipulações de Oko e com o Sono Amaldiçoado pós-invasão phyrexiana.',
    factions: ['Ardenvale', 'Vantress', 'Locthwain', 'Embereth', 'Garenbrig', 'Corte Feérica'],
    iconicCard: 'The Great Henge',
    keyPlaneswalkers: ['will_kenrith', 'rowan_kenrith', 'oko', 'garruk'],
  },
  {
    id: 'theros',
    name: 'Theros',
    subtitle: 'O Reino dos Deuses Nascidos da Fé',
    status: 'Ativo (Omenpaths)',
    description:
      'Mundo inspirado na Grécia Antiga onde o céu noturno (Nyx) materializa deuses a partir da crença mortal. Possui um Submundo governado por Erebos e foi palco da ascensão e queda de Heliod.',
    factions: ['Pólis de Meletis, Akros e Setessa', 'Panteão de Nyx', 'Submundo de Erebos'],
    iconicCard: 'Elspeth Conquers Death',
    keyPlaneswalkers: ['elspeth', 'gideon', 'kiora', 'ashiok', 'niko', 'calix'],
  },
  {
    id: 'kaldheim',
    name: 'Kaldheim',
    subtitle: 'Os Dez Reinos da Árvore-Mundo',
    status: 'Ativo (Omenpaths)',
    description:
      'Dez reinos distintos conectados pelos galhos da colossal Árvore-Mundo. Sua seiva foi roubada por Vorinclex para alimentar o Quebra-Reinos de Nova Phyrexia.',
    factions: ['Clãs de Bretagard', 'Elfos de Skemfar', 'Anões de Axgard', 'Valquírias de Starnheim'],
    iconicCard: 'The World Tree',
    keyPlaneswalkers: ['tyvar', 'kaya', 'tibalt', 'niko'],
  },
  {
    id: 'arcavios',
    name: 'Arcavios (Strixhaven)',
    subtitle: 'A Universidade das Cinco Faculdades',
    status: 'Ativo (Omenpaths)',
    description:
      'Plano marcado por anomalias de mana ("snarls") e pela prestigiosa Universidade de Strixhaven, fundada por cinco Dragões Anciãos. Em 2026, os Arcaicos enlouqueceram por anomalias temporais causadas por Jace (Secrets of Strixhaven).',
    factions: ['Silverquill', 'Prismari', 'Witherbloom', 'Lorehold', 'Quandrix', 'Oriq'],
    iconicCard: 'Biblioplex',
    keyPlaneswalkers: ['liliana', 'quintorius', 'will_kenrith', 'rowan_kenrith', 'kasmina'],
  },
  {
    id: 'new_capenna',
    name: 'Nova Capenna',
    subtitle: 'A Metrópole Art Déco dos Anjos e Demônios',
    status: 'Ativo (Omenpaths)',
    description:
      'Cidade vertical construída por anjos e demônios para sobreviver a uma invasão phyrexiana antiga, movida pela substância mágica Halo. Lar natal de Elspeth Tirel.',
    factions: ['Obscura', 'Maestros', 'Riveteers', 'Cabaretti', 'Brokers'],
    iconicCard: 'Halo Fountain',
    keyPlaneswalkers: ['elspeth', 'vivien', 'ob_nixilis'],
  },
  {
    id: 'alara',
    name: 'Alara',
    subtitle: 'Os Cinco Fragmentos Reunidos',
    status: 'Ativo (Omenpaths)',
    description:
      'Outrora dividido em cinco fragmentos tricolores isolados (Bant, Esper, Grixis, Jund, Naya), foi reunido no evento cataclísmico da Confluência orquestrado por Nicol Bolas.',
    factions: ['Bant', 'Esper', 'Grixis', 'Jund', 'Naya'],
    iconicCard: 'Conflux',
    keyPlaneswalkers: ['ajani', 'tezzeret', 'nicol_bolas'],
  },
  {
    id: 'lorwyn_shadowmoor',
    name: 'Lorwyn-Shadowmoor',
    subtitle: 'O Plano do Eclipse Permanente',
    status: 'Ativo (Omenpaths)',
    description:
      'Plano sem humanos que alternava entre o dia eterno de Lorwyn e a noite sombria de Shadowmoor pela Grande Aurora de Oona. Após a queda da rainha feérica, fundiu-se em um eclipse permanente.',
    factions: ['Kithkins', 'Tritões', 'Fadas', 'Elfos', 'Entes', 'Goblins Boggart'],
    iconicCard: 'Bitterblossom',
    keyPlaneswalkers: ['oko'],
  },
  {
    id: 'bloomburrow',
    name: 'Bloomburrow',
    subtitle: 'O Vale dos Pequenos Heróis Animais',
    status: 'Ativo (Omenpaths)',
    description:
      'Plano idílico habitado exclusivamente por animais antropomórficos, onde qualquer visitante de fora é transformado em criatura animal. Defendido contra as colossais Bestas da Calamidade.',
    factions: ['Camundongos de Valley', 'Lontras', 'Coelhos', 'Esquilos', 'Corujas', 'Lagartos'],
    iconicCard: 'Mabel, Heir to Cragflame',
    keyPlaneswalkers: ['ral'],
  },
  {
    id: 'duskmourn',
    name: 'Duskmourn',
    subtitle: 'A Mansão Viva de Valgavoth',
    status: 'Ameaça Cósmica',
    description:
      'Um plano inteiro engolido por uma casa assombrada em expansão infinita, governada pelo demônio-mariposa Valgavoth, que abre portas interplanares para atrair vítimas de outros mundos.',
    factions: ['Sobreviventes de Duskmourn', 'Culto de Valgavoth', 'Overlords do Medo'],
    iconicCard: 'Valgavoth, Terror Eater',
    keyPlaneswalkers: ['kaito', 'tyvar', 'wanderer', 'niko'],
  },
  {
    id: 'the_edge',
    name: 'A Borda Cósmica (Sothera)',
    subtitle: 'Fronteira das Eternidades Cegas',
    status: 'Ameaça Cósmica',
    description:
      'Região espacial extrema na fronteira entre o espaço físico e as Eternidades Cegas, orbitando o supervazio de Sothera e guardando relíquias interestelares do antigo Império Fomori.',
    factions: ['Navegadores de Sothera', 'Remanescentes Fomori', 'Corsários Estelares'],
    iconicCard: 'Sothera, the Supervoid',
    keyPlaneswalkers: ['tezzeret', 'jace', 'teferi'],
  },
];

export interface LoreGlossaryTerm {
  id: string;
  term: string;
  category: 'Conceito Cósmico' | 'Artefato / Substância' | 'Evento / Era' | 'Organização';
  summary: string;
  details: string;
  iconicCard?: string;
}

export const LORE_GLOSSARY: LoreGlossaryTerm[] = [
  {
    id: 'spark',
    term: 'Centelha (Planeswalker Spark)',
    category: 'Conceito Cósmico',
    summary: 'Fagulha mágica raríssima que permite atravessar as Eternidades Cegas entre planos.',
    details:
      'Despertada geralmente por traumas extremos ou iluminação súbita, a centelha liga a alma de um ser ao tecido do Multiverso. Após a Desacensão (pós-Marcha das Máquinas), a maioria dos Planeswalkers perdeu sua centelha, restando poucos com viagem planar inata.',
    iconicCard: 'Ignite the Beacon',
  },
  {
    id: 'oldwalker_neowalker',
    term: 'Oldwalkers vs. Neowalkers',
    category: 'Conceito Cósmico',
    summary: 'A diferença abissal de poder antes e depois da Emenda (The Mending).',
    details:
      'Antes de 4500 AR, Oldwalkers como Urza, Bolas, Serra e Freyalise eram praticamente deuses imortais capazes de criar planos artificiais e mudar de forma à vontade. Após a Emenda, a natureza da centelha mudou: Neowalkers mantêm corpos mortais e limites mágicos humanos.',
    iconicCard: 'Time Spiral',
  },
  {
    id: 'the_mending',
    term: 'A Emenda (The Mending)',
    category: 'Evento / Era',
    summary: 'Evento cataclísmico que fechou as fendas temporais de Dominária e redefiniu o Multiverso.',
    details:
      'Causadas por guerras antigas, fendas temporais ameaçavam destruir todo o Multiverso a partir de Dominária. O sacrifício de Planeswalkers como Freyalise, Lorde Windgrace, Jeska e Karn selou as fendas e alterou permanentemente as leis da centelha.',
    iconicCard: 'Teferi\'s Protection',
  },
  {
    id: 'blind_eternities',
    term: 'Eternidades Cegas',
    category: 'Conceito Cósmico',
    summary: 'O vazio caótico de éter e mana bruto que separa todos os planos.',
    details:
      'Letal para mortais comuns, é o espaço entre mundos por onde apenas Planeswalkers com centelha ativa, entidades cósmicas como os Titãs Eldrazi ou viajantes usando Omenpaths conseguem transitar.',
    iconicCard: 'The Eternity Elevator',
  },
  {
    id: 'glistening_oil',
    term: 'Óleo Brilhante (Completação)',
    category: 'Artefato / Substância',
    summary: 'Substância viva phyrexiana que transforma carne e metal em servos perfeitos de Phyrexia.',
    details:
      'Criado por Yawgmoth e espalhado acidentalmente por Karn em Mirrodin, o óleo reescreve mente e corpo no processo chamado Completação. Jin-Gitaxias evoluiu o óleo para completar até mesmo a alma de Planeswalkers, até seu sinal ser silenciado após a queda de Nova Phyrexia.',
    iconicCard: 'Glistening Oil',
  },
  {
    id: 'omenpaths',
    term: 'Omenpaths (Caminhos dos Presságios)',
    category: 'Conceito Cósmico',
    summary: 'Portais naturais entre planos abertos pelas cicatrizes da árvore Quebra-Reinos.',
    details:
      'Após a derrota de Nova Phyrexia, os galhos da árvore de invasão deixaram fendas permanentes ou instáveis conectando planos distintos. Isso permitiu que pessoas comuns, exércitos e mercadores viajassem entre mundos pela primeira vez sem precisar de uma centelha.',
    iconicCard: 'The World Tree',
  },
  {
    id: 'gatewatch',
    term: 'A Sentinela (The Gatewatch)',
    category: 'Organização',
    summary: 'Aliança de Planeswalkers juramentada para proteger o Multiverso de ameaças planares.',
    details:
      'Fundada originalmente em Zendikar por Gideon Jura, Jace Beleren, Chandra Nalaar e Nissa Revane (e logo integrada por Liliana Vess, Ajani Goldmane, Teferi e Kaya), liderou a defesa contra os Eldrazi e contra Nicol Bolas.',
    iconicCard: 'Oath of the Gatewatch',
  },
  {
    id: 'legacy_weapon',
    term: 'Arma do Legado (Legacy Weapon)',
    category: 'Artefato / Substância',
    summary: 'Conjunto de artefatos e linhagens criado por Urza para destruir Yawgmoth.',
    details:
      'Incluía o navio voador Bons Ventos, o coração de Xantcha em Karn, as pedras Mightstone e Weakstone e o herói genético Gerrard Capashen. Sua ativação em Urborg desintegrou Yawgmoth e salvou Dominária.',
    iconicCard: 'Legacy Weapon',
  },
  {
    id: 'sylex',
    term: 'Sylex Golgothiano & Sylex de Karn',
    category: 'Artefato / Substância',
    summary: 'Cálice cataclísmico capaz de converter memórias de dor em explosões apocalípticas.',
    details:
      'Ativado por Urza para encerrar a Guerra dos Irmãos (causando a Era Glacial), foi recriado por Saheeli séculos depois para enfrentar Nova Phyrexia, sendo finalmente detonado nas Eternidades Cegas por Elspeth.',
    iconicCard: 'Golgothian Sylex',
  },
  {
    id: 'eldrazi',
    term: 'Titãs Eldrazi',
    category: 'Conceito Cósmico',
    summary: 'Entidades colossais das Eternidades Cegas que consomem o mana e a realidade dos planos.',
    details:
      'Ulamog (consumo físico), Kozilek (distorção da realidade) e Emrakul (corrupção biológica) são manifestações parciais de seres quadridimensionais. Ulamog e Kozilek foram destruídos em Zendikar; Emrakul selou a si mesma na lua de prata de Innistrad.',
    iconicCard: 'Emrakul, the Promised End',
  },
  {
    id: 'immortal_sun',
    term: 'O Sol Imortal',
    category: 'Artefato / Substância',
    summary: 'Artefato forjado com a centelha de Azor que impede qualquer Planeswalker de deixar o plano.',
    details:
      'Guardado por séculos na cidade dourada de Orazca em Ixalan, foi roubado por Tezzeret e levado a Ravnica para aprisionar dezenas de Planeswalkers na Guerra da Centelha até ser desativado por Chandra e Saheeli.',
    iconicCard: 'The Immortal Sun',
  },
  {
    id: 'chain_veil',
    term: 'O Véu Metálico (Chain Veil)',
    category: 'Artefato / Substância',
    summary: 'Relíquia demoníaca de Shandalar que amplifica magia negra enquanto corrompe o portador.',
    details:
      'Ligado aos Onakke, permitiu que Liliana derrotasse seus demônios credores e enfrentasse os Eternos em Ravnica, mas amaldiçoou Garruk e quase consumiu a própria Liliana antes de ser abandonado.',
    iconicCard: 'The Chain Veil',
  },
  {
    id: 'halo',
    term: 'Halo',
    category: 'Artefato / Substância',
    summary: 'Essência angelical de Nova Capenna capaz de purificar o óleo phyrexiano.',
    details:
      'Produzido originalmente a partir dos anjos de Nova Capenna, tornou-se a arma biológica e espiritual decisiva contra a Completação phyrexiana durante a Marcha das Máquinas.',
    iconicCard: 'Halo Fountain',
  },
  {
    id: 'metronome_echoverse',
    term: 'O Echoverse (arco de Jace)',
    category: 'Evento / Era',
    summary: 'Multiverso alternativo criado por Jace, "o Teórico", em Reality Fracture (2026).',
    details:
      'De Thunder Junction a Reality Fracture, Jace buscou fechar os Omenpaths e refazer o Multiverso usando o mapa mental de Loot e a gema de Ugin. O Echoverse trouxe versões distorcidas dos personagens e Hexhaven, um espelho sombrio de Strixhaven. Terminou com a morte de Jace pelas mãos de Vraska e com Tam usando Emrakul para devorar o Echoverse. O nome "arco Metronome" não foi encontrado em fonte oficial.',
    iconicCard: 'Jace Reawakened',
  },
];
