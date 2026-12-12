import { SearchResult, Signal } from './types'

// ── Niche-specific business names ──────────────────────────────────────
// Each niche has full realistic names (not prefix+suffix combos that produce garbage)
const NICHE_FULL_NAMES: Record<string, string[]> = {
  'Barbearias': [
    'Barbearia do João', 'Barba Negra Barbearia', 'Dom Barba', 'Navalha de Ouro',
    'Barbearia Vintage', 'Corte & Barba Premium', 'Barbearia do Léo', 'Studio Barber',
    'Barbearia Brothers', 'Barba de Respeito', 'Barbearia Classic', 'Barbearia Style',
    'Barbearia do Marcão', 'Barbearia VIP', 'Corte Real Barbearia', 'Barbearia do Chico',
    'Navalha Club', 'Barbearia Central', 'Barbearia da Vila', 'Barbearia Original',
    'Barbearia do Mano', 'Barba & Navalha', 'Barbearia Elite', 'Barbearia Raiz',
    'Barbearia do Zé', 'Corte Fino Barbearia', 'Barbearia Imperial', 'Barbearia 10',
  ],
  'Salões de beleza': [
    'Salão da Ana', 'Studio de Beleza Glamour', 'Espaço Beauty', 'Hair Studio Premium',
    'Beleza Chic', 'Studio Hair da Paty', 'Salão Encanto', 'Elegance Hair',
    'Salão da Lu', 'Salão da Rose', 'Beauty Fashion', 'Espaço da Beleza',
    'Studio Hair Vip', 'Salão Diva', 'Hair Design Studio', 'Beleza Natural',
    'Salão Charme', 'Studio Bella Hair', 'Salão Glamour', 'Salão da Jô',
  ],
  'Restaurantes': [
    'Restaurante da Vovó', 'Cantina do Chef', 'Sabor Caseiro', 'Tempero Mineiro',
    'Grill Premium', 'Cozinha do Zé', 'Restaurante Tropical', 'Sabor da Esquina',
    'Restaurante Popular', 'Cantina Italiana', 'Tempero da Casa', 'Restaurante Gourmet',
    'Sabor Regional', 'Restaurante do Bairro', 'Cozinha Nordestina', 'Restaurante Família',
    'Sabor e Arte', 'Restaurante Panela de Barro', 'Cantina Dona Maria', 'Restaurante Ponto Certo',
  ],
  'Pizzarias': [
    'Pizzaria do Bairro', 'Pizza Express', 'Forno & Pizza', 'Donna Pizza',
    'Pizzaria Napolitana', 'Pizza Artesanal', 'Pizzaria da Nona', 'Pizza Premium',
    'Pizzaria Bella', 'Pizzaria Forno a Lenha', 'Pizzaria do Chefe', 'Pizza Real',
    'Pizzaria Sabor Italiano', 'Massa & Pizza', 'Pizzaria Tradição', 'Pizza Point',
    'Pizzaria Nostra', 'Pizzaria Mamma Mia', 'Pizza House', 'Pizzaria Central',
  ],
  'Academias': [
    'Academia Fitness Plus', 'Iron Gym', 'CrossFit Zone', 'Power Fitness',
    'Academia Body Shape', 'Studio Fitness Pro', 'Academia Evolution', 'Gym Center',
    'Academia Strong', 'Academia Life', 'Fitness Force', 'Academia Physical',
    'Studio Pilates & Fitness', 'Academia Foco', 'Gym Pro', 'Academia Saúde Total',
    'Academia Energia', 'Fitness Lab', 'Academia Movimento', 'Iron Body Gym',
  ],
  'Petshops': [
    'Pet Shop Feliz', 'Mundo Pet', 'Bicho Center', 'Pet & Cia da Vila',
    'Au Au Petshop', 'Patinhas Pet Shop', 'Pet Express', 'Pet do Amor',
    'Amigo Pet', 'Pet Fofo', 'Pet Alegre', 'Pet Plus',
    'Cantinho Animal', 'Pet Life', 'Bicho Papão Pet', 'Mundo Animal Pet Shop',
    'Pet Shop Encanto', 'Pet Mania', 'Four Patas Pet', 'Pet Center Vila',
  ],
  'Dentistas': [
    'Clínica Odonto Center', 'OdontoVida', 'Sorriso Perfeito', 'Dental Saúde',
    'OdontoClínica Premium', 'Clínica Dental Care', 'Odonto Express', 'Clínica do Sorriso',
    'Dental Plus', 'OdontoClínica Popular', 'Clínica Oral Center', 'Dental Life',
    'Odonto Total', 'Sorriso Novo', 'Clínica Dental Mais', 'OdontoPrev Clínica',
    'Dental Center', 'Clínica Sorrir', 'Odonto Prime', 'Clínica Dente Belo',
  ],
  'Clínicas de estética': [
    'Clínica Estética Beauty', 'Studio Estética Avançada', 'Espaço Renova',
    'Centro de Estética Bella', 'Estética Glow', 'Clínica Facial Premium',
    'Espaço Beauty Care', 'Estética da Lú', 'Studio Corpo & Face',
    'Clínica Estética Vida', 'Espaço Estética Chic', 'Estética Total',
    'Studio Rejuvenescer', 'Clínica Derma Estética', 'Espaço Pele Bonita',
    'Estética Harmonia', 'Clínica Nova Pele', 'Studio de Estética Vip',
  ],
  'Oficinas mecânicas': [
    'Auto Mecânica do Zé', 'Oficina Central', 'Mecânica Rápida', 'Auto Center Premium',
    'Oficina do Bairro', 'Mecânica Express', 'Auto Peças & Serviços', 'Oficina Confiança',
    'Mecânica Popular', 'Auto Mecânica 10', 'Oficina do Marcão', 'Mecânica Total',
    'Auto Service Center', 'Oficina Fast Car', 'Mecânica Boa Viagem', 'Auto Repair Express',
  ],
  'Lojas de roupas': [
    'Moda Fashion', 'Loja da Maria', 'Estilo & Moda', 'Fashion Store',
    'Boutique Chic', 'Loja do Bairro', 'Moda Popular', 'Estilo Urbano',
    'Fashion Point', 'Loja Elegance', 'Moda Praia & Casual', 'Boutique da Vila',
    'Loja Style', 'Moda Plus Size', 'Fashion Trends', 'Loja do Povo',
  ],
  'Padarias': [
    'Padaria Pão Quente', 'Padaria Central', 'Padaria do Bairro', 'Pão & Café',
    'Padaria Tradição', 'Padaria Sabor Caseiro', 'Padaria Real', 'Pão de Ouro',
    'Padaria Delícia', 'Padaria Popular', 'Padaria & Confeitaria', 'Pão Nosso',
    'Padaria Aroma', 'Padaria Trigo Dourado', 'Padaria do Zé', 'Pão Fresquinho',
  ],
  'Clínicas veterinárias': [
    'Clínica Vet Animal', 'VetCare', 'Clínica Veterinária Popular', 'Pet Vet Center',
    'Clínica Bicho Saudável', 'VetLife Clínica', 'Clínica Animal Feliz', 'Vet Express',
    'Clínica Veterinária Amigo', 'VetPlus', 'Clínica Pet Saúde', 'Vet Center Premium',
  ],
  'Imobiliárias': [
    'Imobiliária Central', 'Casa & Lar Imóveis', 'Imobiliária do Bairro', 'Prime Imóveis',
    'Imobiliária Viva', 'Lar Novo Imóveis', 'Imobiliária Confiança', 'Casa Fácil',
    'Imobiliária Master', 'Imóveis Express', 'Imobiliária Horizonte', 'Lar Perfeito',
  ],
  'Contabilidades': [
    'Contabilidade Express', 'Contábil Center', 'Escritório Contábil do Zé', 'Contabilidade Premium',
    'Contábil Fácil', 'Escritório Contábil Central', 'Contabilidade Confiança', 'Contábil Master',
    'Contabilidade Popular', 'Escritório Contábil Vida', 'Contabilidade Ágil', 'Contábil Plus',
  ],
  'Farmácias': [
    'Farmácia Popular', 'Farma Saúde', 'Farmácia do Bairro', 'DrogaFarma',
    'Farmácia Central', 'Farma Express', 'Farmácia Vida', 'Farma Plus',
    'Farmácia Bem Estar', 'Farma Desconto', 'Farmácia Saúde Total', 'Farma Ponto',
  ],
  'Lava-jatos': [
    'Lava Jato Brilho', 'Auto Lavagem Express', 'Lava Rápido Central', 'Lava Jato do Zé',
    'Auto Spa', 'Lava Jato Premium', 'Lavagem Automotiva 10', 'Lava Jato Popular',
    'Auto Limpeza Express', 'Lava Jato do Bairro', 'Lava Jato Diamante', 'Auto Wash Center',
  ],
}

