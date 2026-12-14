import { campaignArt } from '@/lib/site-campaign'
import { cleanDesign } from '@/lib/site-commerce'
import { NextRequest } from 'next/server'
import { buildFallbackSiteCopy, buildSiteHtml, type SiteBuildInput } from '@/lib/site-builder'
import { isValidSiteTemplate, SITE_TEMPLATES, type SiteTemplateId } from '@/lib/site-templates'

export const runtime = 'nodejs'

const DEMO_BUSINESSES: Partial<Record<SiteTemplateId, SiteBuildInput>> = {
  'barber-noir-3d': {
    slug: 'demo-barber-noir-3d',
    template: 'barber-noir-3d',
    leadName: 'Navalha & Brasa Barbearia',
    leadCategory: 'Barbearias',
    leadCity: 'São Paulo, SP',
    leadAddress: 'Rua Oscar Freire, 1420 · Jardins, São Paulo',
    leadPhone: '(11) 99999-1010',
    leadRating: 4.9,
    leadReviewCount: 384,
    leadOpeningHours: {
      Segunda: '10:00 - 20:00',
      Terça: '09:30 - 20:30',
      Quarta: '09:30 - 20:30',
      Quinta: '09:30 - 21:00',
      Sexta: '09:30 - 21:00',
      Sábado: '09:00 - 18:30',
    },
    leadReviews: [
      { rating: 5, date: 'Há 2 dias', authorName: 'Rafael Mendes', text: 'Ambiente escuro de cinema e acabamento impecável na navalha. Agendei tudo direto pelo chat sem ligar!' },
      { rating: 5, date: 'Há 1 semana', authorName: 'Gustavo Oliveira', text: 'Melhor degradê e barboterapia da região. Pontualidade absurda.' },
      { rating: 5, date: 'Há 2 semanas', authorName: 'Caio Ferreira', text: 'Conheci o barbeiro no site e em dois cliques confirmei meu horário.' },
    ],
  },
  'atelier-glass-3d': {
    slug: 'demo-atelier-glass-3d',
    template: 'atelier-glass-3d',
    leadName: 'Maison Seda & Cor',
    leadCategory: 'Salões de beleza',
    leadCity: 'São Paulo, SP',
    leadAddress: 'Alameda Lorena, 880 · Jardins, São Paulo',
    leadPhone: '(11) 99999-2020',
    leadRating: 4.9,
    leadReviewCount: 512,
    leadOpeningHours: {
      Terça: '09:00 - 19:30',
      Quarta: '09:00 - 19:30',
      Quinta: '09:00 - 20:00',
      Sexta: '09:00 - 20:00',
      Sábado: '09:00 - 18:00',
    },
    leadReviews: [
      { rating: 5, date: 'Há 3 dias', authorName: 'Camila Vasconcelos', text: 'Minhas mechas ficaram iluminadas e super naturais. Atendimento acolhedor do início ao fim.' },
      { rating: 5, date: 'Há 6 dias', authorName: 'Juliana Prado', text: 'Adoro marcar tudo conversando pelo chat — nunca gosto de ficar pendurada no telefone.' },
      { rating: 5, date: 'Há 2 semanas', authorName: 'Beatriz Alencar', text: 'Corte leve e hidratação que realmente transforma o movimento do cabelo.' },
    ],
  },
  'bistro-stage-3d': {
    slug: 'demo-bistro-stage-3d',
    template: 'bistro-stage-3d',
    leadName: 'Brava Forneria & Brasa',
    leadCategory: 'Restaurantes',
    leadCity: 'São Paulo, SP',
    leadAddress: 'Rua dos Pinheiros, 610 · Pinheiros, São Paulo',
    leadPhone: '(11) 99999-3030',
    leadRating: 4.8,
    leadReviewCount: 640,
    leadOpeningHours: {
      Terça: '12:00 - 23:00',
      Quarta: '12:00 - 23:00',
      Quinta: '12:00 - 23:30',
      Sexta: '12:00 - 23:59',
      Sábado: '12:00 - 23:59',
      Domingo: '12:00 - 17:30',
    },
    leadReviews: [
      { rating: 5, date: 'Há 1 dia', authorName: 'Henrique Salles', text: 'Pratos servidos no ponto perfeito e aroma de brasa inesquecível. Reservei nossa mesa de aniversário pelo chat!' },
      { rating: 5, date: 'Há 5 dias', authorName: 'Mariana Costa', text: 'Massas artesanais e atendimento sem pressa. Virou nosso lugar favorito.' },
      { rating: 5, date: 'Há 10 dias', authorName: 'André Lemos', text: 'Carta enxuta e impecável. Reserva confirmada em segundos no site.' },
    ],
  },
  'loja-vitrine-3d': {
    slug: 'demo-loja-vitrine-3d',
    template: 'loja-vitrine-3d',
    leadName: 'MONOLITH LAB',
    leadCategory: 'Lojas de roupas',
    leadCity: 'São Paulo, SP',
    leadAddress: 'Rua Mateus Grou, 420 · Pinheiros, São Paulo',
    leadPhone: '(11) 99999-4040',
    leadRating: 4.9,
    leadReviewCount: 279,
    leadOpeningHours: {
      Segunda: '10:00 - 19:30',
      Terça: '10:00 - 19:30',
      Quarta: '10:00 - 19:30',
      Quinta: '10:00 - 20:00',
      Sexta: '10:00 - 20:00',
      Sábado: '10:00 - 18:00',
    },
    leadReviews: [
      { rating: 5, date: 'Há 4 dias', authorName: 'Lucas Tavares', text: 'Caimento absurdo e tecido estruturado. Separei dois tamanhos no provador direto pelo concierge do site.' },
      { rating: 5, date: 'Há 1 semana', authorName: 'Sofia Duarte', text: 'Cada coleção parece revista internacional de moda. Atendimento super ágil no WhatsApp.' },
      { rating: 5, date: 'Há 3 semanas', authorName: 'Pedro Henrique', text: 'Visual incrível e envio no mesmo dia sem burocracia.' },
    ],
  },
  'clinic-precision-3d': {
    slug: 'demo-clinic-precision-3d',
    template: 'clinic-precision-3d',
    leadName: 'Lumina Clínica Estética',
    leadCategory: 'Clínicas de estética',
    leadCity: 'São Paulo, SP',
    leadAddress: 'Av. Brigadeiro Faria Lima, 2900 · Itaim Bibi, São Paulo',
    leadPhone: '(11) 99999-5050',
    leadRating: 5.0,
    leadReviewCount: 418,
    leadOpeningHours: {
      Segunda: '08:30 - 19:30',
      Terça: '08:30 - 19:30',
      Quarta: '08:30 - 19:30',
      Quinta: '08:30 - 19:30',
      Sexta: '08:30 - 19:00',
      Sábado: '09:00 - 14:00',
    },
    leadReviews: [
      { rating: 5, date: 'Há 2 dias', authorName: 'Patrícia Rezende', text: 'Elegância e naturalidade em cada protocolo. A equipe transmite segurança absoluta desde a triagem no chat.' },
      { rating: 5, date: 'Há 1 semana', authorName: 'Fernanda Nogueira', text: 'Ambiente silencioso, limpo e pontual. Precisei remarcar uma sessão e resolvi pelo chat do site.' },
      { rating: 5, date: 'Há 2 semanas', authorName: 'Carolina Rocha', text: 'Avaliação individual sem exageros e acompanhamento impecável.' },
    ],
  },
  'cyber-neon-3d': {
    slug: 'demo-cyber-neon-3d',
    template: 'cyber-neon-3d',
    leadName: 'VELOX STUDIO',
    leadCategory: 'Barbearias',
    leadCity: 'São Paulo, SP',
    leadAddress: 'Rua Augusta, 2110 · Consolação, São Paulo',
    leadPhone: '(11) 99999-6060',
    leadRating: 4.8,
    leadReviewCount: 310,
    leadReviews: [
      { rating: 5, date: 'Há 3 dias', authorName: 'Thiago Ribeiro', text: 'Visual de outro nível, som ambiente top e agendamento direto no chat em menos de um minuto.' },
    ],
  },
  'negocio-local-3d': {
    slug: 'demo-negocio-local-3d',
    template: 'negocio-local-3d',
    leadName: 'Amigo Fiel Pet Shop - Banho e Tosa em Pinheiros',
    leadCategory: 'Pet Shop',
    leadCity: 'São Paulo, SP',
    leadAddress: 'Rua Cardeal Arcoverde, 1200 · Pinheiros, São Paulo',
    leadPhone: '(11) 99999-7070',
    leadRating: 4.9,
    leadReviewCount: 236,
    leadOpeningHours: {
      Segunda: '08:00 - 19:00',
      Terça: '08:00 - 19:00',
      Quarta: '08:00 - 19:00',
      Quinta: '08:00 - 19:00',
      Sexta: '08:00 - 19:00',
      Sábado: '08:00 - 16:00',
    },
    leadReviews: [
      { rating: 5, date: 'Há 2 dias', authorName: 'Larissa Moura', text: 'Meu cachorro voltou cheiroso e tranquilo. Marquei o banho e tosa pelo chat em um minuto.' },
      { rating: 5, date: 'Há 1 semana', authorName: 'Diego Almeida', text: 'Equipe carinhosa e pontual. Mandaram foto do pet durante o atendimento.' },
      { rating: 5, date: 'Há 3 semanas', authorName: 'Renata Lopes', text: 'Preço justo e atendimento rápido, sem precisar ligar.' },
    ],
  },
  'sorvete-orbit-3d': {
    slug: 'demo-sorvete-orbit-3d', template: 'sorvete-orbit-3d', leadName: 'Órbita Gelateria',
    leadCategory: 'Sorveteria & Açaíteria', leadCity: 'São Paulo, SP', leadAddress: 'Rua Haddock Lobo, 1040 · Jardins, São Paulo',
    leadRating: 4.9, leadReviewCount: 530,
    leadReviews: [
      { rating: 5, date: 'Há 1 dia', authorName: 'Beatriz Nogueira', text: 'Pistache absurdamente cremoso e atendimento rápido direto pelo pedido online.' },
      { rating: 5, date: 'Há 5 dias', authorName: 'Felipe Duarte', text: 'Visual incrível e copo montado exatamente com as caldas que escolhi.' },
      { rating: 5, date: 'Há 2 semanas', authorName: 'Clara Vianna', text: 'Virou parada obrigatória toda sexta à noite.' },
    ],
  },
  'burger-stack-3d': {
    slug: 'demo-burger-stack-3d', template: 'burger-stack-3d', leadName: 'Brasa Smash',
    leadCategory: 'Hamburgueria', leadCity: 'São Paulo, SP', leadAddress: 'Rua Guaicuí, 380 · Pinheiros, São Paulo',
    leadRating: 4.9, leadReviewCount: 742,
    leadReviews: [
      { rating: 5, date: 'Há 2 dias', authorName: 'Lucas Andrade', text: 'Smash crocante na borda, queijo derretido no ponto e entrega super rápida.' },
      { rating: 5, date: 'Há 1 semana', authorName: 'Thiago Martins', text: 'Montei meu combo com adicionais direto na página sem perder tempo ligando.' },
      { rating: 5, date: 'Há 2 semanas', authorName: 'Camila Prado', text: 'Melhor burger da região, cheddar real e pão brioche tostado.' },
    ],
  },
  'cafe-ritual-3d': {
    slug: 'demo-cafe-ritual-3d', template: 'cafe-ritual-3d', leadName: 'Ritual Café',
    leadCategory: 'Cafeteria & Doceria', leadCity: 'São Paulo, SP', leadAddress: 'Alameda Tietê, 512 · Cerqueira César, São Paulo',
    leadRating: 4.9, leadReviewCount: 410,
    leadReviews: [
      { rating: 5, date: 'Há 3 dias', authorName: 'Ana Luísa', text: 'Espresso equilibrado e tortas artesanais ainda quentinhas.' },
      { rating: 5, date: 'Há 1 semana', authorName: 'Rafael Campos', text: 'Ambiente perfeito para trabalhar ou encomendar caixas de doces direto pelo chat.' },
      { rating: 5, date: 'Há 3 semanas', authorName: 'Marina Neves', text: 'Atendimento gentil e preparo cuidadoso em cada xícara.' },
    ],
  },
  'pizza-forge-3d': {
    slug: 'demo-pizza-forge-3d', template: 'pizza-forge-3d', leadName: 'Forno Vivo Pizzaria',
    leadCategory: 'Pizzaria', leadCity: 'São Paulo, SP', leadAddress: 'Rua Mourato Coelho, 990 · Vila Madalena, São Paulo',
    leadRating: 4.9, leadReviewCount: 685,
    leadReviews: [
      { rating: 5, date: 'Há 1 dia', authorName: 'Bruno Lacerda', text: 'Massa de fermentação longa leve demais e borda aerada impecável.' },
      { rating: 5, date: 'Há 6 dias', authorName: 'Daniela Reis', text: 'Personalizei metade/metade e borda direto no site e confirmaram na hora.' },
      { rating: 5, date: 'Há 2 semanas', authorName: 'Vitor Hugo', text: 'Ingredientes frescos e burrata espetacular.' },
    ],
  },
  'nail-chrome-3d': {
    slug: 'demo-nail-chrome-3d', template: 'nail-chrome-3d', leadName: 'Ateliê Croma',
    leadCategory: 'Nail designer & Spa', leadCity: 'São Paulo, SP', leadAddress: 'Rua Joaquim Antunes, 720 · Pinheiros, São Paulo',
    leadRating: 5.0, leadReviewCount: 318,
    leadReviews: [
      { rating: 5, date: 'Há 2 dias', authorName: 'isabella Faria', text: 'Esmaltação em gel com acabamento espelhado impecável e duração de três semanas.' },
      { rating: 5, date: 'Há 1 semana', authorName: 'Leticia Gomes', text: 'Escolhi a referência e marquei o horário na conversa sem complicação.' },
      { rating: 5, date: 'Há 2 semanas', authorName: 'Giovanna Mello', text: 'Ambiente lindo, esterilização rigorosa e equipe detalhista.' },
    ],
  },
  'tattoo-ink-3d': {
    slug: 'demo-tattoo-ink-3d', template: 'tattoo-ink-3d', leadName: 'Tinta Estúdio',
    leadCategory: 'Estúdio de tatuagem', leadCity: 'São Paulo, SP', leadAddress: 'Rua Augusta, 1840 · Consolação, São Paulo',
    leadRating: 4.9, leadReviewCount: 452,
    leadReviews: [
      { rating: 5, date: 'Há 2 dias', authorName: 'Cauã Teixeira', text: 'Traço fino cirúrgico e atendimento direto desde o primeiro briefing.' },
      { rating: 5, date: 'Há 1 semana', authorName: 'Bianca Rocha', text: 'Estúdio com estética absurda e profissionais super atenciosos.' },
      { rating: 5, date: 'Há 3 semanas', authorName: 'Matheus Braga', text: 'Orçamento transparente e cicatrização perfeita.' },
    ],
  },
  'pet-club-3d': {
    slug: 'demo-pet-club-3d', template: 'pet-club-3d', leadName: 'Clube do Pet',
    leadCategory: 'Pet shop & Veterinária', leadCity: 'São Paulo, SP', leadAddress: 'Av. Pompéia, 1450 · Perdizes, São Paulo',
    leadRating: 4.9, leadReviewCount: 394,
    leadReviews: [
      { rating: 5, date: 'Há 3 dias', authorName: 'Paula Silveira', text: 'Meu golden ama ir tomar banho lá. Atendimento atencioso do início ao fim.' },
      { rating: 5, date: 'Há 1 semana', authorName: 'Eduardo Vasques', text: 'Agendei consulta e banho na mesma conversa sem ligar.' },
      { rating: 5, date: 'Há 2 semanas', authorName: 'Luciana Paiva', text: 'Produtos selecionados e equipe veterinária de confiança.' },
    ],
  },
  'gym-pulse-3d': {
    slug: 'demo-gym-pulse-3d', template: 'gym-pulse-3d', leadName: 'Pulse Treinamento',
    leadCategory: 'Academia & Performance', leadCity: 'São Paulo, SP', leadAddress: 'Rua Funchal, 580 · Vila Olímpia, São Paulo',
    leadRating: 4.9, leadReviewCount: 488,
    leadReviews: [
      { rating: 5, date: 'Há 1 dia', authorName: 'Rodrigo Bastos', text: 'Equipamentos de ponta e acompanhamento real de performance.' },
      { rating: 5, date: 'Há 5 dias', authorName: 'Carla Moreira', text: 'Marquei aula experimental pelo site e me apaixonei pela metodologia.' },
      { rating: 5, date: 'Há 2 semanas', authorName: 'Vinícius Lima', text: 'Treinos dinâmicos e zero superlotação.' },
    ],
  },
  'tech-future-3d': {
    slug: 'demo-tech-future-3d', template: 'tech-future-3d', leadName: 'Frequência Lab',
    leadCategory: 'Loja de eletrônicos', leadCity: 'São Paulo, SP', leadAddress: 'Rua Bela Cintra, 1300 · Jardins, São Paulo',
    leadRating: 4.8, leadReviewCount: 315,
    leadReviews: [
      { rating: 5, date: 'Há 2 dias', authorName: 'Gabriel Porto', text: 'Consultei disponibilidade do headphone e retirei no mesmo dia na loja.' },
      { rating: 5, date: 'Há 1 semana', authorName: 'Andréia Nunes', text: 'Atendimento técnico que realmente entende do produto.' },
      { rating: 5, date: 'Há 3 semanas', authorName: 'Igor Tavares', text: 'Garantia nacional e curadoria impecável.' },
    ],
  },
  'jewelry-vault-3d': {
    slug: 'demo-jewelry-vault-3d', template: 'jewelry-vault-3d', leadName: 'Maison Aura',
    leadCategory: 'Joalheria & Ótica', leadCity: 'São Paulo, SP', leadAddress: 'Rua Haddock Lobo, 1620 · Jardins, São Paulo',
    leadRating: 5.0, leadReviewCount: 289,
    leadReviews: [
      { rating: 5, date: 'Há 3 dias', authorName: 'Helena Peixoto', text: 'Atendimento privado discreto e peças com lapidação deslumbrante.' },
      { rating: 5, date: 'Há 1 semana', authorName: 'Marcelo Queiroz', text: 'Escolhemos a aliança com consultoria direta na conversa, tudo perfeito.' },
      { rating: 5, date: 'Há 2 semanas', authorName: 'Luiza Barreto', text: 'Certificação completa e acabamento artesanal raro.' },
    ],
  },
  'realty-portal-3d': {
    slug: 'demo-realty-portal-3d', template: 'realty-portal-3d', leadName: 'Pátio Imóveis',
    leadCategory: 'Imobiliária', leadCity: 'São Paulo, SP', leadAddress: 'Av. Europa, 890 · Jardim Europa, São Paulo',
    leadRating: 4.9, leadReviewCount: 264,
    leadReviews: [
      { rating: 5, date: 'Há 4 dias', authorName: 'Fernando Azevedo', text: 'Curadoria certeira de plantas e visita guiada organizada rápido pelo site.' },
      { rating: 5, date: 'Há 2 semanas', authorName: 'Tatiana Borges', text: 'Sem perder tempo com imóveis fora do perfil. Experiência excelente.' },
      { rating: 5, date: 'Há 3 semanas', authorName: 'Sérgio Mattos', text: 'Transparência total em documentação e negociação.' },
    ],
  },
  'photo-frame-3d': {
    slug: 'demo-photo-frame-3d', template: 'photo-frame-3d', leadName: 'Estúdio Quadro',
    leadCategory: 'Fotografia & Eventos', leadCity: 'São Paulo, SP', leadAddress: 'Rua Aspicuelta, 410 · Vila Madalena, São Paulo',
    leadRating: 5.0, leadReviewCount: 342,
    leadReviews: [
      { rating: 5, date: 'Há 2 dias', authorName: 'Natália Vieira', text: 'Direção natural e fotos com estética de cinema editorial.' },
      { rating: 5, date: 'Há 1 semana', authorName: 'Guilherme Salles', text: 'Alinhamos todo o briefing do evento pelo WhatsApp de forma rápida e clara.' },
      { rating: 5, date: 'Há 2 semanas', authorName: 'Amanda Cunha', text: 'Entrega pontual e tratamento de cor impecável.' },
    ],
  },
  'agency-grid-3d': {
    slug: 'demo-agency-grid-3d', template: 'agency-grid-3d', leadName: 'Forma Oficina',
    leadCategory: 'Agência & Tecnologia', leadCity: 'São Paulo, SP', leadAddress: 'Av. Paulista, 2073 · Consolação, São Paulo',
    leadRating: 4.9, leadReviewCount: 218,
    leadReviews: [
      { rating: 5, date: 'Há 3 dias', authorName: 'Ricardo Alvim', text: 'Elevamos nossa marca e lançamos nosso produto digital em tempo recorde.' },
      { rating: 5, date: 'Há 1 semana', authorName: 'Juliana Siqueira', text: 'Diagnóstico direto ao ponto e design acima de qualquer padrão local.' },
      { rating: 5, date: 'Há 3 semanas', authorName: 'Marcos Fonseca', text: 'Time sênior e entrega de engenharia impecável.' },
    ],
  },
}

