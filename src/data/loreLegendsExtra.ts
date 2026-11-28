import type { LorePlaneswalker, LoreRelation } from './loreData';

/**
 * Personagens importantes que não são planeswalkers protagonistas (lendas,
 * aliados, antagonistas e figuras-chave de cada plano). Bios resumem o
 * parágrafo de abertura da página de cada um na MTG Wiki (mtg.wiki);
 * cartas e cores conferidas na API da Scryfall.
 */
const VERIFIED_AT = '2026-11-28';

interface LegendSeed {
  id: string;
  name: string;
  wiki: string;
  title: string;
  homePlane: string;
  colors: string[];
  bio: string;
  deeds: { era: string; title: string; description: string }[];
  allies?: LoreRelation[];
  rivals?: LoreRelation[];
  card?: string;
  status?: LorePlaneswalker['sparkStatus'];
  /** Eras (ids de LORE_ERAS) em que o personagem aparece. */
  eras: string[];
}

const SEEDS: LegendSeed[] = [
  // ----- Era clássica -----
  {
    id: 'mishra', name: 'Mishra', wiki: 'Mishra', title: 'O Irmão Rival', homePlane: 'Dominária (Terisiare)', colors: ['R'],
    bio: 'Irmão de Urza, artífice argivo cruel e implacável. Partilhava a origem humilde do irmão, passou a controlar a metade ocidental de Terisiare (Zegon) e uniu tribos Fallaji do Deserto Ocidental sob seu comando na Guerra dos Irmãos.',
    deeds: [{ era: 'Guerra dos Irmãos', title: 'Senhor do Ocidente', description: 'Comandou as tribos Fallaji e Zegon contra Urza até o fim da guerra.' }],
    rivals: [{ id: 'urza', name: 'Urza', relation: 'Irmão e Inimigo', reason: 'A rivalidade dos dois gerou a Guerra dos Irmãos.' }],
    card: 'Mishra, Artificer Prodigy', eras: ['brothers_war', 'kamigawa_capenna_dominaria_united'],
  },
  {
    id: 'tawnos', name: 'Tawnos', wiki: 'Tawnos', title: 'O Aprendiz de Urza', homePlane: 'Dominária (Terisiare)', colors: ['U', 'R'],
    bio: 'Aprendiz de Urza na Guerra dos Irmãos e artífice talentoso. Mesmo em lados opostos, apaixonou-se por Ashnod, que o apelidou de "Duck". Depois da guerra, os dois fundaram uma escola de magia e artifício.',
    deeds: [{ era: 'Guerra dos Irmãos', title: 'Braço Direito de Urza', description: 'Serviu Urza como aprendiz e inventor durante a guerra.' }],
    allies: [{ id: 'urza', name: 'Urza', relation: 'Mestre', reason: 'Foi seu aprendiz na guerra.' }],
    card: "Tawnos, Urza's Apprentice", eras: ['brothers_war'],
  },
  {
    id: 'baron_sengir', name: 'Barão Sengir', wiki: 'Baron_Sengir', title: 'O Senhor da Baronia Sombria', homePlane: 'Ulgrotha', colors: ['B'],
    bio: 'Vampiro infame que governa a Baronia Sombria de Ulgrotha a partir do Castelo Sengir. É o progenitor dos vampiros Sengir presentes em vários planos, como Irini em Ulgrotha e Arvad, Kazarov e Verrak em Dominária.',
    deeds: [{ era: 'Homelands', title: 'A Baronia Sombria', description: 'Domina Ulgrotha a partir do Castelo Sengir.' }],
    card: 'Baron Sengir', eras: ['fallen_empires_homelands'],
  },
  {
    id: 'jodah', name: 'Jodah', wiki: 'Jodah', title: 'O Eterno', homePlane: 'Dominária (Terisiare)', colors: ['W', 'U', 'B', 'R', 'G'],
    bio: 'Arquimago poderoso da Era das Trevas e da Era Glacial de Dominária, presente em muitos eventos históricos de Terisiare. Colecionava apelidos pelas viagens, sendo o mais famoso "Jodah, o Eterno".',
    deeds: [{ era: 'Era Glacial', title: 'Testemunha de Terisiare', description: 'Esteve presente em boa parte dos grandes eventos de Terisiare.' }],
    card: 'Jodah, the Unifier', eras: ['ice_age_tolaria', 'kamigawa_capenna_dominaria_united'],
  },
  {
    id: 'barrin', name: 'Barrin', wiki: 'Barrin', title: 'O Mestre Mago', homePlane: 'Dominária (Tolaria)', colors: ['U'],
    bio: 'Lendário Mestre Mago, marido de Rayne e pai de Hanna, com enorme capacidade de aprender e usar magia. Ajudou Urza a defender Dominária dos invasores phyrexianos.',
    deeds: [{ era: 'Academia Tolariana & Invasão', title: 'Defesa de Dominária', description: 'Apoiou Urza contra Phyrexia, embora muitas vezes discordasse de seus métodos.' }],
    allies: [{ id: 'urza', name: 'Urza', relation: 'Aliado', reason: 'Ajudou Urza a defender Dominária.' }, { id: 'hanna', name: 'Hanna', relation: 'Filha', reason: 'Pai de Hanna.' }],
    card: 'Barrin, Master Wizard', eras: ['ice_age_tolaria', 'weatherlight_rath_invasion'],
  },
  {
    id: 'jhoira', name: 'Jhoira', wiki: 'Jhoira', title: 'A Artífice Quase Imortal', homePlane: 'Dominária (Shiv)', colors: ['U', 'R'],
    bio: 'Artífice Ghitu de Shiv, quase imortal, que estudou na Academia Tolariana. Atravessa a história de Dominária, da tripulação do Bons Ventos à Emenda e à era moderna.',
    deeds: [{ era: 'Academia Tolariana', title: 'Estudante de Tolaria', description: 'Estudou na Academia Tolariana com Karn e Teferi.' }],
    allies: [{ id: 'karn', name: 'Karn', relation: 'Amigo', reason: 'Colegas desde a Academia Tolariana.' }, { id: 'teferi', name: 'Teferi', relation: 'Amigo', reason: 'Colegas desde a Academia Tolariana.' }],
    card: 'Jhoira, Weatherlight Captain', eras: ['ice_age_tolaria', 'weatherlight_rath_invasion', 'time_spiral_mending', 'ixalan_dominaria_war_of_the_spark'],
  },
  {
    id: 'hanna', name: 'Hanna', wiki: 'Hanna', title: 'A Navegadora do Bons Ventos', homePlane: 'Dominária (Tolaria)', colors: ['W', 'U'],
    bio: 'Navegadora e engenheira humana do Bons Ventos, loira e quase sempre suja de graxa. Nasceu em Tolaria, filha de Barrin.',
    deeds: [{ era: 'Saga do Bons Ventos', title: 'Navegadora', description: 'Guiou o Bons Ventos pela saga até a invasão.' }],
    allies: [{ id: 'gerrard', name: 'Gerrard', relation: 'Companheiro', reason: 'Tripulantes do Bons Ventos.' }],
    card: "Hanna, Ship's Navigator", eras: ['weatherlight_rath_invasion'],
  },
  {
    id: 'sisay', name: 'Sisay', wiki: 'Sisay', title: 'A Capitã do Bons Ventos', homePlane: 'Dominária (Zhalfir)', colors: ['W', 'U', 'B', 'R', 'G'],
    bio: 'Capitã zhalfirina do Bons Ventos e figura central da Saga do Bons Ventos. Era imune a magia, traço herdado por sua descendente Shanna.',
    deeds: [{ era: 'Saga do Bons Ventos', title: 'Capitã', description: 'Comandou o Bons Ventos em busca do Legado.' }],
    allies: [{ id: 'gerrard', name: 'Gerrard', relation: 'Companheiro', reason: 'Tripulantes do Bons Ventos.' }],
    card: 'Sisay, Weatherlight Captain', eras: ['weatherlight_rath_invasion'],
  },
  {
    id: 'volrath', name: 'Volrath', wiki: 'Volrath', title: 'O Senhor de Rath', homePlane: 'Dominária', colors: ['U', 'B', 'G'],
    bio: 'Nascido Vuel, humano de Dominária que se tornou o líder metamorfo e phyrexianizado de Rath. Um dos principais antagonistas da Saga do Bons Ventos; criado junto com Gerrard por Sidar Kondo.',
    deeds: [{ era: 'Saga do Bons Ventos', title: 'Evincar de Rath', description: 'Governou Rath como agente de Phyrexia.' }],
    rivals: [{ id: 'gerrard', name: 'Gerrard', relation: 'Irmão de Criação', reason: 'Criados juntos, tornaram-se inimigos mortais.' }],
    card: 'Volrath, the Shapestealer', eras: ['weatherlight_rath_invasion'],
  },
  {
    id: 'crovax', name: 'Crovax', wiki: 'Crovax', title: 'O Amaldiçoado', homePlane: 'Dominária (Urborg)', colors: ['B'],
    bio: 'Aristocrata humano de Urborg nascido do Projeto de Linhagens de Urza, depois chamado de Evincar Ascendente de Rath. Foi alvo de tentativas phyrexianas de enlouquecê-lo e voltá-lo contra Urza.',
    deeds: [{ era: 'Saga do Bons Ventos', title: 'Evincar Ascendente', description: 'Corrompido, sucedeu Volrath em Rath.' }],
    card: 'Crovax the Cursed', eras: ['weatherlight_rath_invasion'],
  },
  {
    id: 'squee', name: 'Squee', wiki: 'Squee', title: 'O Goblin Imortal', homePlane: 'Dominária', colors: ['R'],
    bio: 'Goblin de Dominária, antes imortal. Foi ajudante de bordo do Bons Ventos e, por um tempo, rei de um clã goblin.',
    deeds: [{ era: 'Saga do Bons Ventos', title: 'Ajudante de Bordo', description: 'Tripulante do Bons Ventos ao lado de Gerrard.' }],
    allies: [{ id: 'gerrard', name: 'Gerrard', relation: 'Amigo', reason: 'Companheiros no Bons Ventos.' }],
    card: 'Squee, the Immortal', eras: ['weatherlight_rath_invasion'],
  },
  {
    id: 'mirri', name: 'Mirri', wiki: 'Mirri', title: 'A Guerreira Felina', homePlane: 'Dominária (Jamuraa)', colors: ['G'],
    bio: 'Guerreira felina, tripulante do Bons Ventos e melhor amiga de Gerrard.',
    deeds: [{ era: 'Saga do Bons Ventos', title: 'Melhor Amiga de Gerrard', description: 'Lutou ao lado de Gerrard na saga.' }],
    allies: [{ id: 'gerrard', name: 'Gerrard', relation: 'Melhor Amiga', reason: 'Amiga mais próxima de Gerrard.' }],
    card: 'Mirri, Cat Warrior', eras: ['weatherlight_rath_invasion'],
  },
  {
    id: 'kamahl', name: 'Kamahl', wiki: 'Kamahl', title: 'O Bárbaro de Otária', homePlane: 'Dominária (Otária)', colors: ['R'],
    bio: 'Bárbaro humano das Montanhas Pardic, em Otária. Irmão de Jeska e discípulo de Balthor; figura central de Odyssey e Onslaught.',
    deeds: [{ era: 'Odyssey & Onslaught', title: 'Irmão de Jeska', description: 'Seu conflito em torno do Mirari e de Jeska move a era de Otária.' }],
    allies: [{ id: 'jeska', name: 'Jeska', relation: 'Irmã', reason: 'Irmão de Jeska.' }],
    card: 'Kamahl, Pit Fighter', eras: ['odyssey_onslaught_mirrodin'],
  },
  {
    id: 'glissa', name: 'Glissa', wiki: 'Glissa_Sunseeker', title: 'A Elfa de Viridian', homePlane: 'Mirrodin', colors: ['G'],
    bio: 'Poderosa elfa de Viridian, em Mirrodin, que buscou vingar o assassinato da família. Hoje, completada, serve como intendente de Vorinclex.',
    deeds: [
      { era: 'Mirrodin Original', title: 'Buscadora do Sol', description: 'Enfrentou Memnarch em busca de vingança.' },
      { era: 'Nova Phyrexia', title: 'Completada', description: 'Phyrexiana, tornou-se intendente de Vorinclex.' },
    ],
    rivals: [{ id: 'memnarch', name: 'Memnarch', relation: 'Inimigo', reason: 'Responsável pelo sofrimento de seu povo.' }],
    card: 'Glissa Sunseeker', eras: ['odyssey_onslaught_mirrodin', 'new_phyrexia_birth'],
  },
  {
    id: 'memnarch', name: 'Memnarch', wiki: 'Memnarch', title: 'O Senhor Secreto de Mirrodin', homePlane: 'Mirrodin', colors: ['U'],
    bio: 'Encarnação senciente do Mirari, enlouquecida por um óleo misterioso. Durante quase toda a história de Mirrodin foi o senhor secreto do plano, manipulando sua estrutura para realizar seus objetivos insanos.',
    deeds: [{ era: 'Mirrodin Original', title: 'O Guardião Louco', description: 'Manipulou Mirrodin por dentro, corrompido pelo óleo.' }],
    card: 'Memnarch', eras: ['odyssey_onslaught_mirrodin'],
  },
  {
    id: 'toshiro', name: 'Toshiro Umezawa', wiki: 'Toshiro_Umezawa', title: 'O Ronin', homePlane: 'Kamigawa', colors: ['B'],
    bio: 'Samurai ronin, mago de kanji e trapaceiro de Kamigawa na época da Guerra dos Kami. Interessado sobretudo em sobreviver, acabou envolvido no conflito.',
    deeds: [{ era: 'Kamigawa Antiga', title: 'A Guerra dos Kami', description: 'Ronin no centro da Guerra dos Kami.' }],
    card: 'Toshiro Umezawa', eras: ['odyssey_onslaught_mirrodin'],
  },
  {
    id: 'agrus_kos', name: 'Agrus Kos', wiki: 'Agrus_Kos', title: 'O Veterano Wojek', homePlane: 'Ravnica', colors: ['R', 'W'],
    bio: 'Oficial da Liga de Wojek, da Legião Boros. Órfão, sonhava apenas em proteger os cidadãos de Ravnica; personificava o "policial de rua" durão.',
    deeds: [{ era: 'Ravnica Original', title: 'Oficial Wojek', description: 'Protagonista da trilogia original de Ravnica.' }],
    rivals: [{ id: 'szadek', name: 'Szadek', relation: 'Inimigo', reason: 'Enfrentou a conspiração Dimir.' }],
    card: 'Agrus Kos, Wojek Veteran', eras: ['ravnica_guildpact_lorwyn'],
  },
  {
    id: 'szadek', name: 'Szadek', wiki: 'Szadek', title: 'O Parun Dimir', homePlane: 'Ravnica', colors: ['U', 'B'],
    bio: 'Vampiro fundador (parun) da Casa Dimir, primeiro Bebedor de Mentes e progenitor dessa linhagem.',
    deeds: [{ era: 'Ravnica Original', title: 'Senhor dos Segredos', description: 'Fundou e comandou a Casa Dimir nas sombras.' }],
    card: 'Szadek, Lord of Secrets', eras: ['ravnica_guildpact_lorwyn'],
  },
  {
    id: 'oona', name: 'Oona', wiki: 'Oona', title: 'A Antiga Rainha das Fadas', homePlane: 'Lorwyn-Shadowmoor', colors: ['U', 'B'],
    bio: 'Antiga rainha e mãe das fadas de Lorwyn-Shadowmoor, que vivia em Glen Elendra e via o mundo pelos filhos e pelos sonhos que eles traziam. Uma das poucas a guardar a memória depois da Grande Aurora. Criou Oko.',
    deeds: [{ era: 'Lorwyn-Shadowmoor', title: 'A Grande Aurora', description: 'Manteve suas memórias através da Grande Aurora.' }],
    allies: [{ id: 'maralen', name: 'Maralen', relation: 'Criação', reason: 'Maralen é sua criação e hoje reina no seu lugar.' }, { id: 'oko', name: 'Oko', relation: 'Criação', reason: 'Oko é sua primeira criação.' }],
    card: 'Oona, Queen of the Fae', eras: ['ravnica_guildpact_lorwyn', 'lorwyn_eclipsed'],
  },
  {
    id: 'rhys', name: 'Rhys', wiki: 'Rhys', title: 'O Exilado', homePlane: 'Lorwyn-Shadowmoor', colors: ['B', 'G'],
    bio: 'Elfo Gilt-Leaf de Lorwyn-Shadowmoor, ex-comandante da matilha Hemlock, humilhado pelos próprios atos e banido de sua tribo. Juntou-se a um grupo improvável de heróis.',
    deeds: [{ era: 'Lorwyn', title: 'O Exílio', description: 'Banido de sua tribo, uniu-se a heróis improváveis.' }],
    card: 'Rhys the Exiled', eras: ['ravnica_guildpact_lorwyn'],
  },
  {
    id: 'radha', name: 'Radha', wiki: 'Radha', title: 'A Herdeira de Keld', homePlane: 'Dominária (Keld / Skyshroud)', colors: ['R', 'G'],
    bio: 'Neta do senhor da guerra keldon Astor e elfa de Skyshroud, a primeira de uma nova geração de possíveis planeswalkers descoberta por Teferi, com uma ligação estranha à fenda temporal sobre Skyshroud.',
    deeds: [{ era: 'Espiral Temporal', title: 'A Fenda de Skyshroud', description: 'Teve papel na crise de Espiral Temporal por sua ligação com a fenda.' }],
    allies: [{ id: 'teferi', name: 'Teferi', relation: 'Aliado', reason: 'Foi descoberta por Teferi.' }],
    card: 'Radha, Heir to Keld', eras: ['time_spiral_mending'],
  },
  // ----- Eldrazi -----
  {
    id: 'ulamog', name: 'Ulamog', wiki: 'Ulamog', title: 'O Giro Infinito', homePlane: 'Eternidades Cegas', colors: [],
    bio: 'Um dos três titãs Eldrazi, cujo nome meio esquecido virou o deus marinho Ula dos tritões de Zendikar.',
    deeds: [{ era: 'Batalha por Zendikar', title: 'Destruído', description: 'Foi destruído pela Sentinela em Zendikar.' }],
    card: 'Ulamog, the Infinite Gyre', eras: ['alara_eldrazi_awakening', 'tarkir_gatewatch'],
  },
  {
    id: 'kozilek', name: 'Kozilek', wiki: 'Kozilek', title: 'O Carniceiro da Verdade', homePlane: 'Eternidades Cegas', colors: [],
    bio: 'Um dos três titãs Eldrazi, inspiração do deus tritão Cosi e do deus kor Talib de Zendikar.',
    deeds: [{ era: 'Batalha por Zendikar', title: 'Destruído', description: 'Foi destruído pela Sentinela em Zendikar.' }],
    card: 'Kozilek, Butcher of Truth', eras: ['alara_eldrazi_awakening', 'tarkir_gatewatch'],
  },
  {
    id: 'emrakul', name: 'Emrakul', wiki: 'Emrakul', title: 'As Eras Rasgadas', homePlane: 'Eternidades Cegas', colors: [],
    bio: 'Uma das três titãs Eldrazi, chamada de Mãe Lamentosa em Innistrad e inspiração da deusa tritã Emeria de Zendikar. Foi selada na lua de Innistrad e, em Reality Fracture, convocada por Tam para devorar o Echoverse.',
    deeds: [
      { era: 'Sombras em Innistrad', title: 'Selada na Lua', description: 'Atraída a Innistrad, acabou selada na lua prateada.' },
      { era: 'Reality Fracture (2026)', title: 'Devoradora do Echoverse', description: 'Convocada por Tam para devorar o Echoverse.' },
    ],
    card: 'Emrakul, the Aeons Torn', eras: ['alara_eldrazi_awakening', 'shadows_kaladesh_amonkhet', 'reality_fracture'],
  },
  // ----- Phyrexia -----
  {
    id: 'melira', name: 'Melira', wiki: 'Melira', title: 'A Batedora Sylvok', homePlane: 'Mirrodin', colors: ['G'],
    bio: 'Batedora sylvok marginalizada, destinada a ser figura importante da resistência mirrana. Morreu no fim da invasão phyrexiana, sucumbindo aos ferimentos para ajudar a descompletar Ajani e Nissa.',
    deeds: [{ era: 'Marcha das Máquinas', title: 'O Último Gesto', description: 'Usou suas últimas forças para descompletar Ajani e Nissa.' }],
    allies: [{ id: 'ajani', name: 'Ajani', relation: 'Salvo por ela', reason: 'Ajudou a descompletá-lo.' }, { id: 'nissa', name: 'Nissa', relation: 'Salva por ela', reason: 'Ajudou a descompletá-la.' }],
    card: 'Melira, Sylvok Outcast', status: 'Falecido / Sacrificada', eras: ['new_phyrexia_birth', 'phyrexia_march_of_the_machine'],
  },
  {
    id: 'jin_gitaxias', name: 'Jin-Gitaxias', wiki: 'Jin-Gitaxias', title: 'O Pretor Azul', homePlane: 'Nova Phyrexia', colors: ['U'],
    bio: 'Pretor azul de Nova Phyrexia. Sua ciência distorcida fortaleceu o óleo infeccioso e descobriu o método revolucionário para completar planeswalkers.',
    deeds: [{ era: 'Marcha das Máquinas', title: 'O Corpo de Tezzeret', description: 'Forjou o corpo de darksteel de Tezzeret e enfrentou Chandra, Wrenn e Koth na batalha final.' }],
    card: 'Jin-Gitaxias, Core Augur', status: 'Falecido / Sacrificada', eras: ['new_phyrexia_birth', 'kamigawa_capenna_dominaria_united', 'phyrexia_march_of_the_machine'],
  },
  {
    id: 'sheoldred', name: 'Sheoldred', wiki: 'Sheoldred', title: 'A Sussurrante', homePlane: 'Nova Phyrexia', colors: ['B'],
    bio: 'Pretora da facção negra de Nova Phyrexia. Em 4562 AR liderou a invasão de Dominária, conquistando objetivos militares importantes para a invasão do Multiverso.',
    deeds: [{ era: 'Dominária Unida', title: 'A Invasão de Dominária', description: 'Liderou o ataque phyrexiano a Dominária.' }],
    card: 'Sheoldred, the Apocalypse', status: 'Falecido / Sacrificada', eras: ['new_phyrexia_birth', 'kamigawa_capenna_dominaria_united'],
  },
  {
    id: 'urabrask', name: 'Urabrask', wiki: 'Urabrask', title: 'O Oculto', homePlane: 'Nova Phyrexia', colors: ['R'],
    bio: 'Pretor vermelho de Nova Phyrexia, o mais misterioso no início. Sua contínua desobediência à liderança deu à resistência mirrana a chance que precisava para derrubar Elesh Norn.',
    deeds: [{ era: 'Marcha das Máquinas', title: 'A Revolta', description: 'Ajudou os planeswalkers que invadiram as esferas internas.' }],
    card: 'Urabrask the Hidden', status: 'Falecido / Sacrificada', eras: ['new_phyrexia_birth', 'phyrexia_march_of_the_machine'],
  },
  {
    id: 'vorinclex', name: 'Vorinclex', wiki: 'Vorinclex', title: 'A Voz da Fome', homePlane: 'Nova Phyrexia', colors: ['G'],
    bio: 'Pretor verde de Nova Phyrexia, chamado de A Voz da Fome. Em Kaldheim, Tibalt (disfarçado de Valki) abriu caminho para ele.',
    deeds: [{ era: 'Kaldheim', title: 'A Caçada em Kaldheim', description: 'Invadiu Kaldheim com ajuda de Tibalt.' }],
    card: 'Vorinclex, Voice of Hunger', status: 'Falecido / Sacrificada', eras: ['new_phyrexia_birth', 'eldraine_theros_kaldheim_strixhaven'],
  },
  {
    id: 'atraxa', name: 'Atraxa', wiki: 'Atraxa', title: 'A Grande Unificadora', homePlane: 'Nova Phyrexia', colors: ['W', 'U', 'B', 'G'],
    bio: 'Anjo-horror phyrexiano lendário de Nova Phyrexia, chamada pelos phyrexianos de A Grande Unificadora. Na invasão, destruiu as estátuas de anjos de Capenna.',
    deeds: [{ era: 'Marcha das Máquinas', title: 'Ataque a Capenna', description: 'Destruiu as estátuas de anjos de Capenna.' }],
    card: 'Atraxa, Grand Unifier', status: 'Falecido / Sacrificada', eras: ['kamigawa_capenna_dominaria_united', 'phyrexia_march_of_the_machine'],
  },
  // ----- Gatewatch -----
  {
    id: 'avacyn', name: 'Avacyn', wiki: 'Avacyn', title: 'O Anjo da Esperança', homePlane: 'Innistrad', colors: ['W'],
    bio: 'Arcanjo de Innistrad e figura central da Igreja de Avacyn, que deu à humanidade do plano fé para lutar pela sobrevivência. Criada por Sorin; foi presa no Helvault, libertada por Liliana e desfeita por Sorin quando enlouqueceu.',
    deeds: [
      { era: 'Innistrad', title: 'Libertada do Helvault', description: 'Liliana quebrou o Helvault e libertou Avacyn.' },
      { era: 'Sombras em Innistrad', title: 'Desfeita', description: 'Enlouquecida, foi desfeita por Sorin.' },
    ],
    allies: [{ id: 'sorin', name: 'Sorin Markov', relation: 'Criador', reason: 'Sorin a criou e depois a desfez.' }],
    card: 'Avacyn, Angel of Hope', status: 'Falecido / Sacrificada', eras: ['innistrad_ravnica_theros', 'shadows_kaladesh_amonkhet'],
  },
  {
    id: 'griselbrand', name: 'Griselbrand', wiki: 'Griselbrand', title: 'O Senhor Demônio', homePlane: 'Innistrad', colors: ['B'],
    bio: 'Um dos senhores demoníacos de Liliana Vess, que lhe deu poder sobre a morte.',
    deeds: [{ era: 'Innistrad', title: 'Libertado do Helvault', description: 'Saiu do Helvault quando Liliana o quebrou.' }],
    rivals: [{ id: 'liliana', name: 'Liliana Vess', relation: 'Credora', reason: 'Um dos demônios do pacto de Liliana.' }],
    card: 'Griselbrand', status: 'Falecido / Sacrificada', eras: ['innistrad_ravnica_theros'],
  },
  {
    id: 'heliod', name: 'Heliod', wiki: 'Heliod', title: 'O Deus do Sol', homePlane: 'Theros', colors: ['W'],
    bio: 'Deus do sol, da lei e da retribuição de Theros e autoproclamado líder do panteão. Matou Elspeth por inveja. Completado na invasão, foi morto por Kaya na contra-invasão de Theros.',
    deeds: [
      { era: 'Theros', title: 'A Traição a Elspeth', description: 'Matou Elspeth, sua campeã.' },
      { era: 'Marcha das Máquinas', title: 'Morto por Kaya', description: 'Completado, foi morto por Kaya, que cortou sua garganta.' },
    ],
    rivals: [{ id: 'elspeth', name: 'Elspeth', relation: 'Vítima', reason: 'Traiu e matou Elspeth.' }, { id: 'kaya', name: 'Kaya', relation: 'Algoz', reason: 'Kaya o matou.' }],
    card: 'Heliod, God of the Sun', status: 'Falecido / Sacrificada', eras: ['innistrad_ravnica_theros', 'eldraine_theros_kaldheim_strixhaven', 'phyrexia_march_of_the_machine'],
  },
  {
    id: 'xenagos', name: 'Xenagos', wiki: 'Xenagos', title: 'O Deus da Folia', homePlane: 'Theros', colors: ['R', 'G'],
    bio: 'Sátiro planeswalker de Theros, antigo senhor do Vale de Skola conhecido como Rei Estranho, que se tornou o Deus da Folia. Foi derrotado por Elspeth.',
    deeds: [{ era: 'Theros', title: 'Ascensão Divina', description: 'Ascendeu a deus e foi derrotado por Elspeth.' }],
    rivals: [{ id: 'elspeth', name: 'Elspeth', relation: 'Algoz', reason: 'Elspeth o derrotou.' }],
    card: 'Xenagos, the Reveler', status: 'Falecido / Sacrificada', eras: ['innistrad_ravnica_theros'],
  },
  {
    id: 'ojutai', name: 'Ojutai', wiki: 'Ojutai', title: 'A Alma do Inverno', homePlane: 'Tarkir', colors: ['W', 'U'],
    bio: 'Um dos cinco dragões anciãos de Tarkir, também chamado de A Alma do Inverno ou O Grande Mestre. Esguio, de asas emplumadas e sopro gelado, é tido como sábio, embora várias ações suas sejam movidas por rancor.',
    deeds: [{ era: 'Tarkir', title: 'Senhor-Dragão', description: 'Governou o clã que ensinava sob seu nome na nova linha do tempo.' }],
    card: 'Dragonlord Ojutai', eras: ['tarkir_gatewatch'],
  },
  {
    id: 'pia_nalaar', name: 'Pia Nalaar', wiki: 'Pia_Nalaar', title: 'A Renegada Prime', homePlane: 'Avishkar (Ghirapur)', colors: ['R'],
    bio: 'Mãe de Chandra e viúva de Kiran Nalaar. Liderou os Renegados de Ghirapur, ganhando o apelido de Renegada Prime, e depois foi Cônsul da Revitalização. Após a invasão, conduziu a Revolução Índigo.',
    deeds: [
      { era: 'Kaladesh', title: 'Renegada Prime', description: 'Liderou os Renegados contra o Consulado.' },
      { era: 'Aetherdrift (2025)', title: 'Equipe da Casa', description: 'O público esperava que Chandra corresse ao lado dela no Grande Prêmio.' },
    ],
    allies: [{ id: 'chandra', name: 'Chandra', relation: 'Filha', reason: 'Mãe de Chandra.' }],
    rivals: [{ id: 'baral', name: 'Baral', relation: 'Inimigo', reason: 'Oficial do Consulado que perseguiu sua família.' }],
    card: 'Pia Nalaar', eras: ['shadows_kaladesh_amonkhet', 'aetherdrift_tarkir_dragonstorm'],
  },
  {
    id: 'baral', name: 'Baral', wiki: 'Baral', title: 'O Chefe da Conformidade', homePlane: 'Avishkar (Ghirapur)', colors: ['U'],
    bio: 'Dhiren Baral, oficial humano do Consulado em Ghirapur, perseguidor de Chandra e de sua família.',
    deeds: [{ era: 'Kaladesh', title: 'Algoz do Consulado', description: 'Caçou os Nalaar e reprimiu os Renegados.' }],
    rivals: [{ id: 'chandra', name: 'Chandra', relation: 'Inimiga', reason: 'Perseguiu Chandra e matou seu pai.' }],
    card: 'Baral, Chief of Compliance', eras: ['shadows_kaladesh_amonkhet'],
  },
  {
    id: 'hazoret', name: 'Hazoret', wiki: 'Hazoret', title: 'A Deusa do Fervor', homePlane: 'Amonkhet', colors: ['R'],
    bio: 'Deusa com cabeça de chacal do zelo, do fervor e da esperança persistente de Amonkhet. Presidia o teste final em Naktamun, abatendo os vitoriosos para lhes dar a recompensa prometida. Samut é hoje sua campeã.',
    deeds: [{ era: 'Amonkhet', title: 'A Prova Final', description: 'Guiava os iniciados no último teste de fé.' }],
    allies: [{ id: 'samut', name: 'Samut', relation: 'Campeã', reason: 'Samut é a campeã de Hazoret.' }],
    card: 'Hazoret the Fervent', eras: ['shadows_kaladesh_amonkhet', 'aetherdrift_tarkir_dragonstorm'],
  },
  {
    id: 'teyo', name: 'Teyo Verada', wiki: 'Teyo_Verada', title: 'O Magoescudo', homePlane: 'Gobakhan', colors: ['W'],
    bio: 'Magoescudo (geometrista) humano de Gobakhan e ex-planeswalker. Teve a centelha acesa na Guerra da Centelha.',
    deeds: [{ era: 'Guerra da Centelha', title: 'Recém-acendido', description: 'Lutou em Ravnica ao lado de Kaya e Rat.' }],
    allies: [{ id: 'kaya', name: 'Kaya', relation: 'Aliada', reason: 'Lutaram juntos em Ravnica.' }, { id: 'araithia', name: 'Rat', relation: 'Amiga', reason: 'Companheiros em Ravnica.' }],
    card: 'Teyo, the Shieldmage', status: 'Desacesa (Omenpaths)', eras: ['ixalan_dominaria_war_of_the_spark', 'war_of_the_spark_forsaken'],
  },
  {
    id: 'araithia', name: 'Rat (Araithia Shokta)', wiki: 'Araithia_Shokta', title: 'A Menina Sem Guilda', homePlane: 'Ravnica', colors: [],
    bio: 'Araithia Shokta, apelidada de "Rat", menina sem guilda de Ravnica dividida entre Selesnya, Gruul e Rakdos. Tem uma segunda personalidade, a assassina Dimir Atkos Tarr. Em Forsaken, tornou-se visível a todos ao segurar a Gema-Espírito de Ugin.',
    deeds: [{ era: 'Forsaken', title: 'A Gema-Espírito', description: 'Com a Gema-Espírito, tornou-se visível a todos.' }],
    allies: [{ id: 'teyo', name: 'Teyo', relation: 'Amigo', reason: 'Companheiros na Guerra da Centelha.' }],
    eras: ['ixalan_dominaria_war_of_the_spark', 'war_of_the_spark_forsaken'],
  },
  {
    id: 'klothys', name: 'Klothys', wiki: 'Klothys', title: 'A Deusa do Destino', homePlane: 'Theros', colors: ['R', 'G'],
    bio: 'Deusa do destino de Theros, uma das mais antigas com Kruphix, encarnação da ordem cósmica. Criou Calix para recolocar Elspeth no padrão do Destino.',
    deeds: [{ era: 'Theros: Além da Morte', title: 'A Caça a Elspeth', description: 'Criou Calix para perseguir Elspeth.' }],
    allies: [{ id: 'calix', name: 'Calix', relation: 'Criação', reason: 'Criou Calix.' }],
    card: 'Klothys, God of Destiny', eras: ['eldraine_theros_kaldheim_strixhaven'],
  },
  {
    id: 'olivia', name: 'Olivia Voldaren', wiki: 'Olivia_Voldaren', title: 'A Progenitora Voldaren', homePlane: 'Innistrad', colors: ['B', 'R'],
    bio: 'Vampira nativa de Innistrad e progenitora da linhagem Voldaren. Em Crimson Vow, ia se casar com Edgar Markov, avô de Sorin, num plano que condenaria Innistrad.',
    deeds: [{ era: 'Voto Carmesim', title: 'O Casamento', description: 'Seu casamento com Edgar Markov foi invadido por Sorin e pela Sentinela.' }],
    rivals: [{ id: 'sorin', name: 'Sorin', relation: 'Inimigo', reason: 'Sorin invadiu seu casamento.' }],
    card: 'Olivia Voldaren', eras: ['shadows_kaladesh_amonkhet', 'innistrad_midnight_crimson'],
  },
  {
    id: 'edgar_markov', name: 'Edgar Markov', wiki: 'Edgar_Markov', title: 'O Primeiro Vampiro', homePlane: 'Innistrad', colors: ['W', 'B', 'R'],
    bio: 'Fundador da linhagem Markov e primeiro vampiro de Innistrad, avô de Sorin.',
    deeds: [{ era: 'Voto Carmesim', title: 'O Noivo', description: 'Aceitou se casar com Olivia Voldaren.' }],
    allies: [{ id: 'sorin', name: 'Sorin', relation: 'Neto', reason: 'Avô de Sorin.' }],
    card: 'Edgar Markov', eras: ['innistrad_midnight_crimson'],
  },
  // ----- Omenpaths -----
  {
    id: 'kellan', name: 'Kellan', wiki: 'Kellan', title: 'O Meio-Feérico', homePlane: 'Eldraine', colors: ['R', 'W'],
    bio: 'Kellan ("Kel"), meio-fada e meio-humano de Eldraine, filho da humana Alyse e do planeswalker feérico Oko. Partiu pelos Omenpaths em busca do pai; foi inspetor da Agência de Investigações Magicológicas em Ravnica e membro da gangue de Oko em Thunder Junction.',
    deeds: [
      { era: 'Wilds of Eldraine', title: 'Contra Ashiok', description: 'Conteve Ashiok no Castelo Ardenvale.' },
      { era: 'Murders at Karlov Manor', title: 'Inspetor', description: 'Inspetor célebre da agência de investigações de Ravnica.' },
      { era: 'Outlaws of Thunder Junction', title: 'Na Gangue do Pai', description: 'Participou do assalto a Maag Taranau.' },
    ],
    allies: [{ id: 'oko', name: 'Oko', relation: 'Pai', reason: 'Filho de Oko.' }],
    card: 'Kellan, the Fae-Blooded', eras: ['omenpaths_thunder_junction'],
  },
  {
    id: 'eriette', name: 'Eriette', wiki: 'Eriette', title: 'A Bruxa da Maçã Encantada', homePlane: 'Eldraine', colors: ['W', 'B'],
    bio: 'Bruxa de Eldraine, vaidosa e controladora, que usa um glamour para esconder a aparência. Coautora do Sono Amaldiçoado e tia dos gêmeos Kenrith; depois foi libertada da prisão por Jace, disfarçado de Ashiok, e recrutada para o assalto de Thunder Junction.',
    deeds: [
      { era: 'Wilds of Eldraine', title: 'O Sono Amaldiçoado', description: 'Uma das autoras da maldição que adormeceu Eldraine.' },
      { era: 'Outlaws of Thunder Junction', title: 'Recrutada', description: 'Libertada por "Ashiok" para o assalto a Maag Taranau.' },
    ],
    allies: [{ id: 'ashiok', name: 'Ashiok', relation: 'Conselheiro', reason: 'Ashiok a aconselhou em Eldraine.' }],
    rivals: [{ id: 'will_kenrith', name: 'Will Kenrith', relation: 'Sobrinho e Inimigo', reason: 'Enfrentou Will no Sono Amaldiçoado.' }],
    card: 'Eriette of the Charmed Apple', eras: ['omenpaths_thunder_junction'],
  },
  {
    id: 'annie_flash', name: 'Annie Flash', wiki: 'Annie_Flash', title: 'A Veterana', homePlane: 'Desconhecido (vive em Thunder Junction)', colors: ['R', 'G', 'W'],
    bio: 'Annie Flash, chamada de Haseya pelos Atiin, ladina humana de plano desconhecido que foi parar em Thunder Junction. Monta um animal chamado Fortune e fez parte da gangue de Oko, recrutada por enxergar através de ilusões.',
    deeds: [{ era: 'Outlaws of Thunder Junction', title: 'A Gangue de Oko', description: 'Recrutada por Oko por sua ligação com o dragão Akul.' }],
    rivals: [{ id: 'akul', name: 'Akul', relation: 'Inimigo', reason: 'Tinha uma ligação antiga com Akul.' }],
    card: 'Annie Flash, the Veteran', eras: ['omenpaths_thunder_junction'],
  },
  {
    id: 'akul', name: 'Akul', wiki: 'Akul', title: 'O Dragão-Escorpião', homePlane: 'Gastal (mudou-se para Thunder Junction)', colors: ['B', 'R'],
    bio: 'Dragão-escorpião fora da lei de Gastal que se mudou para Thunder Junction e liderava os Hellspurs. Guardava o cofre Maag Taranau.',
    deeds: [{ era: 'Outlaws of Thunder Junction', title: 'Líder dos Hellspurs', description: 'Seu cofre foi o alvo do assalto de Oko.' }],
    card: 'Akul the Unrepentant', status: 'Falecido / Sacrificada', eras: ['omenpaths_thunder_junction'],
  },
  {
    id: 'alquist_proft', name: 'Alquist Proft', wiki: 'Alquist_Proft', title: 'O Mestre Detetive', homePlane: 'Ravnica', colors: ['W', 'U'],
    bio: 'Detetive humano da Agência de Investigações Magicológicas de Ravnica, ex-membro do Senado Azorius, que resolveu os Assassinatos na Mansão Karlov.',
    deeds: [{ era: 'Murders at Karlov Manor', title: 'O Caso Karlov', description: 'Solucionou os assassinatos com Kaya e expôs o Projeto Omenpath de Niv-Mizzet.' }],
    allies: [{ id: 'kaya', name: 'Kaya', relation: 'Parceira', reason: 'Investigaram juntos o caso Zegana.' }],
    card: 'Alquist Proft, Master Sleuth', eras: ['omenpaths_thunder_junction'],
  },
  {
    id: 'mabel', name: 'Mabel', wiki: 'Mabel', title: 'A Heroína de Goodhill', homePlane: 'Bloomburrow', colors: ['R', 'W'],
    bio: 'Camundonga de Goodhill, em Bloomburrow, personagem principal da história de Bloomburrow.',
    deeds: [{ era: 'Bloomburrow', title: 'A Jornada de Mabel', description: 'Lidera o grupo de heróis de Valley.' }],
    allies: [{ id: 'helga', name: 'Helga', relation: 'Companheira', reason: 'Membro do grupo de Mabel.' }],
    card: 'Mabel, Heir to Cragflame', eras: ['bloomburrow_duskmourn'],
  },
  {
    id: 'helga', name: 'Helga', wiki: 'Helga', title: 'A Bruxa Vidente', homePlane: 'Bloomburrow', colors: ['W', 'U', 'G'],
    bio: 'Bruxa sapo de Bloomburrow, membro do grupo de Mabel. Deu a Ral Zarek a profecia de que "o mago de azul trará o fim".',
    deeds: [{ era: 'Bloomburrow', title: 'A Profecia', description: 'Profetizou o papel de Jace no fim do Multiverso.' }],
    allies: [{ id: 'mabel', name: 'Mabel', relation: 'Líder', reason: 'Viaja com Mabel.' }],
    card: 'Helga, Skittish Seer', eras: ['bloomburrow_duskmourn'],
  },
  {
    id: 'winter', name: 'Winter', wiki: 'Winter', title: 'O Guia Misantropo', homePlane: 'Plano sem nome (sobrevivente de Duskmourn)', colors: ['B', 'R', 'G'],
    bio: 'Sobrevivente humano de Duskmourn, vindo de um plano sem nome. Guiou o grupo de resgate de Nashi, traiu-o para escapar e foi tomado por Valgavoth. Correu o Grande Prêmio por Duskmourn com Loot e, ao perder, foi arrastado de volta.',
    deeds: [
      { era: 'Duskmourn', title: 'A Traição', description: 'Guiou e depois traiu o grupo de Kaito.' },
      { era: 'Aetherdrift', title: 'Corredor de Valgavoth', description: 'Perdeu a corrida e Loot; Valgavoth o puxou de volta a Duskmourn.' },
    ],
    rivals: [{ id: 'valgavoth', name: 'Valgavoth', relation: 'Senhor', reason: 'Serve a Valgavoth sob ameaça.' }],
    card: 'Winter, Misanthropic Guide', eras: ['bloomburrow_duskmourn', 'aetherdrift_tarkir_dragonstorm'],
  },
  {
    id: 'nashi', name: 'Nashi', wiki: 'Nashi', title: 'O Filho da Sábia da Lua', homePlane: 'Kamigawa (Otawara)', colors: ['U', 'B', 'G'],
    bio: 'Nezumi órfão de Kamigawa, adotado por Tamiyo e Genku depois que sua aldeia foi destruída; vive em Otawara. Ficou preso em Duskmourn e foi resgatado por Winter, Niko e a Errante.',
    deeds: [{ era: 'Duskmourn', title: 'Preso na Casa', description: 'Resgatado da Casa de Valgavoth.' }],
    allies: [{ id: 'tamiyo', name: 'Tamiyo', relation: 'Mãe adotiva', reason: 'Foi adotado por Tamiyo.' }],
    card: "Nashi, Moon's Legacy", eras: ['phyrexia_march_of_the_machine', 'bloomburrow_duskmourn'],
  },
  {
    id: 'zimone', name: 'Zimone Wola', wiki: 'Zimone_Wola', title: 'A Prodígio de Quandrix', homePlane: 'Arcavios', colors: ['U', 'G'],
    bio: 'Estudante de pós-graduação de Quandrix em Strixhaven. Foi ao resgate de Nashi em Duskmourn a pedido de Niv-Mizzet e, em Reality Fracture, detectou a anomalia centrada em Arcavios que levou a Jace.',
    deeds: [
      { era: 'Duskmourn', title: 'O Resgate', description: 'Parte do grupo que entrou na Casa.' },
      { era: 'Reality Fracture', title: 'A Anomalia', description: 'Seu modelo do Multiverso revelou a anomalia de Jace.' },
    ],
    card: 'Zimone, Quandrix Prodigy', eras: ['eldraine_theros_kaldheim_strixhaven', 'bloomburrow_duskmourn', 'reality_fracture'],
  },
  {
    id: 'sami', name: 'Sami', wiki: 'Sami', title: 'Capitã da Seriema', homePlane: 'A Borda (sistema Sothera)', colors: ['R', 'W'],
    bio: 'Artífice humana do sistema Sothera, na Borda, melhor amiga de Tannuk e capitã e engenheira da nave Seriema. Contratada por Tezzeret para buscar a Endstone.',
    deeds: [{ era: 'Edge of Eternities', title: 'Missão pela Endstone', description: 'Levou a Seriema até a Wurmwall de Sothera.' }],
    allies: [{ id: 'tannuk', name: 'Tannuk', relation: 'Melhor Amigo', reason: 'Imediato da Seriema.' }],
    card: "Sami, Ship's Engineer", eras: ['edge_of_eternities'],
  },
  {
    id: 'tannuk', name: 'Tannuk', wiki: 'Tannuk', title: 'O Imediato', homePlane: 'A Borda (sistema Sothera)', colors: ['R'],
    bio: 'Tannuk ("Tan"), piloto kav do sistema Sothera, na Borda, melhor amigo e imediato de Sami.',
    deeds: [{ era: 'Edge of Eternities', title: 'Missão pela Endstone', description: 'Acompanhou Sami na missão de Tezzeret.' }],
    allies: [{ id: 'sami', name: 'Sami', relation: 'Capitã', reason: 'Melhor amiga.' }],
    card: 'Tannuk, Steadfast Second', eras: ['edge_of_eternities'],
  },
  {
    id: 'maralen', name: 'Maralen', wiki: 'Maralen', title: 'A Rainha das Fadas', homePlane: 'Lorwyn-Shadowmoor', colors: ['U', 'B', 'G'],
    bio: 'Híbrida de elfa e fada que reina como rainha das fadas de Lorwyn-Shadowmoor e é a guardiã do plano. Irmã de Oko, que tentou enganá-la em Lorwyn Eclipsed.',
    deeds: [{ era: 'Lorwyn Eclipsed', title: 'Rainha em Glen Elendra', description: 'Alvo da peça de Oko que desequilibrou o plano.' }],
    rivals: [{ id: 'oko', name: 'Oko', relation: 'Irmão', reason: 'Oko quis pregar-lhe uma peça.' }],
    card: 'Maralen, Fae Ascendant', eras: ['lorwyn_eclipsed'],
  },
  {
    id: 'abigale', name: 'Abigale', wiki: 'Abigale', title: 'A Bardo de Silverquill', homePlane: 'Arcavios', colors: ['W', 'B'],
    bio: 'Bardo owlin estudante de Strixhaven, da faculdade Silverquill. Um dos cinco calouros de Lorwyn Eclipsed.',
    deeds: [{ era: 'Lorwyn Eclipsed', title: 'Atraída por Oko', description: 'Levada a Lorwyn-Shadowmoor com Tam, Kirol e Sanar.' }],
    allies: [{ id: 'tam', name: 'Tam', relation: 'Colega', reason: 'Colegas de turma.' }],
    card: 'Abigale, Eloquent First-Year', eras: ['lorwyn_eclipsed', 'secrets_of_strixhaven'],
  },
  {
    id: 'lluwen', name: 'Lluwen', wiki: 'Lluwen', title: 'O Druida de Witherbloom', homePlane: 'Lorwyn-Shadowmoor (estuda em Arcavios)', colors: ['B', 'G'],
    bio: 'Lluwen ("Lulu"), elfo druida de Lorwyn-Shadowmoor e estudante Witherbloom de Strixhaven. Interrompeu o ritual dos Arcaicos no Túmulo do Titã.',
    deeds: [{ era: 'Secrets of Strixhaven', title: 'O Ritual Interrompido', description: 'Ao interromper o ritual, presenciou o Arcaico da Aurora levar Jadzi.' }],
    allies: [{ id: 'tam', name: 'Tam', relation: 'Colega', reason: 'Foram juntos ao Túmulo do Titã.' }],
    card: 'Lluwen, Exchange Student', eras: ['lorwyn_eclipsed', 'secrets_of_strixhaven'],
  },
  {
    id: 'kirol', name: 'Kirol', wiki: 'Kirol', title: 'O Atleta Vampiro', homePlane: 'Arcavios', colors: ['R', 'W'],
    bio: 'Vampiro estudante e atleta de Strixhaven, carinhosamente chamado de Kiki por Lluwen. Um dos cinco calouros de Lorwyn Eclipsed.',
    deeds: [{ era: 'Lorwyn Eclipsed', title: 'Atraído por Oko', description: 'Levado a Lorwyn-Shadowmoor com os colegas.' }],
    card: 'Kirol, Attentive First-Year', eras: ['lorwyn_eclipsed', 'secrets_of_strixhaven'],
  },
  {
    id: 'sanar', name: 'Sanar', wiki: 'Sanar', title: 'O Feiticeiro de Prismari', homePlane: 'Arcavios', colors: ['U', 'R'],
    bio: 'Goblin feiticeiro estudante de Strixhaven, da faculdade Prismari. Um dos cinco calouros de Lorwyn Eclipsed.',
    deeds: [{ era: 'Lorwyn Eclipsed', title: 'Atraído por Oko', description: 'Levado a Lorwyn-Shadowmoor com os colegas.' }],
    card: 'Sanar, Innovative First-Year', eras: ['lorwyn_eclipsed', 'secrets_of_strixhaven'],
  },
  {
    id: 'dina', name: 'Dina', wiki: 'Dina', title: 'A Monitora de Witherbloom', homePlane: 'Arcavios', colors: ['B', 'G'],
    bio: 'Dríade estudante de Witherbloom em Strixhaven e monitora de Liliana. Levou os calouros a Harrier\'s Wood e, com Zimone, ajudou a revelar que Chandra conhecia o responsável pela anomalia.',
    deeds: [{ era: 'Lorwyn Eclipsed', title: 'A Monitora', description: 'Guiava os calouros quando Oko os atraiu.' }],
    allies: [{ id: 'liliana', name: 'Liliana', relation: 'Professora', reason: 'É monitora de Liliana.' }],
    card: 'Dina, Soul Steeper', eras: ['lorwyn_eclipsed', 'secrets_of_strixhaven', 'reality_fracture'],
  },
  {
    id: 'jadzi', name: 'Jadzi', wiki: 'Jadzi', title: 'A Oráculo de Arcavios', homePlane: 'Arcavios', colors: ['U', 'G'],
    bio: 'Maga humana que atuava como Oráculo de Arcavios. Levada pelo Arcaico da Aurora e depois por Tam ao Echoverse, onde Jace queria seu conhecimento sobre como os planos são criados.',
    deeds: [{ era: 'Secrets of Strixhaven', title: 'Sequestrada', description: 'Levada ao Echoverse a mando de Jace.' }],
    card: 'Jadzi, Oracle of Arcavios', eras: ['secrets_of_strixhaven', 'reality_fracture'],
  },
  {
    id: 'dellian_fel', name: 'Dellian Fel', wiki: 'Dellian_Fel', title: 'O Professor de Witherbloom', homePlane: 'Arcavios', colors: ['B', 'G'],
    bio: 'Planeswalker humano de Arcavios e professor da faculdade Witherbloom de Strixhaven, rígido com Lluwen e Tam no Túmulo do Titã.',
    deeds: [{ era: 'Secrets of Strixhaven', title: 'O Túmulo do Titã', description: 'Supervisionou a visita de Lluwen e Tam a Jadzi.' }],
    card: 'Professor Dellian Fel', status: 'Ativa', eras: ['secrets_of_strixhaven'],
  },
];

export const EXTRA_LEGENDS: LorePlaneswalker[] = SEEDS.map((s) => ({
  id: s.id,
  name: s.name,
  title: s.title,
  characterType: 'Lenda do Multiverso',
  homePlane: s.homePlane,
  colors: s.colors,
  sparkStatus: s.status ?? 'Sem Centelha (Lenda)',
  bio: s.bio,
  deeds: s.deeds,
  allies: s.allies ?? [],
  rivals: s.rivals ?? [],
  signatureCards: s.card ? [s.card] : [],
  scryfallQuery: s.card ? `!"${s.card}"` : `t:legendary name:"${s.name}"`,
  matchKeywords: [s.name.toLowerCase()],
  sources: [{ label: `MTG Wiki — ${s.wiki.replace(/_/g, ' ')}`, url: `https://mtg.wiki/page/${s.wiki}` }],
  lastVerified: VERIFIED_AT,
}));

/** id da era → ids de personagens extras que aparecem nela. */
export const EXTRA_ERA_CHARACTERS: Record<string, string[]> = SEEDS.reduce<Record<string, string[]>>((acc, s) => {
  for (const era of s.eras) (acc[era] ??= []).push(s.id);
  return acc;
}, {});
