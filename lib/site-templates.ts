export type SiteTemplateId =
  | 'barber-noir-3d'
  | 'atelier-glass-3d'
  | 'bistro-stage-3d'
  | 'loja-vitrine-3d'
  | 'clinic-precision-3d'
  | 'cyber-neon-3d'
  | 'negocio-local-3d'
  | 'sorvete-orbit-3d'
  | 'burger-stack-3d'
  | 'cafe-ritual-3d'
  | 'pizza-forge-3d'
  | 'nail-chrome-3d'
  | 'tattoo-ink-3d'
  | 'pet-club-3d'
  | 'gym-pulse-3d'
  | 'tech-future-3d'
  | 'jewelry-vault-3d'
  | 'realty-portal-3d'
  | 'photo-frame-3d'
  | 'agency-grid-3d'

export type SiteTemplateOption = SiteTemplateId | 'auto'

export type ThreeSceneMode = 'clipper' | 'beauty' | 'gastro' | 'fashion' | 'clinic' | 'helmet' | 'pin' | 'gelato' | 'burger' | 'coffee' | 'pizza' | 'nail' | 'tattoo' | 'pet' | 'gym' | 'tech' | 'jewelry' | 'realty' | 'photo' | 'agency'

export interface TemplateProProfile {
  name: string
  role: string
  specialty: string
  bio: string
  availability: string
}

export interface TemplateVisualTokens {
  bg: string
  bgAlt: string
  surface: string
  surfaceGlass: string
  text: string
  muted: string
  accent: string
  accent2: string
  accentInk: string
  line: string
  isLight: boolean
}

/** Paleta editorial no estilo landonorris.com: papel claro + seções escuras + cor de destaque. */
export interface TemplateLandoTokens {
  heroTheme: 'paper' | 'dark'
  paper: string
  paper2: string
  ink: string
  inkSoft: string
  dark: string
  dark2: string
  onDark: string
  onDarkSoft: string
  accent: string
  accentInk: string
  /** Versão do destaque legível sobre o papel claro. */
  accentDeep: string
}

export interface TemplateTypography {
  sans: string
  serif: string
  script: string
  sansWidth: number
  sansWeight: number
  serifItalic: boolean
  imports: string[]
}

export interface TemplateStyleExtras {
  lando: TemplateLandoTokens
  type: TemplateTypography
  /** Dois blocos da seção dividida (estilo "On track / Off track"). */
  splitLabels: [[string, string], [string, string]]
  servicesLayout: 'list' | 'track'
  marqueeWords: string[]
}

export interface SiteTemplateMeta extends SiteTemplateBase, TemplateStyleExtras {}

export interface SiteTemplateBase {
  id: SiteTemplateId
  segment: string
  label: string
  shortLabel: string
  badge: string
  modelLabel: string
  architectureSummary: string
  description: string
  sceneMode: ThreeSceneMode
  defaultPalette: string
  compatiblePalettes: string[]
  tokens: TemplateVisualTokens
  ctaHeroText: string
  ctaNavText: string
  conciergeLabel: string
  chatPromptDefault: string
  quickReplies: string[]
  editorialChapters: [string, string, string]
  curatedPhotos: string[]
  defaultPros: TemplateProProfile[]
}

