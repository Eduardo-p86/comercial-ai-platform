import { NextRequest, NextResponse } from 'next/server'
import {
  deleteRemoteDeploy,
  DeployProvider,
  getTokenForProvider,
  pickDeployProvider,
  publishSiteToCloud,
  readDeployConfig,
  saveDeployConfig,
  sweepExpiredDeploys,
  validateDeployToken,
} from '@/lib/deploy'
import { deleteSiteBySlug, getAllSites, getLeadById, getSiteBySlug, saveSite, updateLead } from '@/lib/db'

export const runtime = 'nodejs'

export async function GET(req: NextRequest) {
  const cfg = readDeployConfig()
  const active = pickDeployProvider(cfg)
  const now = Date.now()
  const expiredPending = getAllSites().filter(s => s.publishedUrl && s.expiresAt && Date.parse(s.expiresAt) <= now).length

  let tokenWarning: string | undefined
  let accountLabel: string | undefined
  if (req.nextUrl.searchParams.get('verify') === '1' && active) {
    const tok = getTokenForProvider(cfg, active)
    if (tok) {
      const check = await validateDeployToken(active, tok)
      if (!check.ok) tokenWarning = check.error
      if (check.accountLabel) accountLabel = check.accountLabel
    }
  }

  return NextResponse.json({
    configured: Boolean(active),
    activeProvider: active,
    autoPublish: Boolean(cfg.autoPublish),
    deleteLocalAfterPublish: cfg.deleteLocalAfterPublish !== false,
    defaultTtlDays: typeof cfg.defaultTtlDays === 'number' ? cfg.defaultTtlDays : 7,
    expiredPending,
    hasVercel: Boolean(cfg.vercelToken),
    hasNetlify: Boolean(cfg.netlifyToken),
    hasGithub: Boolean(cfg.githubToken),
    githubRepo: cfg.githubRepo || '',
    githubPrivate: Boolean(cfg.githubPrivate),
    publicBaseUrl: cfg.publicBaseUrl || '',
    tokenWarning,
    accountLabel,
  })
}

export async function PUT(req: NextRequest) {
  const body = await req.json().catch(() => ({}))
  const current = readDeployConfig()
  const targetProvider = (body.provider as DeployProvider | undefined) || pickDeployProvider(current)
  const mergedPreview = {
    ...current,
    ...(typeof body.vercelToken === 'string' && body.vercelToken.trim() ? { vercelToken: body.vercelToken.trim() } : {}),
    ...(typeof body.netlifyToken === 'string' && body.netlifyToken.trim() ? { netlifyToken: body.netlifyToken.trim() } : {}),
    ...(typeof body.githubToken === 'string' && body.githubToken.trim() ? { githubToken: body.githubToken.trim() } : {}),
  }
  const incomingToken = targetProvider ? getTokenForProvider(mergedPreview, targetProvider) : undefined

  if (targetProvider && incomingToken) {
    const check = await validateDeployToken(targetProvider, incomingToken)
    if (!check.ok) {
      return NextResponse.json({ error: check.error || 'Token inválido.' }, { status: 400 })
    }
  }

  const saved = saveDeployConfig({
    provider: body.provider,
    vercelToken: body.vercelToken,
    netlifyToken: body.netlifyToken,
    githubToken: body.githubToken,
    githubRepo: body.githubRepo,
    githubPrivate: typeof body.githubPrivate === 'boolean' ? body.githubPrivate : undefined,
    publicBaseUrl: typeof body.publicBaseUrl === 'string' ? body.publicBaseUrl : undefined,
    autoPublish: typeof body.autoPublish === 'boolean' ? body.autoPublish : undefined,
    deleteLocalAfterPublish: typeof body.deleteLocalAfterPublish === 'boolean' ? body.deleteLocalAfterPublish : undefined,
    defaultTtlDays: typeof body.defaultTtlDays === 'number' ? body.defaultTtlDays : undefined,
  })
  const active = pickDeployProvider(saved)
  return NextResponse.json({
    ok: true,
    configured: Boolean(active),
    activeProvider: active,
    autoPublish: Boolean(saved.autoPublish),
    deleteLocalAfterPublish: saved.deleteLocalAfterPublish !== false,
    defaultTtlDays: typeof saved.defaultTtlDays === 'number' ? saved.defaultTtlDays : 7,
    hasVercel: Boolean(saved.vercelToken),
    hasNetlify: Boolean(saved.netlifyToken),
    hasGithub: Boolean(saved.githubToken),
    githubRepo: saved.githubRepo || '',
    githubPrivate: Boolean(saved.githubPrivate),
    publicBaseUrl: saved.publicBaseUrl || '',
  })
}

export async function POST(req: NextRequest) {
  const body = await req.json().catch(() => ({}))
  try {
    const result = await publishSiteToCloud({
      leadId: typeof body.leadId === 'string' ? body.leadId : undefined,
      slug: typeof body.slug === 'string' ? body.slug : undefined,
      name: typeof body.name === 'string' ? body.name : undefined,
      city: typeof body.city === 'string' ? body.city : undefined,
      html: typeof body.html === 'string' ? body.html : undefined,
      provider: body.provider as DeployProvider | undefined,
      deployPath: typeof body.deployPath === 'string' ? body.deployPath : undefined,
      ttlDays: typeof body.ttlDays === 'number' ? body.ttlDays : undefined,
    })
    return NextResponse.json(result)
  } catch (err) {
    const e = err as Error & { needsConfig?: boolean }
    if (e.needsConfig) {
      return NextResponse.json({ error: e.message, needsConfig: true }, { status: 428 })
    }
    const status = e.message.includes('não encontrado') ? 400 : 502
    return NextResponse.json({ error: e.message || 'Falha ao publicar site.' }, { status })
  }
}

export async function DELETE(req: NextRequest) {
  const { searchParams } = new URL(req.url)
  const slug = searchParams.get('slug') || ''
  const leadId = searchParams.get('leadId') || ''

  const lead = leadId ? getLeadById(leadId) : undefined
  const site = slug ? getSiteBySlug(slug) : (lead?.outputs?.siteSlug ? getSiteBySlug(lead.outputs.siteSlug) : undefined)
  const provider = lead?.outputs?.deployProvider || site?.deployProvider
  const projectId = lead?.outputs?.deployProjectId || site?.deployProjectId
  const deployPath = lead?.outputs?.deployPath || site?.deployPath

  if (provider) {
    await deleteRemoteDeploy({ provider, projectId, deployPath }).catch(() => false)
  }

  if (site) {
    if (!site.html) {
      deleteSiteBySlug(site.slug)
    } else {
      saveSite({
        ...site,
        publishedUrl: undefined,
        deployPath: undefined,
        deployProjectId: undefined,
        deployProvider: undefined,
        expiresAt: undefined,
      })
    }
  }
  if (lead) {
    updateLead(lead.id, {
      outputs: {
        ...lead.outputs,
        publishedUrl: undefined,
        deployPath: undefined,
        deployProjectId: undefined,
        deployProvider: undefined,
        expiresAt: undefined,
      },
    })
  }

  return NextResponse.json({ ok: true })
}

export async function PATCH() {
  const cleaned = await sweepExpiredDeploys(true)
  return NextResponse.json({ ok: true, cleaned })
}
