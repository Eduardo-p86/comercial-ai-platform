import { cleanDesign, experiences, whatsappDigits, type SiteDesign } from './site-commerce'
import { commercialSection, renderPremium } from './site-premium'
import { resolveSceneMedia, type SceneMediaSpec } from './site-videos'
import fs from 'fs'
import path from 'path'
import type { SiteReview } from './site-enrichment'
import {
  resolveSiteTemplate,
  SITE_TEMPLATES,
  type SiteTemplateId,
  type SiteTemplateMeta,
  type TemplateProProfile,
} from './site-templates'

export interface SiteBuildInput {
  design?: SiteDesign
  demonstration?: boolean
  leadName: string
  leadCity: string
  leadCategory: string
  leadPhone?: string
  leadAddress?: string
  leadWebsite?: string
  leadPhotoUrl?: string
  leadRating?: number
  leadReviewCount?: number
  leadInstagramUrl?: string
  leadMapsUrl?: string
  leadOpeningHours?: Record<string, string>
  leadReviews?: SiteReview[]
  leadGalleryUrls?: string[]
  template?: string
  templateVariantIndex?: number
  slug?: string
}

export interface SiteServiceItem {
  category: string
  name: string
  desc: string
  duration?: string
}

export interface SiteFaqItem {
  q: string
  a: string
}

export interface SiteCopy {
  template?: string
  palette: string
  tagline: string
  navAboutLabel: string
  navServicesLabel: string
  heroEyebrow: string
  heroTitlePrefix: string
  heroTitleEm: string
  heroDesc: string
  scrollHint: string
  aboutTitle: string
  aboutP1: string
  aboutP2: string
  servicesEyebrow: string
  servicesTitlePrefix: string
  servicesTitleEm: string
  services: SiteServiceItem[]
  perksEyebrow: string
  perksTitlePrefix: string
  perksTitleEm: string
  perks: string[]
  faq: SiteFaqItem[]
  bannerTitle: string
  footerTitlePrefix: string
  footerTitleEm: string
  giantWord: string
}

export const VALID_PALETTES = [
  'padaria', 'trattoria', 'cafe', 'clinica', 'studio', 'pet', 'flora',
  'corporativo', 'tattoo', 'carbono', 'mercado', 'varejo', 'hotel',
  'educacao', 'eventos', 'acougue', 'farmacia', 'otica', 'assistencia',
  'auto', 'construcao', 'viagem', 'imobiliaria', 'arquitetura',
] as const

const assetCache: {
  campaignCss?: string
  commerceCss?: string
  commerceJs?: string
  productJs?: string
  cssCine?: string
  vendorJs?: string
  cine3dJs?: string
  premiumCss?: string
} = {}

function readAsset(relPath: string, key: keyof typeof assetCache): string {
  if (process.env.NODE_ENV === 'production' && assetCache[key]) {
    return assetCache[key]!
  }
  const full = path.join(process.cwd(), 'public', relPath)
  const content = fs.existsSync(full) ? fs.readFileSync(full, 'utf-8') : ''
  assetCache[key] = content
  return content
}

function getSiteAssets() {
  return {
    campaignCss: readAsset('site-campaign.css','campaignCss'),
    commerceCss: readAsset('site-commerce.css', 'commerceCss'),
    commerceJs: readAsset('site-commerce.js', 'commerceJs'),
    productJs: readAsset('site-product-stage.js', 'productJs'),
    cssCine: readAsset('site-cinematic.css', 'cssCine'),
    vendorJs: readAsset(path.join('vendor', 'skr-vendor.min.js'), 'vendorJs'),
    cine3dJs: readAsset('site-cinematic-3d.js', 'cine3dJs'),
    premiumCss: readAsset('site-premium-refined.css', 'premiumCss'),
  }
}

export function inferPalette(category: string, businessName = ''): string {
  const txt = `${category} ${businessName}`.toLowerCase()
  if (/otic|ocul|vis[aã]o|lente/.test(txt)) return 'otica'
  if (/barbear|barber|navalha/.test(txt)) return 'carbono'
  if (/tatuag|tattoo|pierc/.test(txt)) return 'tattoo'
  if (/sal[aã]o|beleza|cabelo|manicur|lash|cilios|sobranc/.test(txt)) return 'flora'
  if (/est[eé]t|spa|harmoniz|dermat|dent|odonto|cl[ií]nica|m[eé]dic|fisio|sa[uú]de/.test(txt)) return 'clinica'
  if (/academ|gym|crossfit|pilates|fitness|treino/.test(txt)) return 'studio'
  if (/pet|vet|cachorr|animal/.test(txt)) return 'pet'
  if (/pizz|trattoria|massas|restaur|churrasc|bistr|lanch|hamburg/.test(txt)) return 'trattoria'
  if (/padar|confeit|bolo|doce|p[aã]o/.test(txt)) return 'padaria'
  if (/caf[eé]|cafeter|espresso/.test(txt)) return 'cafe'
  if (/farm[aá]c|drogaria/.test(txt)) return 'farmacia'
  if (/oficin|mec[aâ]nic|auto|lava|pneu|funilar/.test(txt)) return 'auto'
  if (/roupa|moda|boutique|loja|calcad|vestu|fashion/.test(txt)) return 'varejo'
  return 'carbono'
}

export function normalizeWaPhone(rawPhone?: string): string {
  return whatsappDigits(rawPhone)
}

function escapeHtml(value: unknown): string {
  return String(value ?? '').replace(/[&<>"']/g, ch => ({
    '&': '&amp;',
    '<': '&lt;',
    '>': '&gt;',
    '"': '&quot;',
    "'": '&#39;',
  }[ch]!))
}

function safeJsonScript(data: unknown): string {
  return JSON.stringify(data).replace(/</g, '\\u003c').replace(/>/g, '\\u003e')
}

function upgradePhotoUrl(url?: string): string {
  if (!url) return ''
  if (url.includes('images.unsplash.com')) {
    return url.replace(/([?&])w=\d+/i, '$1w=1600').replace(/([?&])q=\d+/i, '$1q=85')
  }
  return url
}

const DAY_INDEX_MAP: Array<[RegExp, string, string]> = [
  [/dom|sunday/i, '0', 'Domingo'],
  [/seg|monday/i, '1', 'Segunda-feira'],
  [/ter|tuesday/i, '2', 'Terça-feira'],
  [/qua|wednesday/i, '3', 'Quarta-feira'],
  [/qui|thursday/i, '4', 'Quinta-feira'],
  [/sex|friday/i, '5', 'Sexta-feira'],
  [/s[aá]b|saturday/i, '6', 'Sábado'],
]

function parseOpeningHours(rawHours?: Record<string, string>): {
  hrs: Record<string, [string, string][] | null>
  hl: [string, string][]
} {
  const defaultHrs: Record<string, [string, string][] | null> = {
    '0': null,
    '1': [['09:00', '19:30']],
    '2': [['09:00', '19:30']],
    '3': [['09:00', '19:30']],
    '4': [['09:00', '19:30']],
    '5': [['09:00', '20:00']],
    '6': [['09:00', '18:00']],
  }
  const defaultHl: [string, string][] = [
    ['Segunda a Sexta', '09:00 — 19:30 (Agenda no chat)'],
    ['Sábado', '09:00 — 18:00 (Sem ligação)'],
  ]
  if (!rawHours || Object.keys(rawHours).length === 0) {
    return { hrs: defaultHrs, hl: defaultHl }
  }

  const hrs: Record<string, [string, string][] | null> = {
    '0': null, '1': null, '2': null, '3': null, '4': null, '5': null, '6': null,
  }
  const hl: [string, string][] = []

  for (const [dayKey, val] of Object.entries(rawHours)) {
    const mapped = DAY_INDEX_MAP.find(([rx]) => rx.test(dayKey))
    const label = mapped ? mapped[2] : dayKey
    const cleanVal = String(val || '').trim()
    hl.push([label, cleanVal || 'Fechado'])

    if (!mapped || !cleanVal || /fechado|closed/i.test(cleanVal)) continue
    if (/24\s*h/i.test(cleanVal)) {
      hrs[mapped[1]] = [['00:00', '23:59']]
      continue
    }
    const ranges = [...cleanVal.matchAll(/(\d{1,2}):(\d{2})\s*[–—-]\s*(\d{1,2}):(\d{2})/g)]
    if (ranges.length > 0) {
      hrs[mapped[1]] = ranges.map(m => [
        `${m[1].padStart(2, '0')}:${m[2]}`,
        `${m[3].padStart(2, '0')}:${m[4]}`,
      ])
    }
  }

  return {
    hrs: hl.length > 0 ? hrs : defaultHrs,
    hl: hl.length > 0 ? hl : defaultHl,
  }
}

