import { Service } from './types'

export const services: Service[] = [
  // Desenvolvimento & Web
  { slug: 'sites', nome: 'Criação de sites', categoria: 'Desenvolvimento & Web' },
  { slug: 'redesign_sites', nome: 'Redesign e modernização de sites', categoria: 'Desenvolvimento & Web' },
  { slug: 'landing_pages', nome: 'Landing pages de alta conversão', categoria: 'Desenvolvimento & Web' },
  { slug: 'ecommerce', nome: 'Loja virtual / E-commerce', categoria: 'Desenvolvimento & Web' },
  { slug: 'cardapio_digital', nome: 'Cardápio digital e pedidos online', categoria: 'Desenvolvimento & Web' },
  { slug: 'sistema_agendamento', nome: 'Sistema de agendamento online', categoria: 'Desenvolvimento & Web' },
  { slug: 'link_na_bio', nome: 'Página de links / Link na bio pro', categoria: 'Desenvolvimento & Web' },
  { slug: 'manutencao_sites', nome: 'Otimização de velocidade e segurança web', categoria: 'Desenvolvimento & Web' },

  // Inteligência Artificial & Automação
  { slug: 'automacao', nome: 'Automação de processos', categoria: 'IA & Automação' },
  { slug: 'chatbots', nome: 'Chatbots e assistentes virtuais', categoria: 'IA & Automação' },
  { slug: 'agente_ia_whatsapp', nome: 'Agente de IA 24h no WhatsApp', categoria: 'IA & Automação' },
  { slug: 'crm_funil', nome: 'Implantação de CRM e funil de vendas', categoria: 'IA & Automação' },
  { slug: 'recuperacao_clientes', nome: 'Automação de reativação de clientes', categoria: 'IA & Automação' },
  { slug: 'prospeccao_b2b', nome: 'Automação de captação e follow-up', categoria: 'IA & Automação' },

  // Tráfego & Performance
  { slug: 'trafego', nome: 'Tráfego pago geral', categoria: 'Tráfego & Ads' },
  { slug: 'google_ads', nome: 'Google Ads (Pesquisa & Maps)', categoria: 'Tráfego & Ads' },
  { slug: 'meta_ads', nome: 'Meta Ads (Instagram & Facebook)', categoria: 'Tráfego & Ads' },
  { slug: 'tiktok_ads', nome: 'TikTok Ads e criativos locais', categoria: 'Tráfego & Ads' },
  { slug: 'rastreamento_pixel', nome: 'Setup de Pixel, GTM e Analytics (GA4)', categoria: 'Tráfego & Ads' },

  // Marketing Local & SEO
  { slug: 'google_business', nome: 'Perfil da Empresa no Google (Maps)', categoria: 'Google & SEO Local' },
  { slug: 'seo', nome: 'SEO e posicionamento orgânico', categoria: 'Google & SEO Local' },
  { slug: 'seo_local', nome: 'SEO Local & Pack do Google Maps', categoria: 'Google & SEO Local' },
  { slug: 'gestao_avaliacoes', nome: 'Captação e gestão de avaliações 5★', categoria: 'Google & SEO Local' },
  { slug: 'ifood_delivery', nome: 'Otimização de iFood e delivery próprio', categoria: 'Google & SEO Local' },

  // Comunicação & Vendas
  { slug: 'gestao_whatsapp', nome: 'Atendimento e vendas no WhatsApp', categoria: 'Comunicação & Vendas' },
  { slug: 'copywriting', nome: 'Copywriting e textos persuasivos', categoria: 'Comunicação & Vendas' },
  { slug: 'email_marketing', nome: 'E-mail marketing e relacionamento', categoria: 'Comunicação & Vendas' },
  { slug: 'script_vendas', nome: 'Playbook comercial e script de atendimento', categoria: 'Comunicação & Vendas' },

  // Redes Sociais & Conteúdo
  { slug: 'social', nome: 'Gestão de redes sociais', categoria: 'Redes Sociais & Conteúdo' },
  { slug: 'producao_conteudo', nome: 'Produção de conteúdo e calendário', categoria: 'Redes Sociais & Conteúdo' },
  { slug: 'reels_shorts', nome: 'Produção de Reels, TikTok e Shorts', categoria: 'Redes Sociais & Conteúdo' },
  { slug: 'influencia_local', nome: 'Parcerias e marketing de influência local', categoria: 'Redes Sociais & Conteúdo' },
  { slug: 'consultoria_marketing', nome: 'Consultoria estratégica de marketing', categoria: 'Redes Sociais & Conteúdo' },

  // Design & Branding
  { slug: 'branding', nome: 'Branding e identidade visual', categoria: 'Design & Branding' },
  { slug: 'design', nome: 'Design gráfico e criativos', categoria: 'Design & Branding' },
  { slug: 'motion_design', nome: 'Motion design e vinhetas', categoria: 'Design & Branding' },
  { slug: 'identidade_impressa', nome: 'Cardápios, fachadas e material impresso', categoria: 'Design & Branding' },

  // Mídia & Produção
  { slug: 'fotografia', nome: 'Fotografia profissional', categoria: 'Mídia & Produção' },
  { slug: 'gravacao_video', nome: 'Gravação de vídeo / Filmagem local', categoria: 'Mídia & Produção' },
  { slug: 'edicao_video', nome: 'Edição de vídeo', categoria: 'Mídia & Produção' },
  { slug: 'tour_virtual', nome: 'Tour virtual 360° para Google Maps', categoria: 'Mídia & Produção' },

  // Consultoria & Gestão
  { slug: 'consultoria_financeira', nome: 'Assessoria financeira e precificação', categoria: 'Consultoria & Gestão' },
  { slug: 'lgpd_adequacao', nome: 'Adequação à LGPD e privacidade web', categoria: 'Consultoria & Gestão' },
]

