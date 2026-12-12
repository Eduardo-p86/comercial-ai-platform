import fs from 'fs'
import path from 'path'
import type { WASocket } from '@whiskeysockets/baileys'
import type { SentRecord } from './types'
import { findSentMessage, recordSentMessage } from './sent-history'
import { handleIncomingWhatsAppMessage } from './whatsapp-autoresponder'

export type WhatsAppProvider = 'baileys' | 'evolution' | 'zapi' | 'webhook' | 'meta'

export interface WhatsAppConfig {
  provider: WhatsAppProvider
  evolutionUrl?: string
  evolutionInstance?: string
  evolutionApiKey?: string
  zapiInstanceId?: string
  zapiToken?: string
  zapiClientToken?: string
  webhookUrl?: string
  webhookAuthHeader?: string
  metaPhoneNumberId?: string
  metaAccessToken?: string
  metaTemplateName?: string
  metaTemplateLang?: string
}

export interface WhatsAppStatus {
  provider: WhatsAppProvider
  configured: boolean
  connected: boolean
  status: 'disconnected' | 'connecting' | 'qr' | 'connected'
  qrDataUrl?: string
  pairingCode?: string
  mePhone?: string
  meName?: string
  lastError?: string
}

export interface WhatsAppSendResult {
  ok: boolean
  provider: WhatsAppProvider
  jid?: string
  noWhatsApp?: boolean
  alreadySent?: boolean
  alreadySentReason?: string
  previousRecord?: SentRecord
  error?: string
}

type WaRuntime = {
  sock: WASocket | null
  status: 'disconnected' | 'connecting' | 'qr' | 'connected'
  qrDataUrl?: string
  pairingCode?: string
  meJid?: string
  mePhone?: string
  meName?: string
  lastError?: string
  connectPromise: Promise<void> | null
  manualDisconnect: boolean
  reconnectTimer?: ReturnType<typeof setTimeout>
  autoBootAttempted?: boolean
}

const DATA_DIR = path.join(process.cwd(), 'data')
const WA_CONFIG_FILE = path.join(DATA_DIR, 'whatsapp-config.json')
const WA_AUTH_DIR = path.join(DATA_DIR, 'wa-auth')

const g = globalThis as unknown as { __seekerWaRuntime?: WaRuntime }
if (!g.__seekerWaRuntime) {
  g.__seekerWaRuntime = {
    sock: null,
    status: 'disconnected',
    connectPromise: null,
    manualDisconnect: false,
  }
}

function getRuntime(): WaRuntime {
  return g.__seekerWaRuntime!
}

export function readWhatsAppConfig(): WhatsAppConfig {
  try {
    if (fs.existsSync(WA_CONFIG_FILE)) {
      const parsed = JSON.parse(fs.readFileSync(WA_CONFIG_FILE, 'utf-8')) as Partial<WhatsAppConfig>
      return {
        provider: parsed.provider || 'baileys',
        evolutionUrl: parsed.evolutionUrl || '',
        evolutionInstance: parsed.evolutionInstance || '',
        evolutionApiKey: parsed.evolutionApiKey || '',
        zapiInstanceId: parsed.zapiInstanceId || '',
        zapiToken: parsed.zapiToken || '',
        zapiClientToken: parsed.zapiClientToken || '',
        webhookUrl: parsed.webhookUrl || '',
        webhookAuthHeader: parsed.webhookAuthHeader || '',
        metaPhoneNumberId: parsed.metaPhoneNumberId || '',
        metaAccessToken: parsed.metaAccessToken || '',
        metaTemplateName: parsed.metaTemplateName || '',
        metaTemplateLang: parsed.metaTemplateLang || 'pt_BR',
      }
    }
  } catch {
    // Fallback default
  }
  return { provider: 'baileys' }
}