const BASE_TEMPLATES: Partial<Record<SiteTemplateId, SiteTemplateBase>> = {
  'barber-noir-3d': {
    id: 'barber-noir-3d',
    segment: 'Barbearia',
    label: 'Barbearia Noir 3D',
    shortLabel: 'Barber Noir 3D',
    badge: 'Máquina 3D · Editorial Lando · Latão',
    modelLabel: 'Máquina de Corte Precision 3D',
    architectureSummary: 'Editorial estilo landonorris.com: hero escuro com máquina 3D ancorada, manifesto com assinatura, colagem parallax e trilha horizontal de cortes',
    description:
      'Estética premium escura com máquina de corte 3D interativa, capítulos cinemáticos vinculados ao scroll, trilha horizontal de serviços e concierge na conversa.',
    sceneMode: 'clipper',
    defaultPalette: 'carbono',
    compatiblePalettes: ['carbono', 'tattoo', 'studio', 'acougue'],
    tokens: {
      bg: '#08080a',
      bgAlt: '#101116',
      surface: '#14151b',
      surfaceGlass: 'rgba(18, 19, 25, 0.78)',
      text: '#f5f2eb',
      muted: '#9ca3af',
      accent: '#d9a441',
      accent2: '#f3d286',
      accentInk: '#09090b',
      line: 'rgba(245, 242, 235, 0.12)',
      isLight: false,
    },
    ctaHeroText: 'Reservar cadeira na conversa',
    ctaNavText: 'Concierge ↗',
    conciergeLabel: 'CONCIERGE · AGENDAR',
    chatPromptDefault:
      'Bem-vindo à barbearia. Escolha corte, barbeiro e horário aqui mesmo pela conversa — confirmamos na hora sem telefonema.',
    quickReplies: [
      'Escolher corte + barba',
      'Conhecer os barbeiros',
      'Ver horários disponíveis hoje',
    ],
    editorialChapters: ['Precisão na lâmina', 'Toalha quente & Navalha', 'Presença marcada'],
    curatedPhotos: [
      'https://images.unsplash.com/photo-1503951914875-452162b0f3f1?auto=format&fit=crop&w=1600&q=85',
      'https://images.unsplash.com/photo-1585747860715-2ba37e788b70?auto=format&fit=crop&w=1600&q=85',
      'https://images.unsplash.com/photo-1621605815971-fbc98d665033?auto=format&fit=crop&w=1600&q=85',
      'https://images.unsplash.com/photo-1599351431202-1e0f0137899a?auto=format&fit=crop&w=1600&q=85',
      'https://images.unsplash.com/photo-1593702295094-aea22597af65?auto=format&fit=crop&w=1600&q=85',
    ],
    defaultPros: [
      {
        name: 'Bancada Principal · Master',
        role: 'Corte Assinatura & Navalha',
        specialty: 'Degradê limpo, tesoura e visagismo masculino',
        bio: 'Acabamento milimétrico e diagnóstico rápido para o formato de rosto.',
        availability: 'Seg a Sáb · Agenda aberta',
      },
      {
        name: 'Bancada 02 · Barba & Ritual',
        role: 'Barboterapia & Contornos',
        specialty: 'Toalha quente, vaporizador e alinhamento preciso',
        bio: 'Foco em conforto de pele, desenho de barba e finalização premium.',
        availability: 'Ter a Sáb · Manhã e Tarde',
      },
      {
        name: 'Bancada 03 · Fade Express',
        role: 'Cortes Modernos & Freestyle',
        specialty: 'Low fade, mid fade e texturização natural',
        bio: 'Ritmo ágil com acabamento de estúdio para quem valoriza pontualidade.',
        availability: 'Seg a Sáb · Horário estendido',
      },
    ],
  },

  'atelier-glass-3d': {
    id: 'atelier-glass-3d',
    segment: 'Salão de beleza',
    label: 'Salão Editorial 3D',
    shortLabel: 'Salão Editorial 3D',
    badge: 'Frasco de Vidro 3D · Editorial Lando · Seda',
    modelLabel: 'Frasco Escultural & Pérolas 3D',
    architectureSummary: 'Editorial estilo landonorris.com: capa em papel com frasco de vidro 3D, colagem parallax, lista de rituais com foto flutuante',
    description:
      'Visual editorial de beleza em tela cheia com frasco 3D translúcido, pérolas em órbita, tríptico fotográfico em parallax e agendamento delicado no chat.',
    sceneMode: 'beauty',
    defaultPalette: 'flora',
    compatiblePalettes: ['flora', 'arquitetura', 'hotel', 'pet', 'eventos'],
    tokens: {
      bg: '#f6f1eb',
      bgAlt: '#ede4da',
      surface: '#fffaf5',
      surfaceGlass: 'rgba(255, 250, 245, 0.82)',
      text: '#1a1114',
      muted: '#6c5a5f',
      accent: '#b86e60',
      accent2: '#d9a194',
      accentInk: '#ffffff',
      line: 'rgba(26, 17, 20, 0.12)',
      isLight: true,
    },
    ctaHeroText: 'Agendar ritual na conversa',
    ctaNavText: 'Concierge ↗',
    conciergeLabel: 'ATELIÊ · AGENDAR',
    chatPromptDefault:
      'Olá! Que bom receber você no nosso espaço editorial. Escolha seu ritual, conheça a equipe e confirme seu horário aqui pelo chat.',
    quickReplies: [
      'Agendar corte ou coloração',
      'Conhecer nossas especialistas',
      'Consultar horários disponíveis',
    ],
    editorialChapters: ['Leveza em movimento', 'Cor com assinatura', 'Ritual de brilho'],
    curatedPhotos: [
      'https://images.unsplash.com/photo-1560066984-138dadb4c035?auto=format&fit=crop&w=1600&q=85',
      'https://images.unsplash.com/photo-1522337360788-8b13dee7a37e?auto=format&fit=crop&w=1600&q=85',
      'https://images.unsplash.com/photo-1562322140-8baeececf3df?auto=format&fit=crop&w=1600&q=85',
      'https://images.unsplash.com/photo-1521590832167-7bcbfaa6381f?auto=format&fit=crop&w=1600&q=85',
      'https://images.unsplash.com/photo-1487412720507-e7ab37603c6f?auto=format&fit=crop&w=1600&q=85',
    ],
    defaultPros: [
      {
        name: 'Direção de Visagismo & Corte',
        role: 'Hair Stylist Editorial',
        specialty: 'Cortes em camadas leves, movimento natural e franjas',
        bio: 'Curadoria de caimento pensando na textura real dos seus fios no dia a dia.',
        availability: 'Ter a Sáb · Hora marcada',
      },
      {
        name: 'Ateliê de Colorimetria & Mechas',
        role: 'Especialista em Loiras & Morenas Iluminadas',
        specialty: 'Técnicas suaves sem marcação e proteção da fibra',
        bio: 'Tons personalizados sob medida para iluminar sem ressecar.',
        availability: 'Qua a Sáb · Horários selecionados',
      },
      {
        name: 'Estação Beleza & Glow',
        role: 'Escova, Tratamentos & Sobrancelha',
        specialty: 'Reconstrução profunda, escova modelada e design facial',
        bio: 'Momento de cuidado completo para sair pronta para qualquer ocasião.',
        availability: 'Seg a Sáb · Agenda flexível',
      },
    ],
  },

  'bistro-stage-3d': {
    id: 'bistro-stage-3d',
    segment: 'Restaurante',
    label: 'Restaurante Paladar 3D',
    shortLabel: 'Gastro Stage 3D',
    badge: 'Cloche & Prato 3D · Editorial Lando · Brasa',
    modelLabel: 'Cloche & Prato Assinatura 3D',
    architectureSummary: 'Editorial estilo landonorris.com: hero escuro com cloche 3D que se abre no scroll, manifesto, colagem e carta em lista',
    description:
      'Experiência gastronômica imersiva com imagens gigantes de pratos, elementos e ingredientes em 3D, palco narrativo no scroll e reserva ou pedido via chat.',
    sceneMode: 'gastro',
    defaultPalette: 'trattoria',
    compatiblePalettes: ['trattoria', 'padaria', 'cafe', 'acougue'],
    tokens: {
      bg: '#100b08',
      bgAlt: '#19110d',
      surface: '#1d1410',
      surfaceGlass: 'rgba(26, 17, 13, 0.80)',
      text: '#f8efe6',
      muted: '#bba899',
      accent: '#ea6a38',
      accent2: '#f5b35e',
      accentInk: '#140b07',
      line: 'rgba(248, 239, 230, 0.13)',
      isLight: false,
    },
    ctaHeroText: 'Reservar mesa na conversa',
    ctaNavText: 'Reservar ↗',
    conciergeLabel: 'MESA & MENU · CHAT',
    chatPromptDefault:
      'A casa está aberta! Reserve sua mesa, conheça a equipe de cozinha ou peça o menu do dia direto na conversa.',
    quickReplies: [
      'Reservar mesa pela conversa',
      'Ver pratos em destaque',
      'Consultar horários e delivery',
    ],
    editorialChapters: ['Ingredientes selecionados', 'Fogo lento & ponto exato', 'Mesa compartilhada'],
    curatedPhotos: [
      'https://images.unsplash.com/photo-1504674900247-0877df9cc836?auto=format&fit=crop&w=1600&q=85',
      'https://images.unsplash.com/photo-1544025162-d76694265947?auto=format&fit=crop&w=1600&q=85',
      'https://images.unsplash.com/photo-1517248135467-4c7edcad34c4?auto=format&fit=crop&w=1600&q=85',
      'https://images.unsplash.com/photo-1555396273-367ea4eb4db5?auto=format&fit=crop&w=1600&q=85',
      'https://images.unsplash.com/photo-1550966871-3ed3cdb5ed0c?auto=format&fit=crop&w=1600&q=85',
      'https://images.unsplash.com/photo-1552566626-52f8b828add9?auto=format&fit=crop&w=1600&q=85',
    ],
    defaultPros: [
      {
        name: 'Chef Executiva / Cozinha Autoral',
        role: 'Criação & Pratos Principais',
        specialty: 'Preparos sazonais, molhos reduzidos e empratamento fresco',
        bio: 'Coordena a seleção diária de ingredientes e pratos assinatura da casa.',
        availability: 'Almoço & Jantar',
      },
      {
        name: 'Estação Fogo, Forno & Parrilla',
        role: 'Grelhados, Massas & Artesanais',
        specialty: 'Alta temperatura, cocção controlada e finalização na hora',
        bio: 'Responsável pela textura crocante, aromas de brasa e ponto perfeito.',
        availability: 'Todos os turnos',
      },
      {
        name: 'Concierge de Salão & Eventos',
        role: 'Recepção, Mesas & Grupos',
        specialty: 'Reservas especiais, sugestões do dia e atendimento ágil',
        bio: 'Garante a melhor mesa e combina detalhes de comemorações pelo chat.',
        availability: 'Atendimento direto no chat',
      },
    ],
  },

  'loja-vitrine-3d': {
    id: 'loja-vitrine-3d',
    segment: 'Loja de roupas',
    label: 'Fashion Editorial 3D',
    shortLabel: 'Fashion Drop 3D',
    badge: 'Tecido 3D · Editorial Lando · Sinal',
    modelLabel: 'Peça em Tecido Animado & Hangtag 3D',
    architectureSummary: 'Editorial estilo landonorris.com: capa em papel com tecido 3D ao vento, colagem de campanha e lookbook horizontal',
    description:
      'Direção de arte fashion editorial em alto contraste, tipografia gigante expressiva, transições de campanhas com clip-path, escultura 3D e personal shopper no chat.',
    sceneMode: 'fashion',
    defaultPalette: 'varejo',
    compatiblePalettes: ['varejo', 'otica', 'mercado', 'padaria', 'corporativo'],
    tokens: {
      bg: '#0b0b0d',
      bgAlt: '#131317',
      surface: '#16161b',
      surfaceGlass: 'rgba(18, 18, 22, 0.80)',
      text: '#f4f4ef',
      muted: '#a1a1aa',
      accent: '#d2ff00',
      accent2: '#f4f4ef',
      accentInk: '#0b0b0d',
      line: 'rgba(244, 244, 239, 0.14)',
      isLight: false,
    },
    ctaHeroText: 'Explorar drop na conversa',
    ctaNavText: 'Personal Chat ↗',
    conciergeLabel: 'LOOKBOOK · CONSULTAR',
    chatPromptDefault:
      'Campanha no ar! Consulte numeração, peças disponíveis, provador ou combine entrega pela conversa.',
    quickReplies: [
      'Consultar peças e numeração',
      'Agendar provador VIP / atendimento',
      'Ver condições de entrega e troca',
    ],
    editorialChapters: ['Drop 01 · Essencial Urbano', 'Drop 02 · Alfaiataria & Textura', 'Drop 03 · Edição Noturna'],
    curatedPhotos: [
      'https://images.unsplash.com/photo-1490481651871-ab68de25d43d?auto=format&fit=crop&w=1600&q=85',
      'https://images.unsplash.com/photo-1445205170230-053b83016050?auto=format&fit=crop&w=1600&q=85',
      'https://images.unsplash.com/photo-1558769132-cb1aea458c5e?auto=format&fit=crop&w=1600&q=85',
      'https://images.unsplash.com/photo-1441986300917-64674bd600d8?auto=format&fit=crop&w=1600&q=85',
    ],
    defaultPros: [
      {
        name: 'Curadoria & Styling da Loja',
        role: 'Consultor(a) de Moda Editorial',
        specialty: 'Combinações completas, caimento e paleta pessoal',
        bio: 'Ajuda você a escolher peças versáteis e combinações sob medida via chat.',
        availability: 'Seg a Sáb · Loja & Online',
      },
      {
        name: 'Provador & Atendimento Privado',
        role: 'Consultor(a) de Tamanhos & Reserva',
        specialty: 'Separação prévia de grade, medidas reais e provador reservado',
        bio: 'Deixa as peças selecionadas separadas antes mesmo de você chegar.',
        availability: 'Horário comercial + reserva',
      },
      {
        name: 'Envio Express & Pós-Compra',
        role: 'Envios, Condicional & Trocas',
        specialty: 'Envio local rápido e acompanhamento de pedidos na conversa',
        bio: 'Suporte direto e transparente sem robôs nem demora.',
        availability: 'Atendimento imediato',
      },
    ],
  },

  'clinic-precision-3d': {
    id: 'clinic-precision-3d',
    segment: 'Clínica estética',
    label: 'Clínica Precision 3D',
    shortLabel: 'Precision 3D',
    badge: 'Esfera de Vidro 3D · Editorial Lando · Menta',
    modelLabel: 'Esfera Cristalina & Anéis Biométricos 3D',
    architectureSummary: 'Editorial estilo landonorris.com: capa clara com esfera de vidro 3D, protocolos em palco fixo e triagem no chat',
    description:
      'Experiência sofisticada, minimalista e elegante para clínicas estéticas, com esfera de harmonia 3D translúcida, capítulos de protocolo no scroll e triagem discreta.',
    sceneMode: 'clinic',
    defaultPalette: 'clinica',
    compatiblePalettes: ['clinica', 'farmacia', 'otica', 'corporativo', 'educacao', 'imobiliaria', 'auto', 'construcao', 'viagem', 'assistencia'],
    tokens: {
      bg: '#f4f6f7',
      bgAlt: '#e9eff1',
      surface: '#ffffff',
      surfaceGlass: 'rgba(255, 255, 255, 0.86)',
      text: '#0d171c',
      muted: '#576871',
      accent: '#187c76',
      accent2: '#4cc9be',
      accentInk: '#ffffff',
      line: 'rgba(13, 23, 28, 0.11)',
      isLight: true,
    },
    ctaHeroText: 'Agendar avaliação na conversa',
    ctaNavText: 'Concierge ↗',
    conciergeLabel: 'AVALIAÇÃO · CHAT',
    chatPromptDefault:
      'Olá. Selecione o protocolo de interesse, conheça os especialistas clínicos e reserve seu horário com discrição aqui na conversa.',
    quickReplies: [
      'Agendar avaliação personalizada',
      'Conhecer equipe clínica e formação',
      'Consultar horários ou remarcar',
    ],
    editorialChapters: ['Diagnóstico Individual', 'Tecnologia & Naturalidade', 'Acompanhamento Assistido'],
    curatedPhotos: [
      'https://images.unsplash.com/photo-1570172619644-dfd03ed5d881?auto=format&fit=crop&w=1600&q=85',
      'https://images.unsplash.com/photo-1616394584738-fc6e612e71b9?auto=format&fit=crop&w=1600&q=85',
      'https://images.unsplash.com/photo-1596178060671-7a80dc8059ea?auto=format&fit=crop&w=1600&q=85',
      'https://images.unsplash.com/photo-1552693673-1bf958298935?auto=format&fit=crop&w=1600&q=85',
      'https://images.unsplash.com/photo-1519415510236-718bdfcd89c8?auto=format&fit=crop&w=1600&q=85',
    ],
    defaultPros: [
      {
        name: 'Coordenação Clínica · Harmonização',
        role: 'Especialista em Estética Facial',
        specialty: 'Planos progressivos, bioestimuladores e naturalidade anatômica',
        bio: 'Avaliação individual detalhada respeitando traços e expressão própria.',
        availability: 'Seg a Sex · Consultas agendadas',
      },
      {
        name: 'Protocolos Corporais & Tecnologia',
        role: 'Especialista em Tecnologias Estéticas',
        specialty: 'Laser, bioimpedância, firmeza dérmica e bem-estar',
        bio: 'Combinação segura de equipamentos e acompanhamento de resultados.',
        availability: 'Seg a Sáb · Agenda sob consulta',
      },
      {
        name: 'Concierge Clínico & Pós-Cuidado',
        role: 'Orientação e Reagendamento',
        specialty: 'Suporte pré e pós-procedimento direto na conversa',
        bio: 'Esclarece preparos, retornos e remarcações com praticidade total.',
        availability: 'Atendimento contínuo',
      },
    ],
  },

  'cyber-neon-3d': {
    id: 'cyber-neon-3d',
    segment: 'Estúdio & Performance',
    label: 'Urbano Street Volt 3D',
    shortLabel: 'Street Volt 3D',
    badge: 'Capacete 3D · Editorial Lando · Volt',
    modelLabel: 'Capacete Volt com Viseira Iridescente 3D',
    architectureSummary: 'Homenagem direta a landonorris.com: papel creme, oliva e volt, capacete 3D com viseira iridescente, colagem e rodapé em cartão',
    description:
      'Energia urbana carbono + neon volt (#d2ff00) com visor 3D dinâmico, telemetria cinética no scroll e agendamento relâmpago pela conversa.',
    sceneMode: 'helmet',
    defaultPalette: 'studio',
    compatiblePalettes: ['studio', 'tattoo', 'carbono', 'assistencia'],
    tokens: {
      bg: '#09090b',
      bgAlt: '#111216',
      surface: '#15161b',
      surfaceGlass: 'rgba(18, 19, 25, 0.80)',
      text: '#f5f6f0',
      muted: '#9ea3ae',
      accent: '#d2ff00',
      accent2: '#69e8cc',
      accentInk: '#09090b',
      line: 'rgba(210, 255, 0, 0.18)',
      isLight: false,
    },
    ctaHeroText: 'Chamar e marcar na conversa',
    ctaNavText: 'Concierge ↗',
    conciergeLabel: 'STUDIO · CONVERSAR',
    chatPromptDefault:
      'Estamos online! Escolha o serviço, o especialista e o horário direto no chat — zero ligação.',
    quickReplies: [
      'Agendar um horário',
      'Conhecer a equipe',
      'Ver horários da semana',
    ],
    editorialChapters: ['Precisão & Identidade', 'Estrutura de Alto Nível', 'Atendimento Sob Medida'],
    curatedPhotos: [
      'https://images.unsplash.com/photo-1511512578047-dfb367046420?auto=format&fit=crop&w=1600&q=85',
      'https://images.unsplash.com/photo-1558769132-cb1aea458c5e?auto=format&fit=crop&w=1600&q=85',
      'https://images.unsplash.com/photo-1534438327276-14e5300c3a48?auto=format&fit=crop&w=1600&q=85',
      'https://images.unsplash.com/photo-1571902943202-507ec2618e8f?auto=format&fit=crop&w=1600&q=85',
    ],
    defaultPros: [
      {
        name: 'Especialista Lead',
        role: 'Atendimento Assinatura',
        specialty: 'Diagnóstico, execução de alto nível e acabamento impecável',
        bio: 'Do primeiro contato no chat até a entrega final, com atenção total.',
        availability: 'Seg a Sáb · Hora marcada',
      },
      {
        name: 'Equipe Técnica',
        role: 'Execução & Agilidade',
        specialty: 'Ajustes finos, manutenção e atendimentos express',
        bio: 'Precisão rápida com padrão profissional em cada detalhe.',
        availability: 'Seg a Sáb',
      },
      {
        name: 'Concierge & Agenda',
        role: 'Horários e Pós-atendimento',
        specialty: 'Confirmação, remarcação e retorno direto na conversa',
        bio: 'Organiza sua agenda sem telefonema e acompanha depois do atendimento.',
        availability: 'Atendimento contínuo',
      },
    ],
  },
  'negocio-local-3d': {
    id: 'negocio-local-3d',
    segment: 'Negócio local',
    label: 'Negócio Local 3D',
    shortLabel: 'Local Pin 3D',
    badge: 'Pin 3D · Editorial Lando · Cobalto',
    modelLabel: 'Pin de Localização 3D',
    architectureSummary: 'Editorial estilo landonorris.com para qualquer negócio local: pin 3D com as iniciais da marca sobre mapa topográfico, colagem parallax e serviços em lista',
    description:
      'Template universal para negócios locais (pet shop, advocacia, imobiliária, farmácia, serviços): pin 3D com as iniciais da marca sobre um mapa topográfico, textos sob medida e orçamento ou agendamento pela conversa.',
    sceneMode: 'pin',
    defaultPalette: 'corporativo',
    compatiblePalettes: ['corporativo', 'pet', 'imobiliaria', 'farmacia', 'assistencia', 'construcao', 'educacao', 'viagem', 'auto', 'mercado', 'eventos', 'otica'],
    tokens: {
      bg: '#f3f2ee',
      bgAlt: '#e8e6df',
      surface: '#ffffff',
      surfaceGlass: 'rgba(255, 255, 255, 0.84)',
      text: '#121317',
      muted: '#5a5d66',
      accent: '#5a78ff',
      accent2: '#9fb0ff',
      accentInk: '#ffffff',
      line: 'rgba(18, 19, 23, 0.12)',
      isLight: true,
    },
    ctaHeroText: 'Falar com a equipe na conversa',
    ctaNavText: 'Conversar ↗',
    conciergeLabel: 'ATENDIMENTO · CHAT',
    chatPromptDefault:
      'Olá! Conte o que você precisa: escolha o serviço, veja os horários e fale com a equipe direto por aqui — sem ligação.',
    quickReplies: [
      'Pedir orçamento ou agendar',
      'Conhecer a equipe',
      'Ver horários de atendimento',
    ],
    editorialChapters: ['Atendimento de perto', 'Qualidade comprovada', 'Tudo pela conversa'],
    curatedPhotos: [
      'https://images.unsplash.com/photo-1556742049-0cfed4f6a45d?auto=format&fit=crop&w=1600&q=85',
      'https://images.unsplash.com/photo-1521791136064-7986c2920216?auto=format&fit=crop&w=1600&q=85',
      'https://images.unsplash.com/photo-1551836022-d5d88e9218df?auto=format&fit=crop&w=1600&q=85',
      'https://images.unsplash.com/photo-1556745757-8d76bdb6984b?auto=format&fit=crop&w=1600&q=85',
      'https://images.unsplash.com/photo-1600880292203-757bb62b4baf?auto=format&fit=crop&w=1600&q=85',
      'https://images.unsplash.com/photo-1573497019940-1c28c88b4f3e?auto=format&fit=crop&w=1600&q=85',
    ],
    defaultPros: [
      {
        name: 'Responsável Técnico · Atendimento',
        role: 'Especialista da Casa',
        specialty: 'Entende o que você precisa e indica a melhor solução',
        bio: 'Atendimento próximo, explicação clara e acompanhamento do início ao fim.',
        availability: 'Seg a Sex · Horário comercial',
      },
      {
        name: 'Equipe de Atendimento',
        role: 'Orçamentos & Agenda',
        specialty: 'Orçamentos rápidos, agendamento e confirmação pelo chat',
        bio: 'Responde suas dúvidas e organiza tudo sem você precisar ligar.',
        availability: 'Seg a Sáb · Resposta rápida',
      },
      {
        name: 'Pós-atendimento',
        role: 'Suporte & Retorno',
        specialty: 'Acompanhamento, ajustes e remarcações pela conversa',
        bio: 'Garante que tudo saia como combinado depois do atendimento.',
        availability: 'Atendimento contínuo',
      },
    ],
  },
}