export type ServiceScoreMode = 'web' | 'ads' | 'social' | 'automation' | 'local_seo' | 'general'

export function getServiceScoreMode(slug: string): ServiceScoreMode {
  if (['sites', 'redesign_sites', 'landing_pages', 'ecommerce', 'cardapio_digital', 'link_na_bio', 'manutencao_sites'].includes(slug)) {
    return 'web'
  }
  if (['trafego', 'google_ads', 'meta_ads', 'tiktok_ads', 'rastreamento_pixel'].includes(slug)) {
    return 'ads'
  }
  if (['social', 'producao_conteudo', 'reels_shorts', 'influencia_local', 'branding', 'design', 'motion_design', 'fotografia', 'gravacao_video', 'edicao_video'].includes(slug)) {
    return 'social'
  }
  if (['automacao', 'chatbots', 'agente_ia_whatsapp', 'crm_funil', 'recuperacao_clientes', 'prospeccao_b2b', 'gestao_whatsapp', 'sistema_agendamento', 'email_marketing'].includes(slug)) {
    return 'automation'
  }
  if (['google_business', 'seo', 'seo_local', 'gestao_avaliacoes', 'ifood_delivery', 'tour_virtual'].includes(slug)) {
    return 'local_seo'
  }
  return 'general'
}

export const ALL_NICHES_VALUE = 'Todos'
export const ALL_CITIES_VALUE = 'Todos os locais'

export const niches = [
  'Todos',
  'Barbearias', 'Salões de beleza', 'Clínicas de estética', 'Harmonização facial',
  'Depilação a laser', 'Studios de sobrancelha e cílios', 'Esmalterias', 'Academias',
  'Crossfit e funcional', 'Estúdios de pilates', 'Artes marciais',
  'Restaurantes', 'Pizzarias', 'Hamburguerias', 'Sushi e comida japonesa',
  'Churrascarias', 'Lanchonetes', 'Cafeterias', 'Padarias', 'Docerias e confeitarias',
  'Açaiterias e sorveterias', 'Bares e pubs', 'Marmitarias e delivery', 'Buffets e eventos',
  'Petshops', 'Banho e tosa', 'Clínicas veterinárias',
  'Dentistas', 'Clínicas odontológicas', 'Clínicas médicas', 'Clínicas de fisioterapia',
  'Clínicas de psicologia', 'Nutricionistas', 'Quiropraxia', 'Óticas', 'Farmácias', 'Laboratórios',
  'Advogados', 'Contadores', 'Imobiliárias', 'Corretoras de seguros',
  'Oficinas mecânicas', 'Estética automotiva', 'Auto elétrica', 'Funilaria e pintura',
  'Pneus e alinhamento', 'Lava-rápido', 'Autoescolas', 'Despachantes',
  'Lojas de roupas', 'Joalherias e relojoarias', 'Lojas de móveis e decoração',
  'Lojas de suplementos', 'Floriculturas', 'Supermercados e empórios', 'Materiais de construção',
  'Vidraçarias', 'Marcenarias', 'Marmorarias', 'Energia solar',
  'Assistência técnica de celular', 'Informática', 'Ar-condicionado e refrigeração',
  'Chaveiros', 'Dedetizadoras', 'Lavanderias', 'Gráficas rápidas',
  'Hotéis e pousadas', 'Estúdios de tatuagem', 'Escolas e cursos', 'Escolas de idiomas',
  'Escritórios de arquitetura', 'Fotógrafos', 'Construtoras', 'Agências de turismo',
]