// Default names for niches not in the list above
const DEFAULT_FULL_NAMES = [
  'Estabelecimento Central', 'Comércio do Bairro', 'Serviços Premium',
  'Ponto Express', 'Centro Profissional', 'Espaço Master', 'Comércio Popular',
  'Serviços Rápidos', 'Ponto Central', 'Espaço do Bairro', 'Comércio Express',
  'Centro de Serviços', 'Ponto Plus', 'Espaço Vida', 'Comércio Total',
]

// ── Curated high-res Unsplash photo URLs per niche ────────────────────────
const NICHE_PHOTOS: Record<string, string[]> = {
  'Barbearias': [
    'https://images.unsplash.com/photo-1503951914875-452162b0f3f1?auto=format&fit=crop&w=600&q=80',
    'https://images.unsplash.com/photo-1585747860715-2ba37e788b70?auto=format&fit=crop&w=600&q=80',
    'https://images.unsplash.com/photo-1621605815971-fbc98d665033?auto=format&fit=crop&w=600&q=80',
    'https://images.unsplash.com/photo-1599351431202-1e0f0137899a?auto=format&fit=crop&w=600&q=80',
    'https://images.unsplash.com/photo-1512690459411-b9245aed614b?auto=format&fit=crop&w=600&q=80',
    'https://images.unsplash.com/photo-1622286342621-4bd786c2447c?auto=format&fit=crop&w=600&q=80',
    'https://images.unsplash.com/photo-1593702295094-aea22597af65?auto=format&fit=crop&w=600&q=80',
    'https://images.unsplash.com/photo-1532710093739-9470acff878f?auto=format&fit=crop&w=600&q=80',
    'https://images.unsplash.com/photo-1634449571010-02389ed0f9b0?auto=format&fit=crop&w=600&q=80',
    'https://images.unsplash.com/photo-1517832606589-7629c33971a3?auto=format&fit=crop&w=600&q=80',
  ],
  'Salões de beleza': [
    'https://images.unsplash.com/photo-1560066984-138dadb4c035?auto=format&fit=crop&w=600&q=80',
    'https://images.unsplash.com/photo-1522337360788-8b13dee7a37e?auto=format&fit=crop&w=600&q=80',
    'https://images.unsplash.com/photo-1562322140-8baeececf3df?auto=format&fit=crop&w=600&q=80',
    'https://images.unsplash.com/photo-1521590832167-7bcbfaa6381f?auto=format&fit=crop&w=600&q=80',
    'https://images.unsplash.com/photo-1487412720507-e7ab37603c6f?auto=format&fit=crop&w=600&q=80',
  ],
  'Restaurantes': [
    'https://images.unsplash.com/photo-1517248135467-4c7edcad34c4?auto=format&fit=crop&w=600&q=80',
    'https://images.unsplash.com/photo-1555396273-367ea4eb4db5?auto=format&fit=crop&w=600&q=80',
    'https://images.unsplash.com/photo-1552566626-52f8b828add9?auto=format&fit=crop&w=600&q=80',
    'https://images.unsplash.com/photo-1550966871-3ed3cdb5ed0c?auto=format&fit=crop&w=600&q=80',
  ],
  'Pizzarias': [
    'https://images.unsplash.com/photo-1513104890138-7c749659a591?auto=format&fit=crop&w=600&q=80',
    'https://images.unsplash.com/photo-1590947132387-155cc02f3212?auto=format&fit=crop&w=600&q=80',
    'https://images.unsplash.com/photo-1574071318508-1cdbab80d002?auto=format&fit=crop&w=600&q=80',
    'https://images.unsplash.com/photo-1565299624946-b28f40a0ae38?auto=format&fit=crop&w=600&q=80',
  ],
  'Academias': [
    'https://images.unsplash.com/photo-1534438327276-14e5300c3a48?auto=format&fit=crop&w=600&q=80',
    'https://images.unsplash.com/photo-1540497077202-7c8a3999166f?auto=format&fit=crop&w=600&q=80',
    'https://images.unsplash.com/photo-1571902943202-507ec2618e8f?auto=format&fit=crop&w=600&q=80',
    'https://images.unsplash.com/photo-1581009146145-b5ef050c2e1e?auto=format&fit=crop&w=600&q=80',
  ],
  'Petshops': [
    'https://images.unsplash.com/photo-1583337130417-3346a1be7dee?auto=format&fit=crop&w=600&q=80',
    'https://images.unsplash.com/photo-1548767797-d8c844163c4c?auto=format&fit=crop&w=600&q=80',
    'https://images.unsplash.com/photo-1516734212186-a967f81ad0d7?auto=format&fit=crop&w=600&q=80',
    'https://images.unsplash.com/photo-1587300003388-59208cc962cb?auto=format&fit=crop&w=600&q=80',
  ],
  'Dentistas': [
    'https://images.unsplash.com/photo-1588776814546-1ffcf47267a5?auto=format&fit=crop&w=600&q=80',
    'https://images.unsplash.com/photo-1629909613654-28e377c37b09?auto=format&fit=crop&w=600&q=80',
    'https://images.unsplash.com/photo-1606811841689-23dfddce3e95?auto=format&fit=crop&w=600&q=80',
  ],
  'Clínicas de estética': [
    'https://images.unsplash.com/photo-1570172619644-dfd03ed5d881?auto=format&fit=crop&w=600&q=80',
    'https://images.unsplash.com/photo-1616394584738-fc6e612e71b9?auto=format&fit=crop&w=600&q=80',
    'https://images.unsplash.com/photo-1519415510236-718bdfcd89c8?auto=format&fit=crop&w=600&q=80',
  ],
  'Oficinas mecânicas': [
    'https://images.unsplash.com/photo-1486006920555-c77dce18193b?auto=format&fit=crop&w=600&q=80',
    'https://images.unsplash.com/photo-1619642751034-765dfdf7c58e?auto=format&fit=crop&w=600&q=80',
    'https://images.unsplash.com/photo-1617469767053-d3b523a0b982?auto=format&fit=crop&w=600&q=80',
  ],
  'Padarias': [
    'https://images.unsplash.com/photo-1509440159596-0249088772ff?auto=format&fit=crop&w=600&q=80',
    'https://images.unsplash.com/photo-1555507036-ab1f4038808a?auto=format&fit=crop&w=600&q=80',
  ]
}

