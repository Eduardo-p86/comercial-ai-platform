import { inspectSerperErrorResponse, isSerperAvailable } from './serper-guard'

const BLOCKED_IG_SEGMENTS = new Set([
  'p', 'reel', 'reels', 'explore', 'stories', 'tv', 'accounts', 'about', 'legal',
  'directory', 'tags', 'popular', 'direct', 'developer', 'blog', 'privacy',
  'safety', 'help', 'press', 'api', 'oauth', 'challenge', 'login', 'signup',
  'emails', 'locations', 'nametag', 'lite', 'download', 'web', 'share',
])

const IG_STOPWORDS = new Set([
  'de', 'da', 'do', 'dos', 'das', 'e', 'em', 'no', 'na', 'nos', 'nas', 'para',
  'com', 'por', 'a', 'o', 'os', 'as', 'ltda', 'me', 'epp', 'eireli', 'sp', 'rj', 'mg', 'br',
])

const IG_GENERIC_NICHE_WORDS = new Set([
  'barbearia', 'barber', 'shop', 'barbershop', 'salao', 'beleza', 'clinica',
  'estetica', 'odontologia', 'odonto', 'dentista', 'otica', 'restaurante',
  'pizzaria', 'hamburgueria', 'lanchonete', 'cafeteria', 'petshop', 'veterinaria',
  'academia', 'padaria', 'farmacia', 'oficina', 'mecanica', 'imobiliaria',
  'advocacia', 'contabilidade', 'estudio', 'studio', 'espaco', 'club', 'clube',
  'center', 'centro', 'jardins', 'moema', 'itaim', 'bibi', 'pinheiros', 'consolacao',
  'vila', 'tatuape', 'perdizes', 'sao', 'paulo', 'campinas', 'rio', 'brasil',
  'assinatura', 'atendimento', 'domiciliar', 'melhor', 'classica', 'automotiva',
  'vidracaria', 'marcenaria', 'marmoraria', 'lavanderia', 'grafica', 'pilates',
])

function stripBusinessSuffix(name: string): string {
  const withoutParens = name.replace(/\([^)]*\)/g, ' ').replace(/\s+/g, ' ').trim()
  const parts = withoutParens.split(/\s+[-–—|•:]\s+/).map(p => p.trim()).filter(Boolean)
  if (parts.length === 0) return withoutParens
  if (parts.length > 1) {
    const firstNorm = parts[0].normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase()
    if (IG_GENERIC_NICHE_WORDS.has(firstNorm)) {
      return parts[1]
    }
  }
  return parts[0]
}

function normalizedTokens(text: string): string[] {
  return text
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .split(/[^a-z0-9]+/)
    .filter(t => t.length >= 2 && !IG_STOPWORDS.has(t))
}

function matchesInstagramCandidate(coreName: string, handle: string, title: string): boolean {
  const allTokens = normalizedTokens(coreName)
  const brandTokens = allTokens.filter(t => !IG_GENERIC_NICHE_WORDS.has(t) && t.length >= 3)
  const effectiveTokens = brandTokens.length > 0 ? brandTokens : allTokens.filter(t => t.length >= 3)
  if (effectiveTokens.length === 0) return false

  const header = `${handle} ${title}`
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
  const handleNormalized = handle.toLowerCase().replace(/[^a-z0-9]/g, '')

  const headerMatched = effectiveTokens.filter(t => header.includes(t) || handleNormalized.includes(t))
  if (effectiveTokens.length === 1) return headerMatched.length === 1
  if (headerMatched.length >= Math.min(2, effectiveTokens.length)) return true
  return effectiveTokens.some(t => t.length >= 5 && handleNormalized.includes(t))
}

export function extractInstagramUrl(rawUrl?: string): string | undefined {
  if (!rawUrl) return undefined
  const match = rawUrl.match(/instagram\.com\/([A-Za-z0-9._]+)/i)
  if (!match) return undefined
  const handle = match[1].toLowerCase().replace(/\.+$/, '')
  if (!handle || handle.length < 2 || BLOCKED_IG_SEGMENTS.has(handle)) return undefined
  return `https://instagram.com/${handle}`
}

export function isSocialOnlyUrl(url: string): boolean {
  return /^https?:\/\/(www\.)?(instagram\.com|facebook\.com|fb\.com|tiktok\.com|wa\.me|api\.whatsapp\.com|whatsapp\.com|whats\.link|w\.app|contate\.me|linktr\.ee|linklist\.bio|heylink\.me|lnk\.bio|taggycontact\.me|bio\.site|contactin\.bio)\b/i.test(url)
}

export function parseFollowerCount(text: string): number | undefined {
  const m = text.match(/(?:mais de\s+)?([\d.,]+)\s*(mil|k|m|mi)?\s*(?:seguidores|followers)/i)
  if (!m) return undefined
  const rawNum = m[1].replace(/\s+/g, '')
  const suffix = (m[2] || '').toLowerCase()
  let value: number
  if (suffix === 'mil' || suffix === 'k') {
    value = parseFloat(rawNum.replace(',', '.')) * 1000
  } else if (suffix === 'm' || suffix === 'mi') {
    value = parseFloat(rawNum.replace(',', '.')) * 1000000
  } else {
    value = parseInt(rawNum.replace(/[.,]/g, ''), 10)
  }
  return Number.isFinite(value) && value > 0 ? Math.round(value) : undefined
}

