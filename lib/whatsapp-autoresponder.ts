import crypto from 'crypto'
import fs from 'fs'
import path from 'path'
import { generateAiText } from './ai-generator'
import { getAllLeads, getLeadById, updateLead } from './db'
import { findSentMessage, normalizePhoneMatchKey } from './sent-history'
import { getServiceBySlug } from './services'
import type { Lead, SentRecord } from './types'

export type AutoReplyMode = 'ai' | 'fixed' | 'ai_with_fallback'

export interface AutoReplyConfig {
  enabled: boolean
  mode: AutoReplyMode
  onlyProspects: boolean
  promptInstructions: string
  fixedTemplate: string
  delayMinSec: number
  delayMaxSec: number
  maxRepliesPerContact: number
  debounceMs: number
}

export interface WhatsAppReplyEntry {
  id: string
  messageId?: string
  jid: string
  phone: string
  pushName?: string
  leadId?: string
  leadName?: string
  direction: 'in' | 'out'
  text: string
  autoReplied?: boolean
  provider: string
  source: 'baileys' | 'webhook' | 'simulation' | 'manual'
  timestamp: string
  error?: string
}

export interface IncomingWhatsAppPayload {
  messageId?: string
  jid: string
  phone: string
  pushName?: string
  text: string
  source: 'baileys' | 'webhook' | 'simulation'
  provider: string
}

export type DirectReplySender = (replyText: string) => Promise<{ ok: boolean; jid?: string; provider?: string; error?: string }>

const DATA_DIR = path.join(process.cwd(), 'data')
const AR_CONFIG_FILE = path.join(DATA_DIR, 'whatsapp-autoreply.json')
const AR_LOG_FILE = path.join(DATA_DIR, 'whatsapp-replies.json')

const DEFAULT_CONFIG: AutoReplyConfig = {
  enabled: false,
  mode: 'ai_with_fallback',
  onlyProspects: true,
  promptInstructions:
    'Você é um consultor comercial cordial respondendo pelo WhatsApp. Seja natural, objetivo e breve (2 a 4 linhas curtas), em português do Brasil.\n' +
    '- Se enviamos uma prévia de site, reforce que é um modelo sem compromisso e podemos personalizar tudo (cores, fotos reais, serviços, textos e domínio próprio).\n' +
    '- Se perguntar preço/valores, diga que temos planos acessíveis sob medida conforme o escopo e convide para alinhar rápido por aqui ou uma call de 10 min.\n' +
    '- Se demonstrar interesse ("sim", "quero", "pode", "como funciona"), proponha o próximo passo prático.\n' +
    '- Se recusar ou pedir para parar de mandar mensagem, agradeça com educação e encerre sem insistir.',
  fixedTemplate:
    'Olá! Obrigado pelo retorno sobre {nome}! A prévia que montamos é apenas um modelo sem compromisso — dá para personalizar fotos, serviços, textos e domínio próprio{link_frase}. O que você gostaria de saber ou ajustar primeiro?',
  delayMinSec: 4,
  delayMaxSec: 10,
  maxRepliesPerContact: 4,
  debounceMs: 3500,
}

type DebounceBucket = {
  timer?: ReturnType<typeof setTimeout>
  texts: string[]
  latestPayload: IncomingWhatsAppPayload
  sendFn: DirectReplySender
}

type AutoResponderGlobal = {
  handledMsgIds: Set<string>
  buckets: Map<string, DebounceBucket>
  optOutKeys: Set<string>
}

const g = globalThis as unknown as { __seekerWaAutoResponder?: AutoResponderGlobal }
if (!g.__seekerWaAutoResponder) {
  g.__seekerWaAutoResponder = {
    handledMsgIds: new Set(),
    buckets: new Map(),
    optOutKeys: new Set(),
  }
}

function getArState(): AutoResponderGlobal {
  return g.__seekerWaAutoResponder!
}

