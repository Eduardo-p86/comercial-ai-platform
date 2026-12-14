import crypto from 'crypto'
import fs from 'fs'
import path from 'path'
import { deleteSiteBySlug, getAllLeads, getAllSites, getLeadById, getSiteBySlug, saveSite, slugifySite, updateLead } from './db'

export type DeployProvider = 'vercel' | 'netlify' | 'github'

export interface DeployConfig {
  provider?: DeployProvider
  vercelToken?: string
  netlifyToken?: string
  githubToken?: string
  githubRepo?: string
  githubPrivate?: boolean
  publicBaseUrl?: string
  autoPublish?: boolean
  deleteLocalAfterPublish?: boolean
  defaultTtlDays?: number
}

const DATA_DIR = path.join(process.cwd(), 'data')
const DEPLOY_CONFIG_FILE = path.join(DATA_DIR, 'deploy-config.json')

export function readDeployConfig(): DeployConfig {
  let fileCfg: DeployConfig = {}
  try {
    if (fs.existsSync(DEPLOY_CONFIG_FILE)) {
      fileCfg = JSON.parse(fs.readFileSync(DEPLOY_CONFIG_FILE, 'utf-8'))
    }
  } catch {
    fileCfg = {}
  }

  return {
    provider: fileCfg.provider,
    vercelToken: process.env.VERCEL_TOKEN || fileCfg.vercelToken,
    netlifyToken: process.env.NETLIFY_TOKEN || fileCfg.netlifyToken,
    githubToken: process.env.GITHUB_TOKEN || fileCfg.githubToken,
    githubRepo: process.env.GITHUB_PAGES_REPO || fileCfg.githubRepo,
    githubPrivate: Boolean(fileCfg.githubPrivate),
    publicBaseUrl: fileCfg.publicBaseUrl || '',
    autoPublish: fileCfg.autoPublish !== undefined ? Boolean(fileCfg.autoPublish) : true,
    deleteLocalAfterPublish: fileCfg.deleteLocalAfterPublish !== undefined ? Boolean(fileCfg.deleteLocalAfterPublish) : true,
    defaultTtlDays: typeof fileCfg.defaultTtlDays === 'number' ? fileCfg.defaultTtlDays : 7,
  }
}

export function saveDeployConfig(updates: DeployConfig): DeployConfig {
  if (!fs.existsSync(DATA_DIR)) fs.mkdirSync(DATA_DIR, { recursive: true })
  let current: DeployConfig = {}
  try {
    if (fs.existsSync(DEPLOY_CONFIG_FILE)) {
      current = JSON.parse(fs.readFileSync(DEPLOY_CONFIG_FILE, 'utf-8'))
    }
  } catch {
    current = {}
  }

  const next: DeployConfig = { ...current }
  if (updates.provider) next.provider = updates.provider
  if (typeof updates.vercelToken === 'string' && updates.vercelToken.trim()) next.vercelToken = updates.vercelToken.trim()
  if (typeof updates.netlifyToken === 'string' && updates.netlifyToken.trim()) next.netlifyToken = updates.netlifyToken.trim()
  if (typeof updates.githubToken === 'string' && updates.githubToken.trim()) next.githubToken = updates.githubToken.trim()
  if (typeof updates.githubRepo === 'string') next.githubRepo = updates.githubRepo.trim()
  if (typeof updates.publicBaseUrl === 'string') next.publicBaseUrl = updates.publicBaseUrl.trim()
  if (typeof updates.githubPrivate === 'boolean') next.githubPrivate = updates.githubPrivate
  if (typeof updates.autoPublish === 'boolean') next.autoPublish = updates.autoPublish
  if (typeof updates.deleteLocalAfterPublish === 'boolean') next.deleteLocalAfterPublish = updates.deleteLocalAfterPublish
  if (typeof updates.defaultTtlDays === 'number' && updates.defaultTtlDays >= 0) next.defaultTtlDays = updates.defaultTtlDays

  fs.writeFileSync(DEPLOY_CONFIG_FILE, JSON.stringify(next, null, 2))
  return readDeployConfig()
}

export function getTokenForProvider(cfg: DeployConfig, provider: DeployProvider): string | undefined {
  if (provider === 'vercel') return cfg.vercelToken
  if (provider === 'netlify') return cfg.netlifyToken
  return cfg.githubToken
}