/**
 * Nomes do Google Maps costumam vir com palavras-chave de SEO
 * ("Spa Rio Beauty - Salao de Beleza em Copacabana", "Maison Hair l salão l Ipanema").
 * Mantém só o nome da marca: remove parênteses e corta no primeiro separador.
 */
export function cleanBusinessName(raw: string): string {
  const original = String(raw || '').replace(/\s+/g, ' ').trim()
  let name = original.replace(/\s*\([^)]*\)\s*/g, ' ').replace(/\s+/g, ' ').trim()
  const parts = name.split(/\s+(?:-|–|—|\||·|•|\/)\s+|\s+l\s+|\s*\|\s*/)
  if (parts.length > 1 && parts[0].trim().length >= 3) name = parts[0].trim()
  return name || original
}

/** Nicho real do lead para exibição (ex.: "Pet Shop"); cai no rótulo do template se vier longo demais. */
function segmentLabelFor(category: string, meta: SiteTemplateMeta): string {
  const c = String(category || '').replace(/\s+/g, ' ').trim()
  if (!c || c.length > 26) return meta.segment
  return c.charAt(0).toUpperCase() + c.slice(1)
}

export function buildFallbackSiteCopy(input: SiteBuildInput): SiteCopy {
  input = { ...input, leadName: cleanBusinessName(input.leadName) }
  const cityShort = input.leadCity.split(',')[0].trim() || input.leadCity
  const templateId = resolveSiteTemplate(input.leadCategory, input.leadName, input.template, input.templateVariantIndex)
  const meta = SITE_TEMPLATES[templateId]

  const giant = input.leadCategory
    .normalize('NFD').replace(/[\u0300-\u036f]/g, '')
    .split(/\s+/)[0]
    .toUpperCase()
    .slice(0, 11) || 'EXPERIENCE'

  const bySegment: Partial<Record<SiteTemplateId, {
    prefix: string
    em: string
    aboutTitle: string
    svcPrefix: string
    svcEm: string
    services: SiteServiceItem[]
  }>> = {
    'barber-noir-3d': {
      prefix: 'Precisão, lâmina e',
      em: 'presença',
      aboutTitle: 'A Casa & A Lâmina',
      svcPrefix: 'Cortes & Rituais',
      svcEm: 'sob medida',
      services: [
        { category: 'Assinatura', name: 'Corte Editorial & Visagismo', desc: 'Estudo de proporção facial com tesoura japonesa e acabamento a laser.', duration: '45 min' },
        { category: 'Barboterapia', name: 'Barba, Vapor & Toalha Quente', desc: 'Rituais térmicos com espumas densas, navalha precisa e pós-barba.', duration: '35 min' },
        { category: 'Combo', name: 'Experiência Completa', desc: 'Corte de assinatura somado ao ritual completo de barba e hidratação.', duration: '75 min' },
        { category: 'Acabamento', name: 'Degradê Navalhado & Contorno', desc: 'Transição limpa, linha definida e estilização pronta para o dia.', duration: '40 min' },
        { category: 'Sobrancelha', name: 'Alinhamento & Camuflagem', desc: 'Limpeza sutil dos fios com naturalidade absoluta.', duration: '20 min' },
      ],
    },
    'atelier-glass-3d': {
      prefix: 'Beleza em movimento,',
      em: 'leveza real',
      aboutTitle: 'O Ateliê Editorial',
      svcPrefix: 'Rituais',
      svcEm: 'personalizados',
      services: [
        { category: 'Colorimetria', name: 'Mechas & Iluminação Sutil', desc: 'Reflexos desenhados para valorizar o tom da pele e manter o brilho.', duration: '150 min' },
        { category: 'Corte', name: 'Corte Editorial em Camadas', desc: 'Caimento fluido pensado para funcionar no dia a dia com praticidade.', duration: '60 min' },
        { category: 'Terapia', name: 'Reconstrução & Seda Capilar', desc: 'Nutrição profunda da fibra com selagem térmica e maciez duradoura.', duration: '50 min' },
        { category: 'Styling', name: 'Escova Modelada & Ondas', desc: 'Textura leve e brilho de passarela para compromissos ou eventos.', duration: '45 min' },
        { category: 'Rosto', name: 'Design de Sobrancelha & Glow', desc: 'Harmonia natural preservando o desenho próprio do olhar.', duration: '35 min' },
      ],
    },
    'bistro-stage-3d': {
      prefix: 'Fogo alto, origem e',
      em: 'paladar vivo',
      aboutTitle: 'Do Fogo à Mesa',
      svcPrefix: 'Carta &',
      svcEm: 'experiências',
      services: [
        { category: 'Chef', name: 'Menu Degustação da Casa', desc: 'Sequência sazonais com entradas, prato principal e finalização fresca.', duration: 'Mesa 90 min' },
        { category: 'Brasa', name: 'Cortes Nobres & Acompanhamentos', desc: 'Cocção no ponto exato com reduções artesanais e ervas da estação.', duration: 'Salão / Entrega' },
        { category: 'Artesanal', name: 'Massas Frescas & Molhos Lentos', desc: 'Preparo diário com fermentação calma e texturas envolventes.', duration: 'À la carte' },
        { category: 'Reserva', name: 'Mesa Especial para Grupos', desc: 'Combine quantidade de lugares e detalhes comemorativos direto pelo chat.', duration: 'Sob reserva' },
        { category: 'Bar', name: 'Harmonização & Autoral', desc: 'Seleção de bebidas e combinações sugeridas pela brigada.', duration: 'Salão' },
      ],
    },
    'loja-vitrine-3d': {
      prefix: 'Silhueta urbana,',
      em: 'edição limitada',
      aboutTitle: 'Manifesto & Drop',
      svcPrefix: 'Lookbook &',
      svcEm: 'peças-chave',
      services: [
        { category: 'Drop 01', name: 'Linha Essencial & Alfaiataria', desc: 'Peças estruturadas de uso diário com caimento impecável e toque leve.', duration: 'Grade completa' },
        { category: 'Consultoria', name: 'Personal Shopper no Chat', desc: 'Informe seu estilo e medidas na conversa para receber combinações reais.', duration: 'Resposta rápida' },
        { category: 'Provador', name: 'Reserva de Provador VIP', desc: 'Deixamos suas peças favoritas separadas antes mesmo de você chegar à loja.', duration: '30 min' },
        { category: 'Street', name: 'Edição Limitada & Acessórios', desc: 'Séries enxutas com acabamento premium e poucas unidades por tamanho.', duration: 'Enquanto durar' },
        { category: 'Envio', name: 'Condicional & Entrega Local', desc: 'Combine envio express ou retirada no mesmo dia sem burocracia.', duration: 'Mesmo dia' },
      ],
    },
    'clinic-precision-3d': {
      prefix: 'Precisão clínica,',
      em: 'beleza silenciosa',
      aboutTitle: 'Ciência & Harmonia',
      svcPrefix: 'Protocolos',
      svcEm: 'clínicos',
      services: [
        { category: 'Diagnóstico', name: 'Avaliação Facial 360°', desc: 'Análise anatômica detalhada para planos progressivos e naturais.', duration: '45 min' },
        { category: 'Bioestímulo', name: 'Firmeza & Qualidade Dérmica', desc: 'Estimulação gradual de colágeno mantendo expressão autêntica.', duration: '50 min' },
        { category: 'Pele', name: 'Protocolos de Viço & Textura', desc: 'Tecnologias gentis para luminosidade uniforme e poros refinados.', duration: '40 min' },
        { category: 'Corporal', name: 'Contorno & Remodelação', desc: 'Equipamentos de última geração combinados a acompanhamento contínuo.', duration: '60 min' },
        { category: 'Retorno', name: 'Acompanhamento Pós-Cuidado', desc: 'Reavaliação programada e suporte direto na conversa.', duration: '25 min' },
      ],
    },
    'cyber-neon-3d': {
      prefix: 'Ritmo próprio,',
      em: 'zero padrão',
      aboutTitle: 'DNA do Estúdio',
      svcPrefix: 'Sessões &',
      svcEm: 'serviços',
      services: [
        { category: 'Studio', name: 'Atendimento Assinatura', desc: 'Execução de alto nível com visual marcante e atenção total.', duration: '50 min' },
        { category: 'Express', name: 'Manutenção & Ajustes Finos', desc: 'Precisão cirúrgica para manter o visual alinhado toda semana.', duration: '30 min' },
        { category: 'Projeto', name: 'Briefing Personalizado no Chat', desc: 'Troque referências e alinhe horários direto pela conversa.', duration: 'Sob medida' },
        { category: 'VIP', name: 'Sessão Completa de Estúdio', desc: 'Horário exclusivo reservado sem espera nem telefonemas.', duration: '70 min' },
      ],
    },
    'negocio-local-3d': {
      prefix: 'Perto de você,',
      em: 'feito com cuidado',
      aboutTitle: 'Quem somos',
      svcPrefix: 'Serviços',
      svcEm: 'em destaque',
      services: [
        { category: 'Atendimento', name: 'Atendimento Personalizado', desc: 'Entendemos a sua necessidade e indicamos a melhor solução, sem enrolação.', duration: 'Sob consulta' },
        { category: 'Orçamento', name: 'Orçamento pela Conversa', desc: 'Envie sua dúvida no chat e receba valores e prazos rapidamente.', duration: 'Resposta rápida' },
        { category: 'Agenda', name: 'Horário Marcado', desc: 'Informe o dia e o horário de preferência para a equipe consultar.', duration: 'Seg a Sáb' },
        { category: 'Qualidade', name: 'Padrão Aprovado pelos Clientes', desc: 'Reconhecidos pelas avaliações no Google e pela indicação de quem já é cliente.', duration: 'Nota Google' },
        { category: 'Suporte', name: 'Acompanhamento e Pós-venda', desc: 'Ajustes, retornos e remarcações tratados direto pela conversa.', duration: 'Contínuo' },
      ],
    },
  }

  const fallbackWords = experiences[templateId].title.trim().split(/\s+/)
  const preset = bySegment[templateId] || {
    prefix: fallbackWords.slice(0, -1).join(' ') || experiences[templateId].title,
    em: fallbackWords.length > 1 ? fallbackWords[fallbackWords.length - 1] : meta.editorialChapters[0],
    aboutTitle: meta.editorialChapters[0],
    svcPrefix: experiences[templateId].menu,
    svcEm: 'sob medida',
    services: experiences[templateId].offers.map(o => ({ name: o.name, category: o.category, desc: o.description })),
  }

  return {
    template: templateId,
    palette: meta.defaultPalette || inferPalette(input.leadCategory, input.leadName),
    tagline: `${segmentLabelFor(input.leadCategory, meta)} · Experiência em ${cityShort}`,
    navAboutLabel: 'Manifesto',
    navServicesLabel: meta.segment === 'Loja de roupas' ? 'Lookbook' : 'Menu',
    heroEyebrow: `${segmentLabelFor(input.leadCategory, meta).toUpperCase()} · ${cityShort.toUpperCase()}`,
    heroTitlePrefix: preset.prefix,
    heroTitleEm: preset.em,
    heroDesc: `${input.leadName}: ${segmentLabelFor(input.leadCategory, meta).toLowerCase()} em ${cityShort}. Escolha serviço, profissional e horário direto na conversa — sem ligação.`,
    scrollHint: 'Role para explorar',
    aboutTitle: preset.aboutTitle,
    aboutP1: `Em ${cityShort}, ${input.leadName} transforma o atendimento em uma jornada cuidadosa do primeiro contato ao acabamento final.`,
    aboutP2: 'Escolha o serviço e informe suas preferências. A equipe responde pelo WhatsApp para combinar os detalhes.',
    servicesEyebrow: meta.segment === 'Restaurante' ? 'Gastronomia' : meta.segment === 'Loja de roupas' ? 'Coleção & Curadoria' : 'Especialidades',
    servicesTitlePrefix: preset.svcPrefix,
    servicesTitleEm: preset.svcEm,
    services: preset.services,
    perksEyebrow: 'Diferenciais',
    perksTitlePrefix: 'Construído nos',
    perksTitleEm: 'detalhes',
    perks: [
      'Solicitações pelo WhatsApp',
      'Escolha de serviço e profissional antes de ir',
      'Preferência de data e horário',
      `Localização privilegiada em ${cityShort}`,
      'Atendimento pontual sem telefonemas',
      'Observações enviadas junto com o pedido',
    ],
    faq: [
      { q: 'Preciso ligar para agendar ou tirar dúvidas?', a: 'Você pode preparar a mensagem nesta página e conversar com a equipe pelo WhatsApp cadastrado.' },
      { q: 'Consigo escolher quem vai me atender?', a: 'Informe sua preferência no campo de observações. A equipe verifica a disponibilidade.' },
      { q: 'E se precisar remarcar ou cancelar meu horário?', a: 'Descreva o horário original e a alteração desejada. A equipe responde à sua solicitação pelo WhatsApp.' },
      { q: 'Onde fica localizado o espaço?', a: input.leadAddress ? `Estamos em ${input.leadAddress}.` : `Atendemos em ${input.leadCity}.` },
    ],
    bannerTitle: 'Pronto para viver essa experiência de perto?',
    footerTitlePrefix: 'Reserve sem ligar,',
    footerTitleEm: 'tudo na conversa',
    giantWord: giant,
  }
}