export function saveWhatsAppConfig(updates: Partial<WhatsAppConfig>): WhatsAppConfig {
  if (!fs.existsSync(DATA_DIR)) fs.mkdirSync(DATA_DIR, { recursive: true })
  const current = readWhatsAppConfig()
  const next: WhatsAppConfig = { ...current }

  if (updates.provider) next.provider = updates.provider
  if (typeof updates.evolutionUrl === 'string') next.evolutionUrl = updates.evolutionUrl.trim().replace(/\/+$/, '')
  if (typeof updates.evolutionInstance === 'string') next.evolutionInstance = updates.evolutionInstance.trim()
  if (typeof updates.evolutionApiKey === 'string' && updates.evolutionApiKey.trim()) next.evolutionApiKey = updates.evolutionApiKey.trim()
  if (typeof updates.zapiInstanceId === 'string') next.zapiInstanceId = updates.zapiInstanceId.trim()
  if (typeof updates.zapiToken === 'string' && updates.zapiToken.trim()) next.zapiToken = updates.zapiToken.trim()
  if (typeof updates.zapiClientToken === 'string') next.zapiClientToken = updates.zapiClientToken.trim()
  if (typeof updates.webhookUrl === 'string') next.webhookUrl = updates.webhookUrl.trim()
  if (typeof updates.webhookAuthHeader === 'string') next.webhookAuthHeader = updates.webhookAuthHeader.trim()
  if (typeof updates.metaPhoneNumberId === 'string') next.metaPhoneNumberId = updates.metaPhoneNumberId.trim()
  if (typeof updates.metaAccessToken === 'string' && updates.metaAccessToken.trim()) next.metaAccessToken = updates.metaAccessToken.trim()
  if (typeof updates.metaTemplateName === 'string') next.metaTemplateName = updates.metaTemplateName.trim()
  if (typeof updates.metaTemplateLang === 'string') next.metaTemplateLang = updates.metaTemplateLang.trim() || 'pt_BR'

  fs.writeFileSync(WA_CONFIG_FILE, JSON.stringify(next, null, 2))
  return readWhatsAppConfig()
}

export function hasSavedBaileysSession(): boolean {
  try {
    const credsPath = path.join(WA_AUTH_DIR, 'creds.json')
    if (!fs.existsSync(credsPath)) return false
    const creds = JSON.parse(fs.readFileSync(credsPath, 'utf-8')) as { registered?: boolean }
    return Boolean(creds.registered)
  } catch {
    return false
  }
}

function clearBaileysAuthFiles() {
  try {
    if (fs.existsSync(WA_AUTH_DIR)) {
      fs.rmSync(WA_AUTH_DIR, { recursive: true, force: true })
    }
  } catch {
    // Ignore cleanup errors
  }
}

export function buildBrPhoneCandidates(rawPhone: string): string[] {
  let digits = rawPhone.replace(/\D/g, '')
  if (!digits) return []
  if (digits.startsWith('0') && digits.length >= 11) digits = digits.slice(1)

  let local = digits
  if (digits.startsWith('55') && digits.length >= 12) {
    local = digits.slice(2)
  } else if (digits.length === 10 || digits.length === 11) {
    local = digits
    digits = `55${digits}`
  }

  const out: string[] = [digits]
  if (digits.startsWith('55') && local.length === 11 && local[2] === '9') {
    // Try both with 9th digit and without 9th digit (older Brazilian WA accounts)
    out.push(`55${local.slice(0, 2)}${local.slice(3)}`)
  } else if (digits.startsWith('55') && local.length === 10 && ['6', '7', '8', '9'].includes(local[2])) {
    out.unshift(`55${local.slice(0, 2)}9${local.slice(2)}`)
  }
  return Array.from(new Set(out))
}

async function sleep(ms: number) {
  return new Promise(resolve => setTimeout(resolve, ms))
}

function extractBaileysInboundText(rawMessage: unknown): string {
  if (!rawMessage || typeof rawMessage !== 'object') return ''
  const msg = rawMessage as Record<string, unknown>
  const nestedEphemeral = msg.ephemeralMessage as { message?: unknown } | undefined
  if (nestedEphemeral?.message) return extractBaileysInboundText(nestedEphemeral.message)
  const nestedViewOnce = (msg.viewOnceMessage || msg.viewOnceMessageV2) as { message?: unknown } | undefined
  if (nestedViewOnce?.message) return extractBaileysInboundText(nestedViewOnce.message)

  if (typeof msg.conversation === 'string') return msg.conversation.trim()
  const ext = msg.extendedTextMessage as { text?: string } | undefined
  if (typeof ext?.text === 'string') return ext.text.trim()
  const img = msg.imageMessage as { caption?: string } | undefined
  if (typeof img?.caption === 'string') return img.caption.trim()
  const vid = msg.videoMessage as { caption?: string } | undefined
  if (typeof vid?.caption === 'string') return vid.caption.trim()
  const doc = msg.documentMessage as { caption?: string } | undefined
  if (typeof doc?.caption === 'string') return doc.caption.trim()
  const btn = msg.buttonsResponseMessage as { selectedDisplayText?: string } | undefined
  if (typeof btn?.selectedDisplayText === 'string') return btn.selectedDisplayText.trim()
  const lst = msg.listResponseMessage as { title?: string } | undefined
  if (typeof lst?.title === 'string') return lst.title.trim()
  return ''
}

