import type { LoreDeed, LorePlaneswalker, LoreSource } from './loreData';

/**
 * Correções e expansões de personagens checadas contra fontes.
 * Fonte principal: MTG Wiki (mtg.wiki), página de cada personagem e
 * "List of Planeswalker characters" (status de centelha e plano de origem).
 */
export interface VerifiedCharacter {
  sparkStatus?: LorePlaneswalker['sparkStatus'];
  homePlane?: string;
  bio?: string;
  currentDilemma?: string;
  /** Fases verificadas que entram depois dos feitos já existentes. */
  extraDeeds?: LoreDeed[];
  /** Substitui todos os feitos quando os antigos tinham erros. */
  deeds?: LoreDeed[];
  sources: LoreSource[];
  lastVerified: string;
}

const wiki = (page: string, label = page.replace(/_/g, ' ')): LoreSource => ({
  label: `MTG Wiki — ${label}`,
  url: `https://mtg.wiki/page/${page}`,
});

export const PW_LIST_SOURCE = wiki('List_of_Planeswalker_characters', 'Lista de personagens planeswalker');

const D = '2026-11-28';

export const VERIFIED_CHARACTERS: Record<string, VerifiedCharacter> = {
  // ---------- Bloco 1: Sentinela ----------
  jace: {
    sources: [wiki('Jace_Beleren'), wiki('Tam'), PW_LIST_SOURCE],
    lastVerified: D,
  },
  chandra: {
    sparkStatus: 'Ativa',
    homePlane: 'Avishkar (antiga Kaladesh)',
    bio: 'Piromante humana de Avishkar e membro da Sentinela. Manteve a centelha após a Desacensão. Depois da invasão foi celebrada como heroína em seu plano; correu o 2º Grande Prêmio de Ghirapur pela equipe Cloudspire para ganhar o Aetherspark para Nissa, sofreu o ataque mental de Jace e, em 2026, foi uma das que o enfrentaram no Echoverse.',
    extraDeeds: [
      { era: 'Aetherdrift (2025)', title: 'Equipe Cloudspire', description: 'Surpreendeu Avishkar ao correr pela atual campeã Cloudspire em vez da equipe da mãe, buscando o Aetherspark para Nissa. Foi atacada mentalmente por Jace no fim da corrida; Elspeth curou seus ferimentos.' },
      { era: 'Secrets of Strixhaven (2026)', title: 'Os Shattered', description: 'Com dores de cabeça e sonhos estranhos, foi a Arcavios procurar Jace, acolheu os Shattered (ex-piromantes da Oriq) e caçou o Arcaico da Aurora, que acreditava ser parte do plano de Jace.' },
      { era: 'Reality Fracture (2026)', title: 'Rumo ao Echoverse', description: 'Alertada por Zimone Wola, levou a notícia a Vraska em Vryn, buscou Garruk em Muraganda e atravessou com eles e Ajani um Omenpath até o Echoverse.' },
    ],
    sources: [wiki('Chandra_Nalaar'), PW_LIST_SOURCE],
    lastVerified: D,
  },
  liliana: {
    sparkStatus: 'Desacesa (Omenpaths)',
    bio: 'Condessa e necromante humana de Dominária, longeva graças a pactos com demônios. Livre de todos os contratos e do Véu Metálico depois da Guerra da Centelha, fingiu-se de morta: viveu em Fiora como "Ana Iora" e depois em Arcavios como a Professora Ônix de Strixhaven. Hoje é necromante e também curandeira. Perdeu a centelha na Desacensão.',
    currentDilemma: 'Sem centelha, segue como professora em Strixhaven, com Dina de monitora. Em Reality Fracture foi sequestrada por sua versão de branco do Echoverse, presa pelo Teórico e acabou se libertando.',
    extraDeeds: [
      { era: 'Pós-invasão (4563–4564 AR)', title: 'Contra Kasmina', description: 'Ajudou a colega Kasmina, também sem centelha, a selecionar a turma interplanar e depois a impediu de sacrificar os estudantes e o plano para recuperar a centelha.' },
      { era: 'Tarkir → Strixhaven', title: 'A Notícia de Ajani', description: 'Ajani contou a ela que havia testemunhado a aparente morte de Jace no Reino de Meditação.' },
      { era: 'Reality Fracture (2026)', title: 'Prisioneira do Teórico', description: 'A Liliana de branco a capturou e levou ao Arcavios do Echoverse. Lá ela descobriu que Jace havia se partido em personalidades e que o Teórico queria seu conhecimento sobre almas. Revelou a Tam que o Echoverse destruiria o Multiverso original e depois se libertou.' },
    ],
    sources: [wiki('Liliana_Vess'), PW_LIST_SOURCE],
    lastVerified: D,
  },
  nissa: {
    sparkStatus: 'Desacesa (Omenpaths)',
    bio: 'Elfa Joraga de Zendikar e ex-planeswalker, animista que manipula linhas de força e invoca elementais. Membro da Sentinela, foi completada durante Phyrexia: All Will Be One, teve a completação desfeita no fim da invasão e perdeu a centelha em seguida.',
    deeds: [
      { era: 'Zendikar', title: 'A Alma de Zendikar', description: 'Ligou-se à alma do plano e, com Chandra e a Sentinela, ajudou a destruir Ulamog e Kozilek.' },
      { era: 'Phyrexia: All Will Be One', title: 'Completada', description: 'Foi completada em Nova Phyrexia e lutou ao lado dos invasores.' },
      { era: 'Marcha das Máquinas', title: 'Descompletada e sem Centelha', description: 'Teve a completação desfeita no fim da invasão e perdeu a centelha.' },
      { era: 'Aetherdrift (2025)', title: 'A Razão da Corrida', description: 'Chandra correu pelo Aetherspark para devolver a Nissa o poder perdido.' },
    ],
    sources: [wiki('Nissa_Revane'), PW_LIST_SOURCE],
    lastVerified: D,
  },
  gideon: {
    sparkStatus: 'Falecido / Sacrificada',
    sources: [wiki('Gideon_Jura'), PW_LIST_SOURCE],
    lastVerified: D,
  },
  ajani: {
    sparkStatus: 'Ativa',
    bio: 'Leonino de Naya (Alara) e membro da Sentinela, auramante que cura e purifica. Foi completado e virou agente adormecido; como tal matou Jaya Ballard em Dominária. Teve a completação desfeita no fim da invasão e manteve a centelha.',
    extraDeeds: [
      { era: 'Tarkir: Dragonstorm (2025)', title: 'Refúgio entre os Abzan', description: 'Buscando expiar seus crimes, viveu em Tarkir com os Abzan e fez amizade com a djinn Nur. Alertou Narset e Elspeth quando Sarkhan virou um dragão corrompido e ajudou a derrotá-lo.' },
      { era: 'Secrets of Strixhaven (2026)', title: 'Conselheiro em Strixhaven', description: 'Contou a Liliana a aparente morte de Jace e a fuga de Bolas, e ajudou a procurar estudantes desaparecidos; enfrentou Chandra no Túmulo do Titã.' },
      { era: 'Reality Fracture (2026)', title: 'Rumo ao Echoverse', description: 'Com Chandra, Vraska e Garruk, atravessou um Omenpath até o Echoverse para deter Jace.' },
    ],
    sources: [wiki('Ajani_Goldmane'), PW_LIST_SOURCE],
    lastVerified: D,
  },
  elspeth: {
    sparkStatus: 'Ativa',
    homePlane: 'Capenna (Nova Capenna)',
    extraDeeds: [
      { era: 'Marcha das Máquinas (correção)', title: 'Ascensão nas Eternidades Cegas', description: 'Nas Eternidades Cegas, guiada por visões, recebeu de Serra o poder de arcanjo, impediu Jin-Gitaxias de completar Chandra, Wrenn e Koth e depois feriu Elesh Norn.' },
      { era: 'Aetherdrift & Tarkir (2025)', title: 'Tempestades de Dragões', description: 'Derrotou um dragão que ameaçava o Grande Prêmio, curou Chandra e foi a Tarkir investigar com Narset as tempestades de dragões.' },
    ],
    sources: [wiki('Elspeth_Tirel'), PW_LIST_SOURCE],
    lastVerified: D,
  },
  teferi: {
    sparkStatus: 'Desacesa (Omenpaths)',
    bio: 'Cronomante jamuraano, aluno da Academia Tolariana, chamado de Pai de Zhalfir e, depois de deslocar o reino no tempo, de Destruidor de Zhalfir. Perdeu a centelha, recuperou-a em 4560 AR e voltou a perdê-la como consequência da invasão phyrexiana.',
    sources: [wiki('Teferi'), PW_LIST_SOURCE],
    lastVerified: D,
  },
  kaya: {
    sparkStatus: 'Ativa',
    bio: 'Assassina de fantasmas de Tolvada e membro da Sentinela, capaz de ficar parcialmente incorpórea. Foi a guildmestre nominal dos Orzhov entre 4560 e 4562 AR; em Kaldheim ficou conhecida como Kaya Far-Traveler. Manteve a centelha na Desacensão.',
    extraDeeds: [
      { era: 'Marcha das Máquinas', title: 'A Morte de Heliod', description: 'Defendeu Kamigawa com Kaito e, na contra-invasão de Theros, escalou o Heliod completado e cortou sua garganta. Enquanto isso, Teysa Karlov usurpou seu lugar nos Orzhov.' },
      { era: 'Murders at Karlov Manor (2024)', title: 'O Caso Zegana', description: 'Chamada de volta a Ravnica por Teysa, ajudou o detetive Alquist Proft a investigar o assassinato de Zegana e a capturar a agente Dimir Etrata.' },
    ],
    sources: [wiki('Kaya'), PW_LIST_SOURCE],
    lastVerified: D,
  },
  vraska: {
    sources: [wiki('Vraska'), PW_LIST_SOURCE],
    extraDeeds: [
      { era: 'Entre Tarkir e Reality Fracture', title: 'Luto em Vryn', description: 'Depois da aparente morte de Jace, voltou com Loot à casa de Ranna Beleren e tentou levar uma vida doméstica, até Chandra e Ajani trazerem a notícia de que Jace estava vivo.' },
    ],
    lastVerified: D,
  },
  tam: {
    sparkStatus: 'Ativa',
    homePlane: 'Plano de bolso criado por Jace (Reino de Meditação) / Echoverse',
    bio: 'Górgona criada por Jace Beleren, que originalmente a chamou de Tamira: uma parte dos pensamentos dele separada e transformada em pessoa, num plano de bolso dentro do Reino de Meditação. Treinou como telepata na escola Theorix de Hexhaven e foi a Strixhaven como espiã de Jace, dizendo vir de Shandalar. Tornou-se independente e, quando Jace morreu, recebeu dele a centelha.',
    deeds: [
      { era: 'Criação (4564 AR)', title: 'Nascida da Mente de Jace', description: 'Um dia depois de sua aparente morte, Jace se recompôs e passou três dias separando parte dos próprios pensamentos para criar Tam.' },
      { era: 'Lorwyn Eclipsed (2026)', title: 'Caloura de Strixhaven', description: 'Entrou em Strixhaven pelo programa interplanar. Foi atraída por Oko, com Abigale, Kirol e Sanar, até Lorwyn-Shadowmoor.' },
      { era: 'Secrets of Strixhaven (2026)', title: 'Segundo Ano em Quandrix', description: 'Entrou para Quandrix, acompanhou Lluwen ao Túmulo do Titã e caiu com os outros no abismo sob ele. Levou Jadzi ao Echoverse a mando de Jace.' },
      { era: 'Reality Fracture (2026)', title: 'Herdeira da Centelha', description: 'Ao saber por Liliana que o Echoverse destruiria o Multiverso original, passou a duvidar do Teórico. Herdou a centelha de Jace e convocou Emrakul para devorar o Echoverse.' },
    ],
    sources: [wiki('Tam'), PW_LIST_SOURCE],
    lastVerified: D,
  },

  // ---------- Bloco 2: Oldwalkers e vilões ----------
  urza: {
    sparkStatus: 'Falecido / Sacrificada',
    homePlane: 'Dominária (Terisiare)',
    bio: 'Artífice humano de Terisiare, um dos Nove Titãs. Ganhou o apelido de Destruidor de Dominária pelos cataclismos do Sylex de Golgotha, que acendeu sua centelha. Fundou a Academia Tolariana como "Mestre Malzra" e dedicou milênios à luta contra Yawgmoth, criando o Legado e o projeto de linhagens que gerou Gerrard. Sacrificou-se para ativar a Arma do Legado.',
    extraDeeds: [
      { era: 'Invasão Phyrexiana', title: 'A Traição de Tevash Szat', description: 'Quando Tevash Szat traiu os Nove Titãs em Phyrexia, Urza o derrotou e usou sua força vital para carregar as bombas de alma contra Phyrexia.' },
    ],
    sources: [wiki('Urza'), PW_LIST_SOURCE],
    lastVerified: D,
  },
  karn: {
    sparkStatus: 'Desacesa (Omenpaths)',
    bio: 'Golem de prata viajante do tempo, criado por Urza em Dominária. Como líder relutante de Nova Phyrexia, foi chamado de Pai das Máquinas e depois de Falso Patriarca. Foi planeswalker duas vezes, com as centelhas herdadas de Urza e de Venser, e nas duas acabou abrindo mão dela pelo bem maior. Controla as cinco cores de mana.',
    extraDeeds: [
      { era: 'Phyrexia: All Will Be One', title: 'Dissecado em Nova Phyrexia', description: 'Preso numa laje que bloqueava sua viagem planar, foi dissecado pelos Sacerdotes da Sutura com o machado de Ajani cravado no peito. Tezzeret o levou ao Panóptico e depois o remontou.' },
      { era: 'Pós-invasão', title: 'Olhando para o Futuro', description: 'Deixou Zhalfir para reencontrar velhos amigos e caçar vestígios de Phyrexia, sentindo-se obrigado a reparar seu papel na invasão.' },
    ],
    sources: [wiki('Karn'), PW_LIST_SOURCE],
    lastVerified: D,
  },
  nicol_bolas: {
    sparkStatus: 'Desacesa (Omenpaths)',
    bio: 'O mais jovem e infame dos sete Dragões Anciãos sobreviventes da Guerra dos Dragões Anciãos, também chamado de Serpente Eterna, Deus-Imperador de Madara e Deus-Faraó de Amonkhet. Na Guerra da Centelha virou brevemente um Dragão-Deus quase onipotente; derrotado e sem centelha, teve todos os nomes e títulos tirados por Ugin e foi preso no Reino de Meditação enquanto o Multiverso o julgava morto.',
    currentDilemma: 'Livre desde Tarkir: Dragonstorm (2025): escapou do Reino de Meditação no caos causado por Jace.',
    extraDeeds: [
      { era: 'Guerra da Centelha', title: 'Sem Nome e Preso', description: 'Ugin pediu que Jace criasse a ilusão de sua morte: prender Bolas era mais seguro do que matá-lo, já que ele já havia enganado a morte antes.' },
      { era: 'Tarkir: Dragonstorm (2025)', title: 'Redescoberto', description: 'Jace e Vraska chegaram ao Reino de Meditação por um Omenpath de Tarkir; ali estavam os dois dragões selados. No colapso, Bolas escapou.' },
    ],
    sources: [wiki('Nicol_Bolas'), PW_LIST_SOURCE],
    lastVerified: D,
  },
  ugin: {
    sparkStatus: 'Ativa',
    extraDeeds: [
      { era: 'Forsaken', title: 'A Gema-Espírito', description: 'Pela Gema-Espírito, apareceu a Liliana e a Araithia Shokta em Caligo; Liliana largou o Véu Metálico ao segurar a gema.' },
      { era: 'Tarkir: Dragonstorm (2025)', title: 'Redescoberto', description: 'Jace, Vraska, Narset e Elspeth encontraram Ugin selado no Reino de Meditação. Sua magia vazando pelo Omenpath era a causa das tempestades de dragões.' },
    ],
    sources: [wiki('Ugin'), PW_LIST_SOURCE],
    lastVerified: D,
  },
  sorin: {
    sparkStatus: 'Desconhecido',
    extraDeeds: [
      { era: 'Contra Nova Phyrexia', title: 'Defesa de Innistrad', description: 'Com Arlinn Kord, preparou as defesas de Innistrad contra a invasão e informou Geralf Cecani e Ludevic sobre a natureza do inimigo.' },
    ],
    sources: [wiki('Sorin_Markov'), PW_LIST_SOURCE],
    lastVerified: D,
  },
  nahiri: {
    sparkStatus: 'Desacesa (Omenpaths)',
    extraDeeds: [
      { era: 'Marcha das Máquinas', title: 'Chamando o Quebra-Reinos', description: 'Completada, foi enviada por Elesh Norn para conquistar Zendikar, reativou o Skyclave de Emeria, realinhou os edros para chamar o Quebra-Reinos e fundiu-se às pedras.' },
      { era: 'Pós-invasão', title: 'A Centelha no Edro', description: 'Acordou nas ruínas do Skyclave livre da corrupção, talvez pela perda da centelha e pelo Halo. Removeu as partes phyrexianas, perdeu a maior parte do poder e descobriu que a centelha, guardada num pequeno edro, havia se protegido sozinha.' },
    ],
    sources: [wiki('Nahiri'), PW_LIST_SOURCE],
    lastVerified: D,
  },
  tezzeret: {
    sparkStatus: 'Ativa',
    homePlane: 'Alara (Esper, Tidehollow)',
    extraDeeds: [
      { era: 'Phyrexia: All Will Be One', title: 'O Corpo Prometido', description: 'Norn cumpriu o trato e Jin-Gitaxias forjou seu corpo de darksteel, mas o amarrou para convertê-lo em blightsteel. Tezzeret fugiu para Esper.' },
      { era: 'Edge of Eternities (2025)', title: 'O Consórcio da Borda', description: 'Preso na Borda, fora do Multiverso, montou um consórcio criminoso (bens roubados, naves adulteradas, monopólio da água-gelo) e contratou Sami e Tannuk para investigar Sigma\'s Reach em busca da Endstone.' },
    ],
    sources: [wiki('Tezzeret'), wiki('Mission_for_the_Endstone'), PW_LIST_SOURCE],
    lastVerified: D,
  },
  garruk: {
    sparkStatus: 'Ativa',
    homePlane: 'Desconhecido',
    extraDeeds: [
      { era: 'Reality Fracture (2026)', title: 'O Caçador que Vê Através de Ilusões', description: 'Quatro anos depois de ser libertado em Eldraine, vivia em Muraganda. Aceitou ajudar Chandra e Ajani a deter Jace por ser o único capaz de ver através de suas ilusões.' },
    ],
    sources: [wiki('Garruk_Wildspeaker'), PW_LIST_SOURCE],
    lastVerified: D,
  },
  oko: {
    sparkStatus: 'Ativa',
    homePlane: 'Lorwyn-Shadowmoor',
    bio: 'Fada planeswalker de Lorwyn-Shadowmoor, primeira criação de Oona, irmão de Maralen e pai do meio-feérico Kellan. Carismático, vaidoso e enganador; manteve a centelha na Desacensão. Transformou o Alto Rei Algenus Kenrith em alce e fez de Garruk seu guarda-costas "Dog" em Eldraine, liderou o assalto a Maag Taranau e, em 2026, provocou o desequilíbrio de Lorwyn-Shadowmoor.',
    sources: [wiki('Oko'), PW_LIST_SOURCE],
    lastVerified: D,
  },
  ashiok: {
    sparkStatus: 'Ativa',
    deeds: [
      { era: 'Theros', title: 'Pesadelos em Theros', description: 'Tecelão de pesadelos de gênero e origem desconhecidos, atuou em Theros e depois na Guerra da Centelha.' },
      { era: 'Phyrexia: All Will Be One', title: 'O Teste em Elesh Norn', description: 'Influenciou os sonhos dos mirranos e enganou Norn fingindo uma completação falha. Quando Norn atacou, conjurou uma Elspeth com a armadura dela e fugiu.' },
      { era: 'Wilds of Eldraine (2023)', title: 'Conselheiro de Eriette', description: 'Um dos poucos que mantiveram a centelha. Trouxe os pesadelos dos adormecidos para o mundo desperto, aliou-se a Eriette e fugiu após ser contido por Kellan e atingido por um raio de gelo de Will.' },
      { era: 'Outlaws of Thunder Junction (2024)', title: 'Identidade Roubada', description: 'Jace usou a imagem de Ashiok como disfarce para libertar Eriette e montar a equipe do assalto a Maag Taranau.' },
    ],
    sources: [wiki('Ashiok'), PW_LIST_SOURCE],
    lastVerified: D,
  },
  ob_nixilis: {
    sparkStatus: 'Desacesa (Omenpaths)',
    homePlane: 'Plano sem nome de guerra eterna',
    currentDilemma: 'Sem centelha desde a invasão e preso em Nova Capenna, à mercê das cinco famílias que querem vingança.',
    extraDeeds: [
      { era: 'Marcha das Máquinas', title: 'Esperando o Vencedor', description: 'Voltou a Nova Capenna, mas não defendeu o plano na invasão, preferindo esperar para ficar do lado do vencedor. Perdeu a centelha em seguida.' },
    ],
    sources: [wiki('Ob_Nixilis'), PW_LIST_SOURCE],
    lastVerified: D,
  },
  tibalt: {
    sparkStatus: 'Falecido / Sacrificada',
    bio: 'Planeswalker humano meio-diabo de Innistrad, empata especializado em dor. Em Kaldheim assumiu a identidade de Valki, Deus das Mentiras, depois de prender o verdadeiro Valki em Karfell. Foi completado em Phyrexia: All Will Be One e morto por Tyvar Kell.',
    sources: [wiki('Tibalt'), PW_LIST_SOURCE],
    lastVerified: D,
  },
  venser: {
    sparkStatus: 'Falecido / Sacrificada',
    extraDeeds: [
      { era: 'Invasão de Dominária (2022–2023)', title: 'Cadáver Reanimado', description: 'Na Segunda Invasão Phyrexiana de Dominária e em Phyrexia: All Will Be One, seu cadáver foi reanimado como phyrexiano.' },
    ],
    sources: [wiki('Venser'), PW_LIST_SOURCE],
    lastVerified: D,
  },
  freyalise: { sparkStatus: 'Falecido / Sacrificada', sources: [wiki('Freyalise'), PW_LIST_SOURCE], lastVerified: D },
  serra: {
    sparkStatus: 'Falecido / Sacrificada',
    homePlane: 'Plano não revelado (criadora do Reino de Serra)',
    bio: 'Planeswalker humana dos tempos antigos, poderosa o bastante para criar o próprio plano, o Reino de Serra, que povoou com anjos. A Igreja de Serra em Dominária a venerava como deusa. Viveu com Feroz em Ulgrotha e deixou-se assassinar por um planeswalker desconhecido em Dominária por volta de 3780 AR. Em Marcha das Máquinas, sua voz deu a Elspeth o poder de arcanjo.',
    sources: [wiki('Serra'), PW_LIST_SOURCE],
    lastVerified: D,
  },
  windgrace: {
    sparkStatus: 'Falecido / Sacrificada',
    bio: 'Guerreiro pantera de Urborg, em Dominária, e um dos Nove Titãs reunidos por Urza contra Phyrexia. Sacrificou-se para selar uma fenda temporal na crise de Espiral Temporal e depois tornou-se um Avatar protetor de Urborg.',
    sources: [wiki('Lord_Windgrace'), PW_LIST_SOURCE],
    lastVerified: D,
  },
  jeska: { sparkStatus: 'Falecido / Sacrificada', sources: [wiki('Jeska'), PW_LIST_SOURCE], lastVerified: D },
  jaya: {
    sparkStatus: 'Falecido / Sacrificada',
    extraDeeds: [
      { era: 'Dominária Unida', title: 'Morta por Ajani', description: 'Foi morta por Ajani, então um agente adormecido phyrexiano, durante a Segunda Invasão Phyrexiana de Dominária.' },
    ],
    sources: [wiki('Jaya_Ballard'), PW_LIST_SOURCE],
    lastVerified: D,
  },
  dovin: { sparkStatus: 'Falecido / Sacrificada', sources: [wiki('Dovin_Baan'), PW_LIST_SOURCE], lastVerified: D },
  yawgmoth: { sources: [wiki('Yawgmoth')], lastVerified: D },
  elesh_norn: {
    extraDeeds: [
      { era: 'Marcha das Máquinas', title: 'A Batalha Final', description: 'Chandra, Wrenn e Koth invadiram as esferas internas e foram derrotados por Nissa e Jin-Gitaxias. Quando Norn ia completá-los, Elspeth surgiu das Eternidades Cegas como arcanjo e duelou com ela.' },
    ],
    sources: [wiki('Elesh_Norn')],
    lastVerified: D,
  },
  gerrard: { sources: [wiki('Gerrard_Capashen')], lastVerified: D },
  niv_mizzet: {
    extraDeeds: [
      { era: 'Murders at Karlov Manor (2024)', title: 'O Projeto Omenpath', description: 'Vendo os Omenpaths como ameaça, planejou regular o acesso a eles para fazer de Ravnica um centro do Multiverso. Seu pesquisador Kylox foi morto por Oba, e Alquist Proft descobriu o plano.' },
    ],
    sources: [wiki('Niv-Mizzet')],
    lastVerified: D,
  },
  valgavoth: {
    extraDeeds: [
      { era: 'Aetherdrift (2025)', title: 'A Equipe de Duskmourn', description: 'Inscreveu Speed Demon e Winter no Grande Prêmio para trazer o Aetherspark a Duskmourn, dando Loot a Winter. Quando Winter perdeu a corrida e Loot, Valgavoth abriu uma porta de Avishkar para Duskmourn e o arrastou de volta.' },
      { era: '4565 AR', title: 'Expansão Contida', description: 'Duskmourn continua se espalhando, mas com alcance limitado.' },
    ],
    sources: [wiki('Valgavoth')],
    lastVerified: D,
  },
  loot: {
    bio: 'Jovem criatura de espécie e época desconhecidas, aparentemente o único de sua espécie, encontrada em estase por Jace dentro de Maag Taranau, em Thunder Junction. Sua ligação com os Fomori e com o Império da Moeda foi insinuada, mas não esclarecida. Tem pelo laranja, chifres escuros, grandes olhos verdes e um mapa mental do Multiverso, incluindo os Omenpaths.',
    extraDeeds: [
      { era: 'Antes de 2024', title: 'A Mente no Cofre', description: 'Por volta de 4554 AR, Tezzeret mandou Jace investigar Maag Taranau, onde Bolas temia algo; Jace sentiu uma mente infantil adormecida. Anos depois, Tamiyo lhe contou sobre a criatura.' },
      { era: 'Bloomburrow → Duskmourn (2024)', title: 'Pela Porta das Mariposas', description: 'Viajou com Jace e Vraska por Bloomburrow e entrou numa porta coberta de mariposas que levava a Duskmourn.' },
    ],
    sources: [wiki('Loot'), wiki('Valgavoth')],
    lastVerified: D,
  },

  // ---------- Bloco 3: Neowalkers e demais ----------
  ral: {
    sparkStatus: 'Ativa',
    bio: 'Planeswalker nativo de Ravnica e atual guildmestre da Liga Izzet. Mago das tempestades com manoplas que canalizam estática. Manteve a centelha após a invasão e foi a Bloomburrow buscar respostas sobre o assalto de Thunder Junction.',
    deeds: [
      { era: 'Guerra da Centelha', title: 'O Farol Interplanar', description: 'Construiu o Farol Interplanar para Bolas sem perceber a armadilha e depois lutou para salvar Ravnica.' },
      { era: 'Bloomburrow (2024)', title: 'A Profecia de Helga', description: 'Seguindo pistas do assalto de Thunder Junction, ouviu de Helga que "o mago de azul trará o fim".' },
      { era: 'Secrets of Strixhaven (2026)', title: 'O Professor Zerak', description: 'Uma versão sua do Echoverse, um advogado Orzhov e professor de Hexhaven, visitou Strixhaven como palestrante convidado para roubar um tomo.' },
    ],
    sources: [wiki('Ral_Zarek'), PW_LIST_SOURCE],
    lastVerified: D,
  },
  kaito: {
    sparkStatus: 'Ativa',
    bio: 'Ninja ciborgue humano de Kamigawa com poderes telecinéticos, acompanhado por Himoto, o Kami da Centelha. Estreou em Kamigawa: Neon Dynasty. Manteve a centelha após a invasão.',
    sources: [wiki('Kaito_Shizuki'), PW_LIST_SOURCE],
    lastVerified: D,
  },
  wanderer: {
    sparkStatus: 'Desacesa (Omenpaths)',
    bio: 'Ex-planeswalker apresentada em War of the Spark, atual Imperatriz de Kamigawa e uma das guerreiras mais letais do Multiverso. Absorve energia cinética e a canaliza pela espada. Perder a centelha na Desacensão foi, para ela, uma libertação.',
    extraDeeds: [
      { era: 'Marcha das Máquinas', title: 'A Morte de Tamiyo', description: 'Matou a Tamiyo completada, que liderava o ataque phyrexiano a Kamigawa.' },
    ],
    sources: [wiki('The_Wanderer'), PW_LIST_SOURCE],
    lastVerified: D,
  },
  tamiyo: {
    sparkStatus: 'Falecido / Sacrificada',
    bio: 'Planeswalker moonfolk de Kamigawa, estudiosa que registrava histórias em pergaminhos. Esposa de Genku, mãe de Hiroku e Rumiyo e mãe adotiva de Nashi. Completada por Nova Phyrexia, foi morta pela Errante quando liderava o ataque a Kamigawa e depois voltou na forma de uma história viva.',
    sources: [wiki('Tamiyo'), PW_LIST_SOURCE],
    lastVerified: D,
  },
  sarkhan: {
    sparkStatus: 'Desacesa (Omenpaths)',
    extraDeeds: [
      { era: 'Tarkir: Dragonstorm (2025)', title: 'O Dragão Corrompido', description: 'Transformou-se num dragão gigantesco e corrompido que levava outros dragões ao frenesi; Ajani, Narset e Elspeth ajudaram a derrotá-lo.' },
    ],
    sources: [wiki('Sarkhan_Vol'), wiki('Ajani_Goldmane'), PW_LIST_SOURCE],
    lastVerified: D,
  },
  narset: {
    sparkStatus: 'Desacesa (Omenpaths)',
    currentDilemma: 'Sem centelha, é a khan do Caminho Jeskai e está ligada ao dragão espiritual Shiko.',
    sources: [wiki('Narset'), PW_LIST_SOURCE],
    lastVerified: D,
  },
  vivien: {
    sparkStatus: 'Desconhecido',
    deeds: [
      { era: 'Guerra da Centelha', title: 'Vingança por Skalla', description: 'Usou o Arco-Arca, que invoca espíritos das criaturas extintas de Skalla, contra os Eternos de Bolas.' },
      { era: 'Ikoria', title: 'Contra Lukka', description: 'Enfrentou Lukka em Ikoria; na invasão phyrexiana, matou com Vadrok o Lukka completado.' },
      { era: 'Ixalan', title: 'Rainha dos Fantasmas', description: 'Em Ixalan ficou conhecida como a Rainha dos Fantasmas.' },
    ],
    sources: [wiki('Vivien_Reid'), wiki('Lukka'), PW_LIST_SOURCE],
    lastVerified: D,
  },
  wrenn: {
    sparkStatus: 'Falecido / Sacrificada',
    homePlane: 'Desconhecido',
    bio: 'Dríade planeswalker apresentada em Modern Horizons, de plano natal desconhecido. Ao longo da vida ligou-se a oito árvores, numeradas de One a Eight; a oitava era o Quebra-Reinos (Realmbreaker). Morreu ao fazer Zhalfir voltar ao fluxo do tempo durante a invasão.',
    sources: [wiki('Wrenn'), PW_LIST_SOURCE],
    lastVerified: D,
  },
  tyvar: { sparkStatus: 'Desacesa (Omenpaths)', sources: [wiki('Tyvar_Kell'), PW_LIST_SOURCE], lastVerified: D },
  quintorius: {
    sparkStatus: 'Ativa',
    homePlane: 'Arcavios (Strixhaven, Lorehold)',
    bio: 'Quintorius "Quint" Kand, loxodon mago-estudioso da faculdade Lorehold de Strixhaven, em Arcavios. Sua centelha acendeu durante a invasão phyrexiana, tornando-o um dos raros novos planeswalkers. Depois explorou Ixalan em The Lost Caverns of Ixalan.',
    deeds: [
      { era: 'Strixhaven', title: 'Estudioso de Lorehold', description: 'Mago-estudioso de história na faculdade Lorehold.' },
      { era: 'Marcha das Máquinas', title: 'Centelha na Invasão', description: 'Sua centelha acendeu durante a invasão phyrexiana a Arcavios.' },
      { era: 'The Lost Caverns of Ixalan (2023)', title: 'Exploração das Cavernas', description: 'Explorou as cavernas e ruínas de Ixalan como historiador.' },
    ],
    sources: [wiki('Quintorius_Kand'), PW_LIST_SOURCE],
    lastVerified: D,
  },
  koth: {
    sparkStatus: 'Desacesa (Omenpaths)',
    bio: 'Koth do Martelo, geomante humano vulshok de Mirrodin capaz de mover montanhas, partir pedra e derreter ferro. Na batalha final em Nova Phyrexia, foi salvo por Elspeth da completação. Perdeu a centelha como consequência da invasão.',
    deeds: [
      { era: 'Cicatrizes de Mirrodin', title: 'Resistência Mirrana', description: 'Lutou ao lado de Elspeth e Venser contra a conquista phyrexiana de Mirrodin.' },
      { era: 'Marcha das Máquinas', title: 'Batalha Final', description: 'Com Chandra e Wrenn, invadiu as esferas internas de Nova Phyrexia e por pouco não foi completado.' },
    ],
    sources: [wiki('Koth'), wiki('Elesh_Norn'), PW_LIST_SOURCE],
    lastVerified: D,
  },
  arlinn: {
    sparkStatus: 'Desconhecido',
    bio: 'Lobisomem planeswalker atormentada, da província de Kessig em Innistrad, protetora do Ulvenwald, que controla a própria transformação e mantém a mente na forma de lobo. Com Sorin, preparou as defesas de Innistrad contra a invasão phyrexiana.',
    sources: [wiki('Arlinn_Kord'), wiki('Sorin_Markov'), PW_LIST_SOURCE],
    lastVerified: D,
  },
  saheeli: {
    sparkStatus: 'Desacesa (Omenpaths)',
    currentDilemma: 'Sem centelha, vive em Ixalan com sua parceira Huatli.',
    sources: [wiki('Saheeli_Rai'), PW_LIST_SOURCE],
    lastVerified: D,
  },
  huatli: {
    sparkStatus: 'Desacesa (Omenpaths)',
    bio: 'Guerreira-poeta humana de Ixalan com afinidade por dinossauros, que se comunica telepaticamente com eles. Ex-planeswalker (perdeu a centelha na Desacensão) e parceira de Saheeli Rai, que hoje vive com ela em Ixalan.',
    sources: [wiki('Huatli'), PW_LIST_SOURCE],
    lastVerified: D,
  },
  will_kenrith: {
    sparkStatus: 'Desacesa (Omenpaths)',
    bio: 'Ex-planeswalker especializado em magia de gelo e atual rei interino de Eldraine. Irmão gêmeo de Rowan, com quem dividia uma centelha; filho do Alto Rei Algenus Kenrith e enteado da Rainha Linden. Perdeu a centelha na Desacensão.',
    deeds: [
      { era: 'Trono de Eldraine', title: 'Contra Oko', description: 'Com Rowan, livrou o pai da transformação de Oko.' },
      { era: 'Strixhaven', title: 'Estudante em Arcavios', description: 'Estudou em Strixhaven com Rowan.' },
      { era: 'Wilds of Eldraine (2023)', title: 'O Sono Amaldiçoado', description: 'Atacou o Castelo Ardenvale e atingiu Ashiok com um raio de gelo; assumiu o trono interinamente.' },
    ],
    sources: [wiki('Will_Kenrith'), wiki('Ashiok'), PW_LIST_SOURCE],
    lastVerified: D,
  },
  rowan_kenrith: {
    sparkStatus: 'Desacesa (Omenpaths)',
    sources: [wiki('Rowan_Kenrith'), PW_LIST_SOURCE],
    lastVerified: D,
  },
  lukka: {
    sparkStatus: 'Falecido / Sacrificada',
    bio: 'Ex-militar humano de Ikoria, banido por criar vínculo com animais e capaz de comandá-los. Foi completado em Phyrexia: All Will Be One e morto por Vadrok e Vivien Reid no cerco de Ikoria durante a invasão.',
    deeds: [
      { era: 'Ikoria', title: 'O Exilado de Drannith', description: 'Expulso de Drannith por formar vínculo com um monstro, tornou-se inimigo de Vivien.' },
      { era: 'Marcha das Máquinas', title: 'Completado e Morto', description: 'Completado por Nova Phyrexia, foi morto por Vadrok e Vivien no cerco de Ikoria.' },
    ],
    sources: [wiki('Lukka'), PW_LIST_SOURCE],
    lastVerified: D,
  },
  kiora: { sparkStatus: 'Desacesa (Omenpaths)', sources: [wiki('Kiora'), PW_LIST_SOURCE], lastVerified: D },
  samut: {
    sparkStatus: 'Desacesa (Omenpaths)',
    currentDilemma: 'Sem centelha, é campeã de Hazoret, vizir de Naktamun e porta-voz dos vivos da cidade.',
    deeds: [
      { era: 'Amonkhet & Hora da Devastação', title: 'A Verdade sobre Bolas', description: 'Iniciada sobrevivente de Naktamun, descobriu a manipulação de Bolas e resistiu aos deuses corrompidos. Planeswalker desde 4560 AR, especializada em velocidade.' },
      { era: 'Aetherdrift (2025)', title: 'Amonkhet no Grande Prêmio', description: 'Amonkhet foi uma das três paradas da corrida interplanar.' },
    ],
    sources: [wiki('Samut'), PW_LIST_SOURCE],
    lastVerified: D,
  },
  angrath: {
    sparkStatus: 'Desacesa (Omenpaths)',
    homePlane: 'Aranzhur',
    sources: [wiki('Angrath'), PW_LIST_SOURCE],
    lastVerified: D,
  },
  dack: { sparkStatus: 'Falecido / Sacrificada', sources: [wiki('Dack_Fayden'), PW_LIST_SOURCE], lastVerified: D },
  kasmina: {
    sparkStatus: 'Falecido / Sacrificada',
    homePlane: 'Antausia',
    bio: 'Ex-planeswalker de Antausia e ex-professora júnior de Quandrix em Strixhaven, mestra de magias de vidência, transformação e controle. Liderou uma cabala secreta. Sem centelha depois da invasão, tentou sacrificar os estudantes da turma interplanar e o próprio plano para recuperá-la, mas foi impedida por Liliana. Está presumivelmente morta.',
    deeds: [
      { era: 'Guerra da Centelha', title: 'Líder de uma Cabala', description: 'Lutou em Ravnica enquanto observava jovens planeswalkers para sua cabala secreta.' },
      { era: 'Strixhaven', title: 'Professora de Quandrix', description: 'Professora júnior de Quandrix em Strixhaven.' },
      { era: 'Pós-invasão (Omens of Chaos)', title: 'O Sacrifício Frustrado', description: 'Tentou sacrificar estudantes e Arcavios para recuperar a centelha; Liliana a impediu.' },
    ],
    sources: [wiki('Kasmina'), wiki('Liliana_Vess'), PW_LIST_SOURCE],
    lastVerified: D,
  },
  domri: { sparkStatus: 'Falecido / Sacrificada', sources: [wiki('Domri_Rade'), PW_LIST_SOURCE], lastVerified: D },
  daretti: { sparkStatus: 'Desacesa (Omenpaths)', sources: [wiki('Daretti'), PW_LIST_SOURCE], lastVerified: D },
  niko: { sparkStatus: 'Desacesa (Omenpaths)', homePlane: 'Theros (Meletis)', sources: [wiki('Niko_Aris'), PW_LIST_SOURCE], lastVerified: D },
  calix: {
    sparkStatus: 'Desacesa (Omenpaths)',
    deeds: [
      { era: 'Theros: Além da Morte', title: 'Caçada a Elspeth', description: 'Nyxborn criado por Klothys, deusa do Destino, para recolocar Elspeth Tirel no padrão do Destino. Rastreador paciente, também lê o passado.' },
      { era: 'Pós-invasão', title: 'Sem Centelha', description: 'Perdeu a centelha na Desacensão.' },
    ],
    sources: [wiki('Calix'), PW_LIST_SOURCE],
    lastVerified: D,
  },
};

export function applyVerified(pw: LorePlaneswalker): LorePlaneswalker {
  const v = VERIFIED_CHARACTERS[pw.id];
  if (!v) return pw;
  return {
    ...pw,
    sparkStatus: v.sparkStatus ?? pw.sparkStatus,
    homePlane: v.homePlane ?? pw.homePlane,
    bio: v.bio ?? pw.bio,
    currentDilemma: v.currentDilemma ?? pw.currentDilemma,
    deeds: v.deeds ?? [...pw.deeds, ...(v.extraDeeds ?? [])],
    sources: v.sources,
    lastVerified: v.lastVerified,
  };
}
