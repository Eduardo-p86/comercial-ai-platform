import { NextRequest, NextResponse } from 'next/server'
import { sendDirectWhatsAppReply } from '@/lib/whatsapp'
import { handleIncomingWhatsAppMessage } from '@/lib/whatsapp-autoresponder'

export const runtime = 'nodejs'

export async function GET(req: NextRequest) {
  const { searchParams } = new URL(req.url)
  const mode = searchParams.get('hub.mode')
  const challenge = searchParams.get('hub.challenge')
  if (mode === 'subscribe' && challenge) {
    return new Response(challenge, { status: 200 })
  }
  return NextResponse.json({ ok: true, endpoint: '/api/whatsapp/webhook' })
}

export async function POST(req: NextRequest) {
  const body = await req.json().catch(() => null)
  if (!body || typeof body !== 'object') {
    return NextResponse.json({ error: 'Payload inválido.' }, { status: 400 })
  }

  // Normalize Evolution API, Z-API, Meta Cloud API, or generic webhook format
  let messageId = ''
  let jid = ''
  let phone = ''
  let pushName = ''
  let text = ''
  let provider = 'webhook'

  // 1. Evolution API webhook (event: messages.upsert)
  const evoData = (body as { event?: string; data?: { key?: { id?: string; fromMe?: boolean; remoteJid?: string }; pushName?: string; message?: { conversation?: string; extendedTextMessage?: { text?: string } } } }).data
  if (evoData?.key) {
    if (evoData.key.fromMe) return NextResponse.json({ ignored: true, reason: 'from_me' })
    jid = evoData.key.remoteJid || ''
    if (jid.endsWith('@g.us')) return NextResponse.json({ ignored: true, reason: 'group' })
    phone = jid.split('@')[0]?.split(':')[0] || ''
    pushName = evoData.pushName || ''
    messageId = evoData.key.id || ''
    text = evoData.message?.conversation || evoData.message?.extendedTextMessage?.text || ''
    provider = 'evolution'
  }
  // 2. Meta Official Cloud API webhook
  else if (Array.isArray((body as { entry?: unknown[] }).entry)) {
    const entry = (body as { entry: Array<{ changes?: Array<{ value?: { contacts?: Array<{ profile?: { name?: string } }>; messages?: Array<{ id?: string; from?: string; type?: string; text?: { body?: string } }> } }> }> }).entry[0]
    const val = entry?.changes?.[0]?.value
    const msg = val?.messages?.[0]
    if (!msg) return NextResponse.json({ ignored: true, reason: 'no_message' })
    phone = msg.from || ''
    jid = phone
    messageId = msg.id || ''
    pushName = val?.contacts?.[0]?.profile?.name || ''
    text = msg.text?.body || ''
    provider = 'meta'
  }
  // 3. Z-API / Generic JSON webhook
  else {
    const generic = body as { fromMe?: boolean; isGroup?: boolean; messageId?: string; phone?: string; jid?: string; senderName?: string; pushName?: string; text?: { message?: string } | string; message?: string }
    if (generic.fromMe || generic.isGroup) {
      return NextResponse.json({ ignored: true })
    }
    phone = String(generic.phone || '').replace(/\D/g, '')
    jid = String(generic.jid || phone)
    pushName = String(generic.senderName || generic.pushName || '')
    messageId = String(generic.messageId || '')
    text = typeof generic.text === 'string'
      ? generic.text
      : typeof generic.text?.message === 'string'
        ? generic.text.message
        : String(generic.message || '')
  }

  text = text.trim()
  if (!text || (!phone && !jid)) {
    return NextResponse.json({ ignored: true, reason: 'missing_text_or_sender' })
  }

  const outcome = await handleIncomingWhatsAppMessage(
    {
      messageId: messageId || undefined,
      jid,
      phone,
      pushName: pushName || undefined,
      text,
      source: 'webhook',
      provider,
    },
    async replyText => sendDirectWhatsAppReply({ jid, phone, text: replyText })
  )

  return NextResponse.json({ ok: true, ...outcome })
}