async function startBaileysSocket(opts?: { forceFresh?: boolean; pairingPhone?: string }): Promise<void> {
  const rt = getRuntime()

  if (opts?.forceFresh) {
    rt.manualDisconnect = true
    if (rt.reconnectTimer) {
      clearTimeout(rt.reconnectTimer)
      rt.reconnectTimer = undefined
    }
    try {
      await rt.sock?.end(undefined)
    } catch { /* ignore */ }
    rt.sock = null
    clearBaileysAuthFiles()
    rt.status = 'disconnected'
    rt.qrDataUrl = undefined
    rt.pairingCode = undefined
    rt.meJid = undefined
    rt.mePhone = undefined
    rt.meName = undefined
    rt.lastError = undefined
  }

  if (rt.status === 'connected' && rt.sock && !opts?.forceFresh) {
    return
  }
  if (rt.connectPromise) {
    return rt.connectPromise
  }

  rt.manualDisconnect = false
  rt.status = 'connecting'
  rt.lastError = undefined

  rt.connectPromise = (async () => {
    try {
      if (!fs.existsSync(WA_AUTH_DIR)) fs.mkdirSync(WA_AUTH_DIR, { recursive: true })

      const baileys = await import('@whiskeysockets/baileys')
      const makeWASocket = baileys.default
      const {
        useMultiFileAuthState,
        fetchLatestWaWebVersion,
        fetchLatestBaileysVersion,
        makeCacheableSignalKeyStore,
        DisconnectReason,
        Browsers,
      } = baileys

      const pinoMod = await import('pino')
      const pino = pinoMod.default
      const QRCodeMod = await import('qrcode')
      const QRCode = QRCodeMod.default

      const logger = pino({ level: 'silent' })
      const { state, saveCreds } = await useMultiFileAuthState(WA_AUTH_DIR)

      let version: [number, number, number] = [2, 3000, 1027934701]
      try {
        const waVer = await fetchLatestWaWebVersion()
        if (Array.isArray(waVer?.version) && waVer.version.length === 3) {
          version = waVer.version
        } else {
          const bVer = await fetchLatestBaileysVersion()
          if (Array.isArray(bVer?.version) && bVer.version.length === 3) version = bVer.version
        }
      } catch {
        // Use fallback WA Web version
      }

      const sock = makeWASocket({
        version,
        logger,
        auth: {
          creds: state.creds,
          keys: makeCacheableSignalKeyStore(state.keys, logger),
        },
        browser: Browsers.ubuntu('Chrome'),
        markOnlineOnConnect: false,
        syncFullHistory: false,
        shouldSyncHistoryMessage: () => false,
        generateHighQualityLinkPreview: false,
        connectTimeoutMs: 25000,
      })

      rt.sock = sock

      sock.ev.on('creds.update', saveCreds)

      sock.ev.on('connection.update', async update => {
        if (rt.sock !== sock) return

        if (update.qr) {
          try {
            rt.qrDataUrl = await QRCode.toDataURL(update.qr, { width: 320, margin: 2 })
            rt.status = 'qr'
            rt.lastError = undefined
          } catch {
            rt.lastError = 'Falha ao gerar imagem do QR Code.'
          }
        }

        if (update.connection === 'open') {
          rt.status = 'connected'
          rt.qrDataUrl = undefined
          rt.pairingCode = undefined
          rt.lastError = undefined
          const rawJid = sock.user?.id || ''
          rt.meJid = rawJid
          rt.mePhone = rawJid.split('@')[0]?.split(':')[0] || ''
          rt.meName = sock.user?.name || ''
        }

        if (update.connection === 'close') {
          const err = update.lastDisconnect?.error as { output?: { statusCode?: number }; message?: string } | undefined
          const statusCode = err?.output?.statusCode
          const loggedOut = statusCode === DisconnectReason.loggedOut || statusCode === 401 || statusCode === 403

          rt.sock = null
          rt.qrDataUrl = undefined

          if (rt.manualDisconnect) {
            rt.status = 'disconnected'
            return
          }

          if (loggedOut) {
            clearBaileysAuthFiles()
            rt.status = 'disconnected'
            rt.meJid = undefined
            rt.mePhone = undefined
            rt.meName = undefined
            rt.lastError = 'Sessão do WhatsApp foi desconectada no celular. Gere um novo QR Code.'
            return
          }

          rt.status = 'connecting'
          const delayMs = statusCode === DisconnectReason.restartRequired ? 400 : 2500
          if (rt.reconnectTimer) clearTimeout(rt.reconnectTimer)
          rt.reconnectTimer = setTimeout(() => {
            rt.reconnectTimer = undefined
            void startBaileysSocket()
          }, delayMs)
        }
      })

      sock.ev.on('messages.upsert', async upsert => {
        if (rt.sock !== sock || upsert.type !== 'notify') return
        for (const m of upsert.messages || []) {
          if (!m?.key || m.key.fromMe) continue
          const remoteJid = m.key.remoteJid || ''
          if (
            !remoteJid
            || remoteJid.endsWith('@g.us')
            || remoteJid === 'status@broadcast'
            || remoteJid.endsWith('@newsletter')
            || remoteJid.endsWith('@broadcast')
          ) {
            continue
          }
          const text = extractBaileysInboundText(m.message)
          if (!text) continue

          const tsSec = Number(m.messageTimestamp || 0)
          if (tsSec > 0 && Date.now() / 1000 - tsSec > 150) continue

          const keyExtra = m.key as { remoteJidAlt?: string; senderPn?: string }
          const preferredJid = remoteJid.endsWith('@lid') && keyExtra.remoteJidAlt
            ? keyExtra.remoteJidAlt
            : (keyExtra.senderPn || remoteJid)
          const phoneDigits = preferredJid.split('@')[0]?.split(':')[0] || ''

          void handleIncomingWhatsAppMessage(
            {
              messageId: m.key.id || undefined,
              jid: remoteJid,
              phone: phoneDigits,
              pushName: m.pushName || undefined,
              text,
              source: 'baileys',
              provider: 'baileys',
            },
            async replyText => sendDirectWhatsAppReply({ jid: remoteJid, phone: phoneDigits, text: replyText })
          )
        }
      })

      if (opts?.pairingPhone && !state.creds.registered) {
        const cleanDigits = buildBrPhoneCandidates(opts.pairingPhone)[0] || opts.pairingPhone.replace(/\D/g, '')
        if (cleanDigits.length >= 10) {
          await sleep(1600)
          if (rt.sock === sock) {
            const code = await sock.requestPairingCode(cleanDigits)
            rt.pairingCode = code
            rt.lastError = undefined
          }
        }
      }
    } catch (err) {
      rt.status = 'disconnected'
      rt.lastError = err instanceof Error ? err.message : 'Falha ao iniciar conexão com o WhatsApp Web.'
    } finally {
      rt.connectPromise = null
    }
  })()

  return rt.connectPromise
}