const DEFAULT_PHOTOS = [
  'https://images.unsplash.com/photo-1497366216548-37526070297c?auto=format&fit=crop&w=600&q=80',
  'https://images.unsplash.com/photo-1497215728101-856f4ea42174?auto=format&fit=crop&w=600&q=80',
  'https://images.unsplash.com/photo-1556761175-5973dc0f32e7?auto=format&fit=crop&w=600&q=80',
]

function getRealNichePhoto(niche: string, index: number): string {
  const list = NICHE_PHOTOS[niche] || DEFAULT_PHOTOS
  return list[index % list.length]
}

// ── Realistic street names ─────────────────────────────────────────────
const STREETS = [
  'Rua das Flores', 'Av. Brasil', 'Rua São Paulo', 'Av. Paulista',
  'Rua Augusta', 'Rua Oscar Freire', 'Av. Rebouças', 'Rua da Consolação',
  'Av. Brigadeiro Faria Lima', 'Rua Haddock Lobo', 'Av. Santo Amaro',
  'Rua Vergueiro', 'Av. Liberdade', 'Rua da Mooca', 'Av. Sapopemba',
  'Rua Teodoro Sampaio', 'Av. Ipiranga', 'Rua Barão de Itapetininga',
  'Rua Voluntários da Pátria', 'Av. Lins de Vasconcelos',
  'Rua Domingos de Morais', 'Av. Indianópolis', 'Rua Tabapuã',
  'Av. Interlagos', 'Rua Cardeal Arcoverde', 'Av. Cupecê',
  'Rua Pamplona', 'Av. Aricanduva', 'Rua Harmonia', 'Av. Ibirapuera',
]

