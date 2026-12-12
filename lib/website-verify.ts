import https from 'https'
import { extractInstagramUrl } from './instagram-lookup'
import { inspectSerperErrorResponse, isSerperAvailable } from './serper-guard'
import type { WebsiteAudit } from './types'

const NON_OWNED_DOMAINS = [
  'instagram.com', 'facebook.com', 'fb.com', 'fb.me', 'twitter.com', 'x.com',
  'tiktok.com', 'youtube.com', 'youtu.be', 'linkedin.com', 'pinterest.com', 'threads.net',
  'wa.me', 'api.whatsapp.com', 'whatsapp.com', 'whats.link', 'w.app', 'contate.me',
  'linktr.ee', 'linktree.com', 'linklist.bio', 'heylink.me', 'lnk.bio', 'msha.ke',
  'flow.page', 'linkr.bio', 'contactin.bio', 'bio.site', 'taggycontact.me',
  'taplink.cc', 'campsite.bio', 'beacons.ai', 'bento.me', 'solo.to', 'hoo.be', 'instabio.cc',
  'bio.link', 'milkshake.app', 'carrd.co', 'bit.ly', 'bitly.com', 'tinyurl.com',
  'cutt.ly', 'rebrand.ly', 'bityli.com', 'encurtador.com.br', 'is.gd', 'rb.gy',
  't.ly', 'shorturl.at', 'u.to', 'v.gd', 't.me', 'trinks.com', 'trinks.com.br', 'appbarber.com.br',
  'abrir.link', 'wa.link', 'me-qr.com', 'qrco.de', 'avec.app', 'fresha.com', 'booksy.com', 'agenda.ai',
  'getinapp.com.br', 'go.hotmart.com', 'hub.la', 'goomer.app', 'anota.ai', 'menudino.com',
  'cardapioweb.com', 'ola.click', 'pedir.delivery',
  'g.page', 'g.co', 'goo.gl', 'share.google', 'business.site', 'meu.negocio.site',
  'maps.google.com', 'google.com', 'ifood.com.br', 'rappi.com.br', 'doctoralia.com.br',
  'getninjas.com.br', 'habitissimo.com.br', 'olx.com.br', 'mercadolivre.com.br',
  'telelistas.net', 'cylex.com.br', 'guiamais.com.br', 'paginasamarelas.com.br',
  'kekanto.com.br', 'apontador.com.br', 'foursquare.com', 'tripadvisor.com',
  'tripadvisor.com.br', 'yelp.com', 'yelp.com.br', 'reclameaqui.com.br',
  'cnpj.biz', 'casadosdados.com.br', 'econodata.com.br', 'consultasocio.com',
  'informecadastral.com.br', 'serasaexperian.com.br', 'solutudo.com.br',
  'listamais.com.br', 'trendbarber.com', 'boaconsulta.com', 'wikipedia.org',
]

const STOPWORDS = new Set([
  'de', 'da', 'do', 'dos', 'das', 'e', 'em', 'no', 'na', 'nos', 'nas', 'para',
  'com', 'por', 'a', 'o', 'os', 'as', 'ltda', 'me', 'epp', 'eireli', 'sa',
  'sao', 'paulo', 'rio', 'janeiro', 'belo', 'horizonte', 'brasil',
])

const LINK_IN_BIO_DOMAINS = [
  'linktr.ee', 'linktree.com', 'linklist.bio', 'heylink.me', 'lnk.bio', 'msha.ke',
  'flow.page', 'linkr.bio', 'contactin.bio', 'bio.site', 'taggycontact.me',
  'taplink.cc', 'campsite.bio', 'beacons.ai', 'abrir.link', 'bento.me', 'solo.to',
  'hoo.be', 'instabio.cc', 'bio.link', 'milkshake.app', 'carrd.co',
]

export function isDirectoryOrSocialUrl(rawUrl: string): boolean {
  try {
    const parsed = new URL(rawUrl.startsWith('http') ? rawUrl : `https://${rawUrl}`)
    const host = parsed.hostname.toLowerCase().replace(/^www\./, '')
    return NON_OWNED_DOMAINS.some(d => host === d || host.endsWith(`.${d}`))
  } catch {
    return true
  }
}