export async function GET(req: NextRequest) {
  const param = req.nextUrl.searchParams.get('template') || 'barber-noir-3d'
  const templateId: SiteTemplateId = isValidSiteTemplate(param) ? param : 'barber-noir-3d'
  const input = DEMO_BUSINESSES[templateId] || {
    slug: `demo-${templateId}`,
    template: templateId,
    leadName: campaignArt[SITE_TEMPLATES[templateId].sceneMode]?.brand || SITE_TEMPLATES[templateId].label,
    leadCategory: SITE_TEMPLATES[templateId].segment,
    leadCity: 'São Paulo, SP',
  }
  const demo = { ...input, demonstration:true, leadPhone:undefined }
  const copy = buildFallbackSiteCopy(demo)
  const html = buildSiteHtml(demo, copy)

  return new Response(html, {
    headers: {
      'Content-Type': 'text/html; charset=utf-8',
      'Cache-Control': 'no-store',
    },
  })
}

export async function POST(req: NextRequest) {
  try {
    const { draft, design } = await req.json()
    const input = draft?.input
    if (!input || !isValidSiteTemplate(input.template) || typeof input.leadName !== 'string' || typeof input.leadCity !== 'string' || typeof input.leadCategory !== 'string')
      return Response.json({ error:'Prévia inválida.' },{ status:400 })
    const html = buildSiteHtml({ ...input, design:cleanDesign(design), demonstration:false }, draft.copy || {})
    return Response.json({ html },{ headers:{ 'Cache-Control':'no-store' } })
  } catch { return Response.json({error:'Confira os dados da prévia.'},{status:400}) }
}