export async function extractInstagramFromWebsite(websiteUrl?: string): Promise<string | undefined> {
  if (!websiteUrl) return undefined
  const direct = extractInstagramUrl(websiteUrl)
  if (direct) return direct
  try {
    const res = await fetch(websiteUrl, {
      headers: { 'User-Agent': 'Mozilla/5.0 (compatible; SeekerAiLocal/1.0)' },
      signal: AbortSignal.timeout(2500),
      redirect: 'follow',
    })
    if (!res.ok) return undefined
    const ct = res.headers.get('content-type') || ''
    if (!ct.includes('text/html')) return undefined
    const html = (await res.text()).slice(0, 120000)
    const links = html.match(/https?:\/\/(?:www\.)?instagram\.com\/[A-Za-z0-9._]+/gi) || []
    for (const link of links) {
      const parsed = extractInstagramUrl(link)
      if (parsed) return parsed
    }
  } catch {
    // Ignore unreachable or slow websites
  }
  return undefined
}

const IG_CACHE = new Map<string, { exp: number; value: { instagramUrl?: string; instagramFollowers?: number } }>()
const IG_INFLIGHT = new Map<string, Promise<{ instagramUrl?: string; instagramFollowers?: number }>>()
const IG_CACHE_TTL_MS = 15 * 60 * 1000

async function runSerperIgQuery(
  query: string,
  matchName: string,
  serperKey?: string
): Promise<{ instagramUrl?: string; instagramFollowers?: number }> {
  let organic: Array<{ link?: string; displayedLink?: string; title?: string; snippet?: string }> = []

  if (isSerperAvailable(serperKey)) {
    const res = await fetch('https://google.serper.dev/search', {
      method: 'POST',
      headers: { 'X-API-KEY': serperKey!, 'Content-Type': 'application/json' },
      body: JSON.stringify({ q: query, gl: 'br', hl: 'pt-br', num: 5 }),
      signal: AbortSignal.timeout(3500),
    })
    if (res.ok) {
      const data = await res.json()
      organic = Array.isArray(data.organic) ? data.organic : []
    } else {
      const errTxt = await res.text().catch(() => '')
      inspectSerperErrorResponse(res.status, errTxt)
    }
  } else if (process.env.GOOGLE_CSE_API_KEY && process.env.GOOGLE_CSE_CX) {
    const u = `https://www.googleapis.com/customsearch/v1?key=${encodeURIComponent(process.env.GOOGLE_CSE_API_KEY)}&cx=${encodeURIComponent(process.env.GOOGLE_CSE_CX)}&q=${encodeURIComponent(query)}&num=5&gl=br&hl=pt`
    const res = await fetch(u, { signal: AbortSignal.timeout(4000) })
    if (res.ok) {
      const data = await res.json()
      organic = Array.isArray(data.items)
        ? data.items.map((x: { link?: string; displayLink?: string; title?: string; snippet?: string }) => ({
            link: x.link,
            displayedLink: x.displayLink,
            title: x.title,
            snippet: x.snippet,
          }))
        : []
    }
  }

  if (organic.length === 0) return {}

  const sorted = [...organic].sort((a, b) => {
    const aDirect = /^https?:\/\/(www\.)?instagram\.com\/[A-Za-z0-9._]+\/?$/i.test(a.link || '') ? 0 : 1
    const bDirect = /^https?:\/\/(www\.)?instagram\.com\/[A-Za-z0-9._]+\/?$/i.test(b.link || '') ? 0 : 1
    return aDirect - bDirect
  })

  for (const item of sorted) {
    const rawLink = String(item.link || '')
    if (/instagram\.com\/(p|reel|tv|stories|explore|popular)\//i.test(rawLink)) continue
    const igUrl = extractInstagramUrl(rawLink) || extractInstagramUrl(item.displayedLink)
    if (!igUrl) continue
    const handle = igUrl.split('/').pop() || ''
    if (!matchesInstagramCandidate(matchName, handle, item.title || '')) continue
    const metaText = `${item.title || ''} ${item.displayedLink || ''} ${item.snippet || ''}`
    const followers = parseFollowerCount(metaText)
    return { instagramUrl: igUrl, instagramFollowers: followers }
  }
  return {}
}

export async function lookupInstagramViaSerper(
  businessName: string,
  city: string,
  serperKey?: string
): Promise<{ instagramUrl?: string; instagramFollowers?: number }> {
  const cityShort = city.split(',')[0].trim()
  const coreName = stripBusinessSuffix(businessName).replace(/["']/g, ' ').trim() || businessName.replace(/["']/g, ' ').trim()
  const cacheKey = `${coreName.toLowerCase()}|${cityShort.toLowerCase()}`
  const cached = IG_CACHE.get(cacheKey)
  if (cached && cached.exp > Date.now()) {
    return cached.value
  }

  const inflight = IG_INFLIGHT.get(cacheKey)
  if (inflight) return inflight

  const task = (async () => {
    let result: { instagramUrl?: string; instagramFollowers?: number } = {}
    try {
      const words = coreName.split(/\s+/).filter(Boolean)
      const searchTerm = words.length >= 5 ? words.slice(0, 3).join(' ') : coreName
      result = await runSerperIgQuery(`site:instagram.com "${searchTerm}" ${cityShort}`.trim(), searchTerm, serperKey)

      if (!result.instagramUrl && words.length === 4) {
        const brandStem = words.slice(0, 3).join(' ')
        result = await runSerperIgQuery(`site:instagram.com "${brandStem}" ${cityShort}`.trim(), brandStem, serperKey)
      }
    } catch {
      // Ignore transient errors
    }

    if (IG_CACHE.size > 2000) IG_CACHE.clear()
    IG_CACHE.set(cacheKey, { exp: Date.now() + IG_CACHE_TTL_MS, value: result })
    return result
  })()

  IG_INFLIGHT.set(cacheKey, task)
  try {
    return await task
  } finally {
    IG_INFLIGHT.delete(cacheKey)
  }
}