export const ALL_NICHES_SEARCH_BATCH = [
  'Barbearias',
  'Salões de beleza',
  'Restaurantes',
  'Dentistas',
  'Clínicas de estética',
  'Oficinas mecânicas',
  'Petshops',
  'Academias',
  'Pizzarias',
  'Hamburguerias',
  'Padarias',
  'Clínicas médicas',
  'Imobiliárias',
  'Advogados',
  'Estética automotiva',
  'Farmácias',
  'Óticas',
  'Vidraçarias',
  'Contadores',
  'Corretoras de seguros',
  'Clínicas odontológicas',
  'Auto elétrica',
  'Lavanderias',
  'Docerias e confeitarias',
  'Lojas de móveis e decoração',
]

const NICHE_SYNONYMS: Array<{ re: RegExp; variants: string[] }> = [
  { re: /barbear|barber/, variants: ['Barbearia', 'Barber shop', 'Corte masculino', 'Barba e cabelo'] },
  { re: /salao|cabeleireir/, variants: ['Salão de beleza', 'Cabeleireiro', 'Studio de beleza', 'Escovaria'] },
  { re: /estetica|harmoniz/, variants: ['Clínica de estética', 'Estética facial', 'Biomedicina estética', 'Harmonização facial'] },
  { re: /dentist|odonto/, variants: ['Dentista', 'Clínica odontológica', 'Odontologia', 'Implantes dentários'] },
  { re: /oficina|mecanica/, variants: ['Oficina mecânica', 'Auto center', 'Mecânica automotiva', 'Revisão automotiva'] },
  { re: /estetica automotiva|lava/, variants: ['Estética automotiva', 'Lavagem detalhada', 'Polimento automotivo', 'Lava-rápido'] },
  { re: /petshop|banho e tosa|veterin/, variants: ['Petshop', 'Clínica veterinária', 'Banho e tosa', 'Hospital veterinário'] },
  { re: /academia|fitness|crossfit/, variants: ['Academia', 'Treinamento funcional', 'Centro de treinamento', 'Crossfit'] },
  { re: /restaurante/, variants: ['Restaurante', 'Bistrô', 'Almoço executivo', 'Gastronomia'] },
  { re: /hamburg|lanchonete/, variants: ['Hamburgueria', 'Lanchonete', 'Burger artesanal', 'Sanduíches'] },
  { re: /pizzaria/, variants: ['Pizzaria', 'Forneria', 'Pizza artesanal', 'Pizzaria delivery'] },
  { re: /cafeteria|cafe/, variants: ['Cafeteria', 'Café especial', 'Casa de cafés'] },
  { re: /padaria|doceria/, variants: ['Padaria', 'Panificadora', 'Confeitaria', 'Doceria'] },
  { re: /imobiliaria|imoveis/, variants: ['Imobiliária', 'Corretor de imóveis', 'Consultoria imobiliária'] },
  { re: /advog|advocac/, variants: ['Escritório de advocacia', 'Advogado', 'Assessoria jurídica'] },
  { re: /contab/, variants: ['Escritório de contabilidade', 'Contador', 'Assessoria contábil'] },
  { re: /clinic.*med|medic/, variants: ['Clínica médica', 'Consultório médico', 'Centro clínico', 'Policlínica'] },
  { re: /fisioterap|pilates/, variants: ['Clínica de fisioterapia', 'Estúdio de pilates', 'Reabilitação'] },
  { re: /psicolog/, variants: ['Clínica de psicologia', 'Psicólogo', 'Psicoterapia'] },
  { re: /segur/, variants: ['Corretora de seguros', 'Seguros auto e vida'] },
  { re: /arquitet|construtor/, variants: ['Escritório de arquitetura', 'Construtora', 'Engenharia e reformas'] },
  { re: /energia solar|vidrac|marcenar/, variants: ['Vidraçaria', 'Marcenaria', 'Marmoraria', 'Energia solar'] },
  { re: /otica/, variants: ['Ótica', 'Relojoaria e ótica', 'Óculos de grau'] },
]