interface RenderContext {
  commerce?: string
  input: SiteBuildInput
  /** Nicho real do lead para exibição. */
  segmentLabel: string
  copy: SiteCopy
  meta: SiteTemplateMeta
  waDigits: string
  waHref: string
  cityShort: string
  addressDisplay: string
  rating: number
  reviewCount: number
  starsText: string
  igHandle: string
  photos: string[]
  pros: TemplateProProfile[]
  parsedHours: { hrs: Record<string, [string, string][] | null>; hl: [string, string][] }
  reviews: SiteReview[]
  slug: string
  media: SceneMediaSpec
}

function buildPhotoPool(input: SiteBuildInput, meta: SiteTemplateMeta): string[] {
  const realPhotos = [
    input.leadPhotoUrl,
    ...(Array.isArray(input.leadGalleryUrls) ? input.leadGalleryUrls : []),
  ]
    .filter((u): u is string => typeof u === 'string' && u.trim().length > 0)
    .map(upgradePhotoUrl)

  const combined = [...realPhotos]
  for (const fallbackUrl of meta.curatedPhotos) {
    if (!combined.includes(fallbackUrl)) combined.push(fallbackUrl)
  }
  return combined
}

/* =========================================================
   EDITORIAL 3D · linguagem visual inspirada em landonorris.com
   ========================================================= */

type SectionTheme = 'paper' | 'dark'
interface ChapterRef { id: string; label: string }

const ICON_ARROW =
  '<svg viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.8" aria-hidden="true"><path d="M4 12 12 4M5.5 4H12v6.5"/></svg>'
const ICON_CHAT =
  '<svg viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.6" aria-hidden="true"><path d="M2.5 3.5h11v7h-6l-3 2.5v-2.5h-2z"/></svg>'

const STOP_WORDS = new Set(['&', 'e', 'de', 'da', 'do', 'das', 'dos', 'the', 'and', '-', '·', '|'])

function nameWords(name: string): string[] {
  return name.trim().split(/\s+/).filter(Boolean)
}

/** Divide o nome em duas linhas equilibradas (logo empilhado e título gigante). */
function splitName(name: string): [string, string] {
  const words = nameWords(name)
  if (words.length <= 1) return [words[0] || name, '']
  let best = 1
  let bestDiff = Infinity
  for (let i = 1; i < words.length; i++) {
    const a = words.slice(0, i).join(' ').length
    const b = words.slice(i).join(' ').length
    const diff = Math.abs(a - b)
    if (diff < bestDiff) {
      bestDiff = diff
      best = i
    }
  }
  return [words.slice(0, best).join(' '), words.slice(best).join(' ')]
}

function initialsOf(name: string): string {
  const sig = nameWords(name).filter(w => !STOP_WORDS.has(w.toLowerCase()) && /[a-z0-9À-ÿ]/i.test(w))
  const letters = (sig.length >= 2 ? [sig[0][0], sig[1][0]] : [(sig[0] || name).slice(0, 2)]).join('')
  return letters.toUpperCase()
}

function signatureText(name: string): string {
  const words = nameWords(name)
  let out = ''
  for (const w of words) {
    const next = out ? `${out} ${w}` : w
    if (next.length > 16 && out) break
    out = next
  }
  return out || name
}

function mixHeading(prefix: string, em: string): string {
  return `<span class="t-sans">${escapeHtml(prefix)}</span> <span class="t-serif t-hl">${escapeHtml(em)}</span>`
}

function topoSvg(seed: number): string {
  return `<svg class="skr-topo" data-topo="${seed}" viewBox="0 0 1600 1000" preserveAspectRatio="xMidYMid slice" aria-hidden="true"></svg>`
}

function photoAt(ctx: RenderContext, i: number): string {
  return ctx.photos.length ? ctx.photos[((i % ctx.photos.length) + ctx.photos.length) % ctx.photos.length] : ''
}

function imgTag(src: string, alt: string, extra = ''): string {
  if (!src) return ''
  return `<img src="${escapeHtml(src)}" alt="${escapeHtml(alt)}" referrerpolicy="no-referrer" loading="lazy" decoding="async"${extra}/>`
}