export function pickDeployProvider(cfg: DeployConfig, requested?: DeployProvider): DeployProvider | null {
  if (requested === 'vercel' && cfg.vercelToken) return 'vercel'
  if (requested === 'netlify' && cfg.netlifyToken) return 'netlify'
  if (requested === 'github' && cfg.githubToken) return 'github'
  if (cfg.provider === 'vercel' && cfg.vercelToken) return 'vercel'
  if (cfg.provider === 'netlify' && cfg.netlifyToken) return 'netlify'
  if (cfg.provider === 'github' && cfg.githubToken) return 'github'
  if (cfg.githubToken) return 'github'
  if (cfg.vercelToken) return 'vercel'
  if (cfg.netlifyToken) return 'netlify'
  return null
}

function sanitizeSlug(slug: string): string {
  const clean = slug
    .normalize('NFD').replace(/[\u0300-\u036f]/g, '')
    .toLowerCase().replace(/[^a-z0-9-]+/g, '-').replace(/^-+|-+$/g, '')
  return clean || `site-${Date.now()}`
}

interface DeployMediaAsset {
  file: string
  buf: Buffer
  sha1: string
  size: number
}

const uploadedVercelShas = new Set<string>()

function extractLocalMediaAssets(html: string): DeployMediaAsset[] {
  const matches = html.match(/\/(?:chroma-videos|campaign-videos)\/[a-z0-9_-]+\.mp4/gi) || []
  const uniquePaths = Array.from(new Set(matches.map(m => m.replace(/^\/+/, ''))))
  const publicRoot = path.resolve(process.cwd(), 'public')
  const assets: DeployMediaAsset[] = []

  for (const relPath of uniquePaths) {
    const absPath = path.resolve(publicRoot, relPath)
    if (!absPath.startsWith(publicRoot + path.sep) || !fs.existsSync(absPath)) continue
    try {
      const buf = fs.readFileSync(absPath)
      const sha1 = crypto.createHash('sha1').update(buf).digest('hex')
      assets.push({ file: relPath, buf, sha1, size: buf.length })
    } catch {
      // Skip unreadable asset
    }
  }
  return assets
}

async function ensureVercelFileUploaded(token: string, buf: Buffer, sha1: string): Promise<void> {
  if (uploadedVercelShas.has(sha1)) return
  const upRes = await fetch('https://api.vercel.com/v2/files', {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${token}`,
      'Content-Type': 'application/octet-stream',
      'Content-Length': String(buf.length),
      'x-vercel-digest': sha1,
    },
    body: new Uint8Array(buf),
    signal: AbortSignal.timeout(45000),
  })
  if (upRes.ok || upRes.status === 409) {
    uploadedVercelShas.add(sha1)
    return
  }
  const errData = await upRes.json().catch(() => ({}))
  throw new Error(String(errData.error?.message || `Vercel Upload HTTP ${upRes.status}`))
}

async function pickPublicVercelHost(aliases: string[], fallbackHost?: string): Promise<string> {
  const unique = Array.from(new Set(aliases.filter(Boolean)))
  const sorted = [...unique].sort((a, b) => a.length - b.length)
  const nonSso: string[] = []
  for (const host of sorted) {
    try {
      const check = await fetch(`https://${host}`, {
        method: 'HEAD',
        redirect: 'manual',
        signal: AbortSignal.timeout(3000),
      })
      if (check.status >= 200 && check.status < 300) {
        return host
      }
      const loc = check.headers.get('location') || ''
      if (check.status < 300 || !loc.includes('vercel.com/sso-api')) {
        nonSso.push(host)
      }
    } catch {
      nonSso.push(host)
    }
  }
  return nonSso[0] || sorted[0] || fallbackHost || ''
}