export function getNicheSearchVariants(niche: string, maxVariants = 3): string[] {
  const norm = niche.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase()
  for (const row of NICHE_SYNONYMS) {
    if (row.re.test(norm)) {
      const merged = [niche, ...row.variants.filter(v => v.toLowerCase() !== niche.toLowerCase())]
      return merged.slice(0, maxVariants)
    }
  }
  return [niche]
}

export function isAllNiches(niche?: string): boolean {
  const norm = (niche || '')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .trim()
  return norm === 'todos' || norm === 'todos os nichos' || norm === 'todas as categorias'
}

export const REGIONAL_CITY_PRESETS: string[] = [
  'Todos os locais',
  'Todos os locais (Todo Brasil)',
  'Grande São Paulo, SP',
  'Grande Rio, RJ',
  'Todo estado de SP',
  'Todo estado do RJ',
  'Todo estado de MG',
  'Todo estado do PR',
  'Todo estado de SC',
  'Todo estado do RS',
  'Todo estado da BA',
  'Sudeste (Capitais)',
  'Sul (Capitais)',
  'Nordeste (Capitais)',
]

export const ALL_CITIES_SEARCH_BATCH: string[] = [
  'São Paulo, SP',
  'Rio de Janeiro, RJ',
  'Belo Horizonte, MG',
  'Curitiba, PR',
  'Porto Alegre, RS',
  'Brasília, DF',
  'Salvador, BA',
  'Fortaleza, CE',
  'Goiânia, GO',
  'Recife, PE',
  'Campinas, SP',
  'Florianópolis, SC',
  'Manaus, AM',
  'Vitória, ES',
  'Guarulhos, SP',
  'Ribeirão Preto, SP',
  'Joinville, SC',
  'Belém, PA',
  'São Bernardo do Campo, SP',
  'Santo André, SP',
  'Osasco, SP',
  'Sorocaba, SP',
  'São José dos Campos, SP',
  'Santos, SP',
  'Uberlândia, MG',
  'Londrina, PR',
  'Maringá, PR',
  'Natal, RN',
  'Maceió, AL',
  'Cuiabá, MT',
]

const REGION_EXPANSIONS: Array<{ match: RegExp; cities: string[] }> = [
  {
    match: /^grande sao paulo/,
    cities: ['São Paulo, SP', 'Guarulhos, SP', 'São Bernardo do Campo, SP', 'Santo André, SP', 'Osasco, SP', 'Barueri, SP', 'Diadema, SP', 'Mauá, SP', 'Mogi das Cruzes, SP'],
  },
  {
    match: /^grande rio/,
    cities: ['Rio de Janeiro, RJ', 'Niterói, RJ', 'Duque de Caxias, RJ', 'Nova Iguaçu, RJ', 'São Gonçalo, RJ', 'Belford Roxo, RJ'],
  },
  {
    match: /estado de sp|sao paulo \(estado\)/,
    cities: ['São Paulo, SP', 'Campinas, SP', 'Guarulhos, SP', 'Ribeirão Preto, SP', 'Sorocaba, SP', 'Santos, SP', 'São José dos Campos, SP', 'São José do Rio Preto, SP', 'Bauru, SP', 'Jundiaí, SP', 'Piracicaba, SP'],
  },
  {
    match: /estado do rj|rio de janeiro \(estado\)/,
    cities: ['Rio de Janeiro, RJ', 'Niterói, RJ', 'Campos dos Goytacazes, RJ', 'Petrópolis, RJ', 'Volta Redonda, RJ', 'Nova Iguaçu, RJ', 'Macaé, RJ', 'Cabo Frio, RJ'],
  },
  {
    match: /estado de mg|minas gerais/,
    cities: ['Belo Horizonte, MG', 'Uberlândia, MG', 'Contagem, MG', 'Juiz de Fora, MG', 'Betim, MG', 'Montes Claros, MG', 'Ribeirão das Neves, MG', 'Uberaba, MG', 'Ipatinga, MG'],
  },
  {
    match: /estado do pr|parana/,
    cities: ['Curitiba, PR', 'Londrina, PR', 'Maringá, PR', 'Ponta Grossa, PR', 'Cascavel, PR', 'Foz do Iguaçu, PR', 'São José dos Pinhais, PR'],
  },
  {
    match: /estado de sc|santa catarina/,
    cities: ['Florianópolis, SC', 'Joinville, SC', 'Blumenau, SC', 'Balneário Camboriú, SC', 'Itajaí, SC', 'Chapecó, SC', 'Criciúma, SC'],
  },
  {
    match: /estado do rs|rio grande do sul/,
    cities: ['Porto Alegre, RS', 'Caxias do Sul, RS', 'Canoas, RS', 'Pelotas, RS', 'Santa Maria, RS', 'Novo Hamburgo, RS', 'Passo Fundo, RS'],
  },
  {
    match: /estado da ba|bahia/,
    cities: ['Salvador, BA', 'Feira de Santana, BA', 'Vitória da Conquista, BA', 'Camaçari, BA', 'Itabuna, BA', 'Lauro de Freitas, BA', 'Ilhéus, BA'],
  },
  {
    match: /^sudeste/,
    cities: ['São Paulo, SP', 'Rio de Janeiro, RJ', 'Belo Horizonte, MG', 'Vitória, ES', 'Campinas, SP', 'Niterói, RJ', 'Uberlândia, MG'],
  },
  {
    match: /^sul\b/,
    cities: ['Curitiba, PR', 'Porto Alegre, RS', 'Florianópolis, SC', 'Joinville, SC', 'Londrina, PR', 'Blumenau, SC', 'Caxias do Sul, RS'],
  },
  {
    match: /^nordeste/,
    cities: ['Salvador, BA', 'Fortaleza, CE', 'Recife, PE', 'Natal, RN', 'Maceió, AL', 'João Pessoa, PB', 'São Luís, MA', 'Teresina, PI', 'Aracaju, SE'],
  },
]

