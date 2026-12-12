import { NextResponse } from 'next/server'
import { buildFallbackSiteCopy, buildSiteHtml, type SiteBuildInput } from '@/lib/site-builder'
import { cleanDesign } from '@/lib/site-commerce'
import { getAllSites, getSiteBySlug, saveSite, getLeadById, updateLead } from '@/lib/db'
import { sweepExpiredDeploys } from '@/lib/deploy'
import { resolveSiteTemplate } from '@/lib/site-templates'
import type { GeneratedSite } from '@/lib/types'

export const runtime = 'nodejs'

export async function GET() {
  await sweepExpiredDeploys(false).catch(() => 0)
  return NextResponse.json(getAllSites())
}

function draftFromArchive(site: GeneratedSite): NonNullable<GeneratedSite['draft']> {
  const lead = site.leadId ? getLeadById(site.leadId) : undefined
  const template = resolveSiteTemplate(site.category,site.name,site.template || site.html.match(/data-template="([^"]+)"/)?.[1])
  let archived: { wa?:string; end?:string; sv?:{n:string;c:string}[] } = {}
  const settings = site.html.match(/<script\b[^>]*\bid="skr-cfg"[^>]*>([\s\S]*?)<\/script>/i)?.[1]
  if (settings) { try { archived=JSON.parse(settings) || {} } catch { /* Older exports can lack structured settings. */ } }
  const input: SiteBuildInput = {
    leadName:site.name, leadCity:site.city, leadCategory:site.category, template,
    leadPhone:lead?.whatsapp || lead?.phone || archived.wa, leadAddress:lead?.address || archived.end,
    leadInstagramUrl:lead?.instagramUrl, leadMapsUrl:lead?.mapsUrl, leadPhotoUrl:lead?.photoUrl,
    leadWebsite:lead?.website, leadOpeningHours:lead?.openingHours, leadRating:lead?.rating, leadReviewCount:lead?.reviewCount,
  }
  const copy = buildFallbackSiteCopy(input)
  if (Array.isArray(archived.sv)) {
    const offers=archived.sv.filter(s=>s && typeof s.n==='string' && s.n.trim()).map(s=>({name:s.n,category:s.c || 'Seleção',desc:''}))
    if(offers.length) copy.services=offers
  }
  return {input,copy}
}

export async function PATCH(req: Request) {
  const { slug, revision, design, preview, prepare, copyId } = await req.json()
  if (typeof slug !== 'string' || !slug) return NextResponse.json({error:'Informe o site.'},{status:400})
  const existing = getSiteBySlug(slug)
  if (!existing?.html) return NextResponse.json({error:'O arquivo local não está disponível.'},{status:404})
  if (revision !== (existing.revision || existing.createdAt)) return NextResponse.json({error:'O site mudou. Atualize o portfólio antes de editar.'},{status:409})
  const draft = existing.draft || draftFromArchive(existing)
  if (prepare) return NextResponse.json({draft,copyId:existing.draft ? undefined : crypto.randomUUID()})
  const copy = !existing.draft
  if(copy && (typeof copyId !== 'string' || !/^[a-f0-9-]{36}$/.test(copyId))) return NextResponse.json({error:'Abra uma cópia editável do site.'},{status:400})
  const target = copy ? `${slug.slice(0,60)}-copia-${copyId}` : slug
  const nextDesign = cleanDesign(design)
  const input = {...draft.input, slug:target, design:nextDesign}
  const html = buildSiteHtml(input, draft.copy)
  if (preview) return NextResponse.json({html})
  if (copy && getSiteBySlug(target)) return NextResponse.json({error:'Esta cópia já foi salva.'},{status:409})
  const next: GeneratedSite = {
    ...(copy ? {slug:target,category:existing.category,city:existing.city,palette:existing.palette,template:input.template,createdAt:new Date().toISOString()} : existing),
    name:nextDesign.name || input.leadName, html, draft:{input,copy:draft.copy}, revision:crypto.randomUUID(),
  }
  saveSite(next)
  if (next.leadId) {
    const lead = getLeadById(next.leadId)
    if (lead?.outputs?.siteSlug === slug) updateLead(lead.id,{outputs:{...lead.outputs,siteHtml:html}})
  }
  return NextResponse.json(next)
}
