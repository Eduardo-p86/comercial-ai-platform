import { NextRequest, NextResponse } from 'next/server'
import { getLeadById, updateLead } from '@/lib/db'
import {
  connectWhatsApp,
  disconnectWhatsApp,
  getWhatsAppStatus,
  readWhatsAppConfig,
  saveWhatsAppConfig,
  sendDirectWhatsAppReply,
  sendWhatsAppMessage,
  WhatsAppProvider,
} from '@/lib/whatsapp'
import {
  appendWhatsAppReply,
  clearWhatsAppReplies,
  generateAutoReplyText,
  readAutoReplyConfig,
  readWhatsAppReplies,
  resolveContactLeadAndSent,
  saveAutoReplyConfig,
} from '@/lib/whatsapp-autoresponder'

export const runtime = 'nodejs'

export async function GET() {
  const status = await getWhatsAppStatus()
  const cfg = readWhatsAppConfig()
  const autoReply = readAutoReplyConfig()
  const replies = readWhatsAppReplies()
  return NextResponse.json({
    ...status,
    autoReply,
    replies: replies.slice(0, 80),
    replyStats: {
      totalInbound: replies.filter(r => r.direction === 'in').length,
      totalAutoReplied: replies.filter(r => r.direction === 'out' && r.autoReplied).length,
    },
    config: {
      provider: cfg.provider,
      evolutionUrl: cfg.evolutionUrl || '',
      evolutionInstance: cfg.evolutionInstance || '',
      hasEvolutionKey: Boolean(cfg.evolutionApiKey),
      zapiInstanceId: cfg.zapiInstanceId || '',
      hasZapiToken: Boolean(cfg.zapiToken),
      zapiClientToken: cfg.zapiClientToken || '',
      webhookUrl: cfg.webhookUrl || '',
      hasWebhookAuth: Boolean(cfg.webhookAuthHeader),
      metaPhoneNumberId: cfg.metaPhoneNumberId || '',
      hasMetaToken: Boolean(cfg.metaAccessToken),
      metaTemplateName: cfg.metaTemplateName || '',
      metaTemplateLang: cfg.metaTemplateLang || 'pt_BR',
    },
  })
}

export async function PUT(req: NextRequest) {
  const body = await req.json().catch(() => ({}))
  const saved = saveWhatsAppConfig({
    provider: body.provider as WhatsAppProvider | undefined,
    evolutionUrl: body.evolutionUrl,
    evolutionInstance: body.evolutionInstance,
    evolutionApiKey: body.evolutionApiKey,
    zapiInstanceId: body.zapiInstanceId,
    zapiToken: body.zapiToken,
    zapiClientToken: body.zapiClientToken,
    webhookUrl: body.webhookUrl,
    webhookAuthHeader: body.webhookAuthHeader,
    metaPhoneNumberId: body.metaPhoneNumberId,
    metaAccessToken: body.metaAccessToken,
    metaTemplateName: body.metaTemplateName,
    metaTemplateLang: body.metaTemplateLang,
  })
  const autoReply = body.autoReply && typeof body.autoReply === 'object'
    ? saveAutoReplyConfig(body.autoReply)
    : readAutoReplyConfig()
  const status = await getWhatsAppStatus()
  return NextResponse.json({ ok: true, ...status, provider: saved.provider, autoReply })
}