function signatureSvg(name: string): string {
  const text = signatureText(name)
  const fs = Math.round(Math.max(96, Math.min(210, 2300 / Math.max(6, text.length))))
  return `<svg viewBox="0 0 1000 320" aria-hidden="true">
      <text x="500" y="200" text-anchor="middle" font-size="${fs}">${escapeHtml(text)}</text>
      <path d="M150,262 C330,214 520,300 700,236 S880,206 930,226" pathLength="1"/>
    </svg>`
}

/* ---------- Navegação, menu e loader ---------- */

function renderLoader(ctx: RenderContext): string {
  const [l1, l2] = splitName(ctx.input.leadName)
  return `
  <div class="skr-loader" data-loader aria-hidden="true">
    <div class="skr-loader-name"><span class="t-serif">${escapeHtml(l1)}</span> <span class="t-sans">${escapeHtml(l2)}</span></div>
    <div>
      <div class="skr-loader-row">
        <span class="skr-label" style="color:var(--on-dark-soft)">${escapeHtml(ctx.segmentLabel)} · ${escapeHtml(ctx.cityShort)}</span>
        <span class="skr-loader-count t-sans" data-loader-count>0</span>
      </div>
      <div class="skr-loader-bar"><i data-loader-bar></i></div>
    </div>
  </div>`
}

function renderNav(ctx: RenderContext): string {
  const [l1, l2] = splitName(ctx.input.leadName)
  return `
  <header class="skr-nav" data-nav>
    <a class="skr-logo" href="#ch-hero" aria-label="${escapeHtml(ctx.input.leadName)} — início">
      <span class="l1 t-serif">${escapeHtml(l1)}</span>
      ${l2 ? `<span class="l2 t-sans">${escapeHtml(l2)}</span>` : ''}
    </a>
    <a class="skr-nav-mark t-sans" href="#ch-hero" aria-hidden="true" tabindex="-1">${escapeHtml(initialsOf(ctx.input.leadName))}</a>
    <div class="skr-nav-right">
      <button type="button" class="skr-pill" data-bk-open="any">${ICON_CHAT}<span>Consultar<span class="lbl-long"> a equipe</span></span></button>
      <button type="button" class="skr-burger" data-menu-open aria-label="Abrir menu" aria-expanded="false"><i></i><i></i></button>
    </div>
  </header>`
}

function renderMenu(ctx: RenderContext, chapters: ChapterRef[]): string {
  const { input, addressDisplay, waDigits, waHref, cityShort } = ctx
  return `
  <div class="skr-menu skr-dark" id="skr-menu-overlay" aria-hidden="true" data-lenis-prevent>
    ${topoSvg(91)}
    <div class="skr-menu-top">
      <span class="skr-label">${escapeHtml(input.leadName)}</span>
      <button type="button" class="skr-ghost" data-menu-close>Fechar ✕</button>
    </div>
    <div class="skr-menu-grid">
      <nav class="skr-menu-nav" aria-label="Seções">
        ${chapters
          .map(
            (c, i) =>
              `<a class="skr-menu-link t-sans" href="#${escapeHtml(c.id)}"><small>0${i + 1}</small><span>${escapeHtml(c.label)}</span></a>`
          )
          .join('')}
        <button type="button" class="skr-menu-link t-serif t-hl" data-bk-open="any"><small>0${chapters.length + 1}</small><span>Fale com a equipe ↗</span></button>
      </nav>
      <div class="skr-menu-side">
        <span class="skr-label">Atendimento sem ligação</span>
        <p class="skr-body">Escolha o que você precisa e envie suas preferências à equipe.</p>
        ${addressDisplay ? `<p class="skr-body" style="color:var(--fg)">${escapeHtml(addressDisplay)}</p>` : ''}
        ${waDigits ? `<a class="skr-ghost" href="${escapeHtml(waHref)}" target="_blank" rel="noopener noreferrer">WhatsApp ↗</a>` : ''}
        ${input.leadInstagramUrl ? `<a class="skr-ghost" href="${escapeHtml(input.leadInstagramUrl)}" target="_blank" rel="noopener noreferrer">Instagram ↗</a>` : ''}
      </div>
    </div>
    <div class="skr-menu-bottom"><span>${escapeHtml(ctx.segmentLabel)}</span><span>${escapeHtml(cityShort)}</span></div>
  </div>`
}

/* ---------- Hero (zona 3D) ---------- */

function renderHero(ctx: RenderContext): string {
  const { input, copy, meta, rating, reviewCount, cityShort, media } = ctx
  const theme = meta.lando.heroTheme
  const [g1, g2] = splitName(input.leadName)
  const posterUrl = photoAt(ctx, 0)
  return `
  <section class="skr-hero ${theme === 'dark' ? 'skr-dark' : 'skr-paper'}" id="ch-hero" data-chapter data-nav-theme="${theme}">
    <video class="skr-hero-video" data-hero-video src="${escapeHtml(media.videoUrl)}" poster="${escapeHtml(posterUrl)}" autoplay loop muted playsinline preload="auto" aria-hidden="true"></video>
    ${posterUrl ? `<img class="skr-hero-poster" data-hero-poster src="${escapeHtml(posterUrl)}" alt="" aria-hidden="true" referrerpolicy="no-referrer"/>` : ''}
    <div class="skr-hero-scrim" aria-hidden="true"></div>
    ${topoSvg(7)}
    <div class="skr-hero-glow" aria-hidden="true"></div>
    <div class="skr-hero-giant" aria-hidden="true" data-fit-group>
      <span class="g1 t-sans" data-fit>${escapeHtml(g1)}</span>
      ${g2 ? `<span class="g2 t-serif" data-fit>${escapeHtml(g2)}</span>` : ''}
    </div>
    <div class="skr-hero-anchor" data-3d-anchor="hero" data-3d-drag role="img" aria-label="${escapeHtml(meta.modelLabel)} — arraste para girar"></div>
    <span class="skr-label skr-hero-eyebrow">${escapeHtml(copy.heroEyebrow)}</span>
    <div class="skr-hero-ui">
      <div class="skr-hero-left">
        <h1 class="skr-hero-title" data-split>${mixHeading(copy.heroTitlePrefix, copy.heroTitleEm)}</h1>
        <p class="skr-hero-desc">${escapeHtml(copy.heroDesc)}</p>
        <div class="skr-hero-ctas">
          <button type="button" class="skr-pill is-big" data-bk-open="any">${escapeHtml(meta.ctaHeroText)} ${ICON_ARROW}</button>
          <button type="button" class="skr-ghost" data-order-link>Consultar a equipe</button>
        </div>
      </div>
      <div class="skr-scroll-cue" aria-hidden="true"><span>${escapeHtml(copy.scrollHint || 'Role')}</span><i></i></div>
      <div class="skr-hero-right">
        ${
          rating > 0
            ? `<div class="skr-badge-round" title="Avaliação no Google"><strong class="t-sans">${rating.toFixed(1)}</strong><small>★ Google</small><small>${reviewCount > 0 ? `${reviewCount} notas` : cityShort}</small></div>`
            : ''
        }
        <button type="button" class="skr-card-mini" data-bk-open="any">
          <small>Atendimento</small><strong>Consultar disponibilidade</strong>
        </button>
      </div>
    </div>
  </section>`
}

/* ---------- Manifesto (linhas deslizantes + assinatura) ---------- */

function renderManifesto(ctx: RenderContext, num: string, theme: SectionTheme): string {
  const { copy, meta, input, rating, reviewCount, cityShort, media } = ctx
  const words = meta.marqueeWords
  const line = (offset: number, serifEvery: number) =>
    Array.from({ length: 6 }, (_, k) => {
      const w = words[(k + offset) % words.length]
      return k % serifEvery === 1 ? `<span class="t-serif">${escapeHtml(w)}</span>` : `<span>${escapeHtml(w)}</span>`
    }).join(' · ')
  return `
  <section class="skr-sec skr-${theme} skr-manifesto" id="ch-manifesto" data-chapter data-nav-theme="${theme}">
    ${topoSvg(13)}
    <div class="skr-slide" aria-hidden="true">
      <div class="skr-slide-lines t-sans">
        <div class="ln" data-slide="-1">${line(0, 2)}</div>
        <div class="ln" data-slide="1">${line(2, 3)}</div>
        <div class="ln" data-slide="-0.7">${line(4, 2)}</div>
      </div>
      <figure class="skr-slide-photo" style="margin:0"><video class="skr-slide-video" src="${escapeHtml(media.secondaryVideoUrl)}" poster="${escapeHtml(photoAt(ctx, 1))}" autoplay loop muted playsinline preload="auto" data-cam-img></video></figure>
      <div class="skr-signature" data-signature>${signatureSvg(input.leadName)}</div>
    </div>
    <div class="skr-wrap">
      <div class="skr-mani-body">
        <div>
          <span class="skr-label">${escapeHtml(num)} — ${escapeHtml(copy.aboutTitle)}</span>
          <h2 class="skr-mega" style="margin-top:22px" data-split>${mixHeading(copy.heroTitlePrefix, copy.heroTitleEm)}</h2>
        </div>
        <div>
          <p class="skr-lead" data-words>${escapeHtml(copy.aboutP1)}</p>
          <div class="skr-stats">
            ${rating > 0 ? `<div class="skr-stat"><strong class="t-sans">${rating.toFixed(1)}</strong><small>Nota Google</small></div>` : ''}
            <div class="skr-stat"><strong class="t-sans">${reviewCount > 0 ? escapeHtml(String(reviewCount)) : '100%'}</strong><small>${reviewCount > 0 ? 'Avaliações' : 'Via chat'}</small></div>
            <div class="skr-stat"><strong class="t-serif">${escapeHtml(cityShort)}</strong><small>${escapeHtml(ctx.segmentLabel)}</small></div>
          </div>
        </div>
      </div>
    </div>
  </section>`
}