export async function validateDeployToken(
  provider: DeployProvider,
  token: string
): Promise<{ ok: boolean; error?: string; accountLabel?: string }> {
  const cleanToken = token.trim()
  if (!cleanToken) {
    return { ok: false, error: 'Token vazio.' }
  }

  try {
    if (provider === 'vercel') {
      const [userRes, teamsRes] = await Promise.all([
        fetch('https://api.vercel.com/v2/user', {
          headers: { Authorization: `Bearer ${cleanToken}` },
          signal: AbortSignal.timeout(7000),
        }),
        fetch('https://api.vercel.com/v2/teams', {
          headers: { Authorization: `Bearer ${cleanToken}` },
          signal: AbortSignal.timeout(7000),
        }),
      ])

      if (userRes.status === 401 || userRes.status === 403) {
        return {
          ok: false,
          error: 'Token da Vercel inválido ou expirado. Gere um novo em https://vercel.com/account/tokens (Scope: Full Account).',
        }
      }

      const userData = await userRes.json().catch(() => ({}))
      const user = userData?.user as { email?: string; username?: string; limited?: boolean } | undefined
      const label = user?.email || user?.username || ''
      const isLimited = Boolean(user?.limited)
      const teamsForbidden = teamsRes.status === 403

      if (isLimited || (teamsForbidden && cleanToken.startsWith('vck_'))) {
        return {
          ok: false,
          accountLabel: label,
          error:
            'Este token da Vercel tem permissão limitada (é uma chave vck_ do AI Gateway ou com escopo restrito) e recebe "You don\'t have permission to create a project". Crie um Account Token em https://vercel.com/account/tokens escolhendo Scope: "Full Account" (não use chave do AI Gateway).',
        }
      }

      if (!userRes.ok) {
        return {
          ok: false,
          error: `Vercel recusou o token (HTTP ${userRes.status}). Gere um Account Token em https://vercel.com/account/tokens.`,
        }
      }

      return { ok: true, accountLabel: label }
    }

    if (provider === 'netlify') {
      const res = await fetch('https://api.netlify.com/api/v1/user', {
        headers: { Authorization: `Bearer ${cleanToken}` },
        signal: AbortSignal.timeout(7000),
      })
      if (!res.ok) {
        return {
          ok: false,
          error: 'Token da Netlify inválido ou expirado. Crie um Personal Access Token em https://app.netlify.com/user/applications.',
        }
      }
      const data = await res.json().catch(() => ({}))
      return { ok: true, accountLabel: String(data.email || data.full_name || '') }
    }

    const res = await fetch('https://api.github.com/user', {
      headers: {
        Authorization: `Bearer ${cleanToken}`,
        Accept: 'application/vnd.github+json',
        'X-GitHub-Api-Version': '2022-11-28',
      },
      signal: AbortSignal.timeout(7000),
    })
    if (!res.ok) {
      return {
        ok: false,
        error: 'Token do GitHub inválido ou expirado. Crie um Personal Access Token em https://github.com/settings/tokens com permissão "repo".',
      }
    }
    const scopes = res.headers.get('x-oauth-scopes') || ''
    if (scopes && !/\brepo\b|\bpublic_repo\b/i.test(scopes)) {
      return {
        ok: false,
        error: 'Seu token clássico do GitHub precisa da permissão "repo" marcada para publicar páginas.',
      }
    }
    const data = await res.json().catch(() => ({}))
    return { ok: true, accountLabel: String(data.login || '') }
  } catch (err) {
    return {
      ok: false,
      error: `Falha ao validar token na ${provider}: ${err instanceof Error ? err.message : 'tempo esgotado'}`,
    }
  }
}