function cloneTemplateBase(
  baseId: SiteTemplateId,
  overrides: Partial<SiteTemplateBase> & { id: SiteTemplateId },
): SiteTemplateBase {
  const base = BASE_TEMPLATES[baseId]!
  return {
    ...base,
    ...overrides,
    id: overrides.id,
    tokens: { ...base.tokens, ...(overrides.tokens || {}) },
    compatiblePalettes: overrides.compatiblePalettes || base.compatiblePalettes,
    quickReplies: overrides.quickReplies || base.quickReplies,
    editorialChapters: overrides.editorialChapters || base.editorialChapters,
    curatedPhotos: overrides.curatedPhotos || base.curatedPhotos,
    defaultPros: overrides.defaultPros || base.defaultPros,
  }
}

Object.assign(BASE_TEMPLATES, {
  'sorvete-orbit-3d': cloneTemplateBase('bistro-stage-3d', {
    id: 'sorvete-orbit-3d', segment: 'Sorveteria & Açaíteria', label: 'Gelato Orbit 3D', shortLabel: 'Gelato Orbit 3D',
    badge: 'Sorvete 3D · Órbita de sabores · Vibrante', modelLabel: 'Taça Gelato & Caldas em Órbita 3D',
    architectureSummary: 'Palco solar com taça 3D, ingredientes flutuantes, cards de sabores e montagem do pedido em camadas',
    description: 'Experiência fresca e colorida para gelaterias e açaíterias, com sabores, adicionais e pedido organizado direto na conversa.',
    sceneMode: 'gelato', defaultPalette: 'flora', compatiblePalettes: ['flora', 'cafe', 'padaria'],
    tokens: { bg: '#160c1b', bgAlt: '#25112b', surface: '#32153a', surfaceGlass: 'rgba(50, 21, 58, .8)', text: '#fff5fa', muted: '#d4aeca', accent: '#ff6aa8', accent2: '#7be7d5', accentInk: '#160c1b', line: 'rgba(255,245,250,.16)', isLight: false },
    ctaHeroText: 'Montar pedido na conversa', ctaNavText: 'Escolher sabores ↗', conciergeLabel: 'SABORES · PEDIR',
    chatPromptDefault: 'Escolha o sabor, tamanho e adicionais. Eu organizo seu pedido e envio tudo pelo WhatsApp.',
    quickReplies: ['Montar meu sorvete', 'Ver sabores e adicionais', 'Consultar delivery de hoje'],
    editorialChapters: ['Texturas que brilham', 'Misture seu momento', 'Entrega gelada'],
    curatedPhotos: ['https://images.unsplash.com/photo-1563805042-7684c019e1cb?auto=format&fit=crop&w=1600&q=85', 'https://images.unsplash.com/photo-1497034825429-c343d7c6a68f?auto=format&fit=crop&w=1600&q=85', 'https://images.unsplash.com/photo-1570197788417-0e82375c9371?auto=format&fit=crop&w=1600&q=85'],
  }),
  'burger-stack-3d': cloneTemplateBase('bistro-stage-3d', {
    id: 'burger-stack-3d', segment: 'Hamburgueria', label: 'Burger Stack 3D', shortLabel: 'Burger Stack 3D',
    badge: 'Burger 3D · Montagem em camadas · Fogo', modelLabel: 'Burger Smash em Camadas 3D', architectureSummary: 'Palco publicitário com hambúrguer desmontado, ingredientes em suspensão e combos rápidos para pedir',
    description: 'Uma experiência de campanha para hamburguerias com montagem em camadas, adicionais e resumo de pedido pronto para WhatsApp.',
    sceneMode: 'burger', defaultPalette: 'acougue', compatiblePalettes: ['acougue', 'trattoria', 'carbono'],
    tokens: { bg: '#170b07', bgAlt: '#2a1008', surface: '#35150b', surfaceGlass: 'rgba(53,21,11,.82)', text: '#fff3df', muted: '#d1a27c', accent: '#ff9d1f', accent2: '#f34b32', accentInk: '#1b0b05', line: 'rgba(255,243,223,.16)', isLight: false },
    ctaHeroText: 'Montar combo agora', ctaNavText: 'Ver cardápio ↗', conciergeLabel: 'COMBO · PEDIR',
    chatPromptDefault: 'Monte seu burger com ponto, adicionais e bebida. O resumo chega completo na conversa.',
    quickReplies: ['Montar meu combo', 'Ver burgers da casa', 'Consultar entrega'],
    editorialChapters: ['Pão selado & crocante', 'Queijo derretido', 'Fogo até a última mordida'],
    curatedPhotos: ['https://images.unsplash.com/photo-1568901346375-23c9450c58cd?auto=format&fit=crop&w=1600&q=85', 'https://images.unsplash.com/photo-1550547660-d9450f859349?auto=format&fit=crop&w=1600&q=85', 'https://images.unsplash.com/photo-1571091718767-18b5b1457add?auto=format&fit=crop&w=1600&q=85'],
  }),
  'cafe-ritual-3d': cloneTemplateBase('bistro-stage-3d', {
    id: 'cafe-ritual-3d', segment: 'Cafeteria & Doceria', label: 'Café Ritual 3D', shortLabel: 'Café Ritual 3D',
    badge: 'Xícara 3D · Grãos & vapor · Aconchego', modelLabel: 'Xícara de Cerâmica & Vapor 3D', architectureSummary: 'Ambiente quente com xícara 3D, grãos em partículas e cardápio de café, doces e brunch',
    description: 'Uma experiência aconchegante para cafeterias e docerias, com cardápio de rituais, encomendas e retirada pelo WhatsApp.',
    sceneMode: 'coffee', defaultPalette: 'cafe', compatiblePalettes: ['cafe', 'padaria', 'flora'],
    tokens: { bg: '#120d0a', bgAlt: '#211611', surface: '#2d1d15', surfaceGlass: 'rgba(45,29,21,.82)', text: '#fff3e5', muted: '#c6aa90', accent: '#d79558', accent2: '#f4d6a6', accentInk: '#1b0f08', line: 'rgba(255,243,229,.15)', isLight: false },
    ctaHeroText: 'Escolher meu ritual', ctaNavText: 'Ver cardápio ↗', conciergeLabel: 'CAFÉ · PEDIR',
    chatPromptDefault: 'Escolha seu café, doce ou encomenda. Confirmamos retirada e entrega direto pela conversa.',
    quickReplies: ['Ver cafés e doces', 'Encomendar para hoje', 'Consultar horário da casa'],
    editorialChapters: ['Moído na hora', 'Do forno para a mesa', 'Um intervalo só seu'],
    curatedPhotos: ['https://images.unsplash.com/photo-1495474472287-4d71bcdd2085?auto=format&fit=crop&w=1600&q=85', 'https://images.unsplash.com/photo-1514432324607-a09d9b4aefdd?auto=format&fit=crop&w=1600&q=85', 'https://images.unsplash.com/photo-1551024506-0bccd828d307?auto=format&fit=crop&w=1600&q=85'],
  }),
  'pizza-forge-3d': cloneTemplateBase('bistro-stage-3d', {
    id: 'pizza-forge-3d', segment: 'Pizzaria', label: 'Pizza Forge 3D', shortLabel: 'Pizza Forge 3D',
    badge: 'Pizza 3D · Forno vivo · Massa artesanal', modelLabel: 'Pizza Napolitana & Forno 3D', architectureSummary: 'Narrativa de forno com pizza 3D, ingredientes animados, sabores da casa e montagem do pedido',
    description: 'Uma vitrine de campanha para pizzarias com sabores, bordas, adicionais e carrinho enviado com clareza pelo WhatsApp.',
    sceneMode: 'pizza', defaultPalette: 'trattoria', compatiblePalettes: ['trattoria', 'acougue', 'padaria'],
    tokens: { bg: '#1b0a08', bgAlt: '#35110b', surface: '#42180e', surfaceGlass: 'rgba(66,24,14,.82)', text: '#fff4e9', muted: '#d1ab92', accent: '#ef5c2e', accent2: '#f8bf69', accentInk: '#230b06', line: 'rgba(255,244,233,.15)', isLight: false },
    ctaHeroText: 'Montar minha pizza', ctaNavText: 'Ver sabores ↗', conciergeLabel: 'FORNO · PEDIR',
    chatPromptDefault: 'Escolha sabor, tamanho, borda e adicionais. Eu envio seu pedido organizado pelo WhatsApp.',
    quickReplies: ['Montar uma pizza', 'Ver sabores da casa', 'Consultar delivery'],
    editorialChapters: ['Massa de longa fermentação', 'Forno em alta', 'Mesa compartilhada'],
    curatedPhotos: ['https://images.unsplash.com/photo-1574071318508-1cdbab80d002?auto=format&fit=crop&w=1600&q=85', 'https://images.unsplash.com/photo-1579751626657-72bc17010498?auto=format&fit=crop&w=1600&q=85', 'https://images.unsplash.com/photo-1565299624946-b28f40a0ae38?auto=format&fit=crop&w=1600&q=85'],
  }),
  'nail-chrome-3d': cloneTemplateBase('atelier-glass-3d', {
    id: 'nail-chrome-3d', segment: 'Nail designer & Spa', label: 'Nail Chrome 3D', shortLabel: 'Nail Chrome 3D',
    badge: 'Chrome 3D · Esmaltação · Reflexo', modelLabel: 'Frasco de esmalte e pincel 3D', architectureSummary: 'Catálogo de nail art com gota cromada, paletas, serviços rápidos e agenda pelo chat',
    description: 'Um estúdio visual para nail designers e spas com catálogo de estilos, duração, valores e confirmação pelo WhatsApp.',
    sceneMode: 'nail', defaultPalette: 'flora', compatiblePalettes: ['flora', 'clinica', 'hotel'],
    tokens: { bg: '#180f19', bgAlt: '#2b172c', surface: '#3a203b', surfaceGlass: 'rgba(58,32,59,.82)', text: '#fff4fb', muted: '#d2b4cd', accent: '#e9a8ff', accent2: '#7ce6da', accentInk: '#1a0f1c', line: 'rgba(255,244,251,.16)', isLight: false },
    ctaHeroText: 'Escolher meu estilo', ctaNavText: 'Ver nail art ↗', conciergeLabel: 'NAIL ART · AGENDAR',
    chatPromptDefault: 'Escolha o estilo, formato e horário. Confirmamos sua sessão e enviamos referências na conversa.',
    quickReplies: ['Ver estilos e valores', 'Agendar meu horário', 'Conhecer profissionais'],
    editorialChapters: ['Brilho sob medida', 'Detalhe que segura', 'Ritual de cuidado'],
    curatedPhotos: ['https://images.unsplash.com/photo-1604654894610-df63bc536371?auto=format&fit=crop&w=1600&q=85', 'https://images.unsplash.com/photo-1610992015732-2449b76344bc?auto=format&fit=crop&w=1600&q=85', 'https://images.unsplash.com/photo-1632345031435-8727f6897d53?auto=format&fit=crop&w=1600&q=85'],
  }),
  'tattoo-ink-3d': cloneTemplateBase('cyber-neon-3d', {
    id: 'tattoo-ink-3d', segment: 'Estúdio de tatuagem', label: 'Ink Ritual 3D', shortLabel: 'Ink Ritual 3D',
    badge: 'Máquina rotativa 3D · Tinta · Contraste', modelLabel: 'Máquina de Tatuagem & Tinta 3D', architectureSummary: 'Estúdio brutalista com máquina 3D, portfólio em alto contraste, estilos e briefing pelo WhatsApp',
    description: 'Uma experiência de estúdio para tatuadores com portfólio, estilos, orçamento e briefing inicial sem telefone.',
    sceneMode: 'tattoo', defaultPalette: 'tattoo', compatiblePalettes: ['tattoo', 'carbono', 'studio'],
    tokens: { bg: '#08090d', bgAlt: '#111522', surface: '#171c2a', surfaceGlass: 'rgba(23,28,42,.82)', text: '#f1f5ff', muted: '#9aa9c4', accent: '#8c7bff', accent2: '#ff5ca8', accentInk: '#0a0a12', line: 'rgba(140,123,255,.22)', isLight: false },
    ctaHeroText: 'Enviar meu briefing', ctaNavText: 'Ver portfólio ↗', conciergeLabel: 'INK · BRIEFING',
    chatPromptDefault: 'Conte sua ideia, referência e região do corpo. O estúdio responde com disponibilidade e orçamento na conversa.',
    quickReplies: ['Enviar ideia de tatuagem', 'Ver estilos e artistas', 'Consultar agenda'],
    editorialChapters: ['Traço com intenção', 'Tinta, pele & tempo', 'Uma peça só sua'],
    curatedPhotos: ['https://images.unsplash.com/photo-1542727365-19732a80dcfd?auto=format&fit=crop&w=1600&q=85', 'https://images.unsplash.com/photo-1568515387631-8b650bbcdb90?auto=format&fit=crop&w=1600&q=85', 'https://images.unsplash.com/photo-1598371839696-5c5bb00bdc47?auto=format&fit=crop&w=1600&q=85'],
  }),
  'pet-club-3d': cloneTemplateBase('negocio-local-3d', {
    id: 'pet-club-3d', segment: 'Pet shop & Veterinária', label: 'Pet Club 3D', shortLabel: 'Pet Club 3D',
    badge: 'Pet 3D · Banho & Tosa · Cuidado', modelLabel: 'Medalha Pet & Coleira 3D', architectureSummary: 'Clube de cuidado com medalha 3D, serviços de banho e tosa, produtos e agenda por conversa',
    description: 'Uma experiência acolhedora para pet shops e veterinários com serviços, produtos, profissionais e agendamento no WhatsApp.',
    sceneMode: 'pet', defaultPalette: 'pet', compatiblePalettes: ['pet', 'flora', 'clinica'],
    tokens: { bg: '#f7f0e4', bgAlt: '#eee1cf', surface: '#fffaf2', surfaceGlass: 'rgba(255,250,242,.86)', text: '#211611', muted: '#735d50', accent: '#e7774f', accent2: '#7bb6a4', accentInk: '#fffaf2', line: 'rgba(33,22,17,.14)', isLight: true },
    ctaHeroText: 'Agendar cuidado', ctaNavText: 'Ver serviços ↗', conciergeLabel: 'PET CLUB · AGENDAR',
    chatPromptDefault: 'Escolha banho e tosa, consulta ou produto. A equipe confirma tudo com o nome do seu pet na conversa.',
    quickReplies: ['Agendar banho e tosa', 'Consultar veterinário', 'Ver produtos e rações'],
    editorialChapters: ['Cuidado que acalma', 'Equipe que conhece', 'Volta para casa feliz'],
    curatedPhotos: ['https://images.unsplash.com/photo-1583337130417-3346a1be7dee?auto=format&fit=crop&w=1600&q=85', 'https://images.unsplash.com/photo-1548199973-03cce0bbc87b?auto=format&fit=crop&w=1600&q=85', 'https://images.unsplash.com/photo-1558788353-f76d92427f16?auto=format&fit=crop&w=1600&q=85'],
  }),
  'gym-pulse-3d': cloneTemplateBase('cyber-neon-3d', {
    id: 'gym-pulse-3d', segment: 'Academia & Performance', label: 'Pulse Training 3D', shortLabel: 'Pulse Training 3D',
    badge: 'Energia 3D · Treino · Performance', modelLabel: 'Kettlebell & Pulso de Energia 3D', architectureSummary: 'Arena tecnológica com objeto 3D, planos, modalidades, professores e captação de interesse',
    description: 'Uma experiência de performance para academias e personal trainers com planos, aulas e formulário de interesse.',
    sceneMode: 'gym', defaultPalette: 'studio', compatiblePalettes: ['studio', 'carbono', 'tattoo'],
    tokens: { bg: '#070b10', bgAlt: '#0c1820', surface: '#102531', surfaceGlass: 'rgba(16,37,49,.82)', text: '#ecfbff', muted: '#98b8c2', accent: '#35f0c0', accent2: '#55a8ff', accentInk: '#06110f', line: 'rgba(53,240,192,.2)', isLight: false },
    ctaHeroText: 'Começar meu plano', ctaNavText: 'Conhecer treinos ↗', conciergeLabel: 'PULSE · TREINAR',
    chatPromptDefault: 'Escolha seu objetivo, modalidade e plano. A equipe retorna com uma sugestão personalizada na conversa.',
    quickReplies: ['Ver planos e modalidades', 'Falar com um professor', 'Agendar aula experimental'],
    editorialChapters: ['Ative seu pulso', 'Treino que acompanha', 'Constância visível'],
    curatedPhotos: ['https://images.unsplash.com/photo-1534438327276-14e5300c3a48?auto=format&fit=crop&w=1600&q=85', 'https://images.unsplash.com/photo-1581009146145-b5ef050c2e1e?auto=format&fit=crop&w=1600&q=85', 'https://images.unsplash.com/photo-1517836357463-d25dfeac3438?auto=format&fit=crop&w=1600&q=85'],
  }),
  'tech-future-3d': cloneTemplateBase('cyber-neon-3d', {
    id: 'tech-future-3d', segment: 'Loja de eletrônicos', label: 'Future Lab 3D', shortLabel: 'Future Lab 3D',
    badge: 'Hardware 3D · Reflexo · Futuro', modelLabel: 'Headphone de estúdio 3D', architectureSummary: 'Showroom futurista com produto 3D, materiais metálicos, comparativo e consulta de disponibilidade',
    description: 'Um showroom tecnológico para lojas de eletrônicos com catálogo, especificações, consulta e compra assistida.',
    sceneMode: 'tech', defaultPalette: 'corporativo', compatiblePalettes: ['corporativo', 'assistencia', 'otica'],
    tokens: { bg: '#080b12', bgAlt: '#111827', surface: '#172235', surfaceGlass: 'rgba(23,34,53,.82)', text: '#eff6ff', muted: '#9cb0c9', accent: '#62a9ff', accent2: '#b58cff', accentInk: '#07101f', line: 'rgba(98,169,255,.2)', isLight: false },
    ctaHeroText: 'Consultar produto', ctaNavText: 'Explorar catálogo ↗', conciergeLabel: 'FUTURE LAB · CONSULTAR',
    chatPromptDefault: 'Envie o produto ou categoria que você procura. Eu respondo com estoque, configuração e formas de compra.',
    quickReplies: ['Ver novidades', 'Comparar produtos', 'Consultar disponibilidade'],
    editorialChapters: ['Tecnologia tangível', 'Detalhe que importa', 'Escolha assistida'],
    curatedPhotos: ['https://images.unsplash.com/photo-1496181133206-80ce9b88a853?auto=format&fit=crop&w=1600&q=85', 'https://images.unsplash.com/photo-1517336714731-489689fd1ca8?auto=format&fit=crop&w=1600&q=85', 'https://images.unsplash.com/photo-1593642702821-c8da6771f0c6?auto=format&fit=crop&w=1600&q=85'],
  }),
  'jewelry-vault-3d': cloneTemplateBase('loja-vitrine-3d', {
    id: 'jewelry-vault-3d', segment: 'Joalheria & Ótica', label: 'Vault Jewelry 3D', shortLabel: 'Vault Jewelry 3D',
    badge: 'Joia 3D · Lapidação · Luxo', modelLabel: 'Anel de Ouro & Pedra Lapidada 3D', architectureSummary: 'Editorial de luxo com joia 3D, luz de vitrine, coleções e atendimento privado',
    description: 'Uma vitrine de alta joalheria e ótica com coleções, materiais, medidas e consultoria privada pelo WhatsApp.',
    sceneMode: 'jewelry', defaultPalette: 'hotel', compatiblePalettes: ['hotel', 'varejo', 'otica'],
    tokens: { bg: '#0e0b0a', bgAlt: '#1a1310', surface: '#241a14', surfaceGlass: 'rgba(36,26,20,.82)', text: '#fff8eb', muted: '#cbb79c', accent: '#e4b968', accent2: '#f6e2a9', accentInk: '#1b120b', line: 'rgba(255,248,235,.16)', isLight: false },
    ctaHeroText: 'Falar com um consultor', ctaNavText: 'Ver coleções ↗', conciergeLabel: 'VAULT · PRIVADO',
    chatPromptDefault: 'Escolha uma coleção, medida ou ocasião. Um consultor retorna com peças e disponibilidade na conversa.',
    quickReplies: ['Ver coleções', 'Agendar atendimento privado', 'Consultar medidas e materiais'],
    editorialChapters: ['Luz em cada faceta', 'Matéria com história', 'Uma escolha para guardar'],
    curatedPhotos: ['https://images.unsplash.com/photo-1515562141207-7a88fb7ce338?auto=format&fit=crop&w=1600&q=85', 'https://images.unsplash.com/photo-1605100804763-247f67b3557e?auto=format&fit=crop&w=1600&q=85', 'https://images.unsplash.com/photo-1599643478518-a784e5dc4c8f?auto=format&fit=crop&w=1600&q=85'],
  }),
  'realty-portal-3d': cloneTemplateBase('negocio-local-3d', {
    id: 'realty-portal-3d', segment: 'Imobiliária', label: 'Portal Imobiliário 3D', shortLabel: 'Realty Portal 3D',
    badge: 'Portal 3D · Plantas · Visita', modelLabel: 'Maquete Arquitetônica & Pin 3D', architectureSummary: 'Portal editorial com maquete 3D, imóveis em destaque, filtros e visita guiada via conversa',
    description: 'Uma experiência imobiliária com empreendimentos, plantas, localização, faixa de preço e agendamento de visita.',
    sceneMode: 'realty', defaultPalette: 'imobiliaria', compatiblePalettes: ['imobiliaria', 'arquitetura', 'hotel'],
    tokens: { bg: '#f0eee8', bgAlt: '#e2dfd6', surface: '#fffdf8', surfaceGlass: 'rgba(255,253,248,.86)', text: '#16191d', muted: '#606974', accent: '#c58b54', accent2: '#8ea8b7', accentInk: '#fffdf8', line: 'rgba(22,25,29,.13)', isLight: true },
    ctaHeroText: 'Encontrar meu imóvel', ctaNavText: 'Ver empreendimentos ↗', conciergeLabel: 'PORTAL · VISITAR',
    chatPromptDefault: 'Conte região, tipo e faixa de investimento. Eu separo imóveis compatíveis e marco uma visita pelo WhatsApp.',
    quickReplies: ['Ver imóveis em destaque', 'Agendar uma visita', 'Falar com um consultor'],
    editorialChapters: ['Espaço para viver', 'Localização que conecta', 'Visita sem fricção'],
    curatedPhotos: ['https://images.unsplash.com/photo-1600607687920-4e2a09cf159d?auto=format&fit=crop&w=1600&q=85', 'https://images.unsplash.com/photo-1600566753086-00f18fb6b3ea?auto=format&fit=crop&w=1600&q=85', 'https://images.unsplash.com/photo-1600607687939-ce8a6c25118c?auto=format&fit=crop&w=1600&q=85'],
  }),
  'photo-frame-3d': cloneTemplateBase('loja-vitrine-3d', {
    id: 'photo-frame-3d', segment: 'Fotografia & Eventos', label: 'Frame Studio 3D', shortLabel: 'Frame Studio 3D',
    badge: 'Lente 3D · Luz · Narrativa', modelLabel: 'Câmera Analógica & Frame 3D', architectureSummary: 'Portfólio cinematográfico com câmera 3D, editoriais, pacotes e briefing de evento',
    description: 'Um portfólio imersivo para fotógrafos e produtoras com trabalhos, pacotes, disponibilidade e briefing pelo WhatsApp.',
    sceneMode: 'photo', defaultPalette: 'eventos', compatiblePalettes: ['eventos', 'hotel', 'corporativo'],
    tokens: { bg: '#101014', bgAlt: '#1b1a21', surface: '#25232d', surfaceGlass: 'rgba(37,35,45,.82)', text: '#f7f3ee', muted: '#bcb2b0', accent: '#ffb26b', accent2: '#e29cff', accentInk: '#19100a', line: 'rgba(247,243,238,.15)', isLight: false },
    ctaHeroText: 'Pedir proposta', ctaNavText: 'Ver portfólio ↗', conciergeLabel: 'FRAME · BRIEFING',
    chatPromptDefault: 'Conte data, local e tipo de evento. Eu envio portfólio e uma proposta inicial direto na conversa.',
    quickReplies: ['Ver ensaios e eventos', 'Pedir orçamento', 'Consultar disponibilidade'],
    editorialChapters: ['Luz que permanece', 'Direção no detalhe', 'Memória em movimento'],
    curatedPhotos: ['https://images.unsplash.com/photo-1516035069371-29a1b244cc32?auto=format&fit=crop&w=1600&q=85', 'https://images.unsplash.com/photo-1511285560929-80b456fea0bc?auto=format&fit=crop&w=1600&q=85', 'https://images.unsplash.com/photo-1492691527719-9d1e07e534b4?auto=format&fit=crop&w=1600&q=85'],
  }),
  'agency-grid-3d': cloneTemplateBase('cyber-neon-3d', {
    id: 'agency-grid-3d', segment: 'Agência & Tecnologia', label: 'Agency Grid 3D', shortLabel: 'Agency Grid 3D',
    badge: 'Grid 3D · Cases · Estratégia', modelLabel: 'Grid Modular & Marca 3D', architectureSummary: 'Portfólio modular com grid 3D, cases, serviços e diagnóstico comercial pelo WhatsApp',
    description: 'Uma presença digital de alto impacto para agências e empresas de tecnologia com cases, serviços e contato consultivo.',
    sceneMode: 'agency', defaultPalette: 'corporativo', compatiblePalettes: ['corporativo', 'studio', 'assistencia'],
    tokens: { bg: '#07080a', bgAlt: '#10131a', surface: '#151a24', surfaceGlass: 'rgba(21,26,36,.82)', text: '#f1f4f8', muted: '#9aa7b8', accent: '#ff5f68', accent2: '#7cf0c8', accentInk: '#19090b', line: 'rgba(255,95,104,.2)', isLight: false },
    ctaHeroText: 'Iniciar diagnóstico', ctaNavText: 'Explorar cases ↗', conciergeLabel: 'GRID · CONVERSAR',
    chatPromptDefault: 'Conte seu desafio e objetivo. A equipe responde com o próximo passo e uma conversa objetiva pelo WhatsApp.',
    quickReplies: ['Ver cases e resultados', 'Conhecer serviços', 'Falar com estrategista'],
    editorialChapters: ['Pensamento que move', 'Design que converte', 'Tecnologia com propósito'],
    curatedPhotos: ['https://images.unsplash.com/photo-1558655146-d09347e92766?auto=format&fit=crop&w=1600&q=85', 'https://images.unsplash.com/photo-1559028012-481c04fa702d?auto=format&fit=crop&w=1600&q=85', 'https://images.unsplash.com/photo-1553484771-371a605b060b?auto=format&fit=crop&w=1600&q=85'],
  }),
})