/* ---------- Colagem parallax ---------- */

function renderCollage(ctx: RenderContext, num: string, theme: SectionTheme): string {
  const { input, copy, meta } = ctx
  const captions = [
    meta.editorialChapters[0],
    copy.services[0]?.name || ctx.segmentLabel,
    input.leadName,
    meta.editorialChapters[1],
    copy.services[1]?.name || ctx.cityShort,
    meta.editorialChapters[2],
  ]
  const speeds = [0.9, 1.5, 0.5, 1.25, 0.75, 1.6]
  const figs = captions
    .map((cap, i) => {
      const src = photoAt(ctx, i + 2)
      const isCenterVideo = i === 2 && ctx.media?.videoUrl
      const innerMedia = isCenterVideo
        ? `<video src="${escapeHtml(ctx.media.videoUrl)}" poster="${escapeHtml(src)}" autoplay loop muted playsinline preload="auto"></video>`
        : imgTag(src, `${input.leadName} — ${cap}`)
      return `
      <figure class="skr-collage-fig c${i + 1}" data-speed="${speeds[i]}">
        <figcaption>0${i + 1} · ${escapeHtml(cap)}${isCenterVideo ? ' · VÍDEO' : ''}</figcaption>
        <button type="button" data-lightbox-img="${escapeHtml(src)}" data-lightbox-cap="${escapeHtml(input.leadName)} · ${escapeHtml(cap)}" aria-label="Ampliar foto ${i + 1}">${innerMedia}</button>
      </figure>`
    })
    .join('')
  return `
  <section class="skr-sec skr-${theme} skr-collage" id="ch-galeria" data-chapter data-nav-theme="${theme}">
    ${topoSvg(29)}
    <div class="skr-wrap">
      <div class="skr-sec-head">
        <div>
          <span class="skr-label">${escapeHtml(num)} — Bastidores & atmosfera</span>
          <h2 class="skr-h2" data-split>${mixHeading(ctx.segmentLabel, ctx.cityShort)}</h2>
        </div>
        <p>Toque em uma foto para ampliar.</p>
      </div>
      <div class="skr-collage-field">
        ${figs}
        <div class="skr-collage-quote">
          <p class="t-serif">${escapeHtml(copy.aboutP2)}</p>
          <span class="t-script">${escapeHtml(signatureText(input.leadName))}</span>
        </div>
      </div>
    </div>
  </section>`
}

/* ---------- Split estilo "On track / Off track" ---------- */

function renderSplit(ctx: RenderContext): string {
  const [[a1, a2], [b1, b2]] = ctx.meta.splitLabels
  return `
  <section class="skr-sec skr-paper skr-split" id="ch-split" data-nav-theme="paper" style="background:var(--paper-2)">
    <div class="skr-split-grid">
      <figure class="skr-split-img left" style="margin:0">${imgTag(photoAt(ctx, 3), ctx.input.leadName, ' data-cam-img')}</figure>
      <div class="skr-split-col" data-reveal>
        <span class="skr-split-script t-script" aria-hidden="true">${escapeHtml(a1)}</span>
        <h3><span class="t-serif">${escapeHtml(a1)}</span><span class="t-sans">${escapeHtml(a2)}</span></h3>
        <p>${escapeHtml(ctx.copy.services.slice(0, 3).map(s => s.name).join(' · '))}</p>
        <a class="skr-sq" href="#ch-servicos" aria-label="Ver serviços">${ICON_ARROW}</a>
      </div>
      <div class="skr-split-col" data-reveal>
        <h3><span class="t-serif">${escapeHtml(b1)}</span><span class="t-sans">${escapeHtml(b2)}</span></h3>
        <p>Monte sua solicitação e combine os detalhes com a equipe pelo WhatsApp.</p>
        <button type="button" class="skr-sq" data-bk-open="any" aria-label="Abrir conversa">${ICON_ARROW}</button>
      </div>
      <figure class="skr-split-img right" style="margin:0">${imgTag(photoAt(ctx, 4), ctx.input.leadName, ' data-cam-img')}</figure>
    </div>
  </section>`
}

/* ---------- Palco 3D fixo com capítulos ---------- */

function renderStage(ctx: RenderContext, num: string): string {
  const { meta, copy } = ctx
  const descs = [
    copy.aboutP1,
    copy.aboutP2,
    'Envie seu pedido e aguarde o retorno da equipe sobre valores e disponibilidade.',
  ]
  return `
  <section class="skr-stage skr-dark" id="ch-3d-deck" data-chapter data-stage data-nav-theme="dark">
    <div class="skr-stage-sticky">
      <div class="skr-stage-grid" aria-hidden="true"></div>
      ${topoSvg(53)}
      <div class="skr-stage-copy">
        <span class="skr-label">${escapeHtml(num)} — Inspeção 3D</span>
        <h2 class="skr-h2" data-split>${mixHeading(meta.modelLabel.split(' ').slice(0, 2).join(' '), meta.modelLabel.split(' ').slice(2).join(' ') || '3D')}</h2>
        <ol class="skr-steps">
          ${meta.editorialChapters
            .map(
              (t, i) =>
                `<li class="skr-step${i === 0 ? ' is-active' : ''}" data-step="${i}"><b>0${i + 1}</b><strong class="t-sans" style="font-stretch:100%">${escapeHtml(t)}</strong><span>${escapeHtml(descs[i] || '')}</span></li>`
            )
            .join('')}
        </ol>
        <div><button type="button" class="skr-pill" data-bk-open="any">${escapeHtml(meta.ctaHeroText)} ${ICON_ARROW}</button></div>
      </div>
      <div class="skr-stage-count t-serif" aria-hidden="true"><span data-stage-num>01</span><small>/ 0${meta.editorialChapters.length}</small></div>
      <div class="skr-stage-anchor" data-3d-anchor="stage" data-3d-drag role="img" aria-label="${escapeHtml(meta.modelLabel)} — arraste para girar"></div>
      <div class="skr-stage-hud" aria-hidden="true"><span>↻ Arraste para girar</span><span>WebGL · PBR</span></div>
      <div class="skr-stage-bar" aria-hidden="true"><i data-stage-bar></i></div>
    </div>
  </section>`
}

/* ---------- Serviços ---------- */

function renderServicesList(ctx: RenderContext, num: string): string {
  const { copy } = ctx
  const rows = copy.services
    .map(
      (s, i) => `
      <li class="skr-svc-row" data-hover-img="${escapeHtml(photoAt(ctx, i))}" data-reveal>
        <span class="n">0${i + 1}</span>
        <div><span class="cat">${escapeHtml(s.category)}</span><h3 class="t-sans">${escapeHtml(s.name)}</h3></div>
        <p>${escapeHtml(s.desc)}</p>
        <span class="dur">${escapeHtml(s.duration || '')}</span>
        <button type="button" class="skr-svc-btn" data-bk-open="${i}">Selecionar ${ICON_ARROW}</button>
      </li>`
    )
    .join('')
  return `
  <section class="skr-sec skr-paper" id="ch-servicos" data-chapter data-nav-theme="paper">
    ${topoSvg(61)}
    <div class="skr-wrap">
      <div class="skr-sec-head">
        <div>
          <span class="skr-label">${escapeHtml(num)} — ${escapeHtml(copy.servicesEyebrow)}</span>
          <h2 class="skr-h2" data-split>${mixHeading(copy.servicesTitlePrefix, copy.servicesTitleEm)}</h2>
        </div>
        <p>Passe o cursor para ver a atmosfera de cada serviço. Toque em agendar e finalize na conversa.</p>
      </div>
      <ol class="skr-svc-list">${rows}</ol>
    </div>
    <div class="skr-hover-img" data-hover-follower aria-hidden="true"><img alt="" referrerpolicy="no-referrer"/></div>
  </section>`
}