function ensureDir() {
  if (!fs.existsSync(DATA_DIR)) fs.mkdirSync(DATA_DIR, { recursive: true })
}

export function readAutoReplyConfig(): AutoReplyConfig {
  try {
    if (fs.existsSync(AR_CONFIG_FILE)) {
      const parsed = JSON.parse(fs.readFileSync(AR_CONFIG_FILE, 'utf-8')) as Partial<AutoReplyConfig>
      return {
        enabled: Boolean(parsed.enabled),
        mode: parsed.mode === 'ai' || parsed.mode === 'fixed' || parsed.mode === 'ai_with_fallback' ? parsed.mode : DEFAULT_CONFIG.mode,
        onlyProspects: parsed.onlyProspects !== undefined ? Boolean(parsed.onlyProspects) : DEFAULT_CONFIG.onlyProspects,
        promptInstructions: typeof parsed.promptInstructions === 'string' && parsed.promptInstructions.trim()
          ? parsed.promptInstructions
          : DEFAULT_CONFIG.promptInstructions,
        fixedTemplate: typeof parsed.fixedTemplate === 'string' && parsed.fixedTemplate.trim()
          ? parsed.fixedTemplate
          : DEFAULT_CONFIG.fixedTemplate,
        delayMinSec: typeof parsed.delayMinSec === 'number' ? Math.max(1, Math.min(60, parsed.delayMinSec)) : DEFAULT_CONFIG.delayMinSec,
        delayMaxSec: typeof parsed.delayMaxSec === 'number' ? Math.max(2, Math.min(120, parsed.delayMaxSec)) : DEFAULT_CONFIG.delayMaxSec,
        maxRepliesPerContact: typeof parsed.maxRepliesPerContact === 'number'
          ? Math.max(1, Math.min(20, parsed.maxRepliesPerContact))
          : DEFAULT_CONFIG.maxRepliesPerContact,
        debounceMs: typeof parsed.debounceMs === 'number' ? Math.max(0, Math.min(15000, parsed.debounceMs)) : DEFAULT_CONFIG.debounceMs,
      }
    }
  } catch {
    // Fallback default
  }
  return { ...DEFAULT_CONFIG }
}

export function saveAutoReplyConfig(updates: Partial<AutoReplyConfig>): AutoReplyConfig {
  ensureDir()
  const current = readAutoReplyConfig()
  const delayMin = typeof updates.delayMinSec === 'number'
    ? Math.max(1, Math.min(60, Math.round(updates.delayMinSec)))
    : current.delayMinSec
  const delayMax = typeof updates.delayMaxSec === 'number'
    ? Math.max(delayMin, Math.min(120, Math.round(updates.delayMaxSec)))
    : Math.max(delayMin, current.delayMaxSec)

  const next: AutoReplyConfig = {
    enabled: typeof updates.enabled === 'boolean' ? updates.enabled : current.enabled,
    mode: updates.mode === 'ai' || updates.mode === 'fixed' || updates.mode === 'ai_with_fallback' ? updates.mode : current.mode,
    onlyProspects: typeof updates.onlyProspects === 'boolean' ? updates.onlyProspects : current.onlyProspects,
    promptInstructions: typeof updates.promptInstructions === 'string' ? updates.promptInstructions.trim() : current.promptInstructions,
    fixedTemplate: typeof updates.fixedTemplate === 'string' ? updates.fixedTemplate.trim() : current.fixedTemplate,
    delayMinSec: delayMin,
    delayMaxSec: delayMax,
    maxRepliesPerContact: typeof updates.maxRepliesPerContact === 'number'
      ? Math.max(1, Math.min(20, Math.round(updates.maxRepliesPerContact)))
      : current.maxRepliesPerContact,
    debounceMs: typeof updates.debounceMs === 'number'
      ? Math.max(0, Math.min(15000, Math.round(updates.debounceMs)))
      : current.debounceMs,
  }
  fs.writeFileSync(AR_CONFIG_FILE, JSON.stringify(next, null, 2))
  return next
}