export function isAllCities(city?: string): boolean {
  const norm = (city || '')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .trim()
  if (!norm) return false
  if (
    norm === 'todos'
    || norm === 'todos os locais'
    || norm === 'todos os locais (todo brasil)'
    || norm === 'todas'
    || norm === 'todas as cidades'
    || norm === 'todos os lugares'
    || norm === 'todo brasil'
    || norm === 'todo o brasil'
    || norm === 'brasil'
  ) {
    return true
  }
  return REGION_EXPANSIONS.some(r => r.match.test(norm))
}

export function resolveCitiesBatch(city: string, maxCities: number): string[] {
  const norm = city
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .trim()
  for (const r of REGION_EXPANSIONS) {
    if (r.match.test(norm)) {
      return r.cities.slice(0, maxCities)
    }
  }
  if (isAllCities(city)) {
    return ALL_CITIES_SEARCH_BATCH.slice(0, maxCities)
  }
  return [city]
}

export const popularCities: string[] = [
  ...REGIONAL_CITY_PRESETS,
  'São Paulo, SP',
  'Rio de Janeiro, RJ',
  'Belo Horizonte, MG',
  'Curitiba, PR',
  'Porto Alegre, RS',
  'Brasília, DF',
  'Salvador, BA',
  'Fortaleza, CE',
  'Recife, PE',
  'Goiânia, GO',
  'Campinas, SP',
  'Guarulhos, SP',
  'São Bernardo do Campo, SP',
  'Santo André, SP',
  'Osasco, SP',
  'Santos, SP',
  'Sorocaba, SP',
  'Ribeirão Preto, SP',
  'São José dos Campos, SP',
  'Suzano, SP',
  'Mogi das Cruzes, SP',
  'Niterói, RJ',
  'Florianópolis, SC',
  'Joinville, SC',
  'Balneário Camboriú, SC',
  'Vitória, ES',
  'Manaus, AM',
  'Belém, PA',
  'Natal, RN',
  'Maceió, AL',
  'João Pessoa, PB',
  'Londrina, PR',
  'Maringá, PR',
  'Uberlândia, MG',
  'Contagem, MG',
  'Cuiabá, MT',
  'Campo Grande, MS',
]

export const refineSuggestions: string[] = [
  'Centro',
  'Jardins',
  'Moema',
  'Pinheiros',
  'Itaim Bibi',
  'Vila Mariana',
  'Tatuapé',
  'Perdizes',
  'Santana',
  'Barra da Tijuca',
  'Copacabana',
  'Ipanema',
  'Savassi',
  'Batel',
  'Zona Sul',
  'Zona Leste',
  'Zona Norte',
  'Zona Oeste',
]

export function getServiceBySlug(slug: string): Service | undefined {
  return services.find(s => s.slug === slug)
}

export function getServicesByCategory(): Record<string, Service[]> {
  const map: Record<string, Service[]> = {}
  for (const s of services) {
    if (!map[s.categoria]) map[s.categoria] = []
    map[s.categoria].push(s)
  }
  return map
}