function renderServicesTrack(ctx: RenderContext, num: string): string {
  const { copy } = ctx
  const cards = copy.services
    .map(
      (s, i) => `
      <article class="skr-track-card">
        ${imgTag(photoAt(ctx, i), s.name)}
        <span class="skr-track-num t-serif">0${i + 1}</span>
        <div class="skr-track-meta">
          <span class="cat">${escapeHtml(s.category)}${s.duration ? ` · ${escapeHtml(s.duration)}` : ''}</span>
          <h3 class="t-sans">${escapeHtml(s.name)}</h3>
          <p>${escapeHtml(s.desc)}</p>
          <button type="button" class="skr-svc-btn" data-bk-open="${i}">Selecionar ${ICON_ARROW}</button>
        </div>
      </article>`
    )
    .join('')
  return `
  <section class="skr-track skr-paper" id="ch-servicos" data-chapter data-track data-nav-theme="paper">
    <div class="skr-track-sticky">
      ${topoSvg(67)}
      <div class="skr-wrap skr-track-head">
        <div>
          <span class="skr-label">${escapeHtml(num)} — ${escapeHtml(copy.servicesEyebrow)}</span>
          <h2 class="skr-h2" style="margin-top:16px" data-split>${mixHeading(copy.servicesTitlePrefix, copy.servicesTitleEm)}</h2>
        </div>
        <span class="skr-track-hint">Role para deslizar →</span>
      </div>
      <div class="skr-track-row" data-track-row>${cards}</div>
    </div>
  </section>`
}

/* ---------- Equipe (cartas em leque) ---------- */

function renderTeam(ctx: RenderContext, num: string): string {
  const pros = ctx.pros
  const n = pros.length
  const cards = pros
    .map((p, i) => {
      const off = i - (n - 1) / 2
      return `
      <article class="skr-fan-card" style="--off:${off};--abs:${Math.abs(off)}">
        <div class="skr-fan-inner">
          ${imgTag(photoAt(ctx, i + 5), p.name)}
          <span class="skr-mono t-sans">${escapeHtml(initialsOf(p.name))}</span>
          <div class="skr-fan-meta">
            <small>${escapeHtml(p.role)}</small>
            <strong>${escapeHtml(p.name)}</strong>
            <p>${escapeHtml(p.specialty)}</p>
            <p style="color:rgba(255,255,255,.55)">${escapeHtml(p.availability)}</p>
            <button type="button" class="skr-svc-btn" data-pro-open="${escapeHtml(p.name)}">Agendar ${ICON_ARROW}</button>
          </div>
        </div>
      </article>`
    })
    .join('')
  return `
  <section class="skr-sec skr-dark" id="ch-equipe" data-chapter data-nav-theme="dark">
    ${topoSvg(71)}
    <div class="skr-wrap">
      <div class="skr-sec-head" style="justify-content:center;text-align:center">
        <div>
          <span class="skr-label">${escapeHtml(num)} — Equipe & especialistas</span>
          <h2 class="skr-h2" style="margin-top:4px" data-split>${mixHeading('Quem', 'cuida de você')}</h2>
        </div>
      </div>
      <div class="skr-fan" data-fan>${cards}</div>
      <div style="display:flex;justify-content:center;margin-top:28px"><button type="button" class="skr-ghost" data-order-link>Solicitar atendimento</button></div>
    </div>
  </section>`
}

/* ---------- Avaliações ---------- */

function renderReviews(ctx: RenderContext, num: string): string {
  const { reviews, rating, reviewCount, starsText, input } = ctx
  const list = reviews.slice(0,8)
  const cards = list
    .map(
      r => `
      <article class="skr-rev">
        <span class="skr-stars">${'★'.repeat(Math.max(1, Math.min(5, Math.round(r.rating || 5))))}</span>
        <p>“${escapeHtml(r.text)}”</p>
        <footer><strong>${escapeHtml(r.authorName)}</strong><span>${escapeHtml(r.date || 'Google')}</span></footer>
      </article>`
    )
    .join('')
  const reps = list.length < 4 ? 4 : 2
  const loop = Array(reps).fill(cards).join('')
  return `
  <section class="skr-sec skr-paper" id="ch-avaliacoes" data-chapter data-nav-theme="paper" style="background:var(--paper-2)">
    <div class="skr-wrap">
      <div class="skr-reviews-top">
        <div class="skr-rating-big t-sans" data-count-to="${(rating || 5).toFixed(1)}">${(rating || 5).toFixed(1)}</div>
        <div>
          <span class="skr-label">${escapeHtml(num)} — Prova real do Google</span>
          <h2 class="skr-h2" style="margin-top:16px" data-split>${mixHeading('Quem vem,', 'volta')}</h2>
          <p class="skr-body" style="margin-top:16px"><span class="skr-stars">${starsText}</span> &nbsp;${reviewCount > 0 ? `${reviewCount} avaliações no Google Maps` : 'Avaliação registrada no Google'}</p>
        </div>
      </div>
    </div>
    <div class="skr-marquee" style="--dur:${Math.max(30, list.length * 9)}s"><div class="skr-marquee-row">${loop}</div></div>
  </section>`
}

/* ---------- Conversa + FAQ ---------- */

function renderQuestions(ctx: RenderContext) {
  const faq = (ctx.copy.faq || []).filter(item => item.q && item.a && !/meus horários|confirm.*(segundos|na hora)|vagas livres/i.test(item.a))
  if (!faq.length) return ''
  return `<section class="pk-faq"><h2>Dúvidas frequentes</h2>${faq.map(item=>`<details><summary>${escapeHtml(item.q)}</summary><p>${escapeHtml(item.a)}</p></details>`).join('')}</section>`
}

/* ---------- Rodapé (cartão escuro + 3D) ---------- */

function renderFooter(ctx: RenderContext, chapters: ChapterRef[]): string {
  const { input, copy, meta, waDigits, waHref, cityShort } = ctx
  const strip = [...ctx.copy.services.map(s => s.category), ...meta.marqueeWords]
  const stripHtml = strip.map(w => `<span class="t-sans">${escapeHtml(w)}</span><span class="t-serif t-hl">✦</span>`).join('')
  return `
  <footer class="skr-footer" id="ch-footer" data-nav-theme="paper">
    <div class="skr-footer-card skr-dark" data-nav-theme="dark">
      ${topoSvg(101)}
      <div class="skr-footer-head" style="z-index:3">
        <span class="skr-footer-sig t-script" aria-hidden="true">${escapeHtml(signatureText(input.leadName))}</span>
        <h2 class="skr-footer-title" data-split><span class="t-sans">${escapeHtml(copy.footerTitlePrefix)}</span><span class="t-serif t-hl">${escapeHtml(copy.footerTitleEm)}</span></h2>
      </div>
      <div class="skr-footer-mid">
        <nav class="skr-footer-nav" style="z-index:3" aria-label="Rodapé">
          <small>Navegar</small>
          ${chapters.slice(0, 5).map(c => `<a class="t-sans" href="#${escapeHtml(c.id)}">${escapeHtml(c.label)}</a>`).join('')}
        </nav>
        <div class="skr-footer-anchor" data-3d-anchor="footer" data-3d-drag aria-hidden="true">
          <button type="button" class="skr-pill is-big skr-footer-cta" data-bk-open="any">${escapeHtml(meta.ctaHeroText)} ${ICON_ARROW}</button>
        </div>
        <nav class="skr-footer-nav right" style="z-index:3" aria-label="Contato">
          <small>Contato</small>
          <button type="button" class="t-sans" data-bk-open="any">Fale com a equipe</button>
          ${waDigits ? `<a class="t-sans" href="${escapeHtml(waHref)}" target="_blank" rel="noopener noreferrer">WhatsApp</a>` : ''}
          ${input.leadInstagramUrl ? `<a class="t-sans" href="${escapeHtml(input.leadInstagramUrl)}" target="_blank" rel="noopener noreferrer">Instagram</a>` : ''}
          ${input.leadMapsUrl ? `<a class="t-sans" href="${escapeHtml(input.leadMapsUrl)}" target="_blank" rel="noopener noreferrer">Como chegar</a>` : ''}
        </nav>
      </div>
      <div class="skr-footer-strip" style="z-index:3" aria-hidden="true"><div class="skr-marquee-row">${stripHtml}${stripHtml}</div></div>
      <div class="skr-footer-bottom" style="z-index:3">
        <span>© ${new Date().getFullYear()} ${escapeHtml(input.leadName)} · ${escapeHtml(cityShort)}</span>
        <a href="#ch-hero" style="text-decoration:none">Voltar ao topo ↑</a>
      </div>
    </div>
  </footer>`
}