export async function connectWhatsApp(opts?: { forceFresh?: boolean; pairingPhone?: string }): Promise<WhatsAppStatus> {
  saveWhatsAppConfig({ provider: 'baileys' })
  await startBaileysSocket(opts)

  const rt = getRuntime()
  // Wait briefly for QR code, pairing code, or open connection before responding to UI
  const deadline = Date.now() + 7000
  while (Date.now() < deadline) {
    if (rt.status === 'connected' || rt.qrDataUrl || rt.pairingCode || rt.lastError) break
    await sleep(250)
  }
  return getWhatsAppStatus()
}

export async function disconnectWhatsApp(): Promise<WhatsAppStatus> {
  const rt = getRuntime()
  rt.manualDisconnect = true
  if (rt.reconnectTimer) {
    clearTimeout(rt.reconnectTimer)
    rt.reconnectTimer = undefined
  }
  try {
    if (rt.sock && rt.status === 'connected') {
      await rt.sock.logout().catch(() => {})
    }
    await rt.sock?.end(undefined)
  } catch { /* ignore */ }
  rt.sock = null
  rt.status = 'disconnected'
  rt.qrDataUrl = undefined
  rt.pairingCode = undefined
  rt.meJid = undefined
  rt.mePhone = undefined
  rt.meName = undefined
  rt.lastError = undefined
  clearBaileysAuthFiles()
  return getWhatsAppStatus()
}