export async function POST(req: NextRequest) {
  const body = await req.json().catch(() => ({}))
  const action = String(body.action || 'send')

  if (action === 'connect') {
    const status = await connectWhatsApp({
      forceFresh: Boolean(body.forceFresh),
      pairingPhone: typeof body.pairingPhone === 'string' ? body.pairingPhone : undefined,
    })
    return NextResponse.json(status)
  }

  if (action === 'disconnect') {
    const status = await disconnectWhatsApp()
    return NextResponse.json(status)
  }

  if (action === 'simulate_reply') {
    const inboundText = String(body.inboundText || '').trim()
    if (!inboundText) {
      return NextResponse.json({ error: 'Digite uma mensagem de teste do cliente.' }, { status: 400 })
    }
    const cfg = body.configOverride && typeof body.configOverride === 'object'
      ? { ...readAutoReplyConfig(), ...body.configOverride }
      : readAutoReplyConfig()
    const lead = typeof body.leadId === 'string' && body.leadId ? getLeadById(body.leadId) : undefined
    const resolved = !lead && typeof body.phone === 'string' && body.phone
      ? resolveContactLeadAndSent('', body.phone)
      : { lead, sentRecord: undefined }

    const generated = await generateAutoReplyText({
      inboundText,
      pushName: typeof body.leadName === 'string' ? body.leadName : resolved.lead?.name,
      lead: resolved.lead,
      sentRecord: resolved.sentRecord,
      history: [],
      config: cfg,
    })

    return NextResponse.json({
      ok: true,
      replyText: generated.text,
      source: generated.source,
      isOptOut: generated.isOptOut,
      matchedLeadName: resolved.lead?.name || resolved.sentRecord?.leadName || null,
    })
  }

  if (action === 'manual_reply') {
    const text = String(body.text || '').trim()
    const phone = String(body.phone || '').trim()
    const jid = String(body.jid || '').trim()
    if (!text || (!phone && !jid)) {
      return NextResponse.json({ error: 'Destinatário e texto são obrigatórios.' }, { status: 400 })
    }
    const sendRes = await sendDirectWhatsAppReply({ jid, phone, text })
    if (!sendRes.ok) {
      return NextResponse.json(sendRes, { status: 400 })
    }
    const resolved = resolveContactLeadAndSent(jid, phone)
    appendWhatsAppReply({
      jid: sendRes.jid || jid || phone,
      phone: phone || jid.split('@')[0] || '',
      leadId: resolved.lead?.id || resolved.sentRecord?.leadId,
      leadName: resolved.lead?.name || resolved.sentRecord?.leadName,
      direction: 'out',
      text,
      autoReplied: false,
      provider: sendRes.provider,
      source: 'manual',
    })
    return NextResponse.json(sendRes)
  }

  if (action === 'clear_replies') {
    clearWhatsAppReplies()
    return NextResponse.json({ ok: true })
  }

  if (action === 'send' || action === 'test') {
    const phone = String(body.phone || '').trim()
    const text = String(body.text || '').trim()
    if (!phone || !text) {
      return NextResponse.json({ error: 'Telefone e texto são obrigatórios.' }, { status: 400 })
    }

    const isTest = action === 'test'
    const lead = typeof body.leadId === 'string' && body.leadId ? getLeadById(body.leadId) : undefined

    const result = await sendWhatsAppMessage({
      phone,
      whatsapp: typeof body.whatsapp === 'string' ? body.whatsapp : lead?.whatsapp,
      text,
      leadId: lead?.id || (typeof body.leadId === 'string' ? body.leadId : undefined),
      placeId: typeof body.placeId === 'string' ? body.placeId : lead?.placeId,
      cid: typeof body.cid === 'string' ? body.cid : lead?.cid,
      leadName: typeof body.leadName === 'string' ? body.leadName : lead?.name,
      city: typeof body.city === 'string' ? body.city : lead?.city,
      publishedUrl: typeof body.publishedUrl === 'string' ? body.publishedUrl : lead?.outputs?.publishedUrl,
      forceResend: Boolean(body.forceResend),
      isTest,
    })

    if (lead && !result.alreadySent) {
      updateLead(lead.id, {
        stage: result.ok && lead.stage === 'novo' ? 'contatado' : lead.stage,
        outputs: {
          ...lead.outputs,
          whatsappSentAt: result.ok ? new Date().toISOString() : lead.outputs.whatsappSentAt,
          whatsappStatus: result.ok ? 'sent' : (result.noWhatsApp ? 'no_whatsapp' : 'failed'),
          whatsappError: result.ok ? undefined : result.error,
        },
      })
    }

    if (!result.ok) {
      const status = result.alreadySent ? 409 : result.noWhatsApp ? 422 : 400
      return NextResponse.json(result, { status })
    }
    return NextResponse.json(result)
  }

  return NextResponse.json({ error: 'Ação inválida.' }, { status: 400 })
}