/* ---------- Composição por segmento ---------- */

type SectionKey = 'manifesto' | 'collage' | 'split' | 'stage' | 'services' | 'team' | 'reviews' | 'conversa'

const SECTION_ORDER: Record<SiteTemplateId, SectionKey[]> = {
  'cyber-neon-3d': ['manifesto', 'collage', 'split', 'stage', 'services', 'team', 'reviews', 'conversa'],
  'barber-noir-3d': ['manifesto', 'services', 'collage', 'stage', 'split', 'team', 'reviews', 'conversa'],
  'atelier-glass-3d': ['manifesto', 'collage', 'services', 'stage', 'split', 'team', 'reviews', 'conversa'],
  'bistro-stage-3d': ['manifesto', 'stage', 'services', 'collage', 'split', 'team', 'reviews', 'conversa'],
  'loja-vitrine-3d': ['manifesto', 'services', 'collage', 'stage', 'split', 'team', 'reviews', 'conversa'],
  'clinic-precision-3d': ['manifesto', 'stage', 'services', 'split', 'collage', 'team', 'reviews', 'conversa'],
  'negocio-local-3d': ['manifesto', 'services', 'collage', 'stage', 'split', 'team', 'reviews', 'conversa'],
  'sorvete-orbit-3d': ['manifesto', 'stage', 'services', 'collage', 'split', 'team', 'reviews', 'conversa'],
  'burger-stack-3d': ['manifesto', 'collage', 'stage', 'services', 'split', 'team', 'reviews', 'conversa'],
  'cafe-ritual-3d': ['manifesto', 'services', 'split', 'collage', 'stage', 'team', 'reviews', 'conversa'],
  'pizza-forge-3d': ['manifesto', 'stage', 'collage', 'services', 'split', 'team', 'reviews', 'conversa'],
  'nail-chrome-3d': ['manifesto', 'collage', 'services', 'stage', 'split', 'team', 'reviews', 'conversa'],
  'tattoo-ink-3d': ['manifesto', 'services', 'stage', 'collage', 'split', 'team', 'reviews', 'conversa'],
  'pet-club-3d': ['manifesto', 'collage', 'split', 'stage', 'services', 'team', 'reviews', 'conversa'],
  'gym-pulse-3d': ['manifesto', 'stage', 'services', 'split', 'collage', 'team', 'reviews', 'conversa'],
  'tech-future-3d': ['manifesto', 'collage', 'stage', 'services', 'split', 'team', 'reviews', 'conversa'],
  'jewelry-vault-3d': ['manifesto', 'stage', 'collage', 'split', 'services', 'team', 'reviews', 'conversa'],
  'realty-portal-3d': ['manifesto', 'services', 'collage', 'split', 'stage', 'team', 'reviews', 'conversa'],
  'photo-frame-3d': ['manifesto', 'collage', 'stage', 'split', 'services', 'team', 'reviews', 'conversa'],
  'agency-grid-3d': ['manifesto', 'stage', 'collage', 'services', 'split', 'team', 'reviews', 'conversa'],
}

const SECTION_LABEL: Record<SectionKey, (ctx: RenderContext) => string> = {
  manifesto: ctx => ctx.copy.aboutTitle || 'Manifesto',
  collage: () => 'Galeria',
  split: () => 'Agendar',
  stage: () => 'Inspeção 3D',
  services: ctx => (ctx.copy.navServicesLabel || 'Serviços'),
  team: () => 'Equipe',
  reviews: () => 'Avaliações',
  conversa: () => 'Fale com a equipe',
}

const SECTION_ID: Record<SectionKey, string> = {
  manifesto: 'ch-manifesto',
  collage: 'ch-galeria',
  split: 'ch-split',
  stage: 'ch-3d-deck',
  services: 'ch-servicos',
  team: 'ch-equipe',
  reviews: 'ch-avaliacoes',
  conversa: 'ch-conversa',
}

function renderEditorialArchitecture(ctx: RenderContext, templateId: SiteTemplateId): string {
  const order = (SECTION_ORDER[templateId] || SECTION_ORDER['cyber-neon-3d']!).filter(k => (k !== 'reviews' || ctx.reviews.length > 0) && (k !== 'team' || ctx.pros.length > 0))
  const heroDark = ctx.meta.lando.heroTheme === 'dark'
  const manifestoTheme: SectionTheme = heroDark ? 'paper' : 'dark'
  const collageTheme: SectionTheme = heroDark ? 'dark' : 'paper'

  const menuChapters: ChapterRef[] = order
    .filter(k => k !== 'split')
    .map(k => ({ id: SECTION_ID[k], label: SECTION_LABEL[k](ctx) }))

  let n = 1
  const next = () => String(++n).padStart(2, '0')
  const body = order
    .map(key => {
      switch (key) {
        case 'manifesto':
          return renderManifesto(ctx, next(), manifestoTheme)
        case 'collage':
          return renderCollage(ctx, next(), collageTheme)
        case 'split':
          return renderSplit(ctx)
        case 'stage':
          return renderStage(ctx, next())
        case 'services':
          return ctx.meta.servicesLayout === 'track' ? renderServicesTrack(ctx, next()) : renderServicesList(ctx, next())
        case 'team':
          return renderTeam(ctx, next())
        case 'reviews':
          return renderReviews(ctx, next())
        case 'conversa':
          return '<div id="ch-conversa">' + ctx.commerce + renderQuestions(ctx) + '</div>'
      }
    })
    .join('\n')

  return `
  ${renderLoader(ctx)}
  <div class="skr-cursor" data-cursor aria-hidden="true"><span></span></div>
  <canvas id="skr-webgl-stage" aria-hidden="true"></canvas>
  ${renderNav(ctx)}
  ${renderMenu(ctx, menuChapters)}
  <main>
  ${renderHero(ctx)}
  ${body}
  </main>
  ${renderFooter(ctx, menuChapters)}`
}