const GF = (q: string) => `https://fonts.googleapis.com/css2?family=${q}&display=swap`
const FONT = {
  mona: GF('Mona+Sans:wdth,wght@75..125,200..900'),
  archivo: GF('Archivo:wdth,wght@62..125,100..900'),
  manrope: GF('Manrope:wght@200..800'),
  instrument: GF('Instrument+Serif:ital@0;1'),
  playfair: GF('Playfair+Display:ital,wght@0,400..900;1,400..900'),
  bodoni: GF('Bodoni+Moda:ital,opsz,wght@0,6..96,400..900;1,6..96,400..900'),
  fraunces: GF('Fraunces:ital,opsz,wght@0,9..144,100..900;1,9..144,100..900'),
  script: GF('Mrs+Saint+Delafield'),
}
const SCRIPT = '"Mrs Saint Delafield", "Brush Script MT", cursive'

const TEMPLATE_STYLE: Partial<Record<SiteTemplateId, TemplateStyleExtras>> = {
  'barber-noir-3d': {
    lando: {
      heroTheme: 'dark',
      paper: '#efe9df', paper2: '#e6ded1', ink: '#121110', inkSoft: '#5f5a52',
      dark: '#0e0e10', dark2: '#18181b', onDark: '#f2ece1', onDarkSoft: '#a39d92',
      accent: '#d9a441', accentInk: '#0e0e10', accentDeep: '#8a6420',
    },
    type: {
      sans: '"Archivo", "Arial Narrow", sans-serif', serif: '"Playfair Display", Georgia, serif', script: SCRIPT,
      sansWidth: 72, sansWeight: 800, serifItalic: true,
      imports: [FONT.archivo, FONT.playfair, FONT.script],
    },
    splitLabels: [['Na', 'cadeira'], ['Na', 'conversa']],
    servicesLayout: 'track',
    marqueeWords: ['Navalha', 'Degradê', 'Toalha quente', 'Barba', 'Visagismo'],
  },
  'atelier-glass-3d': {
    lando: {
      heroTheme: 'paper',
      paper: '#f6efe8', paper2: '#efe4da', ink: '#22161a', inkSoft: '#6c5a5f',
      dark: '#2a1a20', dark2: '#36232a', onDark: '#f6efe8', onDarkSoft: '#c9b5b8',
      accent: '#f1b8a5', accentInk: '#22161a', accentDeep: '#a2574a',
    },
    type: {
      sans: '"Mona Sans", "Archivo", sans-serif', serif: '"Bodoni Moda", "Didot", Georgia, serif', script: SCRIPT,
      sansWidth: 100, sansWeight: 700, serifItalic: true,
      imports: [FONT.mona, FONT.bodoni, FONT.script],
    },
    splitLabels: [['No', 'ateliê'], ['Na', 'conversa']],
    servicesLayout: 'list',
    marqueeWords: ['Mechas', 'Corte', 'Seda', 'Brilho', 'Ritual'],
  },
  'bistro-stage-3d': {
    lando: {
      heroTheme: 'dark',
      paper: '#f3ebe0', paper2: '#eadfd0', ink: '#1a120d', inkSoft: '#6b5a4d',
      dark: '#1a120d', dark2: '#251a13', onDark: '#f6ede2', onDarkSoft: '#bba899',
      accent: '#ff6b2c', accentInk: '#1a120d', accentDeep: '#b8431a',
    },
    type: {
      sans: '"Archivo", "Arial Narrow", sans-serif', serif: '"Fraunces", Georgia, serif', script: SCRIPT,
      sansWidth: 85, sansWeight: 800, serifItalic: true,
      imports: [FONT.archivo, FONT.fraunces, FONT.script],
    },
    splitLabels: [['À', 'mesa'], ['Na', 'conversa']],
    servicesLayout: 'list',
    marqueeWords: ['Brasa', 'Forno', 'Massa fresca', 'Safra', 'Mesa cheia'],
  },
  'loja-vitrine-3d': {
    lando: {
      heroTheme: 'paper',
      paper: '#ecebe7', paper2: '#e1dfd9', ink: '#0b0b0c', inkSoft: '#5c5c60',
      dark: '#0b0b0c', dark2: '#161618', onDark: '#f4f4ef', onDarkSoft: '#a1a1a6',
      accent: '#ff3b1f', accentInk: '#0b0b0c', accentDeep: '#c4230e',
    },
    type: {
      sans: '"Mona Sans", "Archivo", sans-serif', serif: '"Bodoni Moda", "Didot", Georgia, serif', script: SCRIPT,
      sansWidth: 125, sansWeight: 900, serifItalic: false,
      imports: [FONT.mona, FONT.bodoni, FONT.script],
    },
    splitLabels: [['Na', 'arara'], ['No', 'provador']],
    servicesLayout: 'track',
    marqueeWords: ['Drop', 'Alfaiataria', 'Edição limitada', 'Lookbook', 'Provador'],
  },
  'clinic-precision-3d': {
    lando: {
      heroTheme: 'paper',
      paper: '#f1f4f3', paper2: '#e6ecea', ink: '#0d1a1c', inkSoft: '#56686b',
      dark: '#0f2326', dark2: '#163035', onDark: '#eef5f4', onDarkSoft: '#a3b9b8',
      accent: '#7fe3d4', accentInk: '#0d1a1c', accentDeep: '#157a70',
    },
    type: {
      sans: '"Manrope", "Helvetica Neue", sans-serif', serif: '"Instrument Serif", Georgia, serif', script: SCRIPT,
      sansWidth: 100, sansWeight: 700, serifItalic: false,
      imports: [FONT.manrope, FONT.instrument, FONT.script],
    },
    splitLabels: [['Na', 'clínica'], ['Na', 'conversa']],
    servicesLayout: 'list',
    marqueeWords: ['Diagnóstico', 'Harmonia', 'Pele', 'Bioestímulo', 'Cuidado'],
  },
  'cyber-neon-3d': {
    lando: {
      heroTheme: 'paper',
      paper: '#f4f4ed', paper2: '#e9e9df', ink: '#111112', inkSoft: '#5b5d55',
      dark: '#282c20', dark2: '#1f2219', onDark: '#f4f4ed', onDarkSoft: '#b4b8a6',
      accent: '#d2ff00', accentInk: '#111112', accentDeep: '#5f7300',
    },
    type: {
      sans: '"Mona Sans", "Archivo", sans-serif', serif: '"Instrument Serif", Georgia, serif', script: SCRIPT,
      sansWidth: 112, sansWeight: 800, serifItalic: false,
      imports: [FONT.mona, FONT.instrument, FONT.script],
    },
    splitLabels: [['No', 'espaço'], ['Na', 'conversa']],
    servicesLayout: 'list',
    marqueeWords: ['Performance', 'Precisão', 'Energia', 'Estrutura', 'Volt'],
  },
  'negocio-local-3d': {
    lando: {
      heroTheme: 'paper',
      paper: '#f3f2ee', paper2: '#e8e6df', ink: '#121317', inkSoft: '#5a5d66',
      dark: '#121624', dark2: '#1b2133', onDark: '#f3f4f6', onDarkSoft: '#a4abbd',
      accent: '#5a78ff', accentInk: '#ffffff', accentDeep: '#2f46d6',
    },
    type: {
      sans: '"Mona Sans", "Archivo", sans-serif', serif: '"Instrument Serif", Georgia, serif', script: SCRIPT,
      sansWidth: 106, sansWeight: 800, serifItalic: false,
      imports: [FONT.mona, FONT.instrument, FONT.script],
    },
    splitLabels: [['Nosso', 'espaço'], ['Na', 'conversa']],
    servicesLayout: 'list',
    marqueeWords: ['Atendimento', 'Confiança', 'Qualidade', 'Agenda', 'Perto de você'],
  },
}