export async function deployToVercel(
  slug: string,
  html: string,
  token: string,
  existingProjectName?: string
): Promise<{ publishedUrl: string; projectId: string }> {
  const headers = {
    Authorization: `Bearer ${token}`,
    'Content-Type': 'application/json',
  }

  let safeName = `skr-${sanitizeSlug(slug).slice(0, 32)}`
  if (existingProjectName) {
    if (existingProjectName.startsWith('prj_')) {
      try {
        const projRes = await fetch(`https://api.vercel.com/v9/projects/${encodeURIComponent(existingProjectName)}`, {
          headers: { Authorization: `Bearer ${token}` },
          signal: AbortSignal.timeout(6000),
        })
        if (projRes.ok) {
          const projData = await projRes.json().catch(() => ({}))
          if (typeof projData.name === 'string' && projData.name) safeName = projData.name
        }
      } catch {
        // Fallback to slug name
      }
    } else {
      safeName = existingProjectName
    }
  }

  const b64 = Buffer.from(html, 'utf-8').toString('base64')
  const mediaAssets = extractLocalMediaAssets(html)
  if (mediaAssets.length > 0) {
    await Promise.all(mediaAssets.map(a => ensureVercelFileUploaded(token, a.buf, a.sha1)))
  }

  const manifestFiles: Array<Record<string, unknown>> = [
    { file: 'index.html', data: b64, encoding: 'base64' },
    ...mediaAssets.map(a => ({ file: a.file, sha: a.sha1, size: a.size })),
  ]

  const createDeployment = async () =>
    fetch('https://api.vercel.com/v13/deployments?skipAutoDetectionConfirmation=1', {
      method: 'POST',
      headers,
      body: JSON.stringify({
        name: safeName,
        target: 'production',
        projectSettings: { framework: null },
        files: manifestFiles,
      }),
      signal: AbortSignal.timeout(40000),
    })

  let res = await createDeployment()
  let data = await res.json().catch(() => ({}))

  if (res.status === 400 && data.error?.code === 'missing_files' && Array.isArray(data.error?.missing)) {
    const missing = new Set<string>(data.error.missing.map(String))
    for (const a of mediaAssets) {
      if (missing.has(a.sha1)) {
        uploadedVercelShas.delete(a.sha1)
        await ensureVercelFileUploaded(token, a.buf, a.sha1)
      }
    }
    res = await createDeployment()
    data = await res.json().catch(() => ({}))
  }
  if (!res.ok) {
    const rawMsg = String(data.error?.message || `Vercel API HTTP ${res.status}`)
    if (res.status === 403 && (/permission to create a project/i.test(rawMsg) || String(data.error?.code || '') === 'forbidden')) {
      throw new Error(
        `Vercel bloqueou (${rawMsg}): esse token não tem permissão para criar projetos (chaves "vck_..." do AI Gateway são limitadas). Gere um Account Token em https://vercel.com/account/tokens com Scope "Full Account" — ou use Netlify / GitHub Pages.`
      )
    }
    throw new Error(rawMsg)
  }

  const projectId = String(data.projectId || safeName)
  const deploymentId = String(data.id || '')

  // Disable Vercel SSO Authentication so prospect previews never redirect to vercel.com/login
  await fetch(`https://api.vercel.com/v9/projects/${encodeURIComponent(projectId)}`, {
    method: 'PATCH',
    headers,
    body: JSON.stringify({ ssoProtection: null }),
    signal: AbortSignal.timeout(6000),
  }).catch(() => {})

  let aliases: string[] = Array.isArray(data.alias) ? [...data.alias] : []
  let chosenHost = ''

  // Wait for Vercel production alias propagation — strongly prefer the shortest alias (without team suffix)
  for (let attempt = 0; attempt < 20; attempt++) {
    await new Promise(r => setTimeout(r, attempt === 0 ? 500 : 750))
    const [depCheck, projCheck] = await Promise.all([
      deploymentId
        ? fetch(`https://api.vercel.com/v13/deployments/${encodeURIComponent(deploymentId)}`, {
            headers: { Authorization: `Bearer ${token}` },
            signal: AbortSignal.timeout(5000),
          }).then(r => r.ok ? r.json() : null).catch(() => null)
        : Promise.resolve(null),
      fetch(`https://api.vercel.com/v9/projects/${encodeURIComponent(projectId)}`, {
        headers: { Authorization: `Bearer ${token}` },
        signal: AbortSignal.timeout(5000),
      }).then(r => r.ok ? r.json() : null).catch(() => null),
    ])

    const nextAliases: string[] = []
    if (Array.isArray(projCheck?.targets?.production?.alias)) nextAliases.push(...projCheck.targets.production.alias)
    if (Array.isArray(depCheck?.alias)) nextAliases.push(...depCheck.alias)
    if (nextAliases.length > 0) aliases = Array.from(new Set([...nextAliases, ...aliases]))

    if (aliases.length > 0) {
      const sorted = [...aliases].sort((a, b) => a.length - b.length)
      const candidates = attempt < 12 ? sorted.slice(0, 1) : sorted
      for (const cand of candidates) {
        try {
          const probe = await fetch(`https://${cand}`, {
            method: 'HEAD',
            redirect: 'manual',
            signal: AbortSignal.timeout(2500),
          })
          if (probe.status >= 200 && probe.status < 300) {
            chosenHost = cand
            break
          }
        } catch {
          // Wait for propagation
        }
      }
      if (chosenHost) break
    }
  }

  const host = chosenHost || await pickPublicVercelHost(aliases, data.url)
  if (!host) throw new Error('Vercel não retornou URL pública do deploy.')
  return {
    publishedUrl: host.startsWith('http') ? host : `https://${host}`,
    projectId,
  }
}