export function buildSiteHtml(input: SiteBuildInput, rawCopy: Partial<SiteCopy>): string {
  input = { ...input, leadName: cleanBusinessName(input.leadName) }
  const templateId: SiteTemplateId = resolveSiteTemplate(
    input.leadCategory,
    input.leadName,
    rawCopy.template || input.template,
    input.templateVariantIndex
  )
  const meta = SITE_TEMPLATES[templateId]
  const fallback = buildFallbackSiteCopy({ ...input, template: templateId })
  const copy: SiteCopy = {
    ...fallback,
    ...rawCopy,
    template: templateId,
    palette: VALID_PALETTES.includes((rawCopy.palette || '') as (typeof VALID_PALETTES)[number])
      ? (rawCopy.palette as string)
      : meta.defaultPalette || fallback.palette,
    services: Array.isArray(rawCopy.services) && rawCopy.services.length > 0 ? rawCopy.services.slice(0, 8) : fallback.services,
    perks: Array.isArray(rawCopy.perks) && rawCopy.perks.length > 0 ? rawCopy.perks.slice(0, 6) : fallback.perks,
    faq: Array.isArray(rawCopy.faq) && rawCopy.faq.length > 0 ? rawCopy.faq.slice(0, 6) : fallback.faq,
  }

  const { cssCine, vendorJs, cine3dJs, commerceJs, commerceCss, productJs, campaignCss, premiumCss } = getSiteAssets()
  const design = cleanDesign(input.design)
  if (design.name) input.leadName = design.name
  if (design.whatsapp !== undefined) input.leadPhone = design.whatsapp
  if (design.photo) input.leadPhotoUrl = design.photo
  if (design.headline) { copy.heroTitlePrefix = design.headline; copy.heroTitleEm = '' }
  if (design.introduction) copy.heroDesc = design.introduction
  if (design.offers?.length) copy.services = design.offers.map(o=>({ name:o.name,category:o.category,desc:o.description }))

  const waDigits = normalizeWaPhone(input.leadPhone)
  const waHref = waDigits
    ? `https://wa.me/${waDigits}?text=${encodeURIComponent(`Olá! Vi a experiência digital de ${input.leadName} e gostaria de saber mais.`)}`
    : '#selecao'

  const igHandle = input.leadInstagramUrl
    ? input.leadInstagramUrl.replace(/\/+$/, '').split('/').pop()?.replace(/^@/, '') || ''
    : ''
  const cityShort = input.leadCity.split(',')[0].trim() || input.leadCity
  const addressDisplay = input.leadAddress || input.leadCity
  const rating = Number(input.leadRating || 0)
  const reviewCount = Number(input.leadReviewCount || 0)
  const starsText = rating >= 4.5 ? '★★★★★' : rating >= 3.5 ? '★★★★☆' : '★★★☆☆'
  if (design.gallery?.length) input.leadGalleryUrls = design.gallery
  const photos = buildPhotoPool(input, meta)
  const poster = 'data:image/webp;base64,' + fs.readFileSync(path.join(process.cwd(),'public','template-posters',templateId+'.webp')).toString('base64')
  const parsedHours = parseOpeningHours(input.leadOpeningHours)
  const reviews = Array.isArray(input.leadReviews) ? input.leadReviews : []
  const slug =
    input.slug ||
    `${input.leadName}-${cityShort}`
      .normalize('NFD')
      .replace(/[̀-ͯ]/g, '')
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-+|-+$/g, '')

  const media = resolveSceneMedia(meta.sceneMode)
  const ctx: RenderContext = {
    input,
    segmentLabel: segmentLabelFor(input.leadCategory, meta),
    copy,
    meta,
    waDigits,
    waHref,
    cityShort,
    addressDisplay,
    rating,
    reviewCount,
    starsText,
    igHandle,
    photos,
    pros: design.team?.length ? design.team.map(person=>({name:person.name,role:person.role,specialty:'',bio:'',availability:'Consulte a equipe'})) : input.demonstration ? meta.defaultPros : [],
    parsedHours,
    reviews,
    slug,
    media,
  }

  const preset = experiences[templateId]
  const experience = { ...preset, selections:design.selections ?? preset.selections, extras:design.extras ?? preset.extras }
  const offers = design.offers?.length ? design.offers : input.demonstration ? experience.offers : copy.services.map(s => ({ name:s.name, category:s.category, description:s.desc }))
  if (input.demonstration) copy.services = offers.map(o=>({ name:o.name, category:o.category, desc:o.description }))
  const demo = !!input.demonstration
  const legacy = !!SECTION_ORDER[templateId]
  ctx.commerce = commercialSection(experience, offers, demo)
  const materialFile = path.join(process.cwd(),'public','campaign-materials',meta.sceneMode+'.webp')
  const material = design.photo || input.leadPhotoUrl || (fs.existsSync(materialFile) ? 'data:image/webp;base64,'+fs.readFileSync(materialFile).toString('base64') : photos[0])
  const campaignFile=path.join(process.cwd(),'public','campaign-photos',meta.sceneMode+'.webp')
  const campaignPhoto = design.photo || input.leadPhotoUrl || (fs.existsSync(campaignFile) ? 'data:image/webp;base64,'+fs.readFileSync(campaignFile).toString('base64') : material)
  const bodyContent = legacy ? renderEditorialArchitecture(ctx, templateId) : renderPremium({
    name:input.leadName, city:input.leadCity, meta, experience, offers, demo, photos, poster, material, campaignPhoto, videoUrl:media.videoUrl, secondaryVideoUrl:media.secondaryVideoUrl, shaderMode:media.shaderMode, personalAccent:design.accent, customTitle:!!design.headline || copy.heroTitlePrefix !== fallback.heroTitlePrefix, customIntro:!!design.introduction || copy.heroDesc !== fallback.heroDesc, team:design.team, address:input.leadAddress, hours:input.leadOpeningHours, maps:input.leadMapsUrl, instagram:input.leadInstagramUrl, reviews,
    title:design.headline || (copy.heroTitlePrefix !== fallback.heroTitlePrefix ? [copy.heroTitlePrefix,copy.heroTitleEm].filter(Boolean).join(' ') : experience.title),
    intro:design.introduction || (copy.heroDesc !== fallback.heroDesc ? copy.heroDesc : meta.editorialChapters.slice(1).join(' · ')),
  })

  const ldJson = {
    '@context': 'https://schema.org',
    '@type': 'LocalBusiness',
    name: input.leadName,
    address: addressDisplay,
    ...(input.leadPhone ? { telephone: input.leadPhone } : {}),
    ...(rating > 0 ? { aggregateRating: { '@type': 'AggregateRating', ratingValue: rating, reviewCount: reviewCount || 1 } } : {}),
  }

  const skrCfg = {
    slug,
    nome: input.leadName,
    segment: ctx.segmentLabel,
    wa: waDigits,
    end: addressDisplay,
    sv: copy.services.map(s => ({
      n: s.name,
      c: s.category,
      d: s.duration ? parseInt(s.duration.replace(/\D/g, ''), 10) || null : null,
    })),
    pros: ctx.pros,
    hrs: parsedHours.hrs,
    chatIntro: meta.chatPromptDefault,
    initials: initialsOf(input.leadName),
  }

  const L = { ...meta.lando }
  if (design.accent) {
    L.accent = design.accent
    const n = parseInt(L.accent.slice(1),16)
    L.accentInk = ((n >> 16)*299 + ((n >> 8)&255)*587 + (n&255)*114) > 145000 ? '#111111' : '#ffffff'
  }
  const T = { ...meta.type }
  if (design.font) { const font = { serif:'Georgia, serif', sans:'Arial, sans-serif', mono:'ui-monospace, monospace', original:T.sans }[design.font]; T.sans = font; T.serif = font }
  const commerceCfg = { poster, offers, wa:demo ? '' : waDigits, demo, name:input.leadName, action:experience.action, scene:meta.sceneMode, segment:meta.segment, accent:L.accent, accentDeep:L.accentDeep, shaderMode:media.shaderMode, videoUrl:media.videoUrl }
  const pageBg = L.heroTheme === 'dark' ? L.dark : L.paper
  const tokenInlineCss =
    `.skr-exp[data-template="${templateId}"]{` +
    `--paper:${L.paper};--paper-2:${L.paper2};--ink:${L.ink};--ink-soft:${L.inkSoft};` +
    `--dark:${L.dark};--dark-2:${L.dark2};--on-dark:${L.onDark};--on-dark-soft:${L.onDarkSoft};` +
    `--accent:${L.accent};--accent-ink:${L.accentInk};--accent-deep:${L.accentDeep};` +
    `--f-sans:${T.sans};--f-serif:${T.serif};--f-script:${T.script};` +
    `--sans-wdth:${T.sansWidth};--sans-wght:${T.sansWeight};--serif-style:${T.serifItalic ? 'italic' : 'normal'};` +
    `--page-bg:${pageBg};}` +
    `body{background:${pageBg}}`

  const fontLinks = T.imports.map(href => `<link rel="stylesheet" href="${escapeHtml(href)}"/>`).join('\n')

  return `<!DOCTYPE html>
<html lang="pt-BR">
<head>
<meta charset="utf-8"/>
<meta name="viewport" content="width=device-width, initial-scale=1"/>
<meta name="robots" content="noindex, nofollow"/>
<link rel="icon" href="data:,"/>
<meta name="theme-color" content="${pageBg}"/>
<title>${escapeHtml(input.leadName)} — ${escapeHtml(ctx.segmentLabel)} em ${escapeHtml(cityShort)}</title>
<meta name="description" content="${escapeHtml(copy.heroDesc)}"/>
<link rel="preconnect" href="https://fonts.googleapis.com"/>
<link rel="preconnect" href="https://fonts.gstatic.com" crossorigin/>
${fontLinks}
<style>
${legacy ? cssCine : 'body{margin:0}'}
${commerceCss}
${legacy ? '' : campaignCss + '\n' + premiumCss}
${tokenInlineCss}
</style>
</head>
<body>
<div class="skr-exp" data-template="${escapeHtml(templateId)}" data-scene="${escapeHtml(meta.sceneMode)}" data-shader-mode="${escapeHtml(media.shaderMode)}" data-hero-theme="${L.heroTheme}" data-light="${L.heroTheme === 'paper' ? 'true' : 'false'}"${media.chromaVideoUrl ? ` data-chroma-video="${escapeHtml(media.chromaVideoUrl)}"` : ''}>
  <script type="application/ld+json">${safeJsonScript(ldJson)}</script>
  ${demo ? '<p class="pk-demo">Demonstração · marca, ofertas e valores ilustrativos</p>' : ''}
  ${bodyContent}

  <script type="application/json" id="skr-commerce">${safeJsonScript(commerceCfg)}</script>
  <script type="application/json" id="skr-cfg" data-keep="true">${safeJsonScript(skrCfg)}</script>
</div>
<script ${legacy ? (demo ? 'src="/vendor/skr-vendor.min.js"' : '') : 'type="text/plain" id="pk-vendor"'+(demo ? ' data-src="/vendor/skr-vendor.min.js"' : '')}>${demo ? '' : vendorJs.replace(/<\/script/gi, '<\\/script')}</script>
<script>${(legacy ? cine3dJs : productJs).replace(/<\/script/gi, '<\\/script')}</script>
<script>${commerceJs.replace(/<\/script/gi, '<\\/script')}</script>
</body>
</html>`
}