export async function getWhatsAppStatus(): Promise<WhatsAppStatus> {
  const cfg = readWhatsAppConfig()
  const rt = getRuntime()

  if (cfg.provider === 'baileys') {
    if (!rt.autoBootAttempted && rt.status === 'disconnected' && !rt.manualDisconnect && hasSavedBaileysSession()) {
      rt.autoBootAttempted = true
      void startBaileysSocket()
      const deadline = Date.now() + 3500
      while (Date.now() < deadline && getRuntime().status === 'connecting') {
        await sleep(200)
      }
    }
    return {
      provider: 'baileys',
      configured: true,
      connected: rt.status === 'connected',
      status: rt.status,
      qrDataUrl: rt.qrDataUrl,
      pairingCode: rt.pairingCode,
      mePhone: rt.mePhone,
      meName: rt.meName,
      lastError: rt.lastError,
    }
  }

  if (cfg.provider === 'evolution') {
    const configured = Boolean(cfg.evolutionUrl && cfg.evolutionInstance && cfg.evolutionApiKey)
    let connected = false
    let lastError: string | undefined
    if (configured) {
      try {
        const res = await fetch(
          `${cfg.evolutionUrl}/instance/connectionState/${encodeURIComponent(cfg.evolutionInstance!)}`,
          {
            headers: { apikey: cfg.evolutionApiKey! },
            signal: AbortSignal.timeout(5000),
          }
        )
        const data = await res.json().catch(() => ({}))
        const state = String(data?.instance?.state || data?.state || '').toLowerCase()
        connected = res.ok && state === 'open'
        if (!res.ok) lastError = `Evolution HTTP ${res.status}`
      } catch (e) {
        lastError = e instanceof Error ? e.message : 'Evolution API inacessível.'
      }
    }
    return {
      provider: 'evolution',
      configured,
      connected,
      status: connected ? 'connected' : 'disconnected',
      lastError,
    }
  }

  if (cfg.provider === 'zapi') {
    const configured = Boolean(cfg.zapiInstanceId && cfg.zapiToken)
    let connected = false
    let lastError: string | undefined
    if (configured) {
      try {
        const res = await fetch(
          `https://api.z-api.io/instances/${encodeURIComponent(cfg.zapiInstanceId!)}/token/${encodeURIComponent(cfg.zapiToken!)}/status`,
          {
            headers: cfg.zapiClientToken ? { 'Client-Token': cfg.zapiClientToken } : undefined,
            signal: AbortSignal.timeout(5000),
          }
        )
        const data = await res.json().catch(() => ({}))
        connected = Boolean(res.ok && data.connected)
        if (!res.ok) lastError = `Z-API HTTP ${res.status}`
      } catch (e) {
        lastError = e instanceof Error ? e.message : 'Z-API inacessível.'
      }
    }
    return {
      provider: 'zapi',
      configured,
      connected,
      status: connected ? 'connected' : 'disconnected',
      lastError,
    }
  }

  if (cfg.provider === 'webhook') {
    const configured = Boolean(cfg.webhookUrl && /^https?:\/\//i.test(cfg.webhookUrl))
    return {
      provider: 'webhook',
      configured,
      connected: configured,
      status: configured ? 'connected' : 'disconnected',
    }
  }

  // Meta Official Cloud API
  const configured = Boolean(cfg.metaPhoneNumberId && cfg.metaAccessToken)
  return {
    provider: 'meta',
    configured,
    connected: configured,
    status: configured ? 'connected' : 'disconnected',
  }
}

function buildAlreadySentMessage(record?: SentRecord, reason?: string): string {
  const when = record?.sentAt ? new Date(record.sentAt).toLocaleString('pt-BR') : 'data anterior'
  const who = record?.leadName || record?.whatsapp || record?.phone || 'este estabelecimento'
  return `Já foi enviada uma mensagem para ${who} em ${when}${reason ? ` (${reason})` : ''}.`
}

export async function sendWhatsAppMessage(params: {
  phone: string
  whatsapp?: string
  text: string
  leadId?: string
  placeId?: string
  cid?: string
  leadName?: string
  city?: string
  publishedUrl?: string
  forceResend?: boolean
  isTest?: boolean
}): Promise<WhatsAppSendResult> {
  const cfg = readWhatsAppConfig()
  const candidates = buildBrPhoneCandidates(params.phone || params.whatsapp || '')
  if (candidates.length === 0) {
    return { ok: false, provider: cfg.provider, noWhatsApp: true, error: 'Número de telefone inválido ou vazio.' }
  }
  const primaryPhone = candidates[0]

  if (!params.isTest && !params.forceResend) {
    const existing = findSentMessage({
      placeId: params.placeId,
      cid: params.cid,
      leadId: params.leadId,
      phone: params.phone,
      whatsapp: params.whatsapp,
      name: params.leadName,
      city: params.city,
    })
    if (existing.alreadySent) {
      return {
        ok: false,
        provider: cfg.provider,
        alreadySent: true,
        alreadySentReason: existing.reason,
        previousRecord: existing.record,
        error: buildAlreadySentMessage(existing.record, existing.reason),
      }
    }
  }

  const recordOnSuccess = (result: WhatsAppSendResult): WhatsAppSendResult => {
    if (result.ok && !params.isTest) {
      recordSentMessage({
        placeId: params.placeId,
        cid: params.cid,
        leadId: params.leadId,
        leadName: params.leadName || params.phone,
        city: params.city || '',
        phone: params.phone,
        whatsapp: params.whatsapp || params.phone,
        jid: result.jid,
        provider: result.provider,
        publishedUrl: params.publishedUrl,
        messagePreview: params.text,
      })
    }
    return result
  }

  if (cfg.provider === 'baileys') {
    const rt = getRuntime()
    if (rt.status !== 'connected' && hasSavedBaileysSession()) {
      await startBaileysSocket()
      const waitEnd = Date.now() + 8000
      while (Date.now() < waitEnd && getRuntime().status === 'connecting') {
        await sleep(250)
      }
    }

    if (rt.status !== 'connected' || !rt.sock) {
      return {
        ok: false,
        provider: 'baileys',
        error: 'WhatsApp não está conectado. Escaneie o QR Code na aba Automação primeiro.',
      }
    }

    try {
      const checks = await rt.sock.onWhatsApp(...candidates)
      const valid = checks?.find(c => c.exists && c.jid)
      if (!valid?.jid) {
        return {
          ok: false,
          provider: 'baileys',
          noWhatsApp: true,
          error: 'Número não possui WhatsApp ativo.',
        }
      }

      if (!params.isTest && !params.forceResend) {
        const jidMatch = findSentMessage({ jid: valid.jid })
        if (jidMatch.alreadySent) {
          return {
            ok: false,
            provider: 'baileys',
            alreadySent: true,
            alreadySentReason: jidMatch.reason,
            previousRecord: jidMatch.record,
            error: buildAlreadySentMessage(jidMatch.record, jidMatch.reason),
          }
        }
      }

      await rt.sock.sendPresenceUpdate('composing', valid.jid).catch(() => {})
      await sleep(900 + Math.floor(Math.random() * 800))
      await rt.sock.sendMessage(valid.jid, { text: params.text })
      await rt.sock.sendPresenceUpdate('paused', valid.jid).catch(() => {})

      return recordOnSuccess({ ok: true, provider: 'baileys', jid: valid.jid })
    } catch (err) {
      return {
        ok: false,
        provider: 'baileys',
        error: err instanceof Error ? err.message : 'Falha ao enviar via Baileys.',
      }
    }
  }

  if (cfg.provider === 'evolution') {
    if (!cfg.evolutionUrl || !cfg.evolutionInstance || !cfg.evolutionApiKey) {
      return { ok: false, provider: 'evolution', error: 'Evolution API não configurada.' }
    }
    try {
      const res = await fetch(
        `${cfg.evolutionUrl}/message/sendText/${encodeURIComponent(cfg.evolutionInstance)}`,
        {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            apikey: cfg.evolutionApiKey,
          },
          body: JSON.stringify({
            number: primaryPhone,
            text: params.text,
            delay: 1200,
          }),
          signal: AbortSignal.timeout(15000),
        }
      )
      const data = await res.json().catch(() => ({}))
      if (!res.ok) {
        return {
          ok: false,
          provider: 'evolution',
          error: data?.response?.message?.[0] || data?.message || `Evolution HTTP ${res.status}`,
        }
      }
      return recordOnSuccess({ ok: true, provider: 'evolution', jid: data?.key?.remoteJid || primaryPhone })
    } catch (e) {
      return { ok: false, provider: 'evolution', error: e instanceof Error ? e.message : 'Erro na Evolution API.' }
    }
  }

  if (cfg.provider === 'zapi') {
    if (!cfg.zapiInstanceId || !cfg.zapiToken) {
      return { ok: false, provider: 'zapi', error: 'Z-API não configurada.' }
    }
    try {
      const res = await fetch(
        `https://api.z-api.io/instances/${encodeURIComponent(cfg.zapiInstanceId)}/token/${encodeURIComponent(cfg.zapiToken)}/send-text`,
        {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            ...(cfg.zapiClientToken ? { 'Client-Token': cfg.zapiClientToken } : {}),
          },
          body: JSON.stringify({
            phone: primaryPhone,
            message: params.text,
          }),
          signal: AbortSignal.timeout(15000),
        }
      )
      const data = await res.json().catch(() => ({}))
      if (!res.ok) {
        return { ok: false, provider: 'zapi', error: data?.error || data?.message || `Z-API HTTP ${res.status}` }
      }
      return recordOnSuccess({ ok: true, provider: 'zapi', jid: primaryPhone })
    } catch (e) {
      return { ok: false, provider: 'zapi', error: e instanceof Error ? e.message : 'Erro na Z-API.' }
    }
  }

  if (cfg.provider === 'webhook') {
    if (!cfg.webhookUrl) {
      return { ok: false, provider: 'webhook', error: 'URL do Webhook / UAZAPI não configurada.' }
    }
    try {
      const headers: Record<string, string> = { 'Content-Type': 'application/json' }
      if (cfg.webhookAuthHeader) headers.Authorization = cfg.webhookAuthHeader
      const res = await fetch(cfg.webhookUrl, {
        method: 'POST',
        headers,
        body: JSON.stringify({
          phone: primaryPhone,
          message: params.text,
          leadName: params.leadName,
          publishedUrl: params.publishedUrl,
        }),
        signal: AbortSignal.timeout(15000),
      })
      if (!res.ok) {
        return { ok: false, provider: 'webhook', error: `Webhook HTTP ${res.status}` }
      }
      return recordOnSuccess({ ok: true, provider: 'webhook', jid: primaryPhone })
    } catch (e) {
      return { ok: false, provider: 'webhook', error: e instanceof Error ? e.message : 'Erro ao chamar Webhook.' }
    }
  }

  // Meta Official Cloud API
  if (!cfg.metaPhoneNumberId || !cfg.metaAccessToken) {
    return { ok: false, provider: 'meta', error: 'Meta Cloud API não configurada.' }
  }
  try {
    const body = cfg.metaTemplateName
      ? {
          messaging_product: 'whatsapp',
          to: primaryPhone,
          type: 'template',
          template: {
            name: cfg.metaTemplateName,
            language: { code: cfg.metaTemplateLang || 'pt_BR' },
            components: [
              {
                type: 'body',
                parameters: [
                  { type: 'text', text: params.leadName || 'parceiro' },
                  ...(params.publishedUrl ? [{ type: 'text', text: params.publishedUrl }] : []),
                ],
              },
            ],
          },
        }
      : {
          messaging_product: 'whatsapp',
          to: primaryPhone,
          type: 'text',
          text: { preview_url: true, body: params.text },
        }

    const res = await fetch(
      `https://graph.facebook.com/v21.0/${encodeURIComponent(cfg.metaPhoneNumberId)}/messages`,
      {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${cfg.metaAccessToken}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify(body),
        signal: AbortSignal.timeout(15000),
      }
    )
    const data = await res.json().catch(() => ({}))
    if (!res.ok) {
      return {
        ok: false,
        provider: 'meta',
        error: data?.error?.message || `Meta Cloud API HTTP ${res.status}`,
      }
    }
    return recordOnSuccess({ ok: true, provider: 'meta', jid: primaryPhone })
  } catch (e) {
    return { ok: false, provider: 'meta', error: e instanceof Error ? e.message : 'Erro na Meta API.' }
  }
}

