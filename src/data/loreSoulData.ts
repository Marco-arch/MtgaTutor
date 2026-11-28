import type { LorePlaneswalker } from './loreData';

export interface CharacterSoulProfile {
  personality: string;
  currentDilemma: string;
  quote: string;
  quoteSource: string;
  richBio: string;
}

export const LORE_CHARACTER_SOUL: Record<string, CharacterSoulProfile> = {
  jace: {
    personality: 'Brilhante, paranoico, incansável',
    currentDilemma: 'Morto em Reality Fracture (2026): pediu a Vraska que o matasse para impedir a colisão entre o Multiverso e o Echoverse. Enterrado em Vryn; sua centelha passou para Tam.',
    quote: 'Se você precisa lembrar quem é para fazer o que é certo, então você nunca soube de verdade.',
    quoteSource: 'Jace, Cunning Castaway',
    richBio:
      'Telepata genial que passou a vida apagando as próprias memórias para suportar os segredos que lia nas mentes alheias. Sem sua centelha, mas ainda capaz de dobrar ilusões impossíveis, Jace carrega a culpa das invasões phyrexianas como uma ferida aberta — e agora está disposto a quebrar o próprio tecido do Multiverso para consertar o que o mundo partiu.',
  },
  chandra: {
    personality: 'Impulsiva, leal até as cinzas, apaixonada',
    currentDilemma: 'Uma das poucas que manteve a centelha ativa, corre entre mundos tentando salvar quem ficou para trás — especialmente Nissa.',
    quote: 'É claro que você deve combater fogo com fogo. Você deveria combater tudo com fogo.',
    quoteSource: 'Searing Spear (citação clássica de Jaya / Chandra)',
    richBio:
      'Piromante nascida em um mundo que tentou sufocar sua chama. Chandra age antes de pensar, ama sem freios e sente cada perda como uma queimadura viva. Entre o luto por sua mestra Jaya e a luta para devolver a centelha a Nissa, seu fogo deixou de ser apenas fúria adolescente para se tornar o farol que ainda mantém antigos aliados de pé.',
  },
  liliana: {
    personality: 'Cínica, pragmática, assombrada pela culpa',
    currentDilemma: 'Escondida sob o manto da Professora Ônix em Strixhaven, tenta ensinar jovens magos a não cometerem os mesmos erros que lhe custaram a alma.',
    quote: 'Eu não luto por esperança. Luto porque já paguei caro demais para deixar que outros paguem no meu lugar.',
    quoteSource: 'Liliana, Dreadhorde General',
    richBio:
      'Outrora uma nobre que vendeu a própria alma a quatro demônios por medo de envelhecer e perder o poder, Liliana descobriu tarde demais o preço do egoísmo — quando Gideon Jura deu a vida para salvá-la. Hoje, com a centelha apagada, ela carrega o peso silencioso de sua redenção nos corredores de Arcavios.',
  },
  nissa: {
    personality: 'Introspectiva, protetora, ferozmente ligada à terra',
    currentDilemma: 'Despertou da completação phyrexiana com cicatrizes no corpo e na alma, reaprendendo a existir em um mundo onde sua centelha se calou.',
    quote: 'A terra não esquece quem sangrou por ela — nem quem a feriu.',
    quoteSource: 'Nissa, Who Shakes the World',
    richBio:
      'Animista élfica que ouve a respiração viva dos planos como se fosse sua própria pulsação. Depois de quase perder a mente para o óleo phyrexiano e sobreviver à própria destruição de sua centelha, Nissa busca paz ao lado de Chandra enquanto decide se ainda pertence às estrelas ou às raízes.',
  },
  gideon: {
    personality: 'Honrado, teimoso, incapaz de recuar',
    currentDilemma: 'Seu sacrifício em Ravnica ainda ecoa na consciência de todos que juraram ao seu lado na Sentinela.',
    quote: 'Se um único escudo puder ficar de pé entre os inocentes e a escuridão, que esse escudo seja eu.',
    quoteSource: 'Gideon Blackblade',
    richBio:
      'Nascido Kytheon Iora nas ruas de Akros, carregou para sempre o remorso da arrogância juvenil que matou seus primeiros companheiros. Tornou-se o coração moral da Sentinela, um guerreiro que acreditava que sua invulnerabilidade só fazia sentido se servisse para proteger quem não podia se defender.',
  },
  ajani: {
    personality: 'Paternal, compassivo, marcado pelo remorso',
    currentDilemma: 'Purificado da completação phyrexiana, carrega o horror insuportável de ter assassinado Jaya Ballard com as próprias garras.',
    quote: 'Cada um de nós carrega cicatrizes que ninguém vê. A força está em não deixá-las nos tornarem monstros.',
    quoteSource: 'Ajani, Mentor of Heroes',
    richBio:
      'Leonino albino rejeitado pelo próprio bando por ser diferente, Ajani encontrou família onde menos esperava — e a perdeu vezes demais. Mesmo tendo sido transformado em arma adormecida de Phyrexia e forçado a trair quem amava, ele permanece de pé, buscando redimir o sangue derramado.',
  },
  elspeth: {
    personality: 'Melancólica, resiliente, justa além da morte',
    currentDilemma: 'Ascendeu como Arcanja dos mundos, mas ainda teme que seu poder divino a afaste da humanidade que sempre quis proteger.',
    quote: 'Eu já morri, já caminhei pelo Submundo e já queimei meus medos. Nada mais pode me parar.',
    quoteSource: 'Elspeth, Resplendent',
    richBio:
      'Criança marcada pelo terror phyrexiano que passou a vida fugindo em busca de um lar onde não precisasse empunhar uma espada. Traída por um deus em Theros e ressuscitada em Nova Capenna, Elspeth aceitou seu destino ao detonar o Sylex nas Eternidades Cegas e renascer como anjo protetor do Multiverso.',
  },
  teferi: {
    personality: 'Sereno, bem-humorado, atormentado pelo passado',
    currentDilemma: 'Finalmente trouxe Zhalfir de volta para a realidade — mas perdeu sua centelha e carrega séculos de despedidas.',
    quote: 'O tempo é o único recurso que nunca recuperamos. Use cada segundo como se fosse o último.',
    quoteSource: 'Teferi, Hero of Dominaria',
    richBio:
      'De aprendiz travesso de Tolaria a um dos arquimagos mais sábios da história, Teferi viveu tempo suficiente para ver eras nascerem e ruírem. Depois de carregar por séculos a culpa de ter retirado sua própria pátria do fluxo temporal, encontrou paz ao ver Zhalfir respirar livre novamente.',
  },
  urza: {
    personality: 'Genial, obsessivo, frio diante do custo humano',
    currentDilemma: 'Sua guerra milenar contra Phyrexia salvou Dominária, mas revelou o quão perto um salvador pode chegar de se tornar um tirano.',
    quote: 'Se o mundo precisa ser quebrado para que Phyrexia caia, eu mesmo forjarei o martelo.',
    quoteSource: 'Urza, Lord High Artificer',
    richBio:
      'O maior artífice que Dominária já conheceu — e também o mais implacável. Consumido pela perda de seu irmão Mishra e pelo ódio contra Yawgmoth, Urza tratou gerações inteiras como peças de engenharia genética, provando que gênios sem empatia salvam mundos destruindo almas.',
  },
  karn: {
    personality: 'Gentil, pacifista, atormentado pela criação',
    currentDilemma: 'Sem sua centelha pela segunda vez, tenta viver como guardião silencioso de Nova Zhalfir ao lado dos sobreviventes mirranianos.',
    quote: 'Fui construído para carregar o peso do tempo. Nunca pedi para carregar o peso da culpa.',
    quoteSource: 'Karn, Scion of Urza',
    richBio:
      'Forjado em prata por Urza para suportar viagens temporais, Karn recebeu um coração phyrexiano que o tornou o ser mais compassivo do Multiverso. Odiando a violência, foi forçado a ver seu próprio mundo artificial, Mirrodin, ser corrompido pelo óleo que sem saber carregava.',
  },
  nicol_bolas: {
    personality: 'Megalomaníaco, paciente, estrategista milenar',
    currentDilemma: 'Despojado de nome, poder e centelha, sobrevive aprisionado no Reino da Meditação — mas sua mente jamais dorme.',
    quote: 'Eu vi impérios nascerem da poeira e virarem pó antes que vocês aprendessem a falar.',
    quoteSource: 'Nicol Bolas, Dragon-God',
    richBio:
      'Nascido nos albores do tempo ao lado de seu irmão gêmeo Ugin, Nicol Bolas nunca aceitou ter perdido a onipotência divina após a Emenda. Durante séculos manipulou planos inteiros como tabuleiros de xadrez, até sua própria arrogância selar sua queda em Ravnica.',
  },
  ugin: {
    personality: 'Distante, cósmico, calculista pelo equilíbrio',
    currentDilemma: 'Vigia seu irmão gêmeo no Reino da Meditação enquanto tempestades dracônicas começam a rasgar o céu de Tarkir.',
    quote: 'Mortais enxergam batalhas. Dragões enxergam séculos.',
    quoteSource: 'Ugin, the Spirit Dragon',
    richBio:
      'O Dragão Espírito que enxerga o Multiverso como uma tapeçaria delicada de mana e equilíbrio. Disposto a sacrificar vidas individuais para preservar planos inteiros, Ugin abdicou da própria liberdade para manter Nicol Bolas acorrentado fora da história.',
  },
  sorin: {
    personality: 'Cínico, cansado da eternidade, protetor implacável',
    currentDilemma: 'Com Innistrad em paz frágil e sua centelha apagada, lida com o vazio de ter destruído o único anjo que amou como filha.',
    quote: 'Criei Avacyn para salvar a humanidade da extinção — e a destruí para salvar o mundo dela.',
    quoteSource: 'Anguished Unmaking',
    richBio:
      'Vampiro ancestral que descobriu cedo demais que predadores sem limites devoram o próprio futuro. Frio por fora para não enlouquecer após milênios de perdas, Sorin pagou o preço mais alto por sua arrogância quando Nahiri transformou seu próprio lar em palco de pesadelo.',
  },
  nahiri: {
    personality: 'Obstinada, vingativa, ferozmente territorial',
    currentDilemma: 'Livre da completação, mas sem centelha, transformou sua dor em ódio contra todos os Planeswalkers que pisarem em Zendikar.',
    quote: 'Zendikar sangrou enquanto vocês assistiam. Nunca mais confiarei o destino da minha terra a ninguém.',
    quoteSource: 'Nahiri, the Harbinger',
    richBio:
      'Por milênios, Nahiri foi a sentinela solitária de Zendikar, esculpindo edros para manter os Eldrazi trancados. Traída e encarcerada por Sorin no Helvault, a guardiã paciente deu lugar a uma força implacável movida pelo trauma e pela lealdade cega à sua terra natal.',
  },
  vraska: {
    personality: 'Astuta, protetora dos marginalizados, ferida pela traição',
    currentDilemma: 'Matou Jace a pedido dele, com uma adaga ochrana, para salvar o Multiverso. Agora vive o luto em Vryn ao lado de Tam e Loot.',
    quote: 'Eles me chamavam de monstro antes mesmo de eu olhar nos olhos deles.',
    quoteSource: 'Vraska, Golgari Queen',
    richBio:
      'Sobrevivente da brutalidade Azorius nas masmorras de Ravnica, Vraska aprendeu a usar o medo como armadura. Sob a fachada fria de assassina Golgari e capitã pirata, revelou uma ternura feroz pelos esquecidos — e um amor por Jace que sobreviveu até mesmo ao óleo phyrexiano.',
  },
  ral: {
    personality: 'Teatral, brilhante, ambicioso, leal aos seus',
    currentDilemma: 'Com a centelha intacta e Ravnica em reconstrução, investiga os Omenpaths e tenta manter a paz entre guildas e mundos.',
    quote: 'Não chame de imprudência quando funciona na primeira faísca.',
    quoteSource: 'Ral, Izzet Viceroy',
    richBio:
      'Mago das tempestades criado nas ruas de Ravnica que escondeu a própria centelha por anos por medo de perder tudo o que conquistou nos Izzet. Ao lado de seu marido Tomik, Ral amadureceu de gênio egocêntrico a um dos pilares que reconstruíram a Cidade das Guildas.',
  },
  kaya: {
    personality: 'Pragmática, espirituosa, assombrada pelos mortos',
    currentDilemma: 'Carrega o peso das ordens impossíveis que cumpriu — e das vidas que poupou quando decidiu ouvir a própria consciência.',
    quote: 'Fantasmas não descansam porque têm negócios inacabados. Eu só acelero a conversa.',
    quoteSource: 'Kaya, Orzhov Usurper',
    richBio:
      'Assassina de espíritos capaz de atravessar paredes e ferir o intangível. Kaya cresceu vendo os mortos sofrerem em Tolvada, aprendendo que a morte raramente é justa — e provando, ao poupar Liliana Vess, que sua lâmina obedece à sua própria honra.',
  },
  kaito: {
    personality: 'Ágil, protetor, determinado',
    currentDilemma: 'Com a centelha ativa, patrulha os Omenpaths ao lado de seu tanuki cibernético Himoto, temendo perder mais alguém que ama.',
    quote: 'Nas sombras de Towashi, você aprende rápido quem corre e quem fica para segurar a porta.',
    quoteSource: 'Kaito Shizuki',
    richBio:
      'Jovem ninja de Kamigawa cuja centelha acendeu no desespero de perder sua amiga de infância para um portal misterioso. Fiel às suas raízes e à Imperatriz Errante, Kaito mergulhou até nos corredores vivos de Duskmourn para resgatar Nashi.',
  },
  wanderer: {
    personality: 'Disciplinada, gentil, eternamente inquieta',
    currentDilemma: 'Livre da instabilidade que a arrancava de Kamigawa, finalmente pode governar seu povo — mas a Casa de Duskmourn testou sua lâmina novamente.',
    quote: 'A lâmina mais rápida não corta por ódio. Corta para encerrar a dor.',
    quoteSource: 'The Wandering Emperor',
    richBio:
      'Imperatriz desaparecida de Kamigawa que passou anos sendo puxada à força entre planos por uma centelha defeituosa. Cada aparição sua era um relâmpago de aço e serenidade — e agora, com a centelha apagada em casa, escolhe entrar no perigo por vontade própria.',
  },
  tamiyo: {
    personality: 'Curiosa, maternal, observadora apaixonada',
    currentDilemma: 'Seu corpo partiu em Kamigawa, mas sua voz ainda vive como espírito em um pergaminho para guiar seus filhos.',
    quote: 'Toda história merece ser contada até o fim — mesmo quando o narrador não está mais lá.',
    quoteSource: 'Tamiyo, Compleated Sage',
    richBio:
      'Sábia soratami que viajava pelo Multiverso não para conquistar ou destruir, mas para ouvir e registrar histórias. Mesmo após o horror da completação phyrexiana, seu amor pela família foi mais forte que a morte, deixando seu espírito vivo nos pergaminhos de Nashi.',
  },
  tezzeret: {
    personality: 'Cruel, calculista, sobrevivente implacável',
    currentDilemma: 'Revestido em darksteel indestrutível e finalmente livre de mestres, navega a Borda Cósmica com ambições próprias.',
    quote: 'Mestres caem. Peões quebram. Eu sempre fico com as peças que sobram.',
    quoteSource: 'Tezzeret, Master of the Bridge',
    richBio:
      'Artífice nascido na miséria de Esper que substituiu carne por éter e serviu aos piores tiranos do Multiverso — de Nicol Bolas a Elesh Norn — apenas para roubar seu poder no momento certo. Hoje é o capitão mais perigoso e livre da fronteira espacial.',
  },
  garruk: {
    personality: 'Selvagem, direto, protetor silencioso',
    currentDilemma: 'Curado da maldição do Véu após anos de loucura, tenta viver em paz protegendo os gêmeos de Eldraine.',
    quote: 'A caça não é sobre ódio. É sobre saber quem sobrevive quando o mato fecha.',
    quoteSource: 'Garruk Wildspeaker',
    richBio:
      'Antes de ser corrompido pelo Véu Metálico de Liliana, Garruk era um rastreador solitário que respeitava a lei brutal da natureza. Purificado no Caldeirão da Eternidade em Eldraine, trocou a sede de sangue pela guarda silenciosa daqueles que salvou.',
  },
  sarkhan: {
    personality: 'Fervoroso, devoto, indomável',
    currentDilemma: 'Vê os céus de Tarkir rasgados novamente por tempestades dracônicas que nem ele consegue prever.',
    quote: 'Você nunca conheceu a grandeza até ouvir o bater de asas que faz o próprio céu tremer.',
    quoteSource: 'Sarkhan Unbroken',
    richBio:
      'Guerreiro de Tarkir que enlouqueceu buscando um mundo onde os dragões não tivessem sido extintos. Quebrou a própria linha do tempo para salvar Ugin e restaurar a majestade alada em sua terra — mesmo que o preço tenha sido reescrever o destino de todos ao redor.',
  },
  narset: {
    personality: 'Contemplativa, disciplinada, buscadora da verdade',
    currentDilemma: 'Sem centelha em meio às tempestades de Tarkir: Dragonstorm, lidera seu povo unindo sabedoria antiga e coragem.',
    quote: 'A iluminação não apaga a tempestade. Ela ensina você a permanecer imóvel no olho dela.',
    quoteSource: 'Narset, Parter of Veils',
    richBio:
      'Mestra Jeskai que morreu na antiga linha do tempo para abrir caminho para Sarkhan e renasceu em um Tarkir dominado por dragões. Sua mente serena atravessou bibliotecas interplanares antes de retornar para reconstruir sua própria pátria.',
  },
  vivien: {
    personality: 'Feroz, nostálgica, guardiã dos extintos',
    currentDilemma: 'Carrega no Arco-Arca os últimos ecos de um mundo morto por Bolas, lutando para que nenhum outro plano tenha o mesmo fim.',
    quote: 'Minha casa virou cinzas, mas cada fera de Skalla ainda ruge na minha flecha.',
    quoteSource: 'Vivien Reid',
    richBio:
      'Última filha de Skalla, plano reduzido a pó por Nicol Bolas. Com o Arco-Arca nas mãos, Vivien convoca os espíritos das criaturas extintas de seu mundo natal — transformando seu luto em uma força selvagem que não tolera tiranos nem predadores artificiais.',
  },
  wrenn: {
    personality: 'Empática, antiga, serena diante do sacrifício',
    currentDilemma: 'Partiu como semente após fundir seu fogo ao Quebra-Reinos, deixando a esperança de um novo broto para o futuro.',
    quote: 'Uma árvore não chora quando suas folhas caem. Ela sabe que a floresta continuará.',
    quoteSource: 'Wrenn and Realmbreaker',
    richBio:
      'Dríade de fogo interior que jamais caminhava sozinha, unindo-se a grandes elementais arbóreos — Six, Seven, Eight — em simbiose profunda. Na hora mais escura do Multiverso, entregou a própria vida para reconectar Zhalfir e selar Nova Phyrexia.',
  },
  oko: {
    personality: 'Caótico, sedutor, inimigo de toda autoridade',
    currentDilemma: 'Entre assaltos interplanares e o eclipse permanente de Lorwyn-Shadowmoor, enfrenta até o próprio filho pelo direito ao caos.',
    quote: 'Regras são apenas histórias que os fracos contam para fingir que têm controle.',
    quoteSource: 'Oko, Thief of Crowns',
    richBio:
      'Metamorfo feérico que despreza coroas, tronos e qualquer ordem imposta. Onde outros veem reinos estáveis, Oko vê hipocrisia pronta para ser virada de cabeça para baixo — seja transformando um rei em alce em Eldraine ou liderando vilões em Thunder Junction.',
  },
  tyvar: {
    personality: 'Jovial, destemido, orgulhoso, irmão leal',
    currentDilemma: 'Sem centelha, continua se jogando de cabeça em qualquer portal perigoso onde um amigo precise de punhos de pedra e aço.',
    quote: 'Se você não vai sorrir diante do impossível, qual é a graça de sobreviver?',
    quoteSource: 'Tyvar, Jubilant Brawler',
    richBio:
      'Príncipe élfico de Skemfar que transmuta a própria pele em qualquer material que toca. Barulhento e apaixonado por grandes histórias, Tyvar compensa a vaidade com uma coragem absurda que o levou da queda de Tibalt às profundezas de Duskmourn.',
  },
  quintorius: {
    personality: 'Entusiasmado, curioso, idealista',
    currentDilemma: 'Com a centelha recém-acesa, explora os segredos de Arcavios e dos antigos Fomori em meio a anomalias planares crescentes.',
    quote: 'Cada ruína é uma carta deixada por quem veio antes de nós. Só precisamos aprender a ler.',
    quoteSource: 'Quintorius Kand',
    richBio:
      'Arqueólogo loxodon de Lorehold que vê poesia na poeira de impérios esquecidos. Sua paixão pela história despertou sua centelha nas cavernas perdidas de Ixalan, provando que o entusiasmo genuíno pode abrir portas que exércitos não derrubam.',
  },
  ashiok: {
    personality: 'Enigmático, sádico, artista do medo',
    currentDilemma: 'Observa das sombras o pavor gerado pelos Omenpaths e pelas manipulações de Jace, colhendo pesadelos como obras de arte.',
    quote: 'O medo é a única verdade que ninguém consegue esconder quando fecha os olhos.',
    quoteSource: 'Ashiok, Nightmare Weaver',
    richBio:
      'Criatura sem rosto nem passado conhecido que se alimenta do terror puro de mortais, deuses e pretores. Ashiok não busca governar mundos — prefere plantar uma única dúvida na mente de um tirano e assistir ao pesadelo devorá-lo por dentro.',
  },
  freyalise: {
    personality: 'Altiva, selvagem, guardiã implacável',
    currentDilemma: 'Seu sacrifício fechou a fenda de Skyshroud, mas os elfos de Llanowar ainda cantam seu nome como deusa.',
    quote: 'O gelo pode congelar a terra por milênios, mas a vida sempre encontra uma rachadura para brotar.',
    quoteSource: 'Freyalise, Llanowar\'s Fury',
    richBio:
      'Oldwalker lendária que derreteu a Era Glacial de Dominária com o Feitiço Mundial. Ferozmente protetora das florestas de Llanowar e Skyshroud, Freyalise viveu como uma força da natureza e partiu em paz ao dar a vida na Emenda.',
  },
  serra: {
    personality: 'Benevolente, serena, fatigada pela guerra',
    currentDilemma: 'Seu reino artificial virou combustível do Bons Ventos, mas sua fé ainda ecoa nos anjos de Dominária.',
    quote: 'A verdadeira graça não está em nunca cair, mas em erguer outros mesmo quando suas asas pesam.',
    quoteSource: 'Serra the Benevolent',
    richBio:
      'Arcanja criadora de um plano inteiro de luz pura onde anjos viviam em harmonia. Devastada pela morte de seu amado Feroz e cansada das guerras sem fim do Multiverso, Serra escolheu partir em silêncio, deixando para trás um legado luminoso.',
  },
  windgrace: {
    personality: 'Feroz, solene, desconfiado da magia artificial',
    currentDilemma: 'Fundiu sua essência ao solo de Urborg para selar a fenda planar e proteger seu pântano para sempre.',
    quote: 'Urborg é minha carne, meu sangue e minha vigília eterna.',
    quoteSource: 'Lord Windgrace',
    richBio:
      'Guerreiro pantera de Urborg que odiava artefatos e desconfiava até de Urza, mas lutou nos Nove Titãs para salvar Dominária. Na hora da Emenda, não hesitou em se dissolver na própria terra natal para curar a cicatriz do céu.',
  },
  jeska: {
    personality: 'Trágica, intensa, forjada pela dor',
    currentDilemma: 'Deu fim ao próprio ciclo de maldição e divindade ao fechar a grande fenda de Otária com sua vida.',
    quote: 'Fui espada, fui praga e fui deusa. Tudo o que eu queria era proteger meu irmão.',
    quoteSource: 'Jeska, Thrice Reborn',
    richBio:
      'Nenhuma figura em Dominária carregou destinos tão cruéis quanto Jeska: guerreira bárbara, a intocável Phage cujo toque apodrecia o mundo, e a deusa Karona. No fim, recuperou sua humanidade a tempo de salvar o Multiverso em A Emenda.',
  },
  venser: {
    personality: 'Curioso, inventivo, generoso até o fim',
    currentDilemma: 'Seu coração agora bate no peito de Karn — a última invenção de um amigo que preferiu morrer a deixar outro sofrer.',
    quote: 'Teletransporte é fácil. Difícil é saber para onde vale a pena ir.',
    quoteSource: 'Venser, the Sojourner',
    richBio:
      'Jovem artífice de Urborg fascinado por teletransporte e máquinas antigas. Doente e consumido pela radiação das pedras de poder, Venser não hesitou em entregar seu próprio coração e centelha para purificar Karn no coração de Nova Phyrexia.',
  },
  koth: {
    personality: 'Obstinado, leal ao próprio povo, inquebrável',
    currentDilemma: 'Após anos vivendo no inferno metálico de Nova Phyrexia, ajuda os últimos mirranianos a reconstruir um lar em Zhalfir.',
    quote: 'Enquanto restar um único mirraniano respirando, Phyrexia não venceu.',
    quoteSource: 'Koth of the Hammer',
    richBio:
      'Geomante Vulshok que poderia ter fugido de Mirrodin quando o óleo começou a subir — mas se recusou a abandonar seu povo. Durante anos, Koth lutou sozinho ou em pequenos bandos nas fornalhas subterrâneas, provando que esperança também é feita de ferro.',
  },
  arlinn: {
    personality: 'Equilibrada, protetora, dividida entre dois mundos',
    currentDilemma: 'Em um Innistrad sempre à beira do abismo, tenta manter a paz impossível entre aldeões assustados e matilhas famintas.',
    quote: 'O lobo dentro de mim não é uma maldição. É a força que protege quem amo.',
    quoteSource: 'Arlinn, the Pack\'s Hope',
    richBio:
      'Ex-devota da Igreja de Avacyn que descobriu dentro de si o sangue licantropo. Em vez de se odiar, Arlinn aprendeu a abraçar tanto a razão humana quanto o instinto da matilha, tornando-se a guardiã que Innistrad mais precisava.',
  },
  saheeli: {
    personality: 'Criativa, afetuosa, fascinada pela beleza mecânica',
    currentDilemma: 'Sem centelha, dedica-se a criar maravilhas de filigrana e viver em paz ao lado de Huatli pelos Omenpaths.',
    quote: 'Metal não precisa ser frio. Tudo depende das mãos que o moldam.',
    quoteSource: 'Saheeli, Sublime Artificer',
    richBio:
      'Prodígio de Avishkar que enxerga arte onde outros veem apenas engrenagens. Construiu desde borboletas de filigrana até a Âncora Temporal que salvou o Multiverso — sempre mantendo o humor leve e um coração apaixonado por Huatli.',
  },
  huatli: {
    personality: 'Poética, corajosa, apaixonada pela descoberta',
    currentDilemma: 'Divide sua vida entre a defesa de Ixalan e aventuras tranquilas ao lado de Saheeli entre dinossauros e inventos.',
    quote: 'Cada passo de um tiranossauro escreve um verso mais alto que qualquer coroa.',
    quoteSource: 'Huatli, Warrior Poet',
    richBio:
      'Guerreira-poeta do Império do Sol que sonhava em cantar épicos e acabou vivendo um deles. Quando atravessou os céus além de Ixalan, descobriu que a maior maravilha do Multiverso não era uma cidade dourada, mas a sintonia com Saheeli.',
  },
  ob_nixilis: {
    personality: 'Brutal, ressentido, viciado em conquista',
    currentDilemma: 'Com a centelha apagada, busca recuperar seu domínio em qualquer mundo onde a força bruta ainda compre coroas.',
    quote: 'Eu já queimei mundos inteiros apenas para ter uma vista melhor.',
    quoteSource: 'Ob Nixilis Reignited',
    richBio:
      'Conquistador humano tão sedento por sangue que o próprio Véu Metálico o transformou em demônio. Humilhado por Nahiri em Zendikar e derrotado em Nova Capenna, Ob Nixilis nunca aprende humildade — apenas espera a próxima brecha para esmagar seus inimigos.',
  },
  dovin: {
    personality: 'Perfeccionista, frio, cego pela própria lógica',
    currentDilemma: 'Sua obsessão em eliminar imperfeições o levou a servir um tirano e pagar com os olhos e a vida.',
    quote: 'Toda máquina falha no ponto exato em que seu criador sentiu preguiça.',
    quoteSource: 'Dovin, Grand Arbiter',
    richBio:
      'Vedalken que enxergava instantaneamente a falha oculta em qualquer sistema — exceto na própria arrogância. Convencido de que a tirania organizada de Nicol Bolas era preferível ao caos da liberdade, acabou descartado pelo mundo que tentou controlar.',
  },
  tibalt: {
    personality: 'Sádico, teatral, movido pela crueldade',
    currentDilemma: 'Encontrou em Kaldheim e Nova Phyrexia o fim merecido para uma vida dedicada a causar dor.',
    quote: 'Dor é uma arte incompreendida. Eu sou apenas seu crítico mais entusiasmado.',
    quoteSource: 'Tibalt, the Fiend-Blooded',
    richBio:
      'Mago fracassado de Innistrad que fundiu a própria alma a demônios para sentir prazer na tortura alheia. Arrogante até o último suspiro, semeou caos em Kaldheim disfarçado de deus antes de cair diante da lâmina de Tyvar Kell.',
  },
  will_kenrith: {
    personality: 'Diplomático, ponderado, marcado pelo dever',
    currentDilemma: 'Como Alto Rei de Eldraine sem centelha, tenta curar seu reino — e a ferida aberta que o separa de sua irmã gêmea.',
    quote: 'Um rei não governa pelo medo da tempestade, mas pela promessa de abrigo.',
    quoteSource: 'Will, Scion of Peace',
    richBio:
      'Príncipe que perdeu uma perna e os pais em meio às guerras do Multiverso, mas jamais perdeu a fé na justiça. Hoje senta-se no trono de Eldraine tentando reconstruir um reino quebrado enquanto sofre pela distância ideológica de Rowan.',
  },
  rowan_kenrith: {
    personality: 'Intensa, impaciente, ferida pelo luto',
    currentDilemma: 'Seduzida pela ideia de que o poder rápido cura qualquer dor, rompeu com Will em busca de respostas perigosas.',
    quote: 'Esperar pela paz enquanto o mundo queima é apenas outra forma de covardia.',
    quoteSource: 'Rowan, Scion of War',
    richBio:
      'Irmã gêmea de Will que sempre sentiu o fogo da centelha correr mais rápido nas veias. Incapaz de aceitar a lentidão da diplomacia após perder os pais na invasão phyrexiana, deixou a raiva guiá-la para caminhos sombrios em Eldraine.',
  },
  lukka: {
    personality: 'Orgulhoso, rancoroso, incapaz de aceitar limites',
    currentDilemma: 'Sua tentativa arrogante de dominar até o óleo phyrexiano selou sua destruição em Ikoria.',
    quote: 'Feras não têm vontade própria. Elas apenas esperam alguém forte o bastante para segurar as rédeas.',
    quoteSource: 'Lukka, Coppercoat Outcast',
    richBio:
      'Soldado exilado de Drannith que confundiu vínculo com dominação. Sempre culpando o mundo por suas próprias quedas, Lukka aceitou alianças cada vez mais sombrias até acreditar que poderia controlar Nova Phyrexia — sendo devorado por ela.',
  },
  jaya: {
    personality: 'Irônica, sábia, incendiária até o último sopro',
    currentDilemma: 'Tombou em Dominária nas mãos de um amigo corrompido, mas seu humor ácido e seu fogo vivem em Chandra.',
    quote: 'Claro que você deve combater fogo com fogo. Tudo fica muito mais claro quando está pegando fogo.',
    quoteSource: 'Jaya Ballard, Task Mage',
    richBio:
      'A piromante mais irreverente de Dominária. Sobreviveu à Era Glacial, riu na cara de tiranos por séculos e escolheu passar seus últimos anos treinando Chandra Nalaar. Morreu de pé, provando que velhos magos não se apagam — eles explodem em luz.',
  },
  kiora: {
    personality: 'Arrogante, impetuosa, devota dos mares',
    currentDilemma: 'Sem centelha após a Grande Poda, protege os oceanos agitados de Zendikar contra novas ameaças.',
    quote: 'Os deuses falam alto demais para quem nunca enfrentou um kraken faminto.',
    quoteSource: 'Kiora, Master of the Depths',
    richBio:
      'Tritã de Zendikar convencida de que só as maiores feras abissais poderiam salvar seu lar. Teve a ousadia de roubar o Bidente da própria deusa Thassa e comandar maremotos contra os Titãs Eldrazi.',
  },
  samut: {
    personality: 'Ágil, esperançosa, protetora dos sobreviventes',
    currentDilemma: 'Lidera a reconstrução de Amonkhet ao lado de Hazoret e defende seu povo nas pistas interplanares de Aetherdrift.',
    quote: 'Naktamun caiu, mas enquanto respirarmos juntos, a esperança ainda corre no deserto.',
    quoteSource: 'Samut, Vizier of Naktamun',
    richBio:
      'Guerreira que ousou duvidar dos próprios deuses de Amonkhet quando descobriu que toda sua sociedade era uma farsa criada por Nicol Bolas. Sobreviveu à Hora da Devastação para guiar os últimos filhos de seu mundo.',
  },
  angrath: {
    personality: 'Explosivo, impaciente, pai devoto',
    currentDilemma: 'Finalmente em casa com suas filhas após escapar de duas armadilhas planares, recusa-se a voltar ao caos dos mundos.',
    quote: 'Que se danem seus tesouros e seus planos. Eu só quero voltar para casa.',
    quoteSource: 'Angrath, the Flame-Chained',
    richBio:
      'Minotauro ferreiro de temperamento vulcânico que passou quatorze anos separado das filhas por culpa do Sol Imortal. Sob a armadura de correntes em brasa existe um pai furioso que só lutou guerras planares para abrir o caminho de volta ao lar.',
  },
  dack: {
    personality: 'Charmoso, oportunista, surpreendentemente leal',
    currentDilemma: 'O maior ladrão do Multiverso deu a própria vida tentando salvar desconhecidos em Ravnica.',
    quote: 'Todo objeto conta uma história. O truque é sair antes que o dono chegue ao último capítulo.',
    quoteSource: 'Dack Fayden',
    richBio:
      'Ladrão psicométrico de Fiora que ouvia as memórias de qualquer relíquia que tocava. Viveu pela adrenalina dos grandes golpes, mas na hora decisiva em Ravnica não fugiu — escolheu ficar para trás e morreu como herói.',
  },
  kasmina: {
    personality: 'Reservada, manipuladora, visionária distante',
    currentDilemma: 'Opera nas sombras preparando uma ordem secreta de magos para um conflito que poucos sequer imaginam.',
    quote: 'A próxima tempestade não perguntará se você está pronto.',
    quoteSource: 'Kasmina, Enigma Sage',
    richBio:
      'Maga misteriosa que observa jovens Planeswalkers como peças de um jogo ainda maior que a guerra contra Bolas. Pouco se sabe sobre seu passado — apenas que ela sempre aparece onde novas centelhas estão prestes a despertar.',
  },
  domri: {
    personality: 'Rebelde, ingênuo, faminto por pertencimento',
    currentDilemma: 'Acreditou nas promessas de um dragão tirano e descobriu tarde demais que era apenas combustível.',
    quote: 'As cidades sufocam o mundo. Vamos devolver tudo às feras.',
    quoteSource: 'Domri, Chaos Bringer',
    richBio:
      'Garoto órfão das ruínas de Ravnica que encontrou nos clãs Gruul a família que a metrópole lhe negou. Sua raiva justa contra a opressão urbana o tornou presa fácil para as mentiras de Nicol Bolas.',
  },
  daretti: {
    personality: 'Sarcástico, genial, incansável',
    currentDilemma: 'Transformou uma tentativa de assassinato em combustível para criar engenhos cada vez mais explosivos pelos Omenpaths.',
    quote: 'Eles tentaram me enterrar nos escombros. Eu construí pernas melhores com a sucata.',
    quoteSource: 'Daretti, Scrap Savant',
    richBio:
      'Artífice goblin que superou o elitismo da Academia de Paliano e construiu uma cadeira mecânica aracnídea após perder as pernas em uma sabotagem. Movido por pólvora, sucata e rancor bem-humorado, Daretti brilha onde há faísca.',
  },
  niko: {
    personality: 'Confiante, desafiador, fiel à própria escolha',
    currentDilemma: 'Quebrou a própria profecia em Theros para ser livre e hoje luta para salvar aliados até dentro da Casa de Duskmourn.',
    quote: 'Meu destino não está escrito nas estrelas. Ele está na minha mão.',
    quoteSource: 'Niko, Light of Hope',
    richBio:
      'Atleta de Theros cujo futuro havia sido traçado pelos deuses como invencível — até o dia em que escolheu perder de propósito para provar que sua vida lhe pertencia. Essa recusa despertou sua centelha e o levou a enfrentar monstros interplanares.',
  },
  calix: {
    personality: 'Implacável, literal, nascido do destino',
    currentDilemma: 'Criado apenas para caçar Elspeth, tenta entender o próprio propósito agora que sua centelha apagou.',
    quote: 'Fios soltos rasgam toda a tapeçaria. Eu existo para amarrá-los.',
    quoteSource: 'Calix, Destiny\'s Hand',
    richBio:
      'Entidade Nyxborn tecida por Klothys com uma única obsessão: devolver Elspeth Tirel ao Submundo. Sua determinação foi tão absoluta que forjou uma centelha do nada — e agora precisa descobrir quem é além da missão que o criou.',
  },
};

