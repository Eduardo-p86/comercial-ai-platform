import { saveSearch } from '@/lib/db'
import {
  ALL_NICHES_SEARCH_BATCH,
  getNicheSearchVariants,
  getServiceScoreMode,
  isAllCities,
  isAllNiches,
  resolveCitiesBatch,
} from '@/lib/services'
import type { SearchResult, Signal, WebsiteAudit } from '@/lib/types'
import { extractInstagramUrl, lookupInstagramViaSerper } from '@/lib/instagram-lookup'
import { findSentMessage } from '@/lib/sent-history'
import { getSerperExhaustedReason, inspectSerperErrorResponse, isSerperAvailable } from '@/lib/serper-guard'
import {
  extractFacebookUrl,
  extractFromLinkInBio,
  extractTikTokUrl,
  extractWhatsAppFromUrl,
  isDirectoryOrSocialUrl,
  isLinkInBioUrl,
  normalizeBrPhoneDigits,
  searchWebsiteCandidatesViaSerper,
  stripBusinessSuffix,
  verifyWebsiteLive,
} from '@/lib/website-verify'

const MAX_UNIQUE_PER_PAGE = 45
const DEFAULT_PAGES = 6
const MAX_PAGES = 20

type GooglePlace = {
  id?: string
  businessStatus?: string
  displayName?: { text?: string }
  primaryTypeDisplayName?: { text?: string }
  formattedAddress?: string
  addressComponents?: Array<{ longText?: string; shortText?: string; types?: string[] }>
  nationalPhoneNumber?: string
  internationalPhoneNumber?: string
  websiteUri?: string
  googleMapsUri?: string
  rating?: number
  userRatingCount?: number
  regularOpeningHours?: { weekdayDescriptions?: string[] }
  photos?: Array<{
    name?: string
    authorAttributions?: Array<{ displayName?: string; uri?: string }>
  }>
}

type SerperPlace = {
  position?: number
  title?: string
  address?: string
  rating?: number
  ratingCount?: number
  type?: string
  website?: string
  phoneNumber?: string
  openingHours?: Record<string, string>
  bookingLinks?: string[]
  thumbnailUrl?: string
  cid?: string
  placeId?: string
}

type NormalizedIncomingPlace = {
  placeId: string
  cid?: string
  name: string
  category?: string
  address: string
  city: string
  state: string
  phone: string
  phones?: string[]
  whatsapp?: string
  email?: string
  emails?: string[]
  rawWebsite: string
  bookingLinks?: string[]
  rating: number
  reviewCount: number
  photoUrl: string
  photoAttributions?: { displayName: string; uri: string }[]
  mapsUrl: string
  openingHours?: Record<string, string>
  instagramUrl?: string
  facebookUrl?: string
  tiktokUrl?: string
  source: string
}

export type ProgressLogEvent = {
  step: string
  message: string
  progress: number
  current?: number
  total?: number
}

export type SearchParams = {
  service: string
  niche: string
  city: string
  refine?: string
  pages?: number
  onlyWithoutSite?: boolean
  deepVerify?: boolean
  includeOsm?: boolean
}

export type SearchExecutionResult = {
  results: SearchResult[]
  estimatedCount: string | null
  searchId: string | null
  source: string
  sourcesUsed: string[]
  photosMissing: boolean
  totalAnalyzed: number
  filteredOutWithSite: number
  closedFiltered: number
  pagesFetched: number
  onlyWithoutSite: boolean
  durationMs: number
}

const PLACE_FIELDS = [
  'places.id',
  'places.businessStatus',
  'places.displayName',
  'places.primaryTypeDisplayName',
  'places.formattedAddress',
  'places.addressComponents',
  'places.nationalPhoneNumber',
  'places.internationalPhoneNumber',
  'places.websiteUri',
  'places.googleMapsUri',
  'places.rating',
  'places.userRatingCount',
  'places.regularOpeningHours',
  'places.photos',
  'places.types',
].join(',')

const BBOX_CACHE = new Map<string, { exp: number; bbox: [number, number, number, number] | null }>()

function upgradeThumbUrl(url?: string): string {
  if (!url) return ''
  if (url.includes('googleusercontent.com') && !/=[ws]\d+/.test(url)) {
    return `${url}=w800-h600-k-no`
  }
  return url
}

function normalizeNameKey(name: string): string {
  return name.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, '')
}

function normalizeCoreNameKey(name: string): string {
  return normalizeNameKey(stripBusinessSuffix(name))
}

function normalizePhoneDedupKey(phone?: string): string {
  if (!phone) return ''
  let d = phone.replace(/\D/g, '')
  if (d.startsWith('0') && d.length >= 11) d = d.slice(1)
  if (d.startsWith('55') && d.length >= 12) d = d.slice(2)
  if (d.length < 10) return ''
  return `${d.slice(0, 2)}-${d.slice(-8)}`
}

function extractAddressNumberKey(address: string): string {
  const m = address.match(/,\s*(\d{1,5})\b/)
  return m ? m[1] : ''
}

function parseCityState(address: string, fallbackCity: string): { city: string; state: string } {
  const fbCity = fallbackCity.split(',')[0].trim()
  const fbState = fallbackCity.includes(',') ? fallbackCity.split(',').slice(1).join(',').trim() : ''

  // Scan all ", City - UF" segments and take the last non-numeric match before CEP/Brasil
  const matches = Array.from(address.matchAll(/,\s*([^,0-9][^,-]{1,42}?)\s*-\s*([A-Z]{2})\b/g))
  for (let i = matches.length - 1; i >= 0; i--) {
    const candidateCity = matches[i][1].trim()
    const candidateState = matches[i][2].trim()
    if (!candidateCity || /^\d+$/.test(candidateCity) || /^brasil$/i.test(candidateCity)) continue
    return { city: candidateCity, state: candidateState }
  }
  return { city: fbCity, state: fbState }
}

function parseWeekdayDescriptions(lines?: string[]): Record<string, string> | undefined {
  if (!Array.isArray(lines) || lines.length === 0) return undefined
  const out: Record<string, string> = {}
  for (const line of lines) {
    const idx = line.indexOf(':')
    if (idx > 0) {
      out[line.slice(0, idx).trim()] = line.slice(idx + 1).trim()
    }
  }
  return Object.keys(out).length > 0 ? out : undefined
}

export function extractLikelyWhatsAppNumber(phone?: string, extractedWa?: string, bookingLinks?: string[]): string {
  if (extractedWa && extractedWa.replace(/\D/g, '').length >= 12) {
    return normalizeBrPhoneDigits(extractedWa)
  }
  if (bookingLinks) {
    for (const l of bookingLinks) {
      const fromUrl = extractWhatsAppFromUrl(l)
      if (fromUrl) return fromUrl
    }
  }
  if (phone) {
    let digits = phone.replace(/\D/g, '')
    if (digits.startsWith('0') && digits.length >= 11) digits = digits.slice(1)
    const local = digits.startsWith('55') && digits.length >= 12 ? digits.slice(2) : digits
    if (local.length === 11 && local[2] === '9') {
      return `55${local}`
    }
  }
  return ''
}

function computeOpportunityScore(params: {
  service: string
  websiteStatus?: 'online' | 'offline' | 'directory' | 'not_found'
  websiteAudit?: WebsiteAudit
  hasWhatsApp: boolean
  hasAnyPhone: boolean
  rating: number
  reviewCount: number
  instagramUrl?: string
  instagramFollowers?: number
  tiktokUrl?: string
  facebookUrl?: string
  photoUrl: string
  email?: string
}): number {
  const mode = getServiceScoreMode(params.service)
  let score = 0
  const audit = params.websiteAudit
  const noOwnSite = params.websiteStatus === 'not_found' || params.websiteStatus === 'directory'

  if (mode === 'web') {
    if (noOwnSite) score += 35
    else if (params.websiteStatus === 'offline') score += 33
    else if (audit && audit.qualityScore < 75) score += 24
    else if (audit && audit.gaps.length > 0) score += 12

    if (params.hasWhatsApp) score += 25
    else if (params.hasAnyPhone) score += 10

    if (params.rating >= 4.2 && params.reviewCount >= 15) score += 20
    else if (params.rating >= 4.0 && params.reviewCount >= 5) score += 14
    else if (params.rating >= 3.5 && params.reviewCount >= 1) score += 6

    if (params.instagramUrl) score += 10
    if (params.photoUrl) score += 7
    if (params.email) score += 3
  } else if (mode === 'ads') {
    // High demand + missing Pixel/Analytics + online destination or IG
    if (audit && !audit.hasPixel && !audit.hasAnalytics) score += 26
    else if (noOwnSite) score += 20
    if (params.rating >= 4.2 && params.reviewCount >= 15) score += 24
    else if (params.rating >= 4.0 && params.reviewCount >= 5) score += 15
    if (params.hasWhatsApp) score += 22
    else if (params.hasAnyPhone) score += 10
    if (params.websiteStatus === 'online' || params.instagramUrl) score += 15
    if (params.photoUrl) score += 8
    if (params.email) score += 5
  } else if (mode === 'social') {
    if (!params.instagramUrl) score += 28
    else if ((params.instagramFollowers || 0) > 0 && (params.instagramFollowers || 0) < 1200) score += 22
    if (!params.tiktokUrl) score += 7
    if (params.hasWhatsApp) score += 22
    else if (params.hasAnyPhone) score += 10
    if (params.rating >= 4.1 && params.reviewCount >= 10) score += 22
    else if (params.rating >= 3.8 && params.reviewCount >= 1) score += 12
    if (params.websiteStatus === 'online') score += 11
    if (params.photoUrl) score += 10
  } else if (mode === 'automation') {
    if (params.hasWhatsApp) score += 28
    else if (params.hasAnyPhone) score += 12
    if (!audit || !audit.hasChatWidget) score += 24
    if (params.reviewCount >= 20 && params.rating >= 4.0) score += 24
    else if (params.reviewCount >= 5) score += 14
    if (params.instagramUrl) score += 12
    if (params.email) score += 6
    if (params.photoUrl) score += 6
  } else if (mode === 'local_seo') {
    if (params.reviewCount < 25) score += 24
    if (noOwnSite || params.websiteStatus === 'offline') score += 22
    else if (audit && !audit.hasSeoTags) score += 20
    if (params.hasWhatsApp) score += 22
    else if (params.hasAnyPhone) score += 12
    if (!params.photoUrl) score += 12
    else score += 6
    if (params.email) score += 6
  } else {
    if (noOwnSite || params.websiteStatus === 'offline') score += 26
    else if (audit && audit.gaps.length >= 2) score += 18
    if (params.hasWhatsApp) score += 25
    else if (params.hasAnyPhone) score += 12
    if (params.rating >= 4.2 && params.reviewCount >= 10) score += 22
    else if (params.rating >= 3.8) score += 12
    if (params.instagramUrl || params.facebookUrl) score += 12
    if (params.photoUrl) score += 8
    if (params.email) score += 7
  }

  return Math.min(100, Math.max(0, score))
}

