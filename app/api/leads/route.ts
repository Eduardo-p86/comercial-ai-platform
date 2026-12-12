import { NextRequest, NextResponse } from 'next/server'
import { getAllLeads, createLead, updateLead, deleteLead } from '@/lib/db'
import { findSentMessage, recordSentMessage } from '@/lib/sent-history'

export async function GET() {
  const leads = getAllLeads()
  return NextResponse.json(leads)
}

export async function POST(req: NextRequest) {
  const body = await req.json()

  const lead = createLead({
    placeId: body.placeId || '',
    cid: body.cid || undefined,
    service: body.service || undefined,
    name: body.name || '',
    address: body.address || '',
    city: body.city || '',
    state: body.state || '',
    phone: body.phone || '',
    phones: Array.isArray(body.phones) ? body.phones : undefined,
    whatsapp: body.whatsapp || body.phone || '',
    email: body.email || undefined,
    emails: Array.isArray(body.emails) ? body.emails : undefined,
    website: body.website || '',
    websiteStatus: body.websiteStatus,
    websiteChecked: body.websiteChecked,
    websiteAudit: body.websiteAudit || undefined,
    rating: body.rating || 0,
    reviewCount: body.reviewCount || 0,
    category: body.category || '',
    photoUrl: body.photoUrl || '',
    photoAttributions: body.photoAttributions || [],
    mapsUrl: body.mapsUrl || '',
    openingHours: body.openingHours || undefined,
    signals: body.signals || [],
    opportunityScore: typeof body.opportunityScore === 'number' ? body.opportunityScore : undefined,
    instagramUrl: body.instagramUrl,
    instagramFollowers: body.instagramFollowers,
    instagramChecked: body.instagramChecked,
    facebookUrl: body.facebookUrl,
    tiktokUrl: body.tiktokUrl,
    youtubeUrl: body.youtubeUrl,
    linkedinUrl: body.linkedinUrl,
  })

  return NextResponse.json(lead, { status: 201 })
}

export async function PUT(req: NextRequest) {
  const body = await req.json()
  const { id, ...updates } = body

  if (!id) {
    return NextResponse.json({ error: 'ID é obrigatório' }, { status: 400 })
  }

  const lead = updateLead(id, updates)
  if (!lead) {
    return NextResponse.json({ error: 'Lead não encontrado' }, { status: 404 })
  }

  if (updates.outputs?.whatsappStatus === 'sent' || updates.outputs?.whatsappSentAt || (updates.stage && updates.stage !== 'novo' && updates.stage !== 'perdido')) {
    const existingSent = findSentMessage({
      leadId: lead.id,
      placeId: lead.placeId,
      cid: lead.cid,
      phone: lead.phone,
      whatsapp: lead.whatsapp,
      name: lead.name,
      city: lead.city,
    })
    if (!existingSent.alreadySent) {
      recordSentMessage({
        placeId: lead.placeId,
        cid: lead.cid,
        leadId: lead.id,
        leadName: lead.name,
        city: lead.city,
        phone: lead.phone || undefined,
        whatsapp: lead.whatsapp || undefined,
        provider: lead.outputs?.whatsappSentAt ? 'baileys' : 'crm',
        publishedUrl: lead.outputs?.publishedUrl,
        messagePreview: lead.outputs?.message,
        sentAt: lead.outputs?.whatsappSentAt,
      })
    }
  }

  return NextResponse.json(lead)
}

export async function DELETE(req: NextRequest) {
  const { searchParams } = new URL(req.url)
  const id = searchParams.get('id')

  if (!id) {
    return NextResponse.json({ error: 'ID é obrigatório' }, { status: 400 })
  }

  const deleted = deleteLead(id)
  if (!deleted) {
    return NextResponse.json({ error: 'Lead não encontrado' }, { status: 404 })
  }

  return NextResponse.json({ ok: true })
}