export async function deployToNetlify(
  slug: string,
  html: string,
  token: string,
  existingSiteId?: string
): Promise<{ publishedUrl: string; siteId: string; url: string }> {
  const headers = {
    Authorization: `Bearer ${token}`,
    'Content-Type': 'application/json',
  }

  let siteId = existingSiteId || ''
  let siteUrl = ''
  if (siteId) {
    const checkRes = await fetch(`https://api.netlify.com/api/v1/sites/${encodeURIComponent(siteId)}`, {
      headers,
      signal: AbortSignal.timeout(10000),
    })
    if (checkRes.ok) {
      const s = await checkRes.json().catch(() => ({}))
      siteUrl = s.ssl_url || s.url || ''
    } else {
      siteId = ''
    }
  }

  if (!siteId) {
    const siteName = `skr-${sanitizeSlug(slug).slice(0, 32)}-${crypto.randomBytes(2).toString('hex')}`
    const createRes = await fetch('https://api.netlify.com/api/v1/sites', {
      method: 'POST',
      headers,
      body: JSON.stringify({ name: siteName }),
      signal: AbortSignal.timeout(15000),
    })
    const siteData = await createRes.json().catch(() => ({}))
    if (!createRes.ok || !siteData.id) {
      throw new Error(siteData.message || `Netlify Create Site HTTP ${createRes.status}`)
    }
    siteId = siteData.id
    siteUrl = siteData.ssl_url || siteData.url || `https://${siteData.subdomain}.netlify.app`
  }

  const htmlBuf = Buffer.from(html, 'utf-8')
  const sha1 = crypto.createHash('sha1').update(htmlBuf).digest('hex')
  const mediaAssets = extractLocalMediaAssets(html)
  const manifest: Record<string, string> = { '/index.html': sha1 }
  const bufBySha = new Map<string, Array<{ path: string; buf: Buffer }>>()
  bufBySha.set(sha1, [{ path: 'index.html', buf: htmlBuf }])
  for (const asset of mediaAssets) {
    manifest[`/${asset.file}`] = asset.sha1
    const list = bufBySha.get(asset.sha1) || []
    list.push({ path: asset.file, buf: asset.buf })
    bufBySha.set(asset.sha1, list)
  }

  const depRes = await fetch(`https://api.netlify.com/api/v1/sites/${siteId}/deploys`, {
    method: 'POST',
    headers,
    body: JSON.stringify({ files: manifest }),
    signal: AbortSignal.timeout(20000),
  })
  const depData = await depRes.json().catch(() => ({}))
  if (!depRes.ok || !depData.id) {
    throw new Error(depData.message || `Netlify Deploy HTTP ${depRes.status}`)
  }

  if (Array.isArray(depData.required) && depData.required.length > 0) {
    for (const reqSha of depData.required as string[]) {
      const entries = bufBySha.get(reqSha) || []
      for (const entry of entries) {
        const upRes = await fetch(`https://api.netlify.com/api/v1/deploys/${depData.id}/files/${entry.path}`, {
          method: 'PUT',
          headers: {
            Authorization: `Bearer ${token}`,
            'Content-Type': 'application/octet-stream',
          },
          body: new Uint8Array(entry.buf),
          signal: AbortSignal.timeout(45000),
        })
        if (!upRes.ok) {
          throw new Error(`Netlify Upload HTTP ${upRes.status} (${entry.path})`)
        }
      }
    }
  }

  return { publishedUrl: siteUrl, siteId, url: siteUrl }
}

async function upsertGitHubFile(
  owner: string,
  repoName: string,
  filePath: string,
  content: string | Buffer,
  message: string,
  headers: Record<string, string>,
  overwrite = true
) {
  const contentsUrl = `https://api.github.com/repos/${owner}/${repoName}/contents/${filePath}`
  let existingSha: string | undefined
  const getExisting = await fetch(contentsUrl, { headers, signal: AbortSignal.timeout(8000) })
  if (getExisting.ok) {
    if (!overwrite) return
    const existingData = await getExisting.json().catch(() => ({}))
    if (existingData.sha) existingSha = existingData.sha
  }

  const encoded = Buffer.isBuffer(content)
    ? content.toString('base64')
    : Buffer.from(content, 'utf-8').toString('base64')

  const putRes = await fetch(contentsUrl, {
    method: 'PUT',
    headers,
    body: JSON.stringify({
      message,
      content: encoded,
      ...(existingSha ? { sha: existingSha } : {}),
    }),
    signal: AbortSignal.timeout(45000),
  })
  if (!putRes.ok) {
    const err = await putRes.json().catch(() => ({}))
    throw new Error(err.message || `GitHub Contents HTTP ${putRes.status} (${filePath})`)
  }
}