export function readWhatsAppReplies(): WhatsAppReplyEntry[] {
  ensureDir()
  if (!fs.existsSync(AR_LOG_FILE)) return []
  try {
    const rows = JSON.parse(fs.readFileSync(AR_LOG_FILE, 'utf-8'))
    return Array.isArray(rows) ? (rows as WhatsAppReplyEntry[]) : []
  } catch {
    return []
  }
}

export function clearWhatsAppReplies() {
  ensureDir()
  fs.writeFileSync(AR_LOG_FILE, '[]')
}

export function appendWhatsAppReply(entry: Omit<WhatsAppReplyEntry, 'id' | 'timestamp'> & { timestamp?: string }): WhatsAppReplyEntry {
  const full: WhatsAppReplyEntry = {
    ...entry,
    id: crypto.randomUUID(),
    timestamp: entry.timestamp || new Date().toISOString(),
  }
  const current = readWhatsAppReplies()
  const next = [full, ...current]
  if (next.length > 1000) next.length = 1000
  fs.writeFileSync(AR_LOG_FILE, JSON.stringify(next, null, 2))
  return full
}

function getContactKey(jid: string, phone: string): string {
  const pKey = normalizePhoneMatchKey(phone)
  if (pKey) return pKey
  return jid || phone
}

export function resolveContactLeadAndSent(jid: string, phone: string): { lead?: Lead; sentRecord?: SentRecord } {
  const sent = findSentMessage({ jid, phone })
  let lead: Lead | undefined = sent.record?.leadId ? getLeadById(sent.record.leadId) : undefined

  if (!lead) {
    const pKey = normalizePhoneMatchKey(phone)
    if (pKey) {
      const leads = getAllLeads()
      lead = leads.find(l => normalizePhoneMatchKey(l.whatsapp) === pKey || normalizePhoneMatchKey(l.phone) === pKey)
    }
  }
  return { lead, sentRecord: sent.record }
}

function buildTemplateReply(
  template: string,
  opts: { nome: string; cidade: string; link?: string }
): string {
  const linkFrase = opts.link ? ` (link da prévia: ${opts.link})` : ''
  return template
    .replace(/\{nome\}/gi, opts.nome)
    .replace(/\{cidade\}/gi, opts.cidade)
    .replace(/\{link_frase\}/gi, linkFrase)
    .replace(/\{link\}/gi, opts.link || '')
    .trim()
}

const OPT_OUT_RE = /(pare de mandar|para de mandar|não tenho interesse|nao tenho interesse|não quero|nao quero|tire meu n[uú]mero|remova meu n[uú]mero|sair da lista|stop|spam)/i