function cloneTemplateStyle(
  baseId: SiteTemplateId,
  overrides: {
    lando?: Partial<TemplateLandoTokens>
    type?: Partial<TemplateTypography>
    splitLabels?: TemplateStyleExtras['splitLabels']
    servicesLayout?: TemplateStyleExtras['servicesLayout']
    marqueeWords?: string[]
  },
): TemplateStyleExtras {
  const base = TEMPLATE_STYLE[baseId]!
  return {
    ...base,
    ...overrides,
    lando: { ...base.lando, ...(overrides.lando || {}) },
    type: { ...base.type, ...(overrides.type || {}) },
    splitLabels: overrides.splitLabels || base.splitLabels,
    servicesLayout: overrides.servicesLayout || base.servicesLayout,
    marqueeWords: overrides.marqueeWords || base.marqueeWords,
  }
}

Object.assign(TEMPLATE_STYLE, {
  'sorvete-orbit-3d': cloneTemplateStyle('bistro-stage-3d', {
    lando: { heroTheme: 'dark', paper: '#f8e6ef', paper2: '#f0d1e0', ink: '#250f1b', inkSoft: '#7e536a', dark: '#220d18', dark2: '#3a1329', onDark: '#fff4fa', onDarkSoft: '#d6aeca', accent: '#ff6aa8', accentInk: '#240c17', accentDeep: '#b83b72' },
    type: { sans: '"Mona Sans", sans-serif', serif: '"Fraunces", Georgia, serif', sansWidth: 105, sansWeight: 800, serifItalic: true, imports: [FONT.mona, FONT.fraunces, FONT.script] },
    splitLabels: [['No', 'freezer'], ['No', 'copo']], servicesLayout: 'track', marqueeWords: ['Gelato', 'Açaí', 'Caldas', 'Granola', 'Fresco'],
  }),
  'burger-stack-3d': cloneTemplateStyle('bistro-stage-3d', {
    lando: { heroTheme: 'dark', paper: '#f8ead6', paper2: '#edd6b8', ink: '#27150e', inkSoft: '#815f4d', dark: '#1d0d08', dark2: '#3b160c', onDark: '#fff3df', onDarkSoft: '#d1ab92', accent: '#ff9d1f', accentInk: '#1b0b05', accentDeep: '#b4530e' },
    type: { sans: '"Archivo", sans-serif', serif: '"Fraunces", Georgia, serif', sansWidth: 90, sansWeight: 900, serifItalic: true, imports: [FONT.archivo, FONT.fraunces, FONT.script] },
    splitLabels: [['No', 'fogo'], ['No', 'combo']], servicesLayout: 'track', marqueeWords: ['Smash', 'Queijo', 'Bacon', 'Molho', 'Combo'],
  }),
  'cafe-ritual-3d': cloneTemplateStyle('bistro-stage-3d', {
    lando: { heroTheme: 'dark', paper: '#efe0ce', paper2: '#e4c9ad', ink: '#21140c', inkSoft: '#765c48', dark: '#20130c', dark2: '#382318', onDark: '#fff3e5', onDarkSoft: '#c6aa90', accent: '#d79558', accentInk: '#1b0f08', accentDeep: '#996136' },
    type: { sans: '"Manrope", sans-serif', serif: '"Playfair Display", Georgia, serif', sansWidth: 100, sansWeight: 700, serifItalic: true, imports: [FONT.manrope, FONT.playfair, FONT.script] },
    splitLabels: [['No', 'balcão'], ['Na', 'mesa']], servicesLayout: 'list', marqueeWords: ['Espresso', 'Brunch', 'Bolo', 'Grãos', 'Pausa'],
  }),
  'pizza-forge-3d': cloneTemplateStyle('bistro-stage-3d', {
    lando: { heroTheme: 'dark', paper: '#f2d8bf', paper2: '#e8c3a0', ink: '#2a100b', inkSoft: '#835f4f', dark: '#260d08', dark2: '#43180e', onDark: '#fff4e9', onDarkSoft: '#d1ab92', accent: '#ef5c2e', accentInk: '#230b06', accentDeep: '#a8311b' },
    type: { sans: '"Archivo", sans-serif', serif: '"Fraunces", Georgia, serif', sansWidth: 88, sansWeight: 800, serifItalic: true, imports: [FONT.archivo, FONT.fraunces, FONT.script] },
    splitLabels: [['No', 'forno'], ['Na', 'mesa']], servicesLayout: 'track', marqueeWords: ['Napoli', 'Massa', 'Burrata', 'Forno', 'Família'],
  }),
  'nail-chrome-3d': cloneTemplateStyle('atelier-glass-3d', {
    lando: { heroTheme: 'dark', paper: '#f5e9f5', paper2: '#ead6e9', ink: '#241428', inkSoft: '#7c5b79', dark: '#1d1022', dark2: '#37203b', onDark: '#fff4fb', onDarkSoft: '#d2b4cd', accent: '#e9a8ff', accentInk: '#1a0f1c', accentDeep: '#9c58b3' },
    type: { sans: '"Mona Sans", sans-serif', serif: '"Bodoni Moda", Georgia, serif', sansWidth: 112, sansWeight: 700, serifItalic: true, imports: [FONT.mona, FONT.bodoni, FONT.script] },
    splitLabels: [['No', 'studio'], ['No', 'chrome']], servicesLayout: 'track', marqueeWords: ['Chrome', 'Gel', 'Nail art', 'Spa', 'Brilho'],
  }),
  'tattoo-ink-3d': cloneTemplateStyle('cyber-neon-3d', {
    lando: { heroTheme: 'dark', paper: '#e5e7f4', paper2: '#d3d7ec', ink: '#101221', inkSoft: '#5d6686', dark: '#090b12', dark2: '#171c2d', onDark: '#f1f5ff', onDarkSoft: '#9aa9c4', accent: '#8c7bff', accentInk: '#0a0a12', accentDeep: '#594bb8' },
    type: { sans: '"Archivo", sans-serif', serif: '"Instrument Serif", Georgia, serif', sansWidth: 92, sansWeight: 800, serifItalic: false, imports: [FONT.archivo, FONT.instrument, FONT.script] },
    splitLabels: [['Na', 'pele'], ['No', 'traço']], servicesLayout: 'list', marqueeWords: ['Blackwork', 'Fine line', 'Flash', 'Custom', 'Ink'],
  }),
  'pet-club-3d': cloneTemplateStyle('negocio-local-3d', {
    lando: { heroTheme: 'paper', paper: '#f7f0e4', paper2: '#eee1cf', ink: '#211611', inkSoft: '#735d50', dark: '#1f2b28', dark2: '#2b403b', onDark: '#fffaf2', onDarkSoft: '#c8d8cc', accent: '#e7774f', accentInk: '#fffaf2', accentDeep: '#a94b2d' },
    type: { sans: '"Manrope", sans-serif', serif: '"Fraunces", Georgia, serif', sansWidth: 100, sansWeight: 700, serifItalic: false, imports: [FONT.manrope, FONT.fraunces, FONT.script] },
    splitLabels: [['No', 'club'], ['Com', 'cuidado']], servicesLayout: 'list', marqueeWords: ['Banho', 'Tosa', 'Consulta', 'Petiscos', 'Carinho'],
  }),
  'gym-pulse-3d': cloneTemplateStyle('cyber-neon-3d', {
    lando: { heroTheme: 'dark', paper: '#d8f1ed', paper2: '#bce4dc', ink: '#071715', inkSoft: '#426b68', dark: '#06110f', dark2: '#0c2726', onDark: '#ecfbff', onDarkSoft: '#98b8c2', accent: '#35f0c0', accentInk: '#06110f', accentDeep: '#168d79' },
    type: { sans: '"Archivo", sans-serif', serif: '"Instrument Serif", Georgia, serif', sansWidth: 92, sansWeight: 900, serifItalic: false, imports: [FONT.archivo, FONT.instrument, FONT.script] },
    splitLabels: [['No', 'ritmo'], ['No', 'treino']], servicesLayout: 'track', marqueeWords: ['Força', 'Mobilidade', 'Cardio', 'Aula', 'Pulse'],
  }),
  'tech-future-3d': cloneTemplateStyle('cyber-neon-3d', {
    lando: { heroTheme: 'dark', paper: '#dce8f6', paper2: '#c6d8ec', ink: '#0a1525', inkSoft: '#536b87', dark: '#080b12', dark2: '#172235', onDark: '#eff6ff', onDarkSoft: '#9cb0c9', accent: '#62a9ff', accentInk: '#07101f', accentDeep: '#3474c1' },
    type: { sans: '"Mona Sans", sans-serif', serif: '"Instrument Serif", Georgia, serif', sansWidth: 104, sansWeight: 800, serifItalic: false, imports: [FONT.mona, FONT.instrument, FONT.script] },
    splitLabels: [['No', 'lab'], ['No', 'setup']], servicesLayout: 'list', marqueeWords: ['Laptop', 'Console', 'Audio', 'Setup', 'Future'],
  }),
  'jewelry-vault-3d': cloneTemplateStyle('loja-vitrine-3d', {
    lando: { heroTheme: 'dark', paper: '#f3e9d6', paper2: '#e8d6b6', ink: '#25180e', inkSoft: '#846c53', dark: '#0e0b0a', dark2: '#241a14', onDark: '#fff8eb', onDarkSoft: '#cbb79c', accent: '#e4b968', accentInk: '#1b120b', accentDeep: '#a16f2b' },
    type: { sans: '"Manrope", sans-serif', serif: '"Bodoni Moda", Georgia, serif', sansWidth: 100, sansWeight: 700, serifItalic: true, imports: [FONT.manrope, FONT.bodoni, FONT.script] },
    splitLabels: [['Na', 'vitrine'], ['No', 'vault']], servicesLayout: 'track', marqueeWords: ['Ouro', 'Pedra', 'Brilho', 'Noivado', 'Herança'],
  }),
  'realty-portal-3d': cloneTemplateStyle('negocio-local-3d', {
    lando: { heroTheme: 'paper', paper: '#f0eee8', paper2: '#e2dfd6', ink: '#16191d', inkSoft: '#606974', dark: '#14202b', dark2: '#233344', onDark: '#f8fbff', onDarkSoft: '#a9bac8', accent: '#c58b54', accentInk: '#fffdf8', accentDeep: '#8d5b2f' },
    type: { sans: '"Manrope", sans-serif', serif: '"Instrument Serif", Georgia, serif', sansWidth: 100, sansWeight: 700, serifItalic: false, imports: [FONT.manrope, FONT.instrument, FONT.script] },
    splitLabels: [['Para', 'viver'], ['Para', 'visitar']], servicesLayout: 'list', marqueeWords: ['Casa', 'Planta', 'Bairro', 'Chave', 'Visita'],
  }),
  'photo-frame-3d': cloneTemplateStyle('loja-vitrine-3d', {
    lando: { heroTheme: 'dark', paper: '#e9e1dc', paper2: '#dccdc5', ink: '#191216', inkSoft: '#75656b', dark: '#101014', dark2: '#25232d', onDark: '#f7f3ee', onDarkSoft: '#bcb2b0', accent: '#ffb26b', accentInk: '#19100a', accentDeep: '#b76529' },
    type: { sans: '"Mona Sans", sans-serif', serif: '"Playfair Display", Georgia, serif', sansWidth: 108, sansWeight: 800, serifItalic: true, imports: [FONT.mona, FONT.playfair, FONT.script] },
    splitLabels: [['No', 'frame'], ['No', 'tempo']], servicesLayout: 'track', marqueeWords: ['Casamento', 'Retrato', 'Filme', 'Luz', 'Memória'],
  }),
  'agency-grid-3d': cloneTemplateStyle('cyber-neon-3d', {
    lando: { heroTheme: 'dark', paper: '#e4e7ed', paper2: '#cfd5df', ink: '#101319', inkSoft: '#5e6878', dark: '#07080a', dark2: '#151a24', onDark: '#f1f4f8', onDarkSoft: '#9aa7b8', accent: '#ff5f68', accentInk: '#19090b', accentDeep: '#be303c' },
    type: { sans: '"Mona Sans", sans-serif', serif: '"Instrument Serif", Georgia, serif', sansWidth: 114, sansWeight: 800, serifItalic: false, imports: [FONT.mona, FONT.instrument, FONT.script] },
    splitLabels: [['No', 'briefing'], ['No', 'impacto']], servicesLayout: 'list', marqueeWords: ['Branding', 'Produto', 'Growth', 'Motion', 'Strategy'],
  }),
})