const NEIGHBORHOODS = [
  'Centro', 'Vila Mariana', 'Pinheiros', 'Mooca', 'Liberdade',
  'Santana', 'Lapa', 'Bela Vista', 'Itaim Bibi', 'Jardins',
  'Vila Madalena', 'Perdizes', 'Tatuapé', 'Penha', 'Butantã',
  'Santo Amaro', 'Ipiranga', 'Consolação', 'Brooklin', 'Campo Belo',
]

// ── Helpers ─────────────────────────────────────────────────────────────
function pick<T>(arr: T[]): T {
  return arr[Math.floor(Math.random() * arr.length)]
}

function randInt(min: number, max: number) {
  return Math.floor(Math.random() * (max - min + 1)) + min
}

function shuffleArray<T>(arr: T[]): T[] {
  const a = [...arr]
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]]
  }
  return a
}

function generateSignals(hasWebsite: boolean): Signal[] {
  const signals: Signal[] = []
  if (!hasWebsite) signals.push({ type: 'sem_site', label: 'Sem site', positive: false })
  if (Math.random() > 0.45) signals.push({ type: 'com_whatsapp', label: 'WhatsApp verificado', positive: true })
  if (Math.random() > 0.6) signals.push({ type: 'sem_instagram', label: 'Sem Instagram encontrado', positive: false })
  if (Math.random() > 0.6) signals.push({ type: 'baixa_avaliacao', label: 'Avaliação baixa', positive: false })
  if (Math.random() > 0.5) signals.push({ type: 'poucas_avaliacoes', label: 'Poucas avaliações', positive: false })
  return signals
}

