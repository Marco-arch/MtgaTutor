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