export function isLinkInBioUrl(rawUrl?: string): boolean {
  if (!rawUrl) return false
  try {
    const parsed = new URL(rawUrl.startsWith('http') ? rawUrl : `https://${rawUrl}`)
    const host = parsed.hostname.toLowerCase().replace(/^www\./, '')
    return LINK_IN_BIO_DOMAINS.some(d => host === d || host.endsWith(`.${d}`))
  } catch {
    return false
  }
}

export function normalizeBrPhoneDigits(rawDigits: string): string {
  let digits = rawDigits.replace(/\D/g, '')
  if (!digits) return ''
  if (digits.startsWith('0') && digits.length >= 11) digits = digits.slice(1)
  if (digits.startsWith('55') && digits.length >= 12) return digits
  if (digits.length === 10 || digits.length === 11) return `55${digits}`
  return digits
}

export function extractWhatsAppFromUrl(rawUrl?: string): string | undefined {
  if (!rawUrl) return undefined
  const waMe = rawUrl.match(/(?:wa\.me|w\.app|wa\.link)\/(\+?55?\d{10,13}|\d{10,14})/i)
  if (waMe) {
    const norm = normalizeBrPhoneDigits(waMe[1])
    if (norm.length >= 12) return norm
  }
  const waSend = rawUrl.match(/api\.whatsapp\.com\/send\/?\?[^#]*phone=(\+?[\d\s-]{10,18})/i)
    || rawUrl.match(/whatsapp\.com\/[^#]*phone=(\+?[\d\s-]{10,18})/i)
  if (waSend) {
    const norm = normalizeBrPhoneDigits(waSend[1])
    if (norm.length >= 12) return norm
  }
  return undefined
}

const RESERVED_FB_SEGMENTS = new Set(['sharer', 'share', 'tr', 'plugins', 'policies', 'login', 'watch', 'groups', 'events', 'marketplace', 'photo', 'story.php', 'permalink.php', 'profile.php'])

export function extractFacebookUrl(rawUrl?: string): string | undefined {
  if (!rawUrl) return undefined
  const m = rawUrl.match(/(?:facebook\.com|fb\.com)\/(?:pg\/)?([A-Za-z0-9._-]+)/i)
  if (!m) return undefined
  const slug = m[1].replace(/\.+$/, '')
  if (!slug || slug.length < 2 || RESERVED_FB_SEGMENTS.has(slug.toLowerCase())) return undefined
  return `https://facebook.com/${slug}`
}

export function extractTikTokUrl(rawUrl?: string): string | undefined {
  if (!rawUrl) return undefined
  const m = rawUrl.match(/tiktok\.com\/(@[A-Za-z0-9._]+)/i)
  if (!m) return undefined
  return `https://tiktok.com/${m[1].toLowerCase()}`
}

export function extractYouTubeUrl(rawUrl?: string): string | undefined {
  if (!rawUrl) return undefined
  const m = rawUrl.match(/youtube\.com\/(@[A-Za-z0-9._-]+|channel\/[A-Za-z0-9_-]+|c\/[A-Za-z0-9._-]+)/i)
  if (!m) return undefined
  return `https://youtube.com/${m[1]}`
}

export function extractLinkedInUrl(rawUrl?: string): string | undefined {
  if (!rawUrl) return undefined
  const m = rawUrl.match(/linkedin\.com\/((?:company|in)\/[A-Za-z0-9._-]+)/i)
  if (!m) return undefined
  return `https://linkedin.com/${m[1]}`
}

function findInstagramInHtml(html: string): string | undefined {
  const links = html.match(/https?:\/\/(?:www\.)?instagram\.com\/[A-Za-z0-9._]+/gi) || []
  for (const link of links) {
    const parsed = extractInstagramUrl(link)
    if (parsed) return parsed
  }
  return undefined
}

export function findWhatsAppInHtml(html: string): string | undefined {
  const urls = html.match(/https?:\/\/(?:wa\.me\/|w\.app\/|wa\.link\/|api\.whatsapp\.com\/send\?[^\s"'<>]+|whatsapp\.com\/[^\s"'<>]+)/gi) || []
  for (const u of urls) {
    const found = extractWhatsAppFromUrl(u)
    if (found) return found
  }
  // Fallback: detect BR mobile phone near WhatsApp keywords
  const nearWa = html.match(/(?:whatsapp|whats|zap|wpp)[^0-9]{0,25}(?:\+55\s?)?(?:\(?0?[1-9]{2}\)?\s?9\d{4}[-\s]?\d{4})/i)
  if (nearWa) {
    const norm = normalizeBrPhoneDigits(nearWa[0])
    if (norm.length === 13) return norm
  }
  return undefined
}

const IGNORED_EMAIL_PATTERNS = /noreply|no-reply|wixpress|sentry|example\.com|test@|u003e|\.(png|jpg|jpeg|webp|svg|gif|css|js)$/i

export function findEmailsInHtml(html: string): string[] {
  const out: string[] = []
  const push = (raw: string) => {
    const email = raw.toLowerCase().trim()
    if (!email || IGNORED_EMAIL_PATTERNS.test(email)) return
    if (!out.includes(email)) out.push(email)
  }

  const mailto = html.match(/mailto:([A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,})/gi) || []
  for (const m of mailto) push(m.replace(/^mailto:/i, ''))

  const plain = html.match(/[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.(?:com\.br|com|net|org|med\.br|adv\.br|arq\.br|odo\.br|br)\b/gi) || []
  for (const e of plain) push(e)
  return out.slice(0, 5)
}

export function findEmailInHtml(html: string): string | undefined {
  return findEmailsInHtml(html)[0]
}

export function findPhonesInHtml(html: string): string[] {
  const out: string[] = []
  const seenTail = new Set<string>()
  const push = (raw: string) => {
    const norm = normalizeBrPhoneDigits(raw)
    if (norm.length < 12 || norm.length > 13) return
    const tail = `${norm.slice(2, 4)}-${norm.slice(-8)}`
    if (seenTail.has(tail)) return
    seenTail.add(tail)
    out.push(norm)
  }

  const tels = html.match(/tel:([+\d\s().-]{10,20})/gi) || []
  for (const t of tels) push(t)

  const formatted = html.match(/(?:\+55\s*)?\(0?[1-9]{2}\)\s*(?:9\d{4}|\d{4})[-\s]?\d{4}/g) || []
  for (const p of formatted) push(p)
  return out.slice(0, 5)
}

export function auditWebsiteHtml(html: string, finalUrl: string): WebsiteAudit {
  const httpsOk = finalUrl.toLowerCase().startsWith('https://')
  const hasViewport = /<meta[^>]+name=["']viewport["']/i.test(html)
  const hasTitle = /<title[^>]*>[^<]{3,}<\/title>/i.test(html)
  const hasDesc = /<meta[^>]+name=["']description["'][^>]+content=["'][^"']{15,}/i.test(html)
  const hasSeoTags = hasTitle && hasDesc
  const hasPixel = /fbq\s*\(|connect\.facebook\.net\/[^"']*fbevents|tiktok\.com\/i18n\/pixel|ttq\.load/i.test(html)
  const hasAnalytics = /gtag\s*\(|googletagmanager\.com\/(?:gtag|gtm)|google-analytics\.com|\bG-[A-Z0-9]{6,}\b|\bGTM-[A-Z0-9]{5,}\b/i.test(html)
  const hasChatWidget = /wa\.me\/|api\.whatsapp\.com|whatsapp|typebot|jivochat|tawk\.to|crisp\.chat|zendesk|intercom|manychat|rdstation|huggy|blip\.ai|zenvia/i.test(html)

  const lowerUrl = finalUrl.toLowerCase()
  let cms: string | undefined
  if (lowerUrl.includes('sites.google.com')) cms = 'Google Sites'
  else if (lowerUrl.includes('wixsite.com') || /wix\.com|wixstatic\.com/i.test(html)) cms = 'Wix'
  else if (lowerUrl.includes('canva.site') || /_assets\/[a-z0-9]+\.js.*canva/i.test(html)) cms = 'Canva'
  else if (lowerUrl.includes('carrd.co')) cms = 'Carrd'
  else if (/cdn\.shopify\.com|myshopify\.com/i.test(html)) cms = 'Shopify'
  else if (/nuvemshop|tiendanube/i.test(html)) cms = 'Nuvemshop'
  else if (/lojaintegrada/i.test(html)) cms = 'Loja Integrada'
  else if (/tray\.com\.br|traycdn/i.test(html)) cms = 'Tray'
  else if (/webflow\.com|website-files\.com/i.test(html)) cms = 'Webflow'
  else if (/wp-content|wp-includes/i.test(html)) cms = /elementor/i.test(html) ? 'WordPress + Elementor' : 'WordPress'

  const gaps: string[] = []
  let score = 100
  if (!httpsOk) {
    gaps.push('Sem SSL (HTTP)')
    score -= 22
  }
  if (!hasViewport) {
    gaps.push('Não responsivo')
    score -= 20
  }
  if (cms && ['Wix', 'Canva', 'Google Sites', 'Carrd'].includes(cms)) {
    gaps.push(`Criador básico (${cms})`)
    score -= 15
  }
  if (!hasPixel && !hasAnalytics) {
    gaps.push('Sem Pixel / GA4')
    score -= 15
  }
  if (!hasChatWidget) {
    gaps.push('Sem chat / WhatsApp')
    score -= 15
  }
  if (!hasSeoTags) {
    gaps.push('SEO básico ausente')
    score -= 13
  }

  return {
    httpsOk,
    hasViewport,
    hasPixel,
    hasAnalytics,
    hasChatWidget,
    hasSeoTags,
    cms,
    qualityScore: Math.max(0, Math.min(100, score)),
    gaps,
  }
}

export interface WebsiteVerifyResult {
  status: 'online' | 'offline' | 'directory'
  finalUrl: string
  foundInstagram?: string
  foundFacebook?: string
  foundTikTok?: string
  foundYouTube?: string
  foundLinkedIn?: string
  foundWhatsApp?: string
  foundPhones?: string[]
  foundEmail?: string
  foundEmails?: string[]
  audit?: WebsiteAudit
}

function enrichFromHtmlPayload(html: string, finalUrl: string): Omit<WebsiteVerifyResult, 'status' | 'finalUrl'> {
  const emails = findEmailsInHtml(html)
  const phones = findPhonesInHtml(html)
  const directWa = findWhatsAppInHtml(html)
  const mobileFromHtml = directWa || phones.find(p => p.length === 13 && p[4] === '9')
  return {
    foundInstagram: findInstagramInHtml(html),
    foundFacebook: (html.match(/https?:\/\/(?:www\.|m\.)?(?:facebook\.com|fb\.com)\/[A-Za-z0-9._/-]+/gi) || []).map(extractFacebookUrl).find(Boolean),
    foundTikTok: (html.match(/https?:\/\/(?:www\.)?tiktok\.com\/@[A-Za-z0-9._]+/gi) || []).map(extractTikTokUrl).find(Boolean),
    foundYouTube: (html.match(/https?:\/\/(?:www\.)?youtube\.com\/[^\s"'<>]+/gi) || []).map(extractYouTubeUrl).find(Boolean),
    foundLinkedIn: (html.match(/https?:\/\/(?:[a-z]+\.)?linkedin\.com\/[^\s"'<>]+/gi) || []).map(extractLinkedInUrl).find(Boolean),
    foundWhatsApp: mobileFromHtml,
    foundPhones: phones,
    foundEmail: emails[0],
    foundEmails: emails,
    audit: auditWebsiteHtml(html, finalUrl),
  }
}

const VERIFY_CACHE = new Map<string, { exp: number; value: WebsiteVerifyResult }>()
const VERIFY_INFLIGHT = new Map<string, Promise<WebsiteVerifyResult>>()
const SERPER_WEB_CACHE = new Map<string, { exp: number; candidates: string[] }>()
const SERPER_WEB_INFLIGHT = new Map<string, Promise<string[]>>()
const BIO_CACHE = new Map<string, {
  exp: number
  value: {
    foundInstagram?: string
    foundFacebook?: string
    foundTikTok?: string
    foundWhatsApp?: string
    foundPhones?: string[]
    foundEmail?: string
    externalWebsite?: string
  }
}>()
const CACHE_TTL_MS = 15 * 60 * 1000

async function readHeadChunk(res: Response, maxBytes = 48000): Promise<string> {
  if (!res.body) return ''
  const reader = res.body.getReader()
  const decoder = new TextDecoder()
  let out = ''
  try {
    while (out.length < maxBytes) {
      const { done, value } = await reader.read()
      if (done) break
      out += decoder.decode(value, { stream: true })
      if (out.length >= maxBytes) break
    }
  } catch {
    // Ignore truncated streams after reading enough bytes
  } finally {
    try { await reader.cancel() } catch { /* ignore */ }
  }
  return out.slice(0, maxBytes)
}

async function probeMissingIntermediateTls(
  url: string,
  redirectsLeft = 3
): Promise<WebsiteVerifyResult> {
  return new Promise(resolve => {
    let settled = false
    const done = (res: WebsiteVerifyResult) => {
      if (settled) return
      settled = true
      clearTimeout(hardTimer)
      resolve(res)
    }
    const hardTimer = setTimeout(() => {
      try { req.destroy() } catch { /* ignore */ }
      done({ status: 'offline', finalUrl: url })
    }, 3200)

    const req = https.get(
      url,
      {
        rejectUnauthorized: false,
        timeout: 2800,
        headers: {
          'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/125.0.0.0 Safari/537.36',
          Accept: 'text/html,application/xhtml+xml;q=0.9,*/*;q=0.8',
        },
      },
      res => {
        const sock = res.socket as { getPeerCertificate?: () => { valid_to?: string } }
        const cert = sock.getPeerCertificate?.()
        if (cert?.valid_to && Date.parse(cert.valid_to) < Date.now()) {
          res.resume()
          done({ status: 'offline', finalUrl: url })
          return
        }

        const statusCode = res.statusCode || 0
        const location = res.headers.location
        if (statusCode >= 300 && statusCode < 400 && location && redirectsLeft > 0) {
          res.resume()
          try {
            const nextUrl = new URL(location, url).toString()
            clearTimeout(hardTimer)
            settled = true
            probeMissingIntermediateTls(nextUrl, redirectsLeft - 1).then(resolve)
          } catch {
            done({ status: 'offline', finalUrl: url })
          }
          return
        }

        if (statusCode >= 400 && statusCode !== 403 && statusCode !== 429) {
          res.resume()
          done({ status: 'offline', finalUrl: url })
          return
        }

        let body = ''
        res.on('data', chunk => {
          body += chunk.toString('utf8')
          if (body.length >= 48000) {
            res.destroy()
          }
        })
        const finalize = () => {
          const parked = /dom[ií]nio (expirado|dispon[ií]vel|a venda|à venda)|domain (for sale|expired)|this site can.?t be reached/i.test(body)
          if (parked && body.length < 15000) {
            done({ status: 'offline', finalUrl: url })
            return
          }
          done({
            status: statusCode > 0 ? 'online' : 'offline',
            finalUrl: url,
            ...enrichFromHtmlPayload(body, url),
          })
        }
        res.on('end', finalize)
        res.on('close', finalize)
      }
    )
    req.on('timeout', () => {
      req.destroy()
      done({ status: 'offline', finalUrl: url })
    })
    req.on('error', () => {
      done({ status: 'offline', finalUrl: url })
    })
  })
}

function isMissingIntermediateCert(err: unknown): boolean {
  const code = (err as { cause?: { code?: string }; code?: string })?.cause?.code || (err as { code?: string })?.code
  return code === 'UNABLE_TO_VERIFY_LEAF_SIGNATURE' || code === 'UNABLE_TO_GET_ISSUER_CERT_LOCALLY'
}

export async function extractFromLinkInBio(rawUrl: string): Promise<{
  foundInstagram?: string
  foundFacebook?: string
  foundTikTok?: string
  foundWhatsApp?: string
  foundPhones?: string[]
  foundEmail?: string
  externalWebsite?: string
}> {
  const normalized = rawUrl.startsWith('http') ? rawUrl : `https://${rawUrl}`
  const directWa = extractWhatsAppFromUrl(normalized)
  if (!isLinkInBioUrl(normalized)) {
    return {
      foundWhatsApp: directWa,
      foundFacebook: extractFacebookUrl(normalized),
      foundTikTok: extractTikTokUrl(normalized),
    }
  }

  const cached = BIO_CACHE.get(normalized)
  if (cached && cached.exp > Date.now()) return cached.value

  const out: {
    foundInstagram?: string
    foundFacebook?: string
    foundTikTok?: string
    foundWhatsApp?: string
    foundPhones?: string[]
    foundEmail?: string
    externalWebsite?: string
  } = {
    foundWhatsApp: directWa,
  }
  try {
    const res = await fetch(normalized, {
      method: 'GET',
      headers: {
        'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/125.0.0.0 Safari/537.36',
        Accept: 'text/html,application/xhtml+xml;q=0.9,*/*;q=0.8',
      },
      redirect: 'follow',
      signal: AbortSignal.timeout(3000),
    })
    if (res.ok && (res.headers.get('content-type') || '').includes('text/html')) {
      const html = await readHeadChunk(res, 48000)
      const enriched = enrichFromHtmlPayload(html, res.url || normalized)
      out.foundInstagram = enriched.foundInstagram
      out.foundFacebook = enriched.foundFacebook
      out.foundTikTok = enriched.foundTikTok
      out.foundWhatsApp = enriched.foundWhatsApp || out.foundWhatsApp
      out.foundPhones = enriched.foundPhones
      out.foundEmail = enriched.foundEmail
      const hrefs = html.match(/https?:\/\/[A-Za-z0-9.-]+\.[A-Za-z]{2,}(?:\/[^\s"'<>]*)?/g) || []
      for (const href of hrefs) {
        if (!isDirectoryOrSocialUrl(href) && !/fonts\.googleapis|gstatic|cloudflare|cdn\.jsdelivr|schema\.org|w3\.org|linktr\.ee|linktree|w\.app|tailwindcss|sentry\.io/i.test(href)) {
          out.externalWebsite = href
          break
        }
      }
    } else {
      try { await res.body?.cancel() } catch { /* ignore */ }
    }
  } catch {
    // Best-effort probe for Linktree/Bio pages
  }

  if (BIO_CACHE.size > 800) BIO_CACHE.clear()
  BIO_CACHE.set(normalized, { exp: Date.now() + CACHE_TTL_MS, value: out })
  return out
}

export async function verifyWebsiteLive(
  rawUrl: string,
  timeoutMs = 3400,
  scrapeHtml = true
): Promise<WebsiteVerifyResult> {
  const normalized = rawUrl.startsWith('http') ? rawUrl : `https://${rawUrl}`
  if (isDirectoryOrSocialUrl(normalized)) {
    return {
      status: 'directory',
      finalUrl: normalized,
      foundInstagram: extractInstagramUrl(normalized),
      foundFacebook: extractFacebookUrl(normalized),
      foundTikTok: extractTikTokUrl(normalized),
      foundWhatsApp: extractWhatsAppFromUrl(normalized),
    }
  }

  const cacheKey = `${normalized}|${scrapeHtml ? 'html' : 'head'}`
  const cached = VERIFY_CACHE.get(cacheKey)
  if (cached && cached.exp > Date.now()) {
    return cached.value
  }

  const existingInflight = VERIFY_INFLIGHT.get(cacheKey)
  if (existingInflight) return existingInflight

  const cacheResult = (value: WebsiteVerifyResult) => {
    if (VERIFY_CACHE.size > 1500) VERIFY_CACHE.clear()
    VERIFY_CACHE.set(cacheKey, { exp: Date.now() + CACHE_TTL_MS, value })
    return value
  }

  const browserHeaders = {
    'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/125.0.0.0 Safari/537.36',
    Accept: 'text/html,application/xhtml+xml;q=0.9,*/*;q=0.8',
  }

  const run = async (): Promise<WebsiteVerifyResult> => {
    let headOkUrl: string | null = null

    // Fast path: when scraping HTML is NOT needed (existence-only filtering), try single lightweight HEAD first
    if (!scrapeHtml) {
      try {
        const headRes = await fetch(normalized, {
          method: 'HEAD',
          headers: browserHeaders,
          redirect: 'follow',
          signal: AbortSignal.timeout(timeoutMs),
        })
        const headFinal = headRes.url || normalized
        if (isDirectoryOrSocialUrl(headFinal)) {
          return cacheResult({ status: 'directory', finalUrl: headFinal, foundWhatsApp: extractWhatsAppFromUrl(headFinal) })
        }
        if (headRes.status < 400 || headRes.status === 403 || headRes.status === 429) {
          return cacheResult({ status: 'online', finalUrl: headFinal })
        }
        if (headRes.status !== 405 && headRes.status !== 501 && headRes.status !== 400) {
          return cacheResult({ status: 'offline', finalUrl: headFinal })
        }
        headOkUrl = headFinal
      } catch (err) {
        if (isMissingIntermediateCert(err)) {
          return cacheResult(await probeMissingIntermediateTls(normalized.replace(/^http:\/\//i, 'https://')))
        }
      }
    }

    // Single GET round-trip when scraping HTML/audit, or HEAD fallback on 405/501/reset
    try {
      const res = await fetch(headOkUrl || normalized, {
        method: 'GET',
        headers: browserHeaders,
        redirect: 'follow',
        signal: AbortSignal.timeout(timeoutMs),
      })

      const finalUrl = res.url || headOkUrl || normalized
      if (isDirectoryOrSocialUrl(finalUrl)) {
        try { await res.body?.cancel() } catch { /* ignore */ }
        return cacheResult({ status: 'directory', finalUrl, foundWhatsApp: extractWhatsAppFromUrl(finalUrl) })
      }

      if (res.status >= 400 && res.status !== 403 && res.status !== 429) {
        try { await res.body?.cancel() } catch { /* ignore */ }
        return cacheResult({ status: headOkUrl ? 'online' : 'offline', finalUrl })
      }

      const ct = res.headers.get('content-type') || ''
      if (scrapeHtml && ct.includes('text/html') && res.ok) {
        const html = await readHeadChunk(res, 48000)
        const parked = /dom[ií]nio (expirado|dispon[ií]vel|a venda|à venda)|domain (for sale|expired)|this site can.?t be reached/i.test(html)
        if (!headOkUrl && parked && html.length < 15000) {
          return cacheResult({ status: 'offline', finalUrl })
        }
        return cacheResult({
          status: 'online',
          finalUrl,
          ...enrichFromHtmlPayload(html, finalUrl),
        })
      }

      try { await res.body?.cancel() } catch { /* ignore */ }
      return cacheResult({ status: 'online', finalUrl })
    } catch (err) {
      if (headOkUrl) {
        return cacheResult({ status: 'online', finalUrl: headOkUrl })
      }
      if (isMissingIntermediateCert(err)) {
        return cacheResult(await probeMissingIntermediateTls(normalized.replace(/^http:\/\//i, 'https://')))
      }
      return cacheResult({ status: 'offline', finalUrl: normalized })
    }
  }

  const p = run()
  VERIFY_INFLIGHT.set(cacheKey, p)
  try {
    return await p
  } finally {
    VERIFY_INFLIGHT.delete(cacheKey)
  }
}

const GENERIC_PREFIX_SEGMENTS = new Set([
  'barbearia', 'barber', 'barbershop', 'salao', 'clinica', 'consultorio',
  'otica', 'restaurante', 'pizzaria', 'hamburgueria', 'lanchonete', 'cafeteria',
  'petshop', 'academia', 'padaria', 'farmacia', 'oficina', 'loja', 'studio', 'espaco',
])

export function stripBusinessSuffix(name: string): string {
  const withoutParens = name.replace(/\([^)]*\)/g, ' ').replace(/\s+/g, ' ').trim()
  const parts = withoutParens.split(/\s+[-–—|•:]\s+/).map(p => p.trim()).filter(Boolean)
  if (parts.length === 0) return withoutParens
  if (parts.length > 1) {
    const firstNorm = parts[0].normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase()
    if (GENERIC_PREFIX_SEGMENTS.has(firstNorm)) {
      return parts[1]
    }
  }
  return parts[0]
}

function significantTokens(text: string): string[] {
  return text
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .split(/[^a-z0-9]+/)
    .filter(t => t.length >= 3 && !STOPWORDS.has(t))
}

function matchesBusinessName(businessName: string, url: string, title: string): boolean {
  const tokens = significantTokens(businessName)
  if (tokens.length === 0) return false
  const haystack = `${url} ${title}`
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
  const matched = tokens.filter(t => haystack.includes(t))
  if (tokens.length === 1) return matched.length === 1
  const host = (() => {
    try { return new URL(url).hostname.replace(/^www\./, '').toLowerCase() } catch { return '' }
  })()
  if (tokens.some(t => t.length >= 5 && host.includes(t))) return true
  return matched.length >= Math.min(2, tokens.length)
}

export async function searchWebsiteCandidatesViaSerper(
  businessName: string,
  city: string,
  serperKey?: string
): Promise<string[]> {
  const cityShort = city.split(',')[0].trim()
  const coreName = stripBusinessSuffix(businessName).replace(/["']/g, ' ').trim()
  const cacheKey = `${coreName.toLowerCase()}|${cityShort.toLowerCase()}`
  const cached = SERPER_WEB_CACHE.get(cacheKey)
  if (cached && cached.exp > Date.now()) {
    return cached.candidates
  }

  const inflight = SERPER_WEB_INFLIGHT.get(cacheKey)
  if (inflight) return inflight

  const task = (async () => {
    const q = `"${coreName}" ${cityShort} -site:instagram.com -site:facebook.com -site:trinks.com -site:fresha.com -site:telelistas.net -site:cylex.com.br -site:solutudo.com.br -site:cnpj.biz -site:casadosdados.com.br -site:econodata.com.br -site:youtube.com -site:whats.link`
    const candidates: string[] = []

    const extractCandidates = (rows: Array<{ link?: string; title?: string }>) => {
      for (const item of rows) {
        const link: string = item.link || ''
        if (!link || link.includes('google.com/goto') || isDirectoryOrSocialUrl(link)) continue
        if (!matchesBusinessName(coreName || businessName, link, item.title || '')) continue
        if (!candidates.includes(link)) candidates.push(link)
        if (candidates.length >= 2) break
      }
    }

    try {
      if (isSerperAvailable(serperKey)) {
        const res = await fetch('https://google.serper.dev/search', {
          method: 'POST',
          headers: { 'X-API-KEY': serperKey!, 'Content-Type': 'application/json' },
          body: JSON.stringify({ q, gl: 'br', hl: 'pt-br', num: 5 }),
          signal: AbortSignal.timeout(3500),
        })
        if (res.ok) {
          const data = await res.json()
          extractCandidates(Array.isArray(data.organic) ? data.organic : [])
        } else {
          const errTxt = await res.text().catch(() => '')
          inspectSerperErrorResponse(res.status, errTxt)
        }
      }

      if (candidates.length === 0 && process.env.GOOGLE_CSE_API_KEY && process.env.GOOGLE_CSE_CX) {
        const u = `https://www.googleapis.com/customsearch/v1?key=${encodeURIComponent(process.env.GOOGLE_CSE_API_KEY)}&cx=${encodeURIComponent(process.env.GOOGLE_CSE_CX)}&q=${encodeURIComponent(q)}&num=5&gl=br&hl=pt`
        const res = await fetch(u, { signal: AbortSignal.timeout(4000) })
        if (res.ok) {
          const data = await res.json()
          const items = Array.isArray(data.items)
            ? data.items.map((x: { link?: string; title?: string }) => ({ link: x.link, title: x.title }))
            : []
          extractCandidates(items)
        }
      }

      if (candidates.length === 0 && process.env.BRAVE_SEARCH_API_KEY) {
        const u = `https://api.search.brave.com/res/v1/web/search?q=${encodeURIComponent(`"${coreName}" ${cityShort}`)}&country=BR&search_lang=pt&count=5`
        const res = await fetch(u, {
          headers: { 'X-Subscription-Token': process.env.BRAVE_SEARCH_API_KEY, Accept: 'application/json' },
          signal: AbortSignal.timeout(4000),
        })
        if (res.ok) {
          const data = await res.json()
          const rows = Array.isArray(data.web?.results)
            ? data.web.results.map((x: { url?: string; title?: string }) => ({ link: x.url, title: x.title }))
            : []
          extractCandidates(rows)
        }
      }

      if (SERPER_WEB_CACHE.size > 2000) SERPER_WEB_CACHE.clear()
      SERPER_WEB_CACHE.set(cacheKey, { exp: Date.now() + CACHE_TTL_MS, candidates })
      return candidates
    } catch {
      return []
    }
  })()

  SERPER_WEB_INFLIGHT.set(cacheKey, task)
  try {
    return await task
  } finally {
    SERPER_WEB_INFLIGHT.delete(cacheKey)
  }
}

export async function discoverWebsiteViaSerper(
  businessName: string,
  city: string,
  serperKey: string
): Promise<{
  website?: string
  status: 'online' | 'offline' | 'not_found'
  foundInstagram?: string
}> {
  const candidates = await searchWebsiteCandidatesViaSerper(businessName, city, serperKey)
  if (candidates.length > 0) {
    const primary = await verifyWebsiteLive(candidates[0], 3000)
    if (primary.status === 'online') {
      return { website: primary.finalUrl, status: 'online', foundInstagram: primary.foundInstagram }
    }
    if (candidates[1]) {
      const secondary = await verifyWebsiteLive(candidates[1], 3000)
      if (secondary.status === 'online') {
        return { website: secondary.finalUrl, status: 'online', foundInstagram: secondary.foundInstagram }
      }
    }
    if (primary.status === 'offline') {
      return { website: candidates[0], status: 'offline' }
    }
  }
  return { status: 'not_found' }
}