export async function generateAutoReplyText(params: {
  inboundText: string
  pushName?: string
  lead?: Lead
  sentRecord?: SentRecord
  history: WhatsAppReplyEntry[]
  config: AutoReplyConfig
}): Promise<{ text: string; source: 'ai' | 'template'; isOptOut: boolean }> {
  const { inboundText, pushName, lead, sentRecord, history, config } = params
  const isOptOut = OPT_OUT_RE.test(inboundText)
  const leadName = lead?.name || sentRecord?.leadName || pushName || 'você'
  const city = lead?.city || sentRecord?.city || 'sua região'
  const publishedUrl = lead?.outputs?.publishedUrl || sentRecord?.publishedUrl
  const serviceName = lead?.service ? getServiceBySlug(lead.service)?.nome : undefined

  if (config.mode === 'fixed') {
    if (isOptOut) {
      return {
        text: 'Perfeito, peço desculpas pelo incômodo! Não enviaremos mais mensagens por aqui. Bom trabalho!',
        source: 'template',
        isOptOut: true,
      }
    }
    return {
      text: buildTemplateReply(config.fixedTemplate, { nome: leadName, cidade: city, link: publishedUrl }),
      source: 'template',
      isOptOut: false,
    }
  }

  const convoSnippet = history
    .slice(0, 6)
    .reverse()
    .map(m => `${m.direction === 'in' ? 'Cliente' : 'Você'}: ${m.text}`)
    .join('\n')

  const prompt = `Você está respondendo um contato comercial no WhatsApp em nome do dono desta conta.

Instruções principais do usuário:
${config.promptInstructions}

Contexto do estabelecimento/contato:
- Nome: ${leadName}${lead?.category ? ` (${lead.category})` : ''}
- Cidade: ${city}
${serviceName ? `- Serviço oferecido na abordagem: ${serviceName}` : ''}
${publishedUrl ? `- Prévia do site enviada anteriormente: ${publishedUrl}` : ''}
${lead?.outputs?.message ? `- Primeira mensagem que enviamos:\n"""${lead.outputs.message.slice(0, 500)}"""` : ''}
${convoSnippet ? `- Histórico recente desta conversa:\n${convoSnippet}` : ''}

Mensagem(ns) recém-recebida(s) do cliente:
"""${inboundText}"""

Regras obrigatórias de saída:
- Escreva APENAS o texto da resposta pronto para enviar no WhatsApp, sem aspas, sem prefácios e sem explicações.
- Máximo 4 linhas curtas, tom humano, educado e direto (português brasileiro).
- Use *negrito* simples estilo WhatsApp se destacar algo (nunca **duplo**).
- Se o cliente recusar ou pedir para parar, apenas agradeça com cordialidade e encerre.${isOptOut ? '\nATENÇÃO: o cliente pediu para parar / recusou. Agradeça educadamente e encerre sem vender nada.' : ''}`

  const aiRaw = await generateAiText(prompt)
  if (aiRaw) {
    const clean = aiRaw
      .replace(/^["'`]+|["'`]+$/g, '')
      .replace(/\*\*([^*]+)\*\*/g, '*$1*')
      .trim()
    if (clean) {
      return { text: clean, source: 'ai', isOptOut }
    }
  }

  if (isOptOut) {
    return {
      text: 'Entendido, desculpe o incômodo! Não enviaremos novas mensagens. Sucesso por aí!',
      source: 'template',
      isOptOut: true,
    }
  }

  if (config.mode === 'ai') {
    return { text: '', source: 'template', isOptOut: false }
  }

  return {
    text: buildTemplateReply(config.fixedTemplate, { nome: leadName, cidade: city, link: publishedUrl }),
    source: 'template',
    isOptOut: false,
  }
}

export async function handleIncomingWhatsAppMessage(
  payload: IncomingWhatsAppPayload,
  sendFn: DirectReplySender
): Promise<{ handled: boolean; replySent?: boolean; replyText?: string; reason?: string }> {
  const st = getArState()
  if (payload.messageId) {
    if (st.handledMsgIds.has(payload.messageId)) {
      return { handled: false, reason: 'duplicate_message_id' }
    }
    if (st.handledMsgIds.size > 3000) st.handledMsgIds.clear()
    st.handledMsgIds.add(payload.messageId)
  }

  const contactKey = getContactKey(payload.jid, payload.phone)
  const { lead, sentRecord } = resolveContactLeadAndSent(payload.jid, payload.phone)

  // Always log inbound message and update CRM stage to 'respondeu'
  appendWhatsAppReply({
    messageId: payload.messageId,
    jid: payload.jid,
    phone: payload.phone,
    pushName: payload.pushName,
    leadId: lead?.id || sentRecord?.leadId,
    leadName: lead?.name || sentRecord?.leadName || payload.pushName,
    direction: 'in',
    text: payload.text,
    provider: payload.provider,
    source: payload.source,
  })

  if (lead && (lead.stage === 'novo' || lead.stage === 'contatado')) {
    updateLead(lead.id, { stage: 'respondeu' })
  }

  const cfg = readAutoReplyConfig()
  if (!cfg.enabled) {
    return { handled: true, replySent: false, reason: 'auto_reply_disabled' }
  }
  if (cfg.onlyProspects && !lead && !sentRecord) {
    return { handled: true, replySent: false, reason: 'not_a_prospect' }
  }
  if (st.optOutKeys.has(contactKey)) {
    return { handled: true, replySent: false, reason: 'contact_opted_out' }
  }

  const allReplies = readWhatsAppReplies()
  const contactHistory = allReplies.filter(r => getContactKey(r.jid, r.phone) === contactKey)
  const sentCountSoFar = contactHistory.filter(r => r.direction === 'out' && r.autoReplied).length
  if (sentCountSoFar >= cfg.maxRepliesPerContact) {
    return { handled: true, replySent: false, reason: 'max_replies_reached' }
  }

  const executeReplyForText = async (combinedText: string, activePayload: IncomingWhatsAppPayload, activeSendFn: DirectReplySender) => {
    const freshCfg = readAutoReplyConfig()
    if (!freshCfg.enabled) return { ok: false, reason: 'disabled_during_debounce' }

    const latestReplies = readWhatsAppReplies().filter(r => getContactKey(r.jid, r.phone) === contactKey)
    const { lead: freshLead, sentRecord: freshSent } = resolveContactLeadAndSent(activePayload.jid, activePayload.phone)

    const generated = await generateAutoReplyText({
      inboundText: combinedText,
      pushName: activePayload.pushName,
      lead: freshLead,
      sentRecord: freshSent,
      history: latestReplies,
      config: freshCfg,
    })

    if (!generated.text) {
      return { ok: false, reason: 'ai_unavailable' }
    }
    if (generated.isOptOut) {
      st.optOutKeys.add(contactKey)
    }

    const waitSec = freshCfg.delayMinSec + Math.floor(Math.random() * Math.max(1, freshCfg.delayMaxSec - freshCfg.delayMinSec + 1))
    if (activePayload.source !== 'simulation') {
      await new Promise(resolve => setTimeout(resolve, waitSec * 1000))
    }

    const sendRes = await activeSendFn(generated.text)
    appendWhatsAppReply({
      jid: sendRes.jid || activePayload.jid,
      phone: activePayload.phone,
      pushName: activePayload.pushName,
      leadId: freshLead?.id || freshSent?.leadId,
      leadName: freshLead?.name || freshSent?.leadName || activePayload.pushName,
      direction: 'out',
      text: generated.text,
      autoReplied: sendRes.ok,
      provider: sendRes.provider || activePayload.provider,
      source: activePayload.source,
      error: sendRes.ok ? undefined : sendRes.error,
    })

    return { ok: sendRes.ok, replyText: generated.text, error: sendRes.error }
  }

  if (payload.source === 'simulation' || cfg.debounceMs <= 0) {
    const res = await executeReplyForText(payload.text, payload, sendFn)
    return {
      handled: true,
      replySent: res.ok,
      replyText: res.replyText,
      reason: res.ok ? 'replied' : res.error || res.reason,
    }
  }

  // Debounce multiple consecutive inbound messages from the same prospect before replying once
  const existingBucket = st.buckets.get(contactKey)
  if (existingBucket?.timer) {
    clearTimeout(existingBucket.timer)
    existingBucket.texts.push(payload.text)
    existingBucket.latestPayload = payload
    existingBucket.sendFn = sendFn
  } else {
    st.buckets.set(contactKey, {
      texts: [payload.text],
      latestPayload: payload,
      sendFn,
    })
  }

  const bucket = st.buckets.get(contactKey)!
  bucket.timer = setTimeout(() => {
    st.buckets.delete(contactKey)
    const combined = bucket.texts.join('\n')
    void executeReplyForText(combined, bucket.latestPayload, bucket.sendFn)
  }, cfg.debounceMs)

  return { handled: true, replySent: false, reason: 'queued_for_debounce' }
}
