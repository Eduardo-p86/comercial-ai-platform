import { NextRequest, NextResponse } from 'next/server'
import { findSentMessage, getAllSentMessages, recordSentMessage, searchSentMessages } from '@/lib/sent-history'

export const runtime = 'nodejs'

export async function GET(req: NextRequest) {
  const { searchParams } = new URL(req.url)
  const q = searchParams.get('q')
  const mode = searchParams.get('check')

  if (mode === '1') {
    const match = findSentMessage({
      placeId: searchParams.get('placeId') || undefined,
      cid: searchParams.get('cid') || undefined,
      leadId: searchParams.get('leadId') || undefined,
      phone: searchParams.get('phone') || undefined,
      whatsapp: searchParams.get('whatsapp') || undefined,
      jid: searchParams.get('jid') || undefined,
      name: searchParams.get('name') || undefined,
      city: searchParams.get('city') || undefined,
    })
    return NextResponse.json(match)
  }

  const all = getAllSentMessages()
  const records = q && q.trim() ? searchSentMessages(q.trim()) : all
  return NextResponse.json({
    records,
    total: all.length,
    filteredTotal: records.length,
  })
}

export async function POST(req: NextRequest) {
  const body = await req.json().catch(() => ({}))
  const action = String(body.action || 'check')

  if (action === 'check') {
    const match = findSentMessage({
      placeId: typeof body.placeId === 'string' ? body.placeId : undefined,
      cid: typeof body.cid === 'string' ? body.cid : undefined,
      leadId: typeof body.leadId === 'string' ? body.leadId : undefined,
      phone: typeof body.phone === 'string' ? body.phone : undefined,
      whatsapp: typeof body.whatsapp === 'string' ? body.whatsapp : undefined,
      jid: typeof body.jid === 'string' ? body.jid : undefined,
      name: typeof (body.name || body.leadName) === 'string' ? (body.name || body.leadName) : undefined,
      city: typeof body.city === 'string' ? body.city : undefined,
    })
    return NextResponse.json(match)
  }

  if (action === 'record') {
    const leadName = String(body.leadName || body.name || '').trim()
    if (!leadName && !body.phone && !body.whatsapp) {
      return NextResponse.json({ error: 'Nome ou telefone do estabelecimento é obrigatório.' }, { status: 400 })
    }
    const record = recordSentMessage({
      placeId: typeof body.placeId === 'string' && body.placeId ? body.placeId : undefined,
      cid: typeof body.cid === 'string' && body.cid ? body.cid : undefined,
      leadId: typeof body.leadId === 'string' && body.leadId ? body.leadId : undefined,
      leadName: leadName || String(body.phone || body.whatsapp),
      city: typeof body.city === 'string' ? body.city : '',
      phone: typeof body.phone === 'string' && body.phone ? body.phone : undefined,
      whatsapp: typeof body.whatsapp === 'string' && body.whatsapp ? body.whatsapp : undefined,
      jid: typeof body.jid === 'string' && body.jid ? body.jid : undefined,
      provider: typeof body.provider === 'string' && body.provider ? body.provider : 'manual',
      publishedUrl: typeof body.publishedUrl === 'string' && body.publishedUrl ? body.publishedUrl : undefined,
      messagePreview: typeof body.messagePreview === 'string' ? body.messagePreview : undefined,
      sentAt: typeof body.sentAt === 'string' ? body.sentAt : undefined,
    })
    return NextResponse.json({ ok: true, record })
  }

  return NextResponse.json({ error: 'Ação inválida.' }, { status: 400 })
}