export const SITE_TEMPLATES: Record<SiteTemplateId, SiteTemplateMeta> = Object.fromEntries(
  (Object.keys(BASE_TEMPLATES) as SiteTemplateId[]).map(id => [id, { ...BASE_TEMPLATES[id]!, ...TEMPLATE_STYLE[id]! }])
) as Record<SiteTemplateId, SiteTemplateMeta>

export const SITE_TEMPLATE_LIST: SiteTemplateMeta[] = Object.values(SITE_TEMPLATES)

export function isValidSiteTemplate(val: unknown): val is SiteTemplateId {
  return typeof val === 'string' && Object.prototype.hasOwnProperty.call(SITE_TEMPLATES, val)
}

const BARBER_POOL: SiteTemplateId[] = ['barber-noir-3d', 'cyber-neon-3d']

/* Ordem importa: termos automotivos vêm antes de "estética" (ex.: "Estética Automotiva").
   O texto é normalizado sem acentos antes dos testes. Nichos sem template próprio caem no
   template neutro "Negócio Local" (nunca na loja de roupas). */
const RX_BARBER = /barbear|barber|barbeir|navalha|corte masculino|cabeleireiro masculino/
const RX_AUTO = /automotiv|automove|automobil|auto ?center|autocenter|oficina|mecanic|funilar|lava.?rapido|lava.?jato|lavagem|car ?wash|detail|martelinho|pneu|auto ?pecas|autopecas|\bmoto|veicul/
const RX_FITNESS = /academia|crossfit|fitness|\bgym\b|pilates|treino|personal trainer|\blutas?\b|jiu.?jitsu|muay|boxe|calistenia|funcional/
const RX_STREET = /tatuag|tattoo|pierc|skate|gamer|e-?sports/
const RX_BEAUTY = /salao|beleza|cabel|\bhair|manicur|pedicur|\bunhas?\b|nail|lash|cilios|sobrancelh|\bmake|maquiag|esmalter|trancas/
const RX_CLINIC = /estetic|harmoniz|dermat|botox|laser|odonto|\bdent|clinic|\bspa\b|biomed|fisio|medic|saude|policlin|psicolog|nutricion|terapia|quiropra|podolog|fonoaud|ortoped|pediatr|oftalm|laborator/
// pet, veterinária e varejo geral vão para o template neutro antes de "clínica"/"comida"
const RX_LOCAL_FIRST = /\bpet\b|petshop|pet shop|veterinar|\bvet\b|banho e tosa|\btosa|agropecuar|\bracao|supermercad|mercad|atacad|hortifruti|farmacia|drogaria|comercio de/
const RX_FOOD = /cachorro.?quente|hot ?dog|restaur|pizz|hamburg|burger|burguer|bistr|gastro|churrasc|trattor|massas|sushi|japon|lanch|padar|confeit|\bcafe|cafeter|docer|\bbar\b|\bpub\b|acai|sorvet|marmit|comida|\bbolos?\b|pastel|esfiha|temaker|food/
const RX_FASHION = /roupa|moda|boutique|vestuar|fashion|calcad|sapat|tenis|joalher|bijou|acessori|camis|streetwear|brecho|lingerie|bolsas/
const RX_ICE = /sorvet|gelato|a[cç]a[ií]|gelateria|frozen|milkshake/
const RX_BURGER = /hamburg|burger|burguer|smash|lanchonete|lanche/
const RX_CAFE = /cafe|cafeter|espresso|brunch|docer|confeit|bolo/
const RX_PIZZA = /pizz|forner|pizzaria/
const RX_NAIL = /nail|unha|manicur|pedicur|esmalter/
const RX_TATTOO = /tatuag|tattoo|pierc|\bink\b|flash tattoo/
const RX_PET = /\bpet(s|shop)?\b|veterinar|banho e tosa|\btosa\b|\bracao\b/
const RX_TECH = /eletronic|informatica|celular|notebook|computador|gamer|console|assistencia tecnica/
const RX_JEWELRY = /joalher|joia|semijoia|otica|relogi|ourives/
const RX_REALTY = /imobiliari|corretor|empreendimento|condominio|apartamento|imovel|casa em/
const RX_PHOTO = /fotograf|fotografia|filmagem|videomak|casamento|eventos?/
const RX_AGENCY = /agencia|marketing|branding|design|software|startup|consultoria|tecnologia/