function buildSignals(params: {
  websiteStatus?: 'online' | 'offline' | 'directory' | 'not_found'
  websiteAudit?: WebsiteAudit
  phone: string
  whatsapp?: string
  email?: string
  rating: number
  reviewCount: number
  instagramUrl?: string
  instagramChecked?: boolean
}): Signal[] {
  const signals: Signal[] = []
  if (params.websiteStatus === 'online') {
    signals.push({ type: 'com_site', label: 'Site verificado', positive: true })
  } else if (params.websiteStatus === 'offline') {
    signals.push({ type: 'site_offline', label: 'Site fora do ar', positive: false })
  } else {
    signals.push({ type: 'sem_site', label: 'Sem site', positive: false })
  }

  if (params.websiteAudit?.gaps) {
    for (const g of params.websiteAudit.gaps.slice(0, 3)) {
      signals.push({ type: 'site_gap', label: g, positive: false })
    }
  }

  if (params.whatsapp) {
    signals.push({ type: 'com_whatsapp', label: 'WhatsApp móvel', positive: true })
  } else if (params.phone) {
    signals.push({ type: 'com_telefone', label: 'Telefone comercial', positive: true })
  }

  if (params.email) {
    signals.push({ type: 'com_email', label: 'E-mail capturado', positive: true })
  }

  if (params.rating >= 4.2 && params.reviewCount >= 15) {
    signals.push({ type: 'alta_reputacao', label: 'Boa reputação no Google', positive: true })
  } else if (params.rating > 0 && params.rating < 4) {
    signals.push({ type: 'baixa_avaliacao', label: 'Avaliação baixa', positive: false })
  }

  if (params.instagramChecked && !params.instagramUrl) {
    signals.push({ type: 'sem_instagram', label: 'Sem Instagram encontrado', positive: false })
  }
  if (params.reviewCount < 20) {
    signals.push({ type: 'poucas_avaliacoes', label: 'Poucas avaliações', positive: false })
  }
  return signals
}

async function fetchSerperMapsPage(
  query: string,
  serperKey: string,
  page = 1,
  ll?: string
): Promise<{ places: SerperPlace[]; ll?: string }> {
  if (!isSerperAvailable(serperKey)) {
    return { places: [], ll }
  }
  const body: Record<string, unknown> = { q: query, gl: 'br', hl: 'pt-br', page }
  if (ll) body.ll = ll

  const res = await fetch('https://google.serper.dev/maps', {
    method: 'POST',
    headers: { 'X-API-KEY': serperKey, 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
    signal: AbortSignal.timeout(10000),
  })
  if (!res.ok) {
    const txt = await res.text().catch(() => '')
    inspectSerperErrorResponse(res.status, txt)
    throw new Error(`Serper Maps HTTP ${res.status}: ${txt.slice(0, 120)}`)
  }
  const data = await res.json()
  return {
    places: Array.isArray(data.places) ? (data.places as SerperPlace[]) : [],
    ll: typeof data.ll === 'string' ? data.ll : ll,
  }
}

async function fetchGooglePlacesPages(
  query: string,
  googleKey: string,
  maxPages = 2,
  bounds?: {
    latitude: number
    longitude: number
    radius: number
    rect?: { lowLat: number; lowLng: number; highLat: number; highLng: number }
  }
): Promise<GooglePlace[]> {
  const all: GooglePlace[] = []
  let pageToken: string | undefined

  for (let p = 0; p < maxPages; p++) {
    const payload: Record<string, unknown> = {
      textQuery: query,
      languageCode: 'pt-BR',
      regionCode: 'BR',
      pageSize: 20,
    }
    if (bounds && !pageToken) {
      if (bounds.rect) {
        payload.locationRestriction = {
          rectangle: {
            low: { latitude: bounds.rect.lowLat, longitude: bounds.rect.lowLng },
            high: { latitude: bounds.rect.highLat, longitude: bounds.rect.highLng },
          },
        }
      } else {
        payload.locationBias = {
          circle: {
            center: { latitude: bounds.latitude, longitude: bounds.longitude },
            radius: bounds.radius,
          },
        }
      }
    }
    if (pageToken) payload.pageToken = pageToken

    const res = await fetch('https://places.googleapis.com/v1/places:searchText', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'X-Goog-Api-Key': googleKey,
        'X-Goog-FieldMask': `${PLACE_FIELDS},nextPageToken`,
      },
      body: JSON.stringify(payload),
      signal: AbortSignal.timeout(10000),
    })
    if (!res.ok) {
      if (p === 0) {
        const err = await res.json().catch(() => ({}))
        throw new Error(err.error?.message || `Google Places HTTP ${res.status}`)
      }
      break
    }
    const data = await res.json()
    if (Array.isArray(data.places)) {
      all.push(...(data.places as GooglePlace[]))
    }
    pageToken = typeof data.nextPageToken === 'string' ? data.nextPageToken : undefined
    if (!pageToken) break
    await new Promise(resolve => setTimeout(resolve, 250))
  }
  return all
}

const OSM_CATEGORY_LABELS: Record<string, string> = {
  hairdresser: 'Salão / Barbearia',
  barber: 'Barbearia',
  beauty: 'Estética e Beleza',
  restaurant: 'Restaurante',
  fast_food: 'Lanchonete / Hamburgueria',
  cafe: 'Cafeteria',
  bakery: 'Padaria',
  ice_cream: 'Sorveteria / Açaiteria',
  pub: 'Bar / Pub',
  pet: 'Petshop',
  veterinary: 'Clínica Veterinária',
  dentist: 'Dentista',
  clinic: 'Clínica Médica',
  doctors: 'Consultório',
  physiotherapist: 'Fisioterapia',
  optician: 'Ótica',
  pharmacy: 'Farmácia',
  fitness_centre: 'Academia / Fitness',
  car_repair: 'Oficina Mecânica',
  car_wash: 'Estética Automotiva / Lava-rápido',
  tyres: 'Pneus e Alinhamento',
  lawyer: 'Advocacia',
  accountant: 'Contabilidade',
  estate_agent: 'Imobiliária',
  insurance: 'Corretora de Seguros',
  hotel: 'Hotel',
  guest_house: 'Pousada',
  florist: 'Floricultura',
  clothes: 'Loja de Roupas',
  jewelry: 'Joalheria',
  furniture: 'Móveis e Decoração',
  hardware: 'Materiais de Construção',
  glaziery: 'Vidraçaria',
  carpenter: 'Marcenaria',
  tattoo: 'Estúdio de Tatuagem',
  laundry: 'Lavanderia',
  mobile_phone: 'Assistência / Celulares',
  copyshop: 'Gráfica Rápida',
}