// ── Main generator ──────────────────────────────────────────────────────
export function generateMockResults(niche: string, city: string, count = 12): SearchResult[] {
  const results: SearchResult[] = []

  // Get niche-specific names or fallback
  const namePool = NICHE_FULL_NAMES[niche] || DEFAULT_FULL_NAMES
  const shuffledNames = shuffleArray(namePool)

  const cityName = city.split(',')[0].trim()
  const stateName = city.includes(',') ? city.split(',')[1].trim() : 'SP'

  for (let i = 0; i < count; i++) {
    // Pick unique name, cycle if more results than names
    const name = shuffledNames[i % shuffledNames.length]

    const hasWebsite = Math.random() > 0.65
    const hasPhone = Math.random() > 0.15
    const rating = Math.round((2 + Math.random() * 3) * 10) / 10
    const signals = generateSignals(hasWebsite)
    const neighborhood = pick(NEIGHBORHOODS)

    results.push({
      placeId: `place_${crypto.randomUUID().slice(0, 8)}`,
      name,
      address: `${pick(STREETS)}, ${randInt(10, 2000)} – ${neighborhood}`,
      city: cityName,
      state: stateName,
      phone: hasPhone ? `(${randInt(11, 99)}) 9${randInt(1000, 9999)}-${randInt(1000, 9999)}` : '',
      website: hasWebsite ? `https://${name.toLowerCase().replace(/\s+/g, '').replace(/[^a-z0-9]/g, '')}.com.br` : '',
      rating,
      reviewCount: randInt(0, 500),
      category: niche,
      photoUrl: getRealNichePhoto(niche, i),
      signals,
      instagramUrl: Math.random() > 0.45
        ? `https://instagram.com/${name.toLowerCase().replace(/\s+/g, '').replace(/[^a-z0-9]/g, '')}`
        : undefined,
      instagramFollowers: Math.random() > 0.4 ? randInt(80, 25000) : undefined,
    })
  }

  // Sort: more opportunity signals first
  results.sort((a, b) => {
    const aGaps = a.signals.filter(s => !s.positive).length
    const bGaps = b.signals.filter(s => !s.positive).length
    return bGaps - aGaps
  })

  return results
}