export function resolveSiteTemplate(
  category: string,
  businessName = '',
  requested?: string | null,
  variantIndex = 0
): SiteTemplateId {
  if (isValidSiteTemplate(requested)) return requested

  const txt = `${category} ${businessName}`
    .toLowerCase()
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
  const pick = (pool: SiteTemplateId[]) => pool[Math.abs(variantIndex) % pool.length]

  if (RX_BARBER.test(txt)) {
    if (variantIndex === 0 && /street|urban|fade|neon|volt|ink/.test(txt)) return 'cyber-neon-3d'
    return pick(BARBER_POOL)
  }
  // capacete "Street Volt": oficinas, estética automotiva, academias, tatuagem
  if (RX_AUTO.test(txt)) return 'cyber-neon-3d'
  if (RX_ICE.test(txt)) return 'sorvete-orbit-3d'
  if (RX_BURGER.test(txt)) return 'burger-stack-3d'
  if (RX_PIZZA.test(txt)) return 'pizza-forge-3d'
  if (RX_CAFE.test(txt)) return 'cafe-ritual-3d'
  if (RX_NAIL.test(txt)) return 'nail-chrome-3d'
  if (RX_TATTOO.test(txt)) return 'tattoo-ink-3d'
  if (RX_PET.test(txt)) return 'pet-club-3d'
  if (RX_FITNESS.test(txt)) return 'gym-pulse-3d'
  if (RX_TECH.test(txt)) return 'tech-future-3d'
  if (RX_JEWELRY.test(txt)) return 'jewelry-vault-3d'
  if (RX_REALTY.test(txt)) return 'realty-portal-3d'
  if (RX_PHOTO.test(txt)) return 'photo-frame-3d'
  if (RX_AGENCY.test(txt)) return 'agency-grid-3d'
  if (RX_STREET.test(txt)) return 'cyber-neon-3d'
  if (RX_LOCAL_FIRST.test(txt)) return 'negocio-local-3d'
  if (RX_BEAUTY.test(txt)) return 'atelier-glass-3d'
  if (RX_CLINIC.test(txt)) return 'clinic-precision-3d'
  if (RX_FOOD.test(txt)) return 'bistro-stage-3d'
  if (RX_FASHION.test(txt)) return 'loja-vitrine-3d'
  return 'negocio-local-3d'
}