function mapNicheToOsmTags(niche: string): Array<[string, string]> {
  if (isAllNiches(niche)) {
    return [
      ['shop', 'hairdresser'],
      ['shop', 'beauty'],
      ['amenity', 'restaurant'],
      ['amenity', 'dentist'],
      ['shop', 'car_repair'],
      ['shop', 'pet'],
      ['shop', 'bakery'],
      ['amenity', 'cafe'],
      ['leisure', 'fitness_centre'],
      ['amenity', 'pharmacy'],
      ['shop', 'optician'],
    ]
  }
  const norm = niche.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase()
  const rules: Array<{ re: RegExp; tags: Array<[string, string]> }> = [
    { re: /barbear|barber/, tags: [['shop', 'hairdresser'], ['craft', 'barber']] },
    { re: /salao|cabeleireir|beleza|estetica|sobrancelha|esmalteria|depilac|harmoniz/, tags: [['shop', 'hairdresser'], ['shop', 'beauty']] },
    { re: /restaurante|bistro|churrasc|sushi/, tags: [['amenity', 'restaurant']] },
    { re: /pizzaria|pizza/, tags: [['amenity', 'restaurant'], ['cuisine', 'pizza']] },
    { re: /lanchonete|hamburg|burger|fast|marmit/, tags: [['amenity', 'fast_food']] },
    { re: /cafeteria|cafe/, tags: [['amenity', 'cafe']] },
    { re: /sorvet|acai/, tags: [['amenity', 'ice_cream']] },
    { re: /bar\b|bares|pub/, tags: [['amenity', 'pub'], ['amenity', 'bar']] },
    { re: /padaria|panificadora|doceria|confeitaria/, tags: [['shop', 'bakery'], ['shop', 'confectionery']] },
    { re: /petshop|pet shop|veterin|banho e tosa/, tags: [['shop', 'pet'], ['amenity', 'veterinary']] },
    { re: /dentist|odonto/, tags: [['amenity', 'dentist']] },
    { re: /medic|clinica|consultorio|fisioterap|psicolog|nutric|quiro|laborator/, tags: [['amenity', 'clinic'], ['amenity', 'doctors'], ['healthcare', 'physiotherapist']] },
    { re: /otica/, tags: [['shop', 'optician']] },
    { re: /farmacia|drogaria/, tags: [['amenity', 'pharmacy']] },
    { re: /academia|fitness|pilates|crossfit|artes marciais/, tags: [['leisure', 'fitness_centre']] },
    { re: /lava|estetica automotiva/, tags: [['amenity', 'car_wash'], ['shop', 'car_repair']] },
    { re: /pneu/, tags: [['shop', 'tyres']] },
    { re: /oficina|mecanica|auto|funilaria/, tags: [['shop', 'car_repair']] },
    { re: /advocac|advogad/, tags: [['office', 'lawyer']] },
    { re: /contabil|contador/, tags: [['office', 'accountant']] },
    { re: /imobiliaria|imoveis/, tags: [['office', 'estate_agent']] },
    { re: /segur/, tags: [['office', 'insurance']] },
    { re: /hotel|pousada/, tags: [['tourism', 'hotel'], ['tourism', 'guest_house']] },
    { re: /floricult/, tags: [['shop', 'florist']] },
    { re: /roupa|moda/, tags: [['shop', 'clothes']] },
    { re: /joalher|reloj/, tags: [['shop', 'jewelry']] },
    { re: /moveis|decorac/, tags: [['shop', 'furniture']] },
    { re: /construc/, tags: [['shop', 'hardware'], ['shop', 'doityourself']] },
    { re: /vidrac/, tags: [['craft', 'glaziery']] },
    { re: /marcenar/, tags: [['craft', 'carpenter']] },
    { re: /tatuag|tattoo/, tags: [['shop', 'tattoo']] },
    { re: /lavander/, tags: [['shop', 'laundry']] },
    { re: /celular|informatica/, tags: [['shop', 'mobile_phone'], ['shop', 'computer']] },
    { re: /grafica/, tags: [['shop', 'copyshop']] },
  ]
  for (const r of rules) {
    if (r.re.test(norm)) return r.tags
  }
  return []
}

async function resolveCityBbox(city: string, refine?: string): Promise<[number, number, number, number] | null> {
  const key = `${city}|${refine || ''}`.toLowerCase()
  const cached = BBOX_CACHE.get(key)
  if (cached && cached.exp > Date.now()) return cached.bbox

  try {
    const q = [refine, city, 'Brasil'].filter(Boolean).join(', ')
    const u = `https://nominatim.openstreetmap.org/search?format=json&limit=1&q=${encodeURIComponent(q)}`
    const res = await fetch(u, {
      headers: { 'User-Agent': 'SeekerAiLocal/1.0 (+http://localhost:3000)' },
      signal: AbortSignal.timeout(2500),
    })
    if (!res.ok) return null
    const arr = await res.json()
    const bb = Array.isArray(arr) && arr[0]?.boundingbox
    if (Array.isArray(bb) && bb.length === 4) {
      const south = parseFloat(bb[0])
      const north = parseFloat(bb[1])
      const west = parseFloat(bb[2])
      const east = parseFloat(bb[3])
      if (Math.abs(north - south) > 0.7 || Math.abs(east - west) > 0.7) {
        const cx = (south + north) / 2
        const cy = (west + east) / 2
        const boxed: [number, number, number, number] = [cx - 0.14, cy - 0.14, cx + 0.14, cy + 0.14]
        BBOX_CACHE.set(key, { exp: Date.now() + 60 * 60 * 1000, bbox: boxed })
        return boxed
      }
      const parsed: [number, number, number, number] = [south, west, north, east]
      BBOX_CACHE.set(key, { exp: Date.now() + 60 * 60 * 1000, bbox: parsed })
      return parsed
    }
  } catch {
    // Best-effort geocoding
  }
  return null
}

function buildCityQuadrants(bbox: [number, number, number, number], gridDim = 2): Array<{
  lat: number
  lng: number
  ll: string
  rect: { lowLat: number; lowLng: number; highLat: number; highLng: number }
}> {
  const [s, w, n, e] = bbox
  const out: Array<{
    lat: number
    lng: number
    ll: string
    rect: { lowLat: number; lowLng: number; highLat: number; highLng: number }
  }> = []
  const zoom = gridDim >= 3 ? '14z' : '13.5z'
  const latStep = (n - s) / gridDim
  const lngStep = (e - w) / gridDim
  for (let r = 0; r < gridDim; r++) {
    for (let c = 0; c < gridDim; c++) {
      const lowLat = s + r * latStep
      const highLat = s + (r + 1) * latStep
      const lowLng = w + c * lngStep
      const highLng = w + (c + 1) * lngStep
      const lat = (lowLat + highLat) / 2
      const lng = (lowLng + highLng) / 2
      out.push({
        lat,
        lng,
        ll: `@${lat.toFixed(5)},${lng.toFixed(5)},${zoom}`,
        rect: { lowLat, lowLng, highLat, highLng },
      })
    }
  }
  return out
}

async function fetchOsmPlaces(
  niche: string,
  city: string,
  bbox: [number, number, number, number] | null,
  limit = 150
): Promise<NormalizedIncomingPlace[]> {
  const tags = mapNicheToOsmTags(niche)
  if (tags.length === 0 || !bbox) return []

  // Keep Overpass bbox focused (~16x16 km max) so Overpass returns fast within timeout instead of timing out on huge metro regions
  const [rawS, rawW, rawN, rawE] = bbox
  const s = Math.abs(rawN - rawS) > 0.22 ? (rawS + rawN) / 2 - 0.08 : rawS
  const n = Math.abs(rawN - rawS) > 0.22 ? (rawS + rawN) / 2 + 0.08 : rawN
  const w = Math.abs(rawE - rawW) > 0.22 ? (rawW + rawE) / 2 - 0.08 : rawW
  const e = Math.abs(rawE - rawW) > 0.22 ? (rawW + rawE) / 2 + 0.08 : rawE
  const selectors = tags.map(([k, v]) => `nwr["${k}"="${v}"]["name"](${s.toFixed(5)},${w.toFixed(5)},${n.toFixed(5)},${e.toFixed(5)});`).join('')
  const query = `[out:json][timeout:4];(${selectors});out center ${limit};`

  try {
    const res = await fetch('https://overpass-api.de/api/interpreter', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/x-www-form-urlencoded;charset=UTF-8',
        'User-Agent': 'SeekerAiLocal/1.0 (+http://localhost:3000)',
      },
      body: `data=${encodeURIComponent(query)}`,
      signal: AbortSignal.timeout(4000),
    })
    if (!res.ok) return []
    const data = await res.json()
    const elements = Array.isArray(data.elements) ? data.elements : []
    const fallbackParsed = parseCityState('', city)
    const out: NormalizedIncomingPlace[] = []

    for (const el of elements) {
      const t = el.tags || {}
      const name = String(t.name || '').trim()
      if (!name) continue
      const phone = String(t['contact:whatsapp'] || t['contact:phone'] || t.phone || '').trim()
      const rawWebsite = String(t['contact:website'] || t.website || '').trim()
      const igTag = String(t['contact:instagram'] || t.instagram || '').trim()
      const igUrl = extractInstagramUrl(igTag.startsWith('http') ? igTag : igTag ? `https://instagram.com/${igTag.replace(/^@/, '')}` : '')
      const fbTag = String(t['contact:facebook'] || t.facebook || '').trim()
      const fbUrl = extractFacebookUrl(fbTag.startsWith('http') ? fbTag : fbTag ? `https://facebook.com/${fbTag}` : '')
      const email = String(t['contact:email'] || t.email || '').trim().toLowerCase()
      const street = [t['addr:street'], t['addr:housenumber']].filter(Boolean).join(', ')
      const suburb = t['addr:suburb'] || ''
      const address = [street, suburb, t['addr:city'] || fallbackParsed.city].filter(Boolean).join(' - ')
      const waTag = t['contact:whatsapp'] ? normalizeBrPhoneDigits(String(t['contact:whatsapp'])) : ''
      const lat = el.lat ?? el.center?.lat
      const lon = el.lon ?? el.center?.lon

      const rawTag = String(t.craft || t.shop || t.amenity || t.office || t.leisure || t.tourism || t.healthcare || '').trim()
      const detectedCat = OSM_CATEGORY_LABELS[rawTag] || (isAllNiches(niche) ? 'Comércio local' : niche)

      out.push({
        placeId: `osm_${el.type}_${el.id}`,
        name,
        category: detectedCat,
        address,
        city: t['addr:city'] || fallbackParsed.city,
        state: fallbackParsed.state,
        phone,
        whatsapp: waTag || extractWhatsAppFromUrl(rawWebsite),
        email: email.includes('@') ? email : undefined,
        rawWebsite,
        rating: 0,
        reviewCount: 0,
        photoUrl: '',
        mapsUrl: lat && lon ? `https://www.google.com/maps/search/?api=1&query=${lat},${lon}` : '',
        instagramUrl: igUrl,
        facebookUrl: fbUrl,
        source: 'osm',
      })
    }
    return out
  } catch {
    return []
  }
}