/** Direct reply used by inbox/auto-responder so ongoing threads are never blocked by initial-outreach duplicate checks. */
export async function sendDirectWhatsAppReply(params: {
  jid?: string
  phone?: string
  text: string
}): Promise<{ ok: boolean; jid?: string; provider: WhatsAppProvider; error?: string }> {
  const cfg = readWhatsAppConfig()
  const cleanText = params.text.trim()
  if (!cleanText) {
    return { ok: false, provider: cfg.provider, error: 'Texto da resposta está vazio.' }
  }

  if (cfg.provider === 'baileys') {
    const rt = getRuntime()
    if (rt.status !== 'connected' && hasSavedBaileysSession()) {
      await startBaileysSocket()
      const waitEnd = Date.now() + 8000
      while (Date.now() < waitEnd && getRuntime().status === 'connecting') {
        await sleep(250)
      }
    }
    if (rt.status !== 'connected' || !rt.sock) {
      return { ok: false, provider: 'baileys', error: 'WhatsApp desconectado ao tentar responder.' }
    }

    let targetJid = params.jid && params.jid.includes('@') ? params.jid : ''
    if (!targetJid && params.phone) {
      const candidates = buildBrPhoneCandidates(params.phone)
      if (candidates.length > 0) {
        const checks = await rt.sock.onWhatsApp(...candidates).catch(() => [])
        const valid = checks?.find(c => c.exists && c.jid)
        targetJid = valid?.jid || ''
      }
    }
    if (!targetJid) {
      return { ok: false, provider: 'baileys', error: 'Destinatário sem JID/WhatsApp válido.' }
    }

    try {
      await rt.sock.presenceSubscribe(targetJid).catch(() => {})
      await rt.sock.sendPresenceUpdate('composing', targetJid).catch(() => {})
      await sleep(1000 + Math.floor(Math.random() * 900))
      await rt.sock.sendMessage(targetJid, { text: cleanText })
      await rt.sock.sendPresenceUpdate('paused', targetJid).catch(() => {})
      return { ok: true, provider: 'baileys', jid: targetJid }
    } catch (err) {
      return { ok: false, provider: 'baileys', error: err instanceof Error ? err.message : 'Erro ao responder via Baileys.' }
    }
  }

  const phoneNum = buildBrPhoneCandidates(params.phone || (params.jid ? params.jid.split('@')[0]?.split(':')[0] || '' : ''))[0]
  if (!phoneNum) {
    return { ok: false, provider: cfg.provider, error: 'Número do destinatário inválido.' }
  }

  if (cfg.provider === 'evolution' && cfg.evolutionUrl && cfg.evolutionInstance && cfg.evolutionApiKey) {
    try {
      const res = await fetch(`${cfg.evolutionUrl}/message/sendText/${encodeURIComponent(cfg.evolutionInstance)}`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', apikey: cfg.evolutionApiKey },
        body: JSON.stringify({ number: phoneNum, text: cleanText, delay: 1100 }),
        signal: AbortSignal.timeout(15000),
      })
      if (!res.ok) return { ok: false, provider: 'evolution', error: `Evolution HTTP ${res.status}` }
      return { ok: true, provider: 'evolution', jid: params.jid || phoneNum }
    } catch (e) {
      return { ok: false, provider: 'evolution', error: e instanceof Error ? e.message : 'Erro Evolution.' }
    }
  }

  if (cfg.provider === 'zapi' && cfg.zapiInstanceId && cfg.zapiToken) {
    try {
      const res = await fetch(`https://api.z-api.io/instances/${encodeURIComponent(cfg.zapiInstanceId)}/token/${encodeURIComponent(cfg.zapiToken)}/send-text`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          ...(cfg.zapiClientToken ? { 'Client-Token': cfg.zapiClientToken } : {}),
        },
        body: JSON.stringify({ phone: phoneNum, message: cleanText }),
        signal: AbortSignal.timeout(15000),
      })
      if (!res.ok) return { ok: false, provider: 'zapi', error: `Z-API HTTP ${res.status}` }
      return { ok: true, provider: 'zapi', jid: phoneNum }
    } catch (e) {
      return { ok: false, provider: 'zapi', error: e instanceof Error ? e.message : 'Erro Z-API.' }
    }
  }

  if (cfg.provider === 'webhook' && cfg.webhookUrl) {
    try {
      const headers: Record<string, string> = { 'Content-Type': 'application/json' }
      if (cfg.webhookAuthHeader) headers.Authorization = cfg.webhookAuthHeader
      const res = await fetch(cfg.webhookUrl, {
        method: 'POST',
        headers,
        body: JSON.stringify({ phone: phoneNum, message: cleanText, isAutoReply: true }),
        signal: AbortSignal.timeout(15000),
      })
      if (!res.ok) return { ok: false, provider: 'webhook', error: `Webhook HTTP ${res.status}` }
      return { ok: true, provider: 'webhook', jid: phoneNum }
    } catch (e) {
      return { ok: false, provider: 'webhook', error: e instanceof Error ? e.message : 'Erro Webhook.' }
    }
  }

  if (cfg.provider === 'meta' && cfg.metaPhoneNumberId && cfg.metaAccessToken) {
    try {
      const res = await fetch(`https://graph.facebook.com/v21.0/${encodeURIComponent(cfg.metaPhoneNumberId)}/messages`, {
        method: 'POST',
        headers: { Authorization: `Bearer ${cfg.metaAccessToken}`, 'Content-Type': 'application/json' },
        body: JSON.stringify({ messaging_product: 'whatsapp', to: phoneNum, type: 'text', text: { body: cleanText } }),
        signal: AbortSignal.timeout(15000),
      })
      if (!res.ok) return { ok: false, provider: 'meta', error: `Meta HTTP ${res.status}` }
      return { ok: true, provider: 'meta', jid: phoneNum }
    } catch (e) {
      return { ok: false, provider: 'meta', error: e instanceof Error ? e.message : 'Erro Meta.' }
    }
  }

  return { ok: false, provider: cfg.provider, error: 'Provedor do WhatsApp não configurado.' }
}