export const LORE_LEGENDS: LorePlaneswalker[] = [
  {
    id: 'tam',
    name: 'Tam',
    title: 'A Criação que Aprendeu a Duvidar',
    characterType: 'Lenda do Multiverso',
    homePlane: 'Arcavios (Strixhaven)',
    colors: ['U', 'G'],
    sparkStatus: 'Ativa',
    personality: 'Observadora, leal, em conflito ético',
    currentDilemma:
      'Herdou a centelha de Jace em Reality Fracture e usou Emrakul para devorar o Echoverse. Agora precisa decidir que tipo de planeswalker será.',
    quote: 'Fui pensada para obedecer. Mas cada mundo que vejo me ensina a perguntar por quê.',
    quoteSource: 'Citação do app (não oficial)',
    bio: 'Um ser trazido à existência pelo próprio pensamento de Jace Beleren. Estudante de Quandrix em Strixhaven, Tam serviu fielmente ao seu criador e mentor como espiã e agente pelo Multiverso. Mas ao ajudá-lo a reunir as peças finais para estabilizar uma nova realidade, começou a questionar seus métodos — descobrindo, à própria custa, o que significa ter livre-arbítrio.',
    deeds: [
      {
        era: 'Secrets of Strixhaven (2026)',
        title: 'A Escolha de Tam',
        description:
          'Reunida aos colegas de Lorwyn Eclipsed, investigou os Arcaicos descontrolados e acabou sequestrando a oráculo Jadzi para ajudar Jace.',
      },
      {
        era: 'Reality Fracture (2026)',
        title: 'Herdeira da Centelha',
        description:
          'Criada por Jace como salvaguarda e sucessora, recebeu a centelha dele após sua morte e convocou Emrakul para devorar o Echoverse.',
      },
    ],
    allies: [
      {
        id: 'jace',
        name: 'Jace Beleren',
        relation: 'Criador & Mentor',
        reason: 'Jace a pensou à existência e a treinou, mas sua obsessão recente abriu uma fenda moral entre os dois.',
      },
      {
        id: 'quintorius',
        name: 'Quintorius Kand',
        relation: 'Colega em Strixhaven',
        reason: 'Compartilham os corredores e crises da Universidade de Strixhaven.',
      },
    ],
    rivals: [
      {
        name: 'Anomalias do Echoverse',
        relation: 'Ameaça Existencial',
        reason: 'As distorções na realidade ameaçam apagar tanto Arcavios quanto sua própria existência.',
      },
    ],
    signatureCards: ['Tam, Mindful First-Year'],
    scryfallQuery: 'name:"Tam, Mindful First-Year" OR (t:legendary name:Tam)',
    matchKeywords: ['tam, mindful', 'tam, the possibility'],
  },
  {
    id: 'yawgmoth',
    name: 'Yawgmoth',
    title: 'O Pai das Máquinas',
    characterType: 'Lenda do Multiverso',
    homePlane: 'Dominária (Império Thran)',
    colors: ['B'],
    sparkStatus: 'Sem Centelha (Lenda)',
    personality: 'Eugênico, sedutor, obcecado por perfeição',
    currentDilemma: 'Mesmo desintegrado pela Arma do Legado, sua sombra genética e filosófica assombrou o Multiverso por milênios.',
    quote: 'Não chame de doença. Chame de cura para a fraqueza da carne.',
    quoteSource: 'Yawgmoth, Thran Physician',
    bio: 'Outrora apenas um médico humano banido por experimentos cruéis em Halcyon, Yawgmoth encontrou em Phyrexia a tela perfeita para sua obsessão doentia: substituir toda fraqueza biológica pela "perfeição" eterna do metal e da peste. Por cinco mil anos esperou nas sombras até desencadear a maior invasão da história de Dominária.',
    deeds: [
      {
        era: 'Império Thran',
        title: 'Ascensão em Phyrexia',
        description: 'Assassinou Dyfed, assumiu o controle de Phyrexia e provocou a queda do Império Thran.',
      },
      {
        era: 'Invasão Phyrexiana',
        title: 'A Nuvem da Morte em Urborg',
        description: 'Sobrepor Rath a Dominária e assumiu forma de nuvem mortal até ser destruído pela Arma do Legado.',
      },
    ],
    allies: [
      { name: 'Gix & Crovax', relation: 'Servos Principais', reason: 'Agentes moldados pelo óleo para preparar a invasão de Dominária.' },
    ],
    rivals: [
      { id: 'urza', name: 'Urza', relation: 'Nêmesis Milenar', reason: 'Urza dedicou milhares de anos de genialidade e sacrifício para destruí-lo.' },
      { id: 'gerrard', name: 'Gerrard Capashen', relation: 'Algoz Final', reason: 'Gerrard e Karn dispararam a Arma do Legado que o desintegrou.' },
    ],
    signatureCards: ['Yawgmoth, Thran Physician', 'Yawgmoth\'s Will', 'Phyrexian Arena'],
    scryfallQuery: 'name:"Yawgmoth, Thran Physician" OR name:"Yawgmoth\'s Will" OR name:"Urborg, Tomb of Yawgmoth"',
    matchKeywords: ['yawgmoth'],
  },
  {
    id: 'elesh_norn',
    name: 'Elesh Norn',
    title: 'A Mãe das Máquinas',
    characterType: 'Lenda do Multiverso',
    homePlane: 'Nova Phyrexia',
    colors: ['W'],
    sparkStatus: 'Sem Centelha (Lenda)',
    personality: 'Fanática, majestosa, absolutamente intolerante',
    currentDilemma: 'Sua ambição de unir todos os planos em um único corpo phyrexiano ruiu com sua própria paranoia em Nova Phyrexia.',
    quote: 'Tudo será um — quer os mundos aceitem a bênção ou precisem ser quebrados para recebê-la.',
    quoteSource: 'Elesh Norn, Mother of Machines',
    bio: 'Vestida em porcelana branca e coroada como sacerdotisa de uma fé macabra, Elesh Norn acreditava genuinamente que a completação era um ato de misericórdia. Seu fanatismo quase conquistou todo o Multiverso através do Quebra-Reinos — até que os pesadelos semeados por Ashiok e a lâmina de Elspeth estilhaçaram seu trono.',
    deeds: [
      {
        era: 'Nova Phyrexia',
        title: 'Supremacia sobre os Pretores',
        description: 'Subjugou ou destruiu facções rivais em Nova Phyrexia para erguer a Grande Obra.',
      },
      {
        era: 'Marcha das Máquinas',
        title: 'Invasão Multiversal',
        description: 'Conectou o Quebra-Reinos a dezenas de planos simultaneamente antes de ser morta por Elspeth e Karn.',
      },
    ],
    allies: [
      { id: 'tezzeret', name: 'Tezzeret (Aliança Tática)', relation: 'Fornecedor da Ponte Planar', reason: 'Tezzeret transportou os Pretores entre planos em troca de um corpo de darksteel.' },
    ],
    rivals: [
      { id: 'elspeth', name: 'Elspeth Tirel', relation: 'Algoz', reason: 'Elspeth retornou como Arcanja e desferiu o golpe mortal na Mãe das Máquinas.' },
      { id: 'karn', name: 'Karn', relation: 'Desmantelador', reason: 'Karn executou o último ato que encerrou seu reinado.' },
    ],
    signatureCards: ['Elesh Norn, Grand Cenobite', 'Elesh Norn, Mother of Machines', 'Elesh Norn'],
    scryfallQuery: 'name:"Elesh Norn, Grand Cenobite" OR name:"Elesh Norn, Mother of Machines" OR name:"Elesh Norn"',
    matchKeywords: ['elesh norn'],
  },
  {
    id: 'gerrard',
    name: 'Gerrard Capashen',
    title: 'O Capitão do Bons Ventos',
    characterType: 'Lenda do Multiverso',
    homePlane: 'Dominária',
    colors: ['W', 'R'],
    sparkStatus: 'Sem Centelha (Lenda)',
    personality: 'Carismático, rebelde, leal aos companheiros',
    currentDilemma: 'Recusou ser apenas um peão genético de Urza e escolheu morrer como homem livre para salvar Dominária.',
    quote: 'Urza me construiu para ser uma arma. Hanna me ensinou a ser humano.',
    quoteSource: 'Vindicate (Saga do Bons Ventos)',
    bio: 'Criado por engenharia genética ao longo de séculos por Urza sem nunca ter pedido esse fardo, Gerrard fugiu de seu destino até perder quem amava para as garras de Rath. Ao retornar para a tripulação do Bons Ventos, uniu o Legado não por obediência a Urza, mas por amor a Hanna, Sisay e ao mundo que juraram proteger.',
    deeds: [
      {
        era: 'Saga do Bons Ventos',
        title: 'Resgate em Rath & Mercádia',
        description: 'Reuniu os artefatos da Arma do Legado enfrentando Volrath e Crovax.',
      },
      {
        era: 'Apocalipse',
        title: 'Disparo da Arma do Legado',
        description: 'Sacrificou-se ao lado de Karn para ativar o núcleo do Bons Ventos e destruir Yawgmoth.',
      },
    ],
    allies: [
      { id: 'karn', name: 'Karn', relation: 'Irmão de Armas', reason: 'Lutaram lado a lado desde o cativeiro em Rath até o sacrifício final.' },
      { id: 'urza', name: 'Urza', relation: 'Criador Relutante', reason: 'Mesmo revoltado com as manipulações de Urza, cumpriu o propósito final pela humanidade.' },
    ],
    rivals: [
      { id: 'yawgmoth', name: 'Yawgmoth', relation: 'Inimigo Supremo', reason: 'Yawgmoth matou Hanna e quase destruiu Dominária inteira.' },
    ],
    signatureCards: ['Gerrard, Weatherlight Hero', 'Gerrard Capashen', 'Vindicate'],
    scryfallQuery: 'name:"Gerrard, Weatherlight Hero" OR name:"Gerrard Capashen"',
    matchKeywords: ['gerrard'],
  },
  {
    id: 'niv_mizzet',
    name: 'Niv-Mizzet',
    title: 'O Pacto das Guildas Vivo',
    characterType: 'Lenda do Multiverso',
    homePlane: 'Ravnica',
    colors: ['W', 'U', 'B', 'R', 'G'],
    sparkStatus: 'Sem Centelha (Lenda)',
    personality: 'Vaidosa mente suprema, irônico, estrategista',
    currentDilemma: 'Como encarnação viva do Pacto das Guildas de Ravnica, tenta manter dez facções rivais unidas na era dos Omenpaths.',
    quote: 'Não me chame de gênio. Gênios ainda cometem erros de cálculo.',
    quoteSource: 'Niv-Mizzet, Parun',
    bio: 'Por dez mil anos, Niv-Mizzet satisfez sua vaidade intelectual construindo e explodindo maravilhas na Liga Izzet — até enfrentar Nicol Bolas e ser morto pelo tirano. Ressuscitado em um corpo pentacolorido pelo esforço combinado das dez guildas, tornou-se a própria lei viva que impede Ravnica de se rasgar por dentro.',
    deeds: [
      {
        era: 'Guerra da Centelha',
        title: 'Renascimento do Pacto Vivo',
        description: 'Voltou dos mortos com poder de todas as cinco cores para ajudar a derrotar Nicol Bolas.',
      },
      {
        era: 'Era dos Omenpaths',
        title: 'Guardião de Ravnica',
        description: 'Transformou Ravnica em um centro diplomático e comercial conectado pelos Omenpaths.',
      },
    ],
    allies: [
      { id: 'ral', name: 'Ral Zarek', relation: 'Braço Direito', reason: 'Ral arquitetou o projeto que permitiu a ressurreição de seu mestre.' },
      { id: 'jace', name: 'Jace Beleren', relation: 'Ex-Pacto das Guildas', reason: 'Herdou de Jace a responsabilidade de manter Ravnica inteira.' },
    ],
    rivals: [
      { id: 'nicol_bolas', name: 'Nicol Bolas', relation: 'Algoz & Rival Intelectual', reason: 'Bolas o matou em combate direto antes de sua ressurreição.' },
    ],
    signatureCards: ['Niv-Mizzet Reborn', 'Niv-Mizzet, Parun', 'Niv-Mizzet, Supreme'],
    scryfallQuery: 't:dragon name:"Niv-Mizzet"',
    matchKeywords: ['niv-mizzet'],
  },
  {
    id: 'valgavoth',
    name: 'Valgavoth',
    title: 'O Demônio da Casa Viva',
    characterType: 'Lenda do Multiverso',
    homePlane: 'Duskmourn',
    colors: ['B'],
    sparkStatus: 'Sem Centelha (Lenda)',
    personality: 'Predador paciente, sádico, onipresente',
    currentDilemma: 'Expandiu suas portas de terror além de Duskmourn pelos Omenpaths, caçando novos mundos para alimentar sua mansão infinita.',
    quote: 'Entre. Todas as portas da sua casa sempre levaram até mim.',
    quoteSource: 'Valgavoth, Terror Eater',
    bio: 'Quando o mundo de Duskmourn ainda tinha céu e sol, Valgavoth era apenas um demônio preso sob as tábuas de uma casa comum. Alimentando-se do medo de gerações inteiras, cresceu até engolir oceanos, florestas e cidades — transformando o plano inteiro em um labirinto infinito de corredores famintos.',
    deeds: [
      {
        era: 'Ascensão de Duskmourn',
        title: 'A Casa que Engoliu o Mundo',
        description: 'Expandiu as paredes da mansão até não restar nenhum céu fora dela.',
      },
      {
        era: 'Duskmourn (2024)',
        title: 'Portas para o Multiverso',
        description: 'Começou a abrir portas interplanares para sequestrar vítimas de outros planos e atrair Nashi.',
      },
    ],
    allies: [
      { name: 'Overlords do Medo', relation: 'Manifestações da Casa', reason: 'Encarnações de terror criadas pela própria vontade de Valgavoth.' },
    ],
    rivals: [
      { id: 'kaito', name: 'Kaito Shizuki', relation: 'Invasor', reason: 'Kaito liderou o resgate de Nashi nos corredores da Casa.' },
      { id: 'wanderer', name: 'A Imperatriz Errante', relation: 'Inimiga', reason: 'A lâmina da Imperatriz feriu os horrores mais profundos de Duskmourn.' },
    ],
    signatureCards: ['Valgavoth, Terror Eater', 'Valgavoth, Harrower of Souls', 'Valgavoth\'s Lair'],
    scryfallQuery: 'name:"Valgavoth, Terror Eater" OR name:"Valgavoth, Harrower of Souls"',
    matchKeywords: ['valgavoth'],
  },
  {
    id: 'loot',
    name: 'Loot',
    title: 'A Chave do Império Fomori',
    characterType: 'Lenda do Multiverso',
    homePlane: 'Desconhecido (achado em Maag Taranau, Thunder Junction)',
    colors: ['U', 'R', 'G'],
    sparkStatus: 'Sem Centelha (Lenda)',
    personality: 'Inocente, curioso, mapa vivo do Multiverso',
    currentDilemma: 'Disputado por heróis, vilões e até pelo próprio Jace por carregar em sua mente o mapa completo dos Omenpaths.',
    quote: 'Ele não pediu para ser uma chave. Só queria alguém que segurasse sua mão.',
    quoteSource: 'Crônicas de Thunder Junction',
    bio: 'Adormecido por eras em um cofre ancestral em Thunder Junction, Loot despertou em um Multiverso caótico onde quase todos querem usá-lo como bússola. Adotado inicialmente por Jace e Vraska, essa pequena criatura peluda carrega nos olhos e na mente o segredo cósmico que liga os Fomori ao destino da realidade.',
    deeds: [
      {
        era: 'Foras da Lei de Thunder Junction',
        title: 'O Assalto a Maag Taranau',
        description: 'Libertado do cofre Fomori e acolhido por Jace e Vraska.',
      },
      {
        era: 'Aetherdrift & Reality Fracture',
        title: 'O Mapa Disputado',
        description: 'Disputado no Grande Prêmio de Ghirapur; usado por Jace para chegar ao Reino de Meditação. No fim de Reality Fracture, está em Vryn com Vraska e Tam.',
      },
    ],
    allies: [
      { id: 'vraska', name: 'Vraska', relation: 'Guardiã Afetuosa', reason: 'Vraska o protegeu com ternura maternal desde Thunder Junction.' },
      { id: 'jace', name: 'Jace Beleren', relation: 'Tutor Complexo', reason: 'Jace o buscou em Maag Taranau e usou seu mapa mental no plano que levou ao Echoverse.' },
    ],
    rivals: [
      { id: 'oko', name: 'Oko', relation: 'Saqueador', reason: 'Oko tentou roubar o cofre e usar Loot como mercadoria.' },
      { id: 'valgavoth', name: 'Valgavoth', relation: 'Predador', reason: 'Valgavoth entregou Loot a Winter para vencer o Grande Prêmio de Ghirapur; Winter perdeu a corrida e Loot.' },
    ],
    signatureCards: ['Loot, the Key to Everything', 'Loot, Exuberant Explorer', 'Loot, the Pathfinder'],
    scryfallQuery: 'name:"Loot, the Key to Everything" OR name:"Loot, Exuberant Explorer" OR name:"Loot, the Pathfinder"',
    matchKeywords: ['loot, the key', 'loot, exuberant', 'loot, the pathfinder'],
  },
];