async function fetchFoursquarePlaces(query: string, city: string, apiKey: string): Promise<NormalizedIncomingPlace[]> {
  try {
    const u = `https://api.foursquare.com/v3/places/search?query=${encodeURIComponent(query)}&near=${encodeURIComponent(city)}&limit=40&fields=fsq_id,name,location,tel,website,email,social_media,rating,stats`
    const res = await fetch(u, {
      headers: { Authorization: apiKey, Accept: 'application/json' },
      signal: AbortSignal.timeout(6000),
    })
    if (!res.ok) return []
    const data = await res.json()
    const rows = Array.isArray(data.results) ? data.results : []
    return rows.map((r: {
      fsq_id?: string
      name?: string
      location?: { formatted_address?: string; locality?: string; region?: string }
      tel?: string
      website?: string
      email?: string
      social_media?: { instagram?: string; facebook_id?: string }
      rating?: number
      stats?: { total_ratings?: number }
    }): NormalizedIncomingPlace => ({
      placeId: `fsq_${r.fsq_id || crypto.randomUUID()}`,
      name: r.name?.trim() || 'Estabelecimento',
      address: r.location?.formatted_address || '',
      city: r.location?.locality || city.split(',')[0].trim(),
      state: r.location?.region || '',
      phone: r.tel || '',
      email: r.email || undefined,
      rawWebsite: r.website || '',
      rating: typeof r.rating === 'number' ? Number((r.rating / 2).toFixed(1)) : 0,
      reviewCount: r.stats?.total_ratings || 0,
      photoUrl: '',
      mapsUrl: '',
      instagramUrl: r.social_media?.instagram ? `https://instagram.com/${r.social_media.instagram.replace(/^@/, '')}` : undefined,
      facebookUrl: r.social_media?.facebook_id ? `https://facebook.com/${r.social_media.facebook_id}` : undefined,
      source: 'foursquare',
    }))
  } catch {
    return []
  }
}

async function fetchOutscraperPlaces(query: string, apiKey: string): Promise<NormalizedIncomingPlace[]> {
  try {
    const u = `https://api.app.outscraper.com/maps/search-v3?query=${encodeURIComponent(query)}&limit=40&language=pt&region=BR&async=false`
    const res = await fetch(u, {
      headers: { 'X-API-KEY': apiKey },
      signal: AbortSignal.timeout(12000),
    })
    if (!res.ok) return []
    const data = await res.json()
    const rows = Array.isArray(data.data?.[0]) ? data.data[0] : []
    return rows
      .filter((r: { business_status?: string }) => r.business_status !== 'CLOSED_PERMANENTLY')
      .map((r: {
        place_id?: string
        cid?: string
        name?: string
        full_address?: string
        city?: string
        state?: string
        phone?: string
        site?: string
        rating?: number
        reviews?: number
        photo?: string
        location_link?: string
        email?: string
      }): NormalizedIncomingPlace => ({
        placeId: r.place_id || (r.cid ? `cid_${r.cid}` : crypto.randomUUID()),
        cid: r.cid || undefined,
        name: r.name?.trim() || 'Estabelecimento',
        address: r.full_address || '',
        city: r.city || '',
        state: r.state || '',
        phone: r.phone || '',
        email: r.email || undefined,
        rawWebsite: r.site || '',
        rating: Number(r.rating || 0),
        reviewCount: Number(r.reviews || 0),
        photoUrl: upgradeThumbUrl(r.photo),
        mapsUrl: r.location_link || '',
        instagramUrl: extractInstagramUrl(r.site),
        facebookUrl: extractFacebookUrl(r.site),
        source: 'outscraper',
      }))
  } catch {
    return []
  }
}

async function runPool<T>(
  items: T[],
  concurrency: number,
  worker: (item: T, index: number) => Promise<void>
) {
  if (items.length === 0) return
  let cursor = 0
  const workers = Array.from({ length: Math.min(concurrency, items.length) }, async () => {
    while (cursor < items.length) {
      const idx = cursor++
      try {
        await worker(items[idx], idx)
      } catch {
        // Worker handles its own fallback state
      }
    }
  })
  await Promise.all(workers)
}