export async function deployToGitHubPages(params: {
  slug: string
  html: string
  token: string
  configuredRepo?: string
  publicBaseUrl?: string
  githubPrivate?: boolean
  deployPath?: string
}): Promise<{ publishedUrl: string; deployPath: string }> {
  const { slug, html, token, configuredRepo, publicBaseUrl, githubPrivate, deployPath } = params
  const ghHeaders = {
    Authorization: `Bearer ${token}`,
    Accept: 'application/vnd.github+json',
    'Content-Type': 'application/json',
    'X-GitHub-Api-Version': '2022-11-28',
  }

  const hasCustomBase = Boolean(publicBaseUrl && /^https?:\/\//i.test(publicBaseUrl.trim()))
  const usePrivateRepo = Boolean(githubPrivate && hasCustomBase)

  let owner = ''
  let repoName = ''
  let defaultBranch = 'main'
  let repoIsActuallyPrivate = false

  if (configuredRepo && configuredRepo.includes('/')) {
    const [o, r] = configuredRepo.trim().split('/')
    owner = o
    repoName = r
    const info = await fetch(`https://api.github.com/repos/${owner}/${repoName}`, { headers: ghHeaders })
    if (info.ok) {
      const d = await info.json().catch(() => ({}))
      if (d.default_branch) defaultBranch = d.default_branch
      repoIsActuallyPrivate = Boolean(d.private)
    }
  } else {
    const userRes = await fetch('https://api.github.com/user', { headers: ghHeaders, signal: AbortSignal.timeout(10000) })
    const userData = await userRes.json().catch(() => ({}))
    if (!userRes.ok || !userData.login) {
      throw new Error(userData.message || `GitHub Token inválido (HTTP ${userRes.status})`)
    }
    owner = userData.login
    repoName = configuredRepo?.trim() || 'seekerai-previas'

    const checkRepo = await fetch(`https://api.github.com/repos/${owner}/${repoName}`, { headers: ghHeaders })
    if (checkRepo.status === 404) {
      const cr = await fetch('https://api.github.com/user/repos', {
        method: 'POST',
        headers: ghHeaders,
        body: JSON.stringify({
          name: repoName,
          description: 'Prévias de sites não listadas',
          private: usePrivateRepo,
          auto_init: true,
        }),
      })
      if (!cr.ok) {
        const err = await cr.json().catch(() => ({}))
        throw new Error(err.message || `Erro ao criar repositório GitHub (${cr.status})`)
      }
      const created = await cr.json().catch(() => ({}))
      if (created.default_branch) defaultBranch = created.default_branch
      repoIsActuallyPrivate = Boolean(created.private)
      saveDeployConfig({ githubRepo: `${owner}/${repoName}` })
    } else if (checkRepo.ok) {
      const d = await checkRepo.json().catch(() => ({}))
      if (d.default_branch) defaultBranch = d.default_branch
      repoIsActuallyPrivate = Boolean(d.private)
    }
  }

  // Ensure root page and robots.txt hide any directory listing / search indexing
  await Promise.all([
    upsertGitHubFile(
      owner,
      repoName,
      'robots.txt',
      'User-agent: *\nDisallow: /\n',
      'Bloquear indexacao em buscadores',
      ghHeaders,
      false
    ),
    upsertGitHubFile(
      owner,
      repoName,
      'index.html',
      '<!doctype html><html lang="pt-BR"><head><meta charset="utf-8"><meta name="robots" content="noindex,nofollow"><title>Acesso restrito</title><style>body{margin:0;min-height:100vh;display:grid;place-items:center;background:#0c0a12;color:#a096b5;font-family:system-ui,sans-serif;font-size:14px}</style></head><body>Acesse usando o link direto da prévia.</body></html>',
      'Proteger pagina raiz contra listagem',
      ghHeaders,
      false
    ),
  ])

  const isRootPagesRepo = repoName.toLowerCase() === `${owner.toLowerCase()}.github.io`
  const subPrefix = (!isRootPagesRepo && !hasCustomBase) ? `/${repoName}` : ''
  const mediaAssets = extractLocalMediaAssets(html)
  for (const asset of mediaAssets) {
    await upsertGitHubFile(owner, repoName, asset.file, asset.buf, `Adicionar midia ${asset.file}`, ghHeaders, false)
  }
  const deployedHtml = subPrefix
    ? html.replace(/(["'])\/((?:chroma-videos|campaign-videos)\/[^"']+)/g, `$1${subPrefix}/$2`)
    : html

  const unlistedPath = deployPath || `${sanitizeSlug(slug).slice(0, 48)}-${crypto.randomBytes(3).toString('hex')}`
  await upsertGitHubFile(
    owner,
    repoName,
    `${unlistedPath}/index.html`,
    deployedHtml,
    `Publicar prévia ${unlistedPath}`,
    ghHeaders,
    true
  )

  if (hasCustomBase) {
    const base = publicBaseUrl!.trim().replace(/\/+$/, '')
    return { publishedUrl: `${base}/${unlistedPath}/`, deployPath: unlistedPath }
  }

  if (repoIsActuallyPrivate) {
    const pagesCheck = await fetch(`https://api.github.com/repos/${owner}/${repoName}/pages`, { headers: ghHeaders })
    if (!pagesCheck.ok) {
      throw new Error(
        'Seu repositório no GitHub é privado, e o GitHub Pages gratuito exige repositório público. Conecte esse repositório privado na Vercel/Cloudflare Pages grátis e cole a URL base do projeto nas configurações.'
      )
    }
  }

  // Enable GitHub Pages if not enabled yet
  const pagesRes = await fetch(`https://api.github.com/repos/${owner}/${repoName}/pages`, {
    method: 'POST',
    headers: ghHeaders,
    body: JSON.stringify({ source: { branch: defaultBranch, path: '/' } }),
  })
  if (!pagesRes.ok && pagesRes.status !== 409) {
    const err = await pagesRes.json().catch(() => ({}))
    if (pagesRes.status === 422 || pagesRes.status === 403) {
      throw new Error(err.message || 'GitHub Pages não pôde ser ativado (no plano grátis do GitHub exige repositório público ou use Vercel/Cloudflare no repo privado).')
    }
  }

  const publishedUrl = isRootPagesRepo
    ? `https://${owner}.github.io/${unlistedPath}/`
    : `https://${owner}.github.io/${repoName}/${unlistedPath}/`
  return { publishedUrl, deployPath: unlistedPath }
}

export async function deleteRemoteDeploy(params: {
  provider: string
  projectId?: string
  deployPath?: string
  cfg?: DeployConfig
}): Promise<boolean> {
  const cfg = params.cfg || readDeployConfig()

  if (params.provider === 'vercel' && cfg.vercelToken && params.projectId) {
    const res = await fetch(`https://api.vercel.com/v9/projects/${encodeURIComponent(params.projectId)}`, {
      method: 'DELETE',
      headers: { Authorization: `Bearer ${cfg.vercelToken}` },
      signal: AbortSignal.timeout(12000),
    })
    return res.ok || res.status === 404
  }

  if (params.provider === 'netlify' && cfg.netlifyToken && params.projectId) {
    const res = await fetch(`https://api.netlify.com/api/v1/sites/${encodeURIComponent(params.projectId)}`, {
      method: 'DELETE',
      headers: { Authorization: `Bearer ${cfg.netlifyToken}` },
      signal: AbortSignal.timeout(12000),
    })
    return res.ok || res.status === 404
  }

  if (params.provider === 'github' && cfg.githubToken && cfg.githubRepo && params.deployPath) {
    const [owner, repo] = cfg.githubRepo.split('/')
    if (!owner || !repo) return false
    const ghHeaders = {
      Authorization: `Bearer ${cfg.githubToken}`,
      Accept: 'application/vnd.github+json',
      'X-GitHub-Api-Version': '2022-11-28',
    }
    const url = `https://api.github.com/repos/${owner}/${repo}/contents/${params.deployPath}/index.html`
    const existing = await fetch(url, { headers: ghHeaders, signal: AbortSignal.timeout(8000) })
    if (existing.status === 404) return true
    if (!existing.ok) return false
    const data = await existing.json().catch(() => ({}))
    if (!data.sha) return false

    const del = await fetch(url, {
      method: 'DELETE',
      headers: { ...ghHeaders, 'Content-Type': 'application/json' },
      body: JSON.stringify({
        message: `Remover prévia expirada ${params.deployPath}`,
        sha: data.sha,
      }),
      signal: AbortSignal.timeout(12000),
    })
    return del.ok || del.status === 404
  }

  return false
}

let lastSweepAt = 0

export async function sweepExpiredDeploys(force = false): Promise<number> {
  const now = Date.now()
  if (!force && now - lastSweepAt < 10 * 60 * 1000) return 0
  lastSweepAt = now

  const cfg = readDeployConfig()
  const sites = getAllSites()
  const leads = getAllLeads()
  let cleaned = 0

  const expiredTargets = new Map<string, { slug?: string; leadId?: string; provider: string; projectId?: string; deployPath?: string }>()
  for (const s of sites) {
    if (s.publishedUrl && s.expiresAt && Date.parse(s.expiresAt) <= now && s.deployProvider) {
      expiredTargets.set(`site:${s.slug}`, {
        slug: s.slug,
        leadId: s.leadId,
        provider: s.deployProvider,
        projectId: s.deployProjectId,
        deployPath: s.deployPath,
      })
    }
  }
  for (const l of leads) {
    if (l.outputs?.publishedUrl && l.outputs?.expiresAt && Date.parse(l.outputs.expiresAt) <= now && l.outputs.deployProvider) {
      const k = l.outputs.siteSlug ? `site:${l.outputs.siteSlug}` : `lead:${l.id}`
      if (!expiredTargets.has(k)) {
        expiredTargets.set(k, {
          slug: l.outputs.siteSlug,
          leadId: l.id,
          provider: l.outputs.deployProvider,
          projectId: l.outputs.deployProjectId,
          deployPath: l.outputs.deployPath,
        })
      }
    }
  }

  for (const t of expiredTargets.values()) {
    const ok = await deleteRemoteDeploy({
      provider: t.provider,
      projectId: t.projectId,
      deployPath: t.deployPath,
      cfg,
    }).catch(() => false)
    if (ok) {
      cleaned++
      if (t.slug) {
        const s = getSiteBySlug(t.slug)
        if (s && !s.html) {
          deleteSiteBySlug(t.slug)
        } else if (s) {
          saveSite({ ...s, publishedUrl: undefined, deployProjectId: undefined, deployPath: undefined, deployProvider: undefined, expiresAt: undefined })
        }
      }
      if (t.leadId) {
        const l = getLeadById(t.leadId)
        if (l) {
          updateLead(l.id, {
            outputs: {
              ...l.outputs,
              publishedUrl: undefined,
              deployProjectId: undefined,
              deployPath: undefined,
              deployProvider: undefined,
              expiresAt: undefined,
            },
          })
        }
      }
    }
  }
  return cleaned
}

export async function publishSiteToCloud(params: {
  leadId?: string
  slug?: string
  name?: string
  city?: string
  html?: string
  provider?: DeployProvider
  deployPath?: string
  ttlDays?: number
}) {
  const leadId = params.leadId
  const slugInput = params.slug && params.slug.trim() ? params.slug.trim() : slugifySite(params.name || 'site', params.city)
  const existingSite = getSiteBySlug(slugInput)
  const html = (params.html && params.html.trim()) ? params.html : existingSite?.html
  const existingLead = leadId ? getLeadById(leadId) : undefined
  const existingDeployPath = params.deployPath || existingLead?.outputs?.deployPath || existingSite?.deployPath
  const existingProjectId = existingLead?.outputs?.deployProjectId || existingSite?.deployProjectId

  if (!html) {
    throw new Error('HTML do site não encontrado para publicar.')
  }

  const cfg = readDeployConfig()
  const provider = pickDeployProvider(cfg, params.provider)
  if (!provider) {
    const err = new Error('Nenhum token de hospedagem gratuita configurado.') as Error & { needsConfig?: boolean }
    err.needsConfig = true
    throw err
  }

  let publishedUrl = ''
  let deployPath = existingDeployPath || slugInput
  let deployProjectId = existingProjectId

  if (provider === 'vercel') {
    const vc = await deployToVercel(slugInput, html, cfg.vercelToken!, existingProjectId)
    publishedUrl = vc.publishedUrl
    deployProjectId = vc.projectId
  } else if (provider === 'netlify') {
    const nf = await deployToNetlify(slugInput, html, cfg.netlifyToken!, existingProjectId)
    publishedUrl = nf.publishedUrl
    deployProjectId = nf.siteId
  } else {
    const gh = await deployToGitHubPages({
      slug: slugInput,
      html,
      token: cfg.githubToken!,
      configuredRepo: cfg.githubRepo,
      publicBaseUrl: cfg.publicBaseUrl,
      githubPrivate: cfg.githubPrivate,
      deployPath: existingDeployPath,
    })
    publishedUrl = gh.publishedUrl
    deployPath = gh.deployPath
  }

  const ttlDays = typeof params.ttlDays === 'number'
    ? params.ttlDays
    : (typeof cfg.defaultTtlDays === 'number' ? cfg.defaultTtlDays : 7)
  const expiresAt = ttlDays > 0
    ? new Date(Date.now() + ttlDays * 24 * 60 * 60 * 1000).toISOString()
    : undefined
  const deleteLocal = cfg.deleteLocalAfterPublish !== false

  if (existingSite) {
    saveSite({
      ...existingSite,
      html: deleteLocal ? '' : existingSite.html,
      draft: deleteLocal ? undefined : existingSite.draft,
      publishedUrl,
      deployPath,
      deployProjectId,
      deployProvider: provider,
      expiresAt,
    })
  }
  if (existingLead && leadId) {
    updateLead(leadId, {
      outputs: {
        ...existingLead.outputs,
        ...(deleteLocal ? { siteHtml: undefined, referenceImages: undefined } : {}),
        siteSlug: existingLead.outputs.siteSlug || slugInput,
        publishedUrl,
        deployPath,
        deployProjectId,
        deployProvider: provider,
        expiresAt,
      },
    })
  }

  return {
    publishedUrl,
    deployPath,
    deployProjectId,
    provider,
    slug: slugInput,
    expiresAt,
    localDeleted: deleteLocal,
  }
}