export async function executeSearch(
  params: SearchParams,
  onProgress: (ev: ProgressLogEvent) => void = () => {},
  onPartial?: (partial: SearchResult[]) => void
): Promise<SearchExecutionResult> {
  const startedAt = Date.now()
  const { service, niche, city, refine } = params
  const pagesRequested = Math.min(MAX_PAGES, Math.max(1, params.pages || DEFAULT_PAGES))
  const onlyWithoutSite = typeof params.onlyWithoutSite === 'boolean' ? params.onlyWithoutSite : service === 'sites'
  const deepVerify = params.deepVerify !== false
  const includeOsm = params.includeOsm !== false
  const maxRawResults = Math.min(900, pagesRequested * MAX_UNIQUE_PER_PAGE)
  const googleKey = process.env.GOOGLE_PLACES_API_KEY
  const serperKey = process.env.SERPER_API_KEY
  const fsqKey = process.env.FOURSQUARE_API_KEY
  const outscraperKey = process.env.OUTSCRAPER_API_KEY

  if (!googleKey && !serperKey && !outscraperKey && !fsqKey) {
    throw new Error('Nenhuma API de busca configurada. Defina GOOGLE_PLACES_API_KEY ou SERPER_API_KEY.')
  }

  const allNichesMode = isAllNiches(niche)
  const allCitiesMode = isAllCities(city)
  const refineTerms = (refine || '').split(/[;|]+/).map(s => s.trim()).filter(Boolean)
  const primaryRefine = refineTerms.length === 1 ? refineTerms[0] : ''

  const subNicheCount = pagesRequested <= 1 ? 4 : pagesRequested <= 3 ? 8 : pagesRequested <= 6 ? 14 : pagesRequested <= 10 ? 18 : 25
  const subNiches = allNichesMode ? ALL_NICHES_SEARCH_BATCH.slice(0, subNicheCount) : [niche]

  const cityBatchCount = pagesRequested <= 1 ? 5 : pagesRequested <= 3 ? 9 : pagesRequested <= 6 ? 16 : pagesRequested <= 10 ? 22 : 30
  const targetCities = allCitiesMode ? resolveCitiesBatch(city, cityBatchCount) : [city]
  const primaryCityFallback = targetCities[0] || city

  onProgress({
    step: 'search',
    message: allCitiesMode || allNichesMode
      ? `Radar Turbo: varrendo ${subNiches.length} ${allNichesMode ? 'nichos' : 'nicho'} × ${targetCities.length} ${allCitiesMode ? 'cidades' : 'cidade'} em paralelo...`
      : `Buscando ${niche} em ${city} (modo ${pagesRequested >= 15 ? 'Expansão Total 3x3' : pagesRequested >= 10 ? 'Geo-Grid Máximo' : `${pagesRequested} págs`})...`,
    progress: 6,
  })

  type TaggedSerperPlace = SerperPlace & { _subNiche?: string; _cityHint?: string }
  type TaggedGooglePlace = GooglePlace & { _subNiche?: string; _cityHint?: string }
  const serperPlaces: TaggedSerperPlace[] = []
  const googlePlaces: TaggedGooglePlace[] = []
  let osmPlaces: NormalizedIncomingPlace[] = []
  let fsqPlaces: NormalizedIncomingPlace[] = []
  let outscraperPlaces: NormalizedIncomingPlace[] = []
  const primaryErrors: string[] = []

  // Resolve bounding box once for single-city Geo-Grid & Overpass OSM
  const needsBbox = !allCitiesMode && (includeOsm || pagesRequested >= 6)
  const bbox = needsBbox ? await resolveCityBbox(primaryCityFallback, primaryRefine) : null

  if (allCitiesMode || allNichesMode) {
    // Build distributed (subNiche, targetCity, refineTerm) task pairs
    const comboTasks: Array<{ subNiche: string; targetCity: string; refineTerm?: string; page?: number }> = []
    if (allCitiesMode && allNichesMode) {
      const cap = pagesRequested >= 15 ? 45 : Math.min(30, Math.max(8, pagesRequested * 4))
      for (let idx = 0; idx < cap; idx++) {
        const wrap = Math.floor(idx / targetCities.length)
        comboTasks.push({
          subNiche: subNiches[(idx + wrap) % subNiches.length],
          targetCity: targetCities[idx % targetCities.length],
          refineTerm: primaryRefine || undefined,
          page: pagesRequested >= 15 && idx < 12 ? 2 : 1,
        })
      }
      if (pagesRequested >= 15) {
        // Ensure page 1 is also searched for those top 12 pairs
        for (let idx = 0; idx < 12; idx++) {
          const wrap = Math.floor(idx / targetCities.length)
          comboTasks.push({
            subNiche: subNiches[(idx + wrap) % subNiches.length],
            targetCity: targetCities[idx % targetCities.length],
            refineTerm: primaryRefine || undefined,
            page: 1,
          })
        }
      }
    } else if (allCitiesMode) {
      for (const tc of targetCities) {
        comboTasks.push({ subNiche: niche, targetCity: tc, refineTerm: primaryRefine || undefined, page: 1 })
        if (pagesRequested >= 15) {
          comboTasks.push({ subNiche: niche, targetCity: tc, refineTerm: primaryRefine || undefined, page: 2 })
        }
      }
    } else if (refineTerms.length > 1) {
      for (const rt of refineTerms) {
        for (const sn of subNiches) {
          comboTasks.push({ subNiche: sn, targetCity: primaryCityFallback, refineTerm: rt, page: 1 })
        }
      }
    } else {
      for (const sn of subNiches) {
        comboTasks.push({ subNiche: sn, targetCity: primaryCityFallback, refineTerm: primaryRefine || undefined, page: 1 })
      }
    }

    const serperCanRun = isSerperAvailable(serperKey)
    const uniqueComboTasks = comboTasks.filter(t => (t.page || 1) === 1)
    const googleComboSlice = serperCanRun
      ? uniqueComboTasks.slice(0, pagesRequested >= 15 ? 14 : pagesRequested >= 6 ? 8 : 4)
      : uniqueComboTasks.slice(0, pagesRequested >= 15 ? 25 : pagesRequested >= 6 ? 16 : 10)
    await Promise.all([
      serperCanRun && serperKey
        ? runPool(comboTasks, 20, async task => {
            if (!isSerperAvailable(serperKey)) return
            const q = [task.subNiche, task.refineTerm, task.targetCity].filter(Boolean).join(', ')
            const res = await fetchSerperMapsPage(q, serperKey, task.page || 1).catch(() => ({ places: [] as SerperPlace[] }))
            for (const p of res.places) {
              serperPlaces.push({ ...p, _subNiche: task.subNiche, _cityHint: task.targetCity })
            }
          })
        : Promise.resolve(),
      googleKey
        ? runPool(googleComboSlice, 10, async task => {
            const q = [task.subNiche, task.refineTerm, task.targetCity].filter(Boolean).join(', ')
            const rows = await fetchGooglePlacesPages(q, googleKey, pagesRequested >= 10 ? 2 : 1)
            for (const row of rows) {
              googlePlaces.push({ ...row, _subNiche: task.subNiche, _cityHint: task.targetCity })
            }
          })
        : Promise.resolve(),
      !allCitiesMode && includeOsm
        ? fetchOsmPlaces(niche, primaryCityFallback, bbox, pagesRequested >= 15 ? 250 : 150).then(r => { osmPlaces = r })
        : Promise.resolve(),
      !allCitiesMode && fsqKey
        ? fetchFoursquarePlaces(allNichesMode ? 'comércio serviços' : niche, [primaryRefine, primaryCityFallback].filter(Boolean).join(', '), fsqKey).then(r => { fsqPlaces = r })
        : Promise.resolve(),
      !allCitiesMode && outscraperKey
        ? fetchOutscraperPlaces([allNichesMode ? 'comércio local' : niche, primaryRefine, primaryCityFallback].filter(Boolean).join(', '), outscraperKey).then(r => { outscraperPlaces = r })
        : Promise.resolve(),
    ])
    if (googleKey && serperCanRun && !isSerperAvailable(serperKey)) {
      // Serper hit quota mid-batch: backfill remaining regions cleanly with Google Places!
      const alreadyQueried = new Set(googleComboSlice.map(t => `${t.subNiche}|${t.targetCity}|${t.refineTerm || ''}`))
      const extraTasks = uniqueComboTasks.filter(t => !alreadyQueried.has(`${t.subNiche}|${t.targetCity}|${t.refineTerm || ''}`)).slice(0, 12)
      if (extraTasks.length > 0) {
        await runPool(extraTasks, 10, async task => {
          const q = [task.subNiche, task.refineTerm, task.targetCity].filter(Boolean).join(', ')
          const rows = await fetchGooglePlacesPages(q, googleKey, pagesRequested >= 6 ? 2 : 1)
          for (const row of rows) {
            googlePlaces.push({ ...row, _subNiche: task.subNiche, _cityHint: task.targetCity })
          }
        })
      }
    }
  } else {
    // Single niche + single city — combine Serper Maps pages, multi-neighborhood refine, Google Places, Geo-Grid 2x2/3x3 & synonyms!
    const query = [niche, primaryRefine, primaryCityFallback].filter(Boolean).join(', ')
    const googlePagesCount = Math.min(3, Math.max(1, Math.ceil(pagesRequested / 2)))
    const gridDim = pagesRequested >= 15 ? 3 : 2
    const quadrants = refineTerms.length === 0 && bbox && pagesRequested >= 3 ? buildCityQuadrants(bbox, gridDim) : []
    const variants = pagesRequested >= 6 ? getNicheSearchVariants(niche, pagesRequested >= 15 ? 4 : pagesRequested >= 10 ? 3 : 2) : [niche]

    const serperFirstPromise = isSerperAvailable(serperKey)
      ? fetchSerperMapsPage(query, serperKey!, 1)
      : Promise.resolve({ places: [] as SerperPlace[], ll: undefined })

    const [serperFirstOutcome, googleOutcome, osmOutcome, fsqOutcome, outscraperOutcome] = await Promise.allSettled([
      serperFirstPromise,
      googleKey ? fetchGooglePlacesPages(query, googleKey, googlePagesCount) : Promise.resolve([] as GooglePlace[]),
      includeOsm ? fetchOsmPlaces(niche, primaryCityFallback, bbox, pagesRequested >= 15 ? 250 : 150) : Promise.resolve([] as NormalizedIncomingPlace[]),
      fsqKey ? fetchFoursquarePlaces(niche, [primaryRefine, primaryCityFallback].filter(Boolean).join(', '), fsqKey) : Promise.resolve([] as NormalizedIncomingPlace[]),
      outscraperKey ? fetchOutscraperPlaces(query, outscraperKey) : Promise.resolve([] as NormalizedIncomingPlace[]),
    ])

    let mapsLl: string | undefined
    if (serperFirstOutcome.status === 'fulfilled') {
      mapsLl = serperFirstOutcome.value.ll
      serperPlaces.push(...serperFirstOutcome.value.places)
    } else if (serperKey) {
      primaryErrors.push(String(serperFirstOutcome.reason))
    }

    if (googleOutcome.status === 'fulfilled') googlePlaces.push(...googleOutcome.value)
    else if (googleKey) primaryErrors.push(String(googleOutcome.reason))

    if (osmOutcome.status === 'fulfilled') osmPlaces = osmOutcome.value
    if (fsqOutcome.status === 'fulfilled') fsqPlaces = fsqOutcome.value
    if (outscraperOutcome.status === 'fulfilled') outscraperPlaces = outscraperOutcome.value

    // Parallel wave 1B: Serper extra pages + multi-neighborhood refine + Geo-Grid quadrants + Niche synonyms + Google Places quadrants
    const parallelTasks: Array<Promise<void>> = []
    const serperAlive = isSerperAvailable(serperKey)

    if (serperAlive && serperKey && mapsLl && pagesRequested > 1 && serperPlaces.length > 0) {
      const capSerperPages = pagesRequested >= 15 ? 8 : Math.min(pagesRequested, 6)
      for (let p = 2; p <= capSerperPages; p++) {
        parallelTasks.push(
          fetchSerperMapsPage(query, serperKey, p, mapsLl)
            .then(r => { if (r.places.length > 0) serperPlaces.push(...r.places) })
            .catch(() => {})
        )
      }
    }

    if (refineTerms.length > 1) {
      for (const rt of refineTerms) {
        const refQ = [niche, rt, primaryCityFallback].filter(Boolean).join(', ')
        if (serperAlive && serperKey) {
          parallelTasks.push(
            fetchSerperMapsPage(refQ, serperKey, 1)
              .then(r => { serperPlaces.push(...r.places) })
              .catch(() => {})
          )
        }
        if (googleKey) {
          parallelTasks.push(
            fetchGooglePlacesPages(refQ, googleKey, pagesRequested >= 6 ? 2 : 1)
              .then(rows => { googlePlaces.push(...rows) })
              .catch(() => {})
          )
        }
      }
    }

    if (variants.length > 1) {
      for (const altNiche of variants.slice(1)) {
        const altQ = [altNiche, primaryRefine, primaryCityFallback].filter(Boolean).join(', ')
        if (serperAlive && serperKey) {
          parallelTasks.push(
            fetchSerperMapsPage(altQ, serperKey, 1)
              .then(r => { serperPlaces.push(...r.places) })
              .catch(() => {})
          )
        }
        if (googleKey) {
          parallelTasks.push(
            fetchGooglePlacesPages(altQ, googleKey, pagesRequested >= 15 ? 2 : 1)
              .then(rows => { googlePlaces.push(...rows) })
              .catch(() => {})
          )
        }
      }
    }

    if (quadrants.length > 0 && ((serperAlive && serperKey) || googleKey)) {
      const quadCount = pagesRequested >= 15 ? quadrants.length : pagesRequested >= 6 ? 4 : 2
      const googleQuadPages = pagesRequested >= 15 ? 2 : 1
      for (const qd of quadrants.slice(0, quadCount)) {
        if (serperAlive && serperKey) {
          parallelTasks.push(
            fetchSerperMapsPage(query, serperKey, 1, qd.ll)
              .then(r => { serperPlaces.push(...r.places) })
              .catch(() => {})
          )
          if (pagesRequested >= 15) {
            parallelTasks.push(
              fetchSerperMapsPage(query, serperKey, 2, qd.ll)
                .then(r => { serperPlaces.push(...r.places) })
                .catch(() => {})
            )
          }
        }
        if (googleKey) {
          parallelTasks.push(
            fetchGooglePlacesPages(niche, googleKey, googleQuadPages, {
              latitude: qd.lat,
              longitude: qd.lng,
              radius: gridDim >= 3 ? 7500 : 10000,
              rect: qd.rect,
            })
              .then(rows => { googlePlaces.push(...rows) })
              .catch(() => {})
          )
        }
      }
    }

    if (parallelTasks.length > 0) {
      onProgress({
        step: 'search',
        message: `Varrendo páginas extras, sinônimos e quadrantes da cidade em paralelo (${parallelTasks.length} consultas)...`,
        progress: 14,
      })
      await Promise.allSettled(parallelTasks)
    }
  }

  onProgress({
    step: 'search',
    message: `Coleta bruta finalizada (${serperPlaces.length} Maps, ${googlePlaces.length} Places, ${osmPlaces.length} OSM). Consolidando...`,
    progress: 22,
  })

  const sourcesUsed: string[] = []
  if (serperPlaces.length > 0) sourcesUsed.push('serper_maps')
  if (googlePlaces.length > 0) sourcesUsed.push('google_places')
  if (osmPlaces.length > 0) sourcesUsed.push('openstreetmap')
  if (fsqPlaces.length > 0) sourcesUsed.push('foursquare')
  if (outscraperPlaces.length > 0) sourcesUsed.push('outscraper')

  const incoming: NormalizedIncomingPlace[] = []
  let closedFiltered = 0

  for (const sp of serperPlaces) {
    const name = sp.title?.trim() || 'Estabelecimento'
    const pid = sp.placeId || (sp.cid ? `cid_${sp.cid}` : crypto.randomUUID())
    const rawWebsite = sp.website || ''
    const igDirect = extractInstagramUrl(rawWebsite)
      || sp.bookingLinks?.map(extractInstagramUrl).find(Boolean)
    const fbDirect = extractFacebookUrl(rawWebsite)
      || sp.bookingLinks?.map(extractFacebookUrl).find(Boolean)
    const tkDirect = extractTikTokUrl(rawWebsite)
      || sp.bookingLinks?.map(extractTikTokUrl).find(Boolean)
    const cityFallback = sp._cityHint || primaryCityFallback
    const { city: parsedCity, state: parsedState } = parseCityState(sp.address || '', cityFallback)
    const mapsUrl = sp.cid ? `https://www.google.com/maps?cid=${sp.cid}` : ''
    const waExtracted = extractLikelyWhatsAppNumber(sp.phoneNumber, extractWhatsAppFromUrl(rawWebsite), sp.bookingLinks)

    incoming.push({
      placeId: pid,
      cid: sp.cid || undefined,
      name,
      category: sp.type?.trim() || sp._subNiche || (allNichesMode ? 'Estabelecimento local' : niche),
      address: sp.address || '',
      city: parsedCity,
      state: parsedState,
      phone: sp.phoneNumber || '',
      whatsapp: waExtracted || undefined,
      rawWebsite,
      bookingLinks: sp.bookingLinks,
      rating: sp.rating || 0,
      reviewCount: sp.ratingCount || 0,
      photoUrl: upgradeThumbUrl(sp.thumbnailUrl),
      mapsUrl,
      openingHours: sp.openingHours,
      instagramUrl: igDirect,
      facebookUrl: fbDirect,
      tiktokUrl: tkDirect,
      source: 'serper_maps',
    })
  }

  for (const gp of googlePlaces) {
    if (gp.businessStatus === 'CLOSED_PERMANENTLY' || gp.businessStatus === 'CLOSED_TEMPORARILY') {
      closedFiltered++
      continue
    }
    const name = gp.displayName?.text?.trim() || 'Estabelecimento'
    const components = gp.addressComponents || []
    const locality = components.find(c => c.types?.some(t => ['administrative_area_level_2', 'locality', 'postal_town'].includes(t)))?.longText
    const state = components.find(c => c.types?.includes('administrative_area_level_1'))?.shortText
    const parsedFallback = parseCityState(gp.formattedAddress || '', gp._cityHint || primaryCityFallback)
    const rawWebsite = gp.websiteUri || ''
    const phone = gp.nationalPhoneNumber || gp.internationalPhoneNumber || ''
    const igDirect = extractInstagramUrl(rawWebsite)
    const fbDirect = extractFacebookUrl(rawWebsite)
    const tkDirect = extractTikTokUrl(rawWebsite)
    const gpPhotoUrl = gp.photos?.[0]?.name && gp.id
      ? `/api/place-photo?placeId=${encodeURIComponent(gp.id)}`
      : ''

    incoming.push({
      placeId: gp.id || crypto.randomUUID(),
      name,
      category: gp.primaryTypeDisplayName?.text?.trim() || gp._subNiche || (allNichesMode ? 'Estabelecimento local' : niche),
      address: gp.formattedAddress || '',
      city: locality || parsedFallback.city,
      state: state || parsedFallback.state,
      phone,
      whatsapp: extractLikelyWhatsAppNumber(phone, extractWhatsAppFromUrl(rawWebsite)) || undefined,
      rawWebsite,
      rating: gp.rating || 0,
      reviewCount: gp.userRatingCount || 0,
      photoUrl: gpPhotoUrl,
      photoAttributions: gp.photos?.[0]?.authorAttributions?.map(a => ({
        displayName: a.displayName || 'Autor da foto',
        uri: a.uri ? (a.uri.startsWith('//') ? `https:${a.uri}` : a.uri) : '',
      })) || [],
      mapsUrl: gp.googleMapsUri || '',
      openingHours: parseWeekdayDescriptions(gp.regularOpeningHours?.weekdayDescriptions),
      instagramUrl: igDirect,
      facebookUrl: fbDirect,
      tiktokUrl: tkDirect,
      source: 'google_places',
    })
  }

  incoming.push(...outscraperPlaces, ...fsqPlaces, ...osmPlaces)

  if (incoming.length === 0) {
    if (primaryErrors.length > 0 && closedFiltered === 0) {
      throw new Error(`Falha na busca: ${primaryErrors.join(' | ')}`)
    }
    return {
      results: [],
      estimatedCount: null,
      searchId: null,
      source: sourcesUsed.join('+') || 'combo',
      sourcesUsed,
      photosMissing: false,
      totalAnalyzed: 0,
      filteredOutWithSite: 0,
      closedFiltered,
      pagesFetched: pagesRequested,
      onlyWithoutSite,
      durationMs: Date.now() - startedAt,
    }
  }

  type DraftEntry = {
    result: SearchResult
    rawWebsite: string
    bookingLinks?: string[]
  }

  const mergedByKey = new Map<string, DraftEntry>()
  const placeIdIndex = new Map<string, string>()
  const phoneIndex = new Map<string, string>()
  const nameIndex = new Map<string, string>()
  const coreNameAddrIndex = new Map<string, string>()

  const pushUniqueStr = (arr: string[] | undefined, val?: string): string[] | undefined => {
    if (!val) return arr
    const next = arr ? [...arr] : []
    if (!next.includes(val)) next.push(val)
    return next
  }

  for (const item of incoming) {
    const nKey = normalizeNameKey(item.name)
    const coreKey = normalizeCoreNameKey(item.name)
    const pKey = normalizePhoneDedupKey(item.phone || item.whatsapp)
    const addrNum = extractAddressNumberKey(item.address)
    const coreAddrKey = coreKey && addrNum ? `${coreKey}|${addrNum}` : ''

    const existingKey =
      (item.placeId && !item.placeId.startsWith('osm_') && !item.placeId.startsWith('fsq_') && placeIdIndex.get(item.placeId))
      || (pKey && phoneIndex.get(pKey))
      || (nKey && !allCitiesMode && nameIndex.get(nKey))
      || (coreAddrKey && coreNameAddrIndex.get(coreAddrKey))

    const hasOwnUrl = Boolean(item.rawWebsite) && !isDirectoryOrSocialUrl(item.rawWebsite)

    if (existingKey && mergedByKey.has(existingKey)) {
      const target = mergedByKey.get(existingKey)!
      if (target.result.category === 'Estabelecimento local' && item.category && item.category !== 'Estabelecimento local') {
        target.result.category = item.category
      }
      target.result.sources = pushUniqueStr(target.result.sources, item.source)
      if (!target.result.cid && item.cid) target.result.cid = item.cid
      if (!target.result.phone && item.phone) target.result.phone = item.phone
      if (item.phone) target.result.phones = pushUniqueStr(target.result.phones, item.phone)
      if (!target.result.whatsapp && item.whatsapp) target.result.whatsapp = item.whatsapp
      if (!target.result.email && item.email) target.result.email = item.email
      if (item.email) target.result.emails = pushUniqueStr(target.result.emails, item.email)
      if (!target.rawWebsite && item.rawWebsite) target.rawWebsite = item.rawWebsite
      if (!target.result.website && hasOwnUrl) target.result.website = item.rawWebsite
      if (!target.result.photoUrl && item.photoUrl) target.result.photoUrl = item.photoUrl
      if ((!target.result.photoAttributions || target.result.photoAttributions.length === 0) && item.photoAttributions?.length) {
        target.result.photoAttributions = item.photoAttributions
      }
      if (!target.result.mapsUrl && item.mapsUrl) target.result.mapsUrl = item.mapsUrl
      if (!target.result.openingHours && item.openingHours) target.result.openingHours = item.openingHours
      if (!target.result.instagramUrl && item.instagramUrl) {
        target.result.instagramUrl = item.instagramUrl
        target.result.instagramChecked = true
      }
      if (!target.result.facebookUrl && item.facebookUrl) target.result.facebookUrl = item.facebookUrl
      if (!target.result.tiktokUrl && item.tiktokUrl) target.result.tiktokUrl = item.tiktokUrl
      if (item.rating && !target.result.rating) target.result.rating = item.rating
      if (item.reviewCount && item.reviewCount > target.result.reviewCount) target.result.reviewCount = item.reviewCount
      if ((!target.bookingLinks || target.bookingLinks.length === 0) && item.bookingLinks?.length) {
        target.bookingLinks = item.bookingLinks
      }
      continue
    }

    if (mergedByKey.size >= maxRawResults) continue

    const key = item.placeId || nKey
    mergedByKey.set(key, {
      rawWebsite: item.rawWebsite,
      bookingLinks: item.bookingLinks,
      result: {
        placeId: item.placeId,
        cid: item.cid,
        service,
        name: item.name,
        address: item.address,
        city: item.city || primaryCityFallback.split(',')[0].trim(),
        state: item.state,
        phone: item.phone,
        phones: item.phone ? [item.phone] : undefined,
        whatsapp: item.whatsapp,
        email: item.email,
        emails: item.email ? [item.email] : undefined,
        website: hasOwnUrl ? item.rawWebsite : '',
        websiteChecked: false,
        rating: item.rating,
        reviewCount: item.reviewCount,
        category: item.category || (allNichesMode ? 'Estabelecimento local' : niche),
        photoUrl: item.photoUrl,
        photoAttributions: item.photoAttributions,
        mapsUrl: item.mapsUrl,
        openingHours: item.openingHours,
        instagramUrl: item.instagramUrl,
        instagramChecked: Boolean(item.instagramUrl),
        facebookUrl: item.facebookUrl,
        tiktokUrl: item.tiktokUrl,
        sources: [item.source],
        signals: [],
      },
    })

    if (item.placeId) placeIdIndex.set(item.placeId, key)
    if (pKey) phoneIndex.set(pKey, key)
    if (nKey && !allCitiesMode) nameIndex.set(nKey, key)
    if (coreAddrKey) coreNameAddrIndex.set(coreAddrKey, key)
  }

  let entries = Array.from(mergedByKey.values()).slice(0, maxRawResults)
  const totalAnalyzed = entries.length

  onProgress({
    step: 'websites_http',
    message: `${totalAnalyzed} estabelecimentos únicos (${closedFiltered > 0 ? `${closedFiltered} fechados descartados, ` : ''}fontes: ${sourcesUsed.join(' + ')}). Auditando sites...`,
    progress: 28,
    current: 0,
    total: totalAnalyzed,
  })

  const applyCheckToResult = (r: SearchResult, check: Awaited<ReturnType<typeof verifyWebsiteLive>>) => {
    if (check.foundInstagram && !r.instagramUrl) {
      r.instagramUrl = check.foundInstagram
      r.instagramChecked = true
    }
    if (check.foundFacebook && !r.facebookUrl) r.facebookUrl = check.foundFacebook
    if (check.foundTikTok && !r.tiktokUrl) r.tiktokUrl = check.foundTikTok
    if (check.foundYouTube && !r.youtubeUrl) r.youtubeUrl = check.foundYouTube
    if (check.foundLinkedIn && !r.linkedinUrl) r.linkedinUrl = check.foundLinkedIn
    if (check.foundWhatsApp && !r.whatsapp) r.whatsapp = check.foundWhatsApp
    if (check.foundPhones?.length) {
      for (const p of check.foundPhones) {
        r.phones = pushUniqueStr(r.phones, p)
        if (!r.phone) r.phone = p
      }
    }
    if (check.foundEmail && !r.email) r.email = check.foundEmail
    if (check.foundEmails?.length) {
      for (const em of check.foundEmails) {
        r.emails = pushUniqueStr(r.emails, em)
      }
    }
    if (check.audit) r.websiteAudit = check.audit
  }

  // Stage 2: Parallel fast HTTP check + Link-in-bio extraction (concurrency 36)
  const shouldScrapeSite = !onlyWithoutSite
  const withListedUrl = entries.filter(e => Boolean(e.rawWebsite))
  await runPool(withListedUrl, 36, async entry => {
    if (isDirectoryOrSocialUrl(entry.rawWebsite)) {
      entry.result.websiteChecked = true
      entry.result.website = ''
      entry.result.websiteStatus = 'directory'

      const directWa = extractWhatsAppFromUrl(entry.rawWebsite)
      if (directWa && !entry.result.whatsapp) {
        entry.result.whatsapp = directWa
        if (!entry.result.phone) entry.result.phone = directWa
      }
      const fbDir = extractFacebookUrl(entry.rawWebsite)
      if (fbDir && !entry.result.facebookUrl) entry.result.facebookUrl = fbDir
      const tkDir = extractTikTokUrl(entry.rawWebsite)
      if (tkDir && !entry.result.tiktokUrl) entry.result.tiktokUrl = tkDir

      if (deepVerify && isLinkInBioUrl(entry.rawWebsite)) {
        const bio = await extractFromLinkInBio(entry.rawWebsite)
        if (bio.foundInstagram && !entry.result.instagramUrl) {
          entry.result.instagramUrl = bio.foundInstagram
          entry.result.instagramChecked = true
        }
        if (bio.foundFacebook && !entry.result.facebookUrl) entry.result.facebookUrl = bio.foundFacebook
        if (bio.foundTikTok && !entry.result.tiktokUrl) entry.result.tiktokUrl = bio.foundTikTok
        if (bio.foundWhatsApp && !entry.result.whatsapp) {
          entry.result.whatsapp = bio.foundWhatsApp
          if (!entry.result.phone) entry.result.phone = bio.foundWhatsApp
        }
        if (bio.foundPhones?.length) {
          for (const p of bio.foundPhones) entry.result.phones = pushUniqueStr(entry.result.phones, p)
        }
        if (bio.foundEmail && !entry.result.email) entry.result.email = bio.foundEmail
        if (bio.externalWebsite) {
          const extCheck = await verifyWebsiteLive(bio.externalWebsite, 2700, shouldScrapeSite)
          if (extCheck.status === 'online') {
            entry.result.website = extCheck.finalUrl
            entry.result.websiteStatus = 'online'
            applyCheckToResult(entry.result, extCheck)
          }
        }
      }
      return
    }

    const check = await verifyWebsiteLive(entry.rawWebsite, 2700, shouldScrapeSite)
    entry.result.websiteChecked = true
    if (check.status === 'online') {
      entry.result.website = check.finalUrl
      entry.result.websiteStatus = 'online'
      applyCheckToResult(entry.result, check)
    } else if (check.status === 'offline') {
      entry.result.website = check.finalUrl
      entry.result.websiteStatus = 'offline'
    } else {
      entry.result.website = ''
      entry.result.websiteStatus = 'directory'
      applyCheckToResult(entry.result, check)
    }
  })

  let filteredOutWithSite = 0
  if (onlyWithoutSite) {
    const beforeCount = entries.length
    entries = entries.filter(e => e.result.websiteStatus !== 'online' && e.result.websiteStatus !== 'offline')
    filteredOutWithSite += beforeCount - entries.length
    onProgress({
      step: 'websites_http',
      message: `Sites testados: ${filteredOutWithSite} com domínio próprio ocultados; ${entries.length} sem site até agora.`,
      progress: 40,
    })
  }

  // Emit instant preview batch to UI while deep enrichment finishes
  const scoreAndAnnotate = (list: DraftEntry[], includeSentCheck: boolean): SearchResult[] => {
    return list.map(entry => {
      const r = entry.result
      const waNumber = extractLikelyWhatsAppNumber(r.phone, r.whatsapp, entry.bookingLinks)
      r.whatsapp = waNumber || undefined
      r.signals = buildSignals({
        websiteStatus: r.websiteStatus,
        websiteAudit: r.websiteAudit,
        phone: r.phone,
        whatsapp: r.whatsapp,
        email: r.email,
        rating: r.rating,
        reviewCount: r.reviewCount,
        instagramUrl: r.instagramUrl,
        instagramChecked: r.instagramChecked,
      })
      r.opportunityScore = computeOpportunityScore({
        service,
        websiteStatus: r.websiteStatus,
        websiteAudit: r.websiteAudit,
        hasWhatsApp: Boolean(r.whatsapp),
        hasAnyPhone: Boolean(r.phone),
        rating: r.rating,
        reviewCount: r.reviewCount,
        instagramUrl: r.instagramUrl,
        instagramFollowers: r.instagramFollowers,
        tiktokUrl: r.tiktokUrl,
        facebookUrl: r.facebookUrl,
        photoUrl: r.photoUrl,
        email: r.email,
      })
      if (includeSentCheck) {
        const sentMatch = findSentMessage({
          placeId: r.placeId,
          cid: r.cid,
          phone: r.phone,
          whatsapp: r.whatsapp,
          name: r.name,
          city: r.city,
        })
        if (sentMatch.alreadySent && sentMatch.record) {
          r.alreadyContacted = {
            sentAt: sentMatch.record.sentAt,
            leadId: sentMatch.record.leadId,
            leadName: sentMatch.record.leadName,
            reason: sentMatch.reason || 'envio anterior registrado',
          }
        }
      }
      return r
    })
  }

  if (onPartial && entries.length > 0) {
    const preview = scoreAndAnnotate(entries, true)
    onPartial(preview)
  }

  // Stage 3 + Stage 4: Ultra-fast concurrent enrichment via Serper/CSE/Brave + Instagram
  const exhaustedReason = getSerperExhaustedReason()
  if (exhaustedReason) {
    onProgress({
      step: 'serper_notice',
      message: `Aviso: ${exhaustedReason}`,
      progress: 43,
    })
  }
  const hasWebProvider = Boolean(isSerperAvailable(serperKey) || process.env.GOOGLE_CSE_API_KEY || process.env.BRAVE_SEARCH_API_KEY)
  const hasIgProvider = Boolean(isSerperAvailable(serperKey) || process.env.GOOGLE_CSE_API_KEY)

  const enrichWebsiteForEntry = async (entry: DraftEntry) => {
    const candidates = await searchWebsiteCandidatesViaSerper(entry.result.name, entry.result.city || primaryCityFallback, serperKey)
    if (candidates.length > 0) {
      const primary = await verifyWebsiteLive(candidates[0], 2600, shouldScrapeSite)
      if (primary.status === 'online') {
        entry.result.website = primary.finalUrl
        entry.result.websiteStatus = 'online'
        applyCheckToResult(entry.result, primary)
        return
      }
      if (candidates[1]) {
        const secondary = await verifyWebsiteLive(candidates[1], 2600, shouldScrapeSite)
        if (secondary.status === 'online') {
          entry.result.website = secondary.finalUrl
          entry.result.websiteStatus = 'online'
          applyCheckToResult(entry.result, secondary)
          return
        }
      }
      if (primary.status === 'offline') {
        entry.result.website = candidates[0]
        entry.result.websiteStatus = 'offline'
        return
      }
    }
    entry.result.website = ''
    entry.result.websiteStatus = 'not_found'
  }

  if (deepVerify && (hasWebProvider || hasIgProvider) && entries.length > 0) {
    if (onlyWithoutSite) {
      // Wave A: Check official sites first so we don't waste Instagram quota on businesses that actually have websites
      const missingWebsite = entries.filter(e => !e.result.websiteChecked || e.result.websiteStatus === 'directory')
      if (hasWebProvider && missingWebsite.length > 0) {
        let webDone = 0
        onProgress({
          step: 'websites_search',
          message: `Verificando sites no Google (0/${missingWebsite.length})...`,
          progress: 45,
          current: 0,
          total: missingWebsite.length,
        })
        await runPool(missingWebsite, 32, async entry => {
          await enrichWebsiteForEntry(entry)
          entry.result.websiteChecked = true
          webDone++
          if (webDone % 10 === 0 || webDone === missingWebsite.length) {
            onProgress({
              step: 'websites_search',
              message: `Verificando sites no Google (${webDone}/${missingWebsite.length})...`,
              progress: 45 + Math.round((webDone / missingWebsite.length) * 25),
              current: webDone,
              total: missingWebsite.length,
            })
          }
        })

        const beforeCount = entries.length
        entries = entries.filter(e => e.result.websiteStatus !== 'online' && e.result.websiteStatus !== 'offline')
        const hiddenViaSearch = beforeCount - entries.length
        filteredOutWithSite += hiddenViaSearch
        if (hiddenViaSearch > 0) {
          onProgress({
            step: 'websites_search',
            message: `${hiddenViaSearch} sites encontrados no Google e ocultados — ${entries.length} prospects sem site.`,
            progress: 72,
          })
        }
      } else {
        for (const e of missingWebsite) {
          e.result.websiteChecked = true
          if (!e.result.websiteStatus || e.result.websiteStatus === 'directory') {
            e.result.website = ''
            e.result.websiteStatus = 'not_found'
          }
        }
      }

      // Wave B: Fast parallel Instagram enrichment only on surviving prospects
      const missingIg = entries.filter(e => !e.result.instagramUrl)
      if (hasIgProvider && missingIg.length > 0) {
        let igDone = 0
        onProgress({
          step: 'instagram',
          message: `Buscando Instagram em paralelo (0/${missingIg.length})...`,
          progress: 74,
          current: 0,
          total: missingIg.length,
        })
        await runPool(missingIg, 32, async entry => {
          const found = await lookupInstagramViaSerper(entry.result.name, entry.result.city || primaryCityFallback, serperKey)
          entry.result.instagramChecked = true
          if (found.instagramUrl) {
            entry.result.instagramUrl = found.instagramUrl
            if (found.instagramFollowers) entry.result.instagramFollowers = found.instagramFollowers
          }
          igDone++
          if (igDone % 10 === 0 || igDone === missingIg.length) {
            onProgress({
              step: 'instagram',
              message: `Buscando Instagram em paralelo (${igDone}/${missingIg.length})...`,
              progress: 74 + Math.round((igDone / missingIg.length) * 20),
              current: igDone,
              total: missingIg.length,
            })
          }
        })
      }
    } else {
      // All-businesses mode: run Web discovery+audit AND Instagram lookup concurrently inside ONE unified pool!
      const needWork = entries.filter(e => !e.result.websiteChecked || e.result.websiteStatus === 'directory' || !e.result.instagramUrl)
      if (needWork.length > 0) {
        let doneCount = 0
        onProgress({
          step: 'enrich_parallel',
          message: `Auditando sites, redes sociais e contatos em paralelo (0/${needWork.length})...`,
          progress: 45,
          current: 0,
          total: needWork.length,
        })

        await runPool(needWork, 32, async entry => {
          const needsWeb = hasWebProvider && (!entry.result.websiteChecked || entry.result.websiteStatus === 'directory')
          const needsIg = hasIgProvider && !entry.result.instagramUrl

          await Promise.all([
            needsWeb
              ? enrichWebsiteForEntry(entry).then(() => { entry.result.websiteChecked = true })
              : Promise.resolve(),
            needsIg
              ? lookupInstagramViaSerper(entry.result.name, entry.result.city || primaryCityFallback, serperKey).then(found => {
                  entry.result.instagramChecked = true
                  if (found.instagramUrl && !entry.result.instagramUrl) {
                    entry.result.instagramUrl = found.instagramUrl
                    if (found.instagramFollowers) entry.result.instagramFollowers = found.instagramFollowers
                  }
                })
              : Promise.resolve(),
          ])

          if (!entry.result.websiteChecked) {
            entry.result.websiteChecked = true
          }
          if (!entry.result.websiteStatus || entry.result.websiteStatus === 'directory') {
            if (!entry.result.website) entry.result.websiteStatus = 'not_found'
          }

          doneCount++
          if (doneCount % 10 === 0 || doneCount === needWork.length) {
            onProgress({
              step: 'enrich_parallel',
              message: `Auditando sites, redes sociais e contatos em paralelo (${doneCount}/${needWork.length})...`,
              progress: 45 + Math.round((doneCount / needWork.length) * 48),
              current: doneCount,
              total: needWork.length,
            })
          }
        })
      }
    }
  } else {
    for (const entry of entries) {
      entry.result.websiteChecked = true
      if (!entry.result.websiteStatus || entry.result.websiteStatus === 'directory') {
        entry.result.website = ''
        entry.result.websiteStatus = 'not_found'
      }
      entry.result.instagramChecked = deepVerify
    }
  }

  onProgress({
    step: 'preparing',
    message: 'Calculando score por serviço e verificando histórico de envios...',
    progress: 96,
  })

  const results = scoreAndAnnotate(entries, true)

  results.sort((a, b) => {
    const diffScore = (b.opportunityScore || 0) - (a.opportunityScore || 0)
    if (diffScore !== 0) return diffScore
    if (b.reviewCount !== a.reviewCount) return b.reviewCount - a.reviewCount
    return (b.photoUrl ? 1 : 0) - (a.photoUrl ? 1 : 0)
  })

  const searchJob = {
    id: crypto.randomUUID(),
    service,
    niche,
    city,
    refine,
    results,
    createdAt: new Date().toISOString(),
  }
  saveSearch(searchJob)

  const photosMissing = results.length > 0 && results.every(r => !r.photoUrl)

  return {
    results,
    estimatedCount: null,
    searchId: searchJob.id,
    source: sourcesUsed.join('+') || 'combo',
    sourcesUsed,
    photosMissing,
    totalAnalyzed,
    filteredOutWithSite,
    closedFiltered,
    pagesFetched: pagesRequested,
    onlyWithoutSite,
    durationMs: Date.now() - startedAt,
  }
}
