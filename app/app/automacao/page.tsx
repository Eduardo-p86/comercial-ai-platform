'use client'

import { useCallback, useEffect, useRef, useState } from 'react'
import Link from 'next/link'
import { getServicesByCategory, isAllCities, isAllNiches, niches, popularCities, refineSuggestions, services } from '@/lib/services'
import { SITE_TEMPLATE_LIST } from '@/lib/site-templates'
import SuggestionInput from '@/app/app/_components/suggestion-input'
import DeployConfigModal from '@/app/app/_components/deploy-modal'
import type { AutomateItemUpdate } from '@/app/api/automate/route'
import type { AutoReplyConfig, AutoReplyMode, WhatsAppReplyEntry } from '@/lib/whatsapp-autoresponder'
import type { SentRecord } from '@/lib/types'

type WaProvider = 'baileys' | 'evolution' | 'zapi' | 'webhook' | 'meta'

interface WaStatusPayload {
  provider: WaProvider
  configured: boolean
  connected: boolean
  status: 'disconnected' | 'connecting' | 'qr' | 'connected'
  qrDataUrl?: string
  pairingCode?: string
  mePhone?: string
  meName?: string
  lastError?: string
  autoReply?: AutoReplyConfig
  replies?: WhatsAppReplyEntry[]
  replyStats?: {
    totalInbound: number
    totalAutoReplied: number
  }
  config?: {
    provider: WaProvider
    evolutionUrl: string
    evolutionInstance: string
    hasEvolutionKey: boolean
    zapiInstanceId: string
    hasZapiToken: boolean
    zapiClientToken: string
    webhookUrl: string
    hasWebhookAuth: boolean
    metaPhoneNumberId: string
    hasMetaToken: boolean
    metaTemplateName: string
    metaTemplateLang: string
  }
}

interface BatchSummary {
  processed: number
  sitesCreated: number
  publishedCount: number
  sentCount: number
  failedCount: number
  noWhatsAppCount: number
  skippedCount?: number
  stoppedByUser: boolean
}

const ITEM_STATUS_LABELS: Record<AutomateItemUpdate['status'], { label: string; badgeClass: string }> = {
  saving: { label: 'Salvando lead...', badgeClass: 'seek-badge' },
  building_site: { label: 'Gerando site IA...', badgeClass: 'seek-badge' },
  publishing: { label: 'Publicando na nuvem...', badgeClass: 'seek-badge' },
  writing_message: { label: 'Criando mensagem...', badgeClass: 'seek-badge' },
  sending: { label: 'Enviando no WhatsApp...', badgeClass: 'seek-badge' },
  sent: { label: '✓ Enviado no WhatsApp', badgeClass: 'seek-badge seek-badge-ok' },
  prepared: { label: '✓ Site e msg prontos (sem disparo)', badgeClass: 'seek-badge seek-badge-ok' },
  already_contacted: { label: 'Já contatado (pulado)', badgeClass: 'seek-badge' },
  no_whatsapp: { label: 'Sem WhatsApp ativo', badgeClass: 'seek-badge seek-badge-gap' },
  failed: { label: 'Falha no envio', badgeClass: 'seek-badge seek-badge-gap' },
}

export default function AutomacaoPage() {
  const categories = getServicesByCategory()
  const [allCities, setAllCities] = useState<string[]>(popularCities)

  // WhatsApp connection state
  const [waStatus, setWaStatus] = useState<WaStatusPayload | null>(null)
  const [waProvider, setWaProvider] = useState<WaProvider>('baileys')
  const [waBusy, setWaBusy] = useState(false)
  const [waError, setWaError] = useState('')
  const [waNotice, setWaNotice] = useState('')
  const [pairingPhone, setPairingPhone] = useState('')
  const [showPairingInput, setShowPairingInput] = useState(false)
  const [testPhone, setTestPhone] = useState('')
  const [sendingTest, setSendingTest] = useState(false)

  // External WhatsApp API fields
  const [evolutionUrl, setEvolutionUrl] = useState('')
  const [evolutionInstance, setEvolutionInstance] = useState('')
  const [evolutionApiKey, setEvolutionApiKey] = useState('')
  const [zapiInstanceId, setZapiInstanceId] = useState('')
  const [zapiToken, setZapiToken] = useState('')
  const [zapiClientToken, setZapiClientToken] = useState('')
  const [webhookUrl, setWebhookUrl] = useState('')
  const [webhookAuthHeader, setWebhookAuthHeader] = useState('')
  const [metaPhoneNumberId, setMetaPhoneNumberId] = useState('')
  const [metaAccessToken, setMetaAccessToken] = useState('')
  const [metaTemplateName, setMetaTemplateName] = useState('')

  // Hosting state
  const [deployStatus, setDeployStatus] = useState<{ configured: boolean; activeProvider: string | null }>({
    configured: false,
    activeProvider: null,
  })
  const [showDeployModal, setShowDeployModal] = useState(false)

  // Automation batch configuration
  const [service, setService] = useState(services.find(s => s.slug === 'sites')?.slug || services[0].slug)
  const [niche, setNiche] = useState('Barbearias')
  const [city, setCity] = useState('São Paulo, SP')
  const [refine, setRefine] = useState('')
  const [quantity, setQuantity] = useState(5)
  const [delayMinSec, setDelayMinSec] = useState(15)
  const [delayMaxSec, setDelayMaxSec] = useState(35)
  const [onlyWithoutSite, setOnlyWithoutSite] = useState(true)
  const [onlyMobileWhatsApp, setOnlyMobileWhatsApp] = useState(true)
  const [skipAlreadyContacted, setSkipAlreadyContacted] = useState(true)
  const [publishSite, setPublishSite] = useState(true)
  const [sendWhatsApp, setSendWhatsApp] = useState(true)
  const [siteTemplate, setSiteTemplate] = useState<string>('auto')

  // Run state
  const [running, setRunning] = useState(false)
  const [progress, setProgress] = useState(0)
  const [logs, setLogs] = useState<Array<{ step: string; message: string; time: string }>>([])
  const [items, setItems] = useState<AutomateItemUpdate[]>([])
  const [waitRemaining, setWaitRemaining] = useState(0)
  const [runError, setRunError] = useState('')
  const [summary, setSummary] = useState<BatchSummary | null>(null)
  const [expandedMsgIdx, setExpandedMsgIdx] = useState<number | null>(null)
  const [retryingIdx, setRetryingIdx] = useState<number | null>(null)
  const [historyQuery, setHistoryQuery] = useState('')
  const [historyRecords, setHistoryRecords] = useState<SentRecord[]>([])
  const [historyTotal, setHistoryTotal] = useState(0)
  const [historyLoading, setHistoryLoading] = useState(false)

  // WhatsApp Auto-Responder state
  const [arEnabled, setArEnabled] = useState(false)
  const [arMode, setArMode] = useState<AutoReplyMode>('ai_with_fallback')
  const [arOnlyProspects, setArOnlyProspects] = useState(true)
  const [arPrompt, setArPrompt] = useState('')
  const [arFixedTemplate, setArFixedTemplate] = useState('')
  const [arDelayMin, setArDelayMin] = useState(4)
  const [arDelayMax, setArDelayMax] = useState(10)
  const [arMaxReplies, setArMaxReplies] = useState(4)
  const [arSaving, setArSaving] = useState(false)
  const [arNotice, setArNotice] = useState('')
  const [arReplies, setArReplies] = useState<WhatsAppReplyEntry[]>([])
  const [arStats, setArStats] = useState<{ totalInbound: number; totalAutoReplied: number }>({ totalInbound: 0, totalAutoReplied: 0 })
  const [arSimInput, setArSimInput] = useState('Oi! Vi o link aqui, quanto custa para deixar pronto?')
  const [arSimResult, setArSimResult] = useState('')
  const [arSimBusy, setArSimBusy] = useState(false)
  const [arExpanded, setArExpanded] = useState(false)
  const [manualReplyText, setManualReplyText] = useState<Record<string, string>>({})
  const [manualReplyBusy, setManualReplyBusy] = useState<string | null>(null)
  const abortRef = useRef<AbortController | null>(null)

  const refreshSentHistory = useCallback(async (q = '') => {
    setHistoryLoading(true)
    try {
      const url = q.trim() ? `/api/sent-history?q=${encodeURIComponent(q.trim())}` : '/api/sent-history'
      const res = await fetch(url)
      if (res.ok) {
        const d = await res.json()
        setHistoryRecords(Array.isArray(d.records) ? d.records : [])
        setHistoryTotal(typeof d.total === 'number' ? d.total : 0)
      }
    } catch { /* ignore */ }
    setHistoryLoading(false)
  }, [])

  const refreshWaStatus = useCallback(async (syncForm = false) => {
    try {
      const res = await fetch('/api/whatsapp')
      if (!res.ok) return
      const data = (await res.json()) as WaStatusPayload
      setWaStatus(data)
      if (Array.isArray(data.replies)) setArReplies(data.replies)
      if (data.replyStats) setArStats(data.replyStats)
      if (syncForm && data.autoReply) {
        setArEnabled(Boolean(data.autoReply.enabled))
        setArMode(data.autoReply.mode || 'ai_with_fallback')
        setArOnlyProspects(data.autoReply.onlyProspects !== false)
        setArPrompt(data.autoReply.promptInstructions || '')
        setArFixedTemplate(data.autoReply.fixedTemplate || '')
        setArDelayMin(data.autoReply.delayMinSec || 4)
        setArDelayMax(data.autoReply.delayMaxSec || 10)
        setArMaxReplies(data.autoReply.maxRepliesPerContact || 4)
      }
      if (syncForm && data.config) {
        setWaProvider(data.config.provider || 'baileys')
        setEvolutionUrl(data.config.evolutionUrl || '')
        setEvolutionInstance(data.config.evolutionInstance || '')
        setZapiInstanceId(data.config.zapiInstanceId || '')
        setZapiClientToken(data.config.zapiClientToken || '')
        setWebhookUrl(data.config.webhookUrl || '')
        setMetaPhoneNumberId(data.config.metaPhoneNumberId || '')
        setMetaTemplateName(data.config.metaTemplateName || '')
      }
    } catch { /* ignore */ }
  }, [])

  const refreshDeploy = useCallback(async () => {
    try {
      const d = await fetch('/api/deploy').then(r => r.json())
      setDeployStatus({ configured: Boolean(d.configured), activeProvider: d.activeProvider || null })
    } catch { /* ignore */ }
  }, [])

  useEffect(() => {
    const qs = new URLSearchParams(window.location.search)
    const s = qs.get('service')
    const n = qs.get('niche')
    const c = qs.get('city')
    const rf = qs.get('refine')
    const ows = qs.get('onlyWithoutSite')
    if (s) setService(s)
    if (n) setNiche(n)
    if (c) setCity(c)
    if (rf) setRefine(rf)
    if (ows === '1' || ows === '0') setOnlyWithoutSite(ows === '1')

    refreshWaStatus(true)
    refreshDeploy()
    refreshSentHistory('')

    fetch('/api/cities')
      .then(r => (r.ok ? r.json() : []))
      .then((cities: string[]) => {
        if (Array.isArray(cities) && cities.length > 0) setAllCities(cities)
      })
      .catch(() => {})
  }, [refreshWaStatus, refreshDeploy, refreshSentHistory])

  // Poll QR / connecting status while Baileys handshake is active
  useEffect(() => {
    if (waProvider !== 'baileys') return
    if (!waStatus || (waStatus.status !== 'qr' && waStatus.status !== 'connecting')) return
    const timer = setInterval(() => {
      refreshWaStatus(false)
    }, 2500)
    return () => clearInterval(timer)
  }, [waProvider, waStatus, refreshWaStatus])

  // Poll incoming WhatsApp replies periodically when auto-reply is enabled or section expanded
  useEffect(() => {
    if (!arEnabled && !arExpanded) return
    const timer = setInterval(() => {
      refreshWaStatus(false)
    }, 5000)
    return () => clearInterval(timer)
  }, [arEnabled, arExpanded, refreshWaStatus])

  async function saveAutoReplySettings(nextEnabled?: boolean) {
    setArSaving(true)
    setArNotice('')
    const targetEnabled = typeof nextEnabled === 'boolean' ? nextEnabled : arEnabled
    if (typeof nextEnabled === 'boolean') setArEnabled(nextEnabled)
    try {
      const res = await fetch('/api/whatsapp', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          autoReply: {
            enabled: targetEnabled,
            mode: arMode,
            onlyProspects: arOnlyProspects,
            promptInstructions: arPrompt,
            fixedTemplate: arFixedTemplate,
            delayMinSec: arDelayMin,
            delayMaxSec: arDelayMax,
            maxRepliesPerContact: arMaxReplies,
          },
        }),
      })
      const d = await res.json()
      if (!res.ok) throw new Error(d.error || 'Erro ao salvar resposta automática.')
      setArNotice(targetEnabled ? 'Resposta automática ATIVADA e salva ✓' : 'Configurações salvas (resposta automática pausada).')
    } catch (e) {
      setArNotice(e instanceof Error ? e.message : 'Erro ao salvar resposta automática.')
    }
    setArSaving(false)
  }

  async function handleSimulateAutoReply() {
    if (!arSimInput.trim()) return
    setArSimBusy(true)
    setArSimResult('')
    try {
      const res = await fetch('/api/whatsapp', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          action: 'simulate_reply',
          inboundText: arSimInput,
          configOverride: {
            mode: arMode,
            promptInstructions: arPrompt,
            fixedTemplate: arFixedTemplate,
          },
        }),
      })
      const d = await res.json()
      if (res.ok && d.replyText) {
        setArSimResult(d.replyText)
      } else {
        setArSimResult(d.error || 'Não foi possível gerar resposta de teste.')
      }
    } catch {
      setArSimResult('Erro ao simular resposta.')
    }
    setArSimBusy(false)
  }

  async function handleManualReplySend(entry: WhatsAppReplyEntry) {
    const key = entry.jid || entry.phone
    const txt = (manualReplyText[key] || '').trim()
    if (!txt) return
    setManualReplyBusy(key)
    try {
      const res = await fetch('/api/whatsapp', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          action: 'manual_reply',
          jid: entry.jid,
          phone: entry.phone,
          text: txt,
        }),
      })
      if (res.ok) {
        setManualReplyText(prev => ({ ...prev, [key]: '' }))
        await refreshWaStatus(false)
      } else {
        const d = await res.json().catch(() => ({}))
        setWaError(d.error || 'Erro ao responder contato.')
      }
    } catch {
      setWaError('Erro ao enviar resposta.')
    }
    setManualReplyBusy(null)
  }

  async function handleClearReplies() {
    await fetch('/api/whatsapp', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ action: 'clear_replies' }),
    })
    setArReplies([])
    setArStats({ totalInbound: 0, totalAutoReplied: 0 })
  }

  async function selectProvider(next: WaProvider) {
    setWaProvider(next)
    setWaError('')
    setWaNotice('')
    await fetch('/api/whatsapp', {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ provider: next }),
    }).catch(() => {})
    await refreshWaStatus(false)
  }

  async function handleConnectBaileys(usePairing = false) {
    setWaBusy(true)
    setWaError('')
    setWaNotice('')
    try {
      const res = await fetch('/api/whatsapp', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          action: 'connect',
          forceFresh: Boolean(usePairing || waStatus?.status === 'disconnected'),
          pairingPhone: usePairing ? pairingPhone : undefined,
        }),
      })
      const data = (await res.json()) as WaStatusPayload
      setWaStatus(data)
      if (data.lastError) setWaError(data.lastError)
    } catch (e) {
      setWaError(e instanceof Error ? e.message : 'Erro ao conectar WhatsApp.')
    }
    setWaBusy(false)
  }

  async function handleDisconnectBaileys() {
    setWaBusy(true)
    setWaError('')
    setWaNotice('')
    try {
      const res = await fetch('/api/whatsapp', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action: 'disconnect' }),
      })
      const data = (await res.json()) as WaStatusPayload
      setWaStatus(data)
    } catch { /* ignore */ }
    setWaBusy(false)
  }

  async function handleSaveExternalProvider() {
    setWaBusy(true)
    setWaError('')
    setWaNotice('')
    try {
      const res = await fetch('/api/whatsapp', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          provider: waProvider,
          evolutionUrl,
          evolutionInstance,
          evolutionApiKey,
          zapiInstanceId,
          zapiToken,
          zapiClientToken,
          webhookUrl,
          webhookAuthHeader,
          metaPhoneNumberId,
          metaAccessToken,
          metaTemplateName,
        }),
      })
      const data = await res.json()
      if (!res.ok) throw new Error(data.error || 'Erro ao salvar API do WhatsApp.')
      setWaStatus(data)
      setWaNotice('Configuração do WhatsApp salva.')
    } catch (e) {
      setWaError(e instanceof Error ? e.message : 'Erro ao salvar.')
    }
    setWaBusy(false)
  }

  async function handleSendTestMessage() {
    if (!testPhone.trim()) return
    setSendingTest(true)
    setWaError('')
    setWaNotice('')
    try {
      const res = await fetch('/api/whatsapp', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          action: 'test',
          phone: testPhone,
          text: 'Teste de conexão SeekerAI Local ✓ Seu WhatsApp está pronto para disparos automáticos.',
        }),
      })
      const data = await res.json()
      if (!res.ok) throw new Error(data.error || 'Falha no envio de teste.')
      setWaNotice(`Mensagem de teste enviada com sucesso (${data.provider}).`)
    } catch (e) {
      setWaError(e instanceof Error ? e.message : 'Falha no envio de teste.')
    }
    setSendingTest(false)
  }

  async function startAutomation() {
    if (!niche.trim() || !city.trim()) return
    setRunning(true)
    setRunError('')
    setSummary(null)
    setProgress(2)
    setWaitRemaining(0)
    setItems([])
    setLogs([{ step: 'init', message: `Iniciando automação para ${quantity} leads...`, time: new Date().toLocaleTimeString('pt-BR') }])

    const controller = new AbortController()
    abortRef.current = controller

    try {
      const res = await fetch('/api/automate', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Accept: 'text/event-stream' },
        signal: controller.signal,
        body: JSON.stringify({
          service,
          niche,
          city,
          refine,
          quantity,
          onlyWithoutSite,
          onlyMobileWhatsApp,
          skipAlreadyContacted,
          publishSite,
          sendWhatsApp,
          delayMinSec,
          delayMaxSec,
          siteTemplate,
        }),
      })

      if (!res.ok || !res.body) {
        const errData = await res.json().catch(() => ({}))
        throw new Error(errData.error || `Erro HTTP ${res.status}`)
      }

      const reader = res.body.getReader()
      const decoder = new TextDecoder()
      let buffer = ''

      while (true) {
        const { done, value } = await reader.read()
        if (done) break
        buffer += decoder.decode(value, { stream: true })

        let sepIndex = buffer.indexOf('\n\n')
        while (sepIndex !== -1) {
          const rawEvent = buffer.slice(0, sepIndex)
          buffer = buffer.slice(sepIndex + 2)
          sepIndex = buffer.indexOf('\n\n')

          let eventName = 'message'
          let dataLine = ''
          for (const line of rawEvent.split('\n')) {
            if (line.startsWith('event:')) eventName = line.slice(6).trim()
            else if (line.startsWith('data:')) dataLine += line.slice(5).trim()
          }
          if (!dataLine) continue
          const parsed = JSON.parse(dataLine)

          if (eventName === 'log') {
            if (typeof parsed.progress === 'number') setProgress(parsed.progress)
            setLogs(prev => {
              const time = new Date().toLocaleTimeString('pt-BR')
              const last = prev[prev.length - 1]
              if (last && last.step === parsed.step && parsed.step !== 'done') {
                return [...prev.slice(0, -1), { step: parsed.step, message: parsed.message, time }]
              }
              return [...prev, { step: parsed.step, message: parsed.message, time }]
            })
          } else if (eventName === 'item') {
            const update = parsed as AutomateItemUpdate
            setItems(prev => {
              const idx = prev.findIndex(x => x.placeId === update.placeId)
              if (idx === -1) return [...prev, update]
              const copy = [...prev]
              copy[idx] = update
              return copy
            })
          } else if (eventName === 'wait') {
            setWaitRemaining(Number(parsed.remainingSec || 0))
          } else if (eventName === 'error') {
            setRunError(parsed.error || 'Erro na automação.')
          } else if (eventName === 'done') {
            setSummary(parsed as BatchSummary)
            setProgress(100)
            setWaitRemaining(0)
            refreshSentHistory(historyQuery)
          }
        }
      }
    } catch (err) {
      if ((err as Error)?.name !== 'AbortError') {
        setRunError(err instanceof Error ? err.message : 'Falha na automação.')
      }
    } finally {
      abortRef.current = null
      setRunning(false)
      setWaitRemaining(0)
    }
  }

  function stopAutomation() {
    abortRef.current?.abort()
  }

  async function retrySingleSend(item: AutomateItemUpdate, forceResend = false) {
    if (!item.phone || !item.message) return
    setRetryingIdx(item.index)
    try {
      const res = await fetch('/api/whatsapp', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          action: 'send',
          leadId: item.leadId,
          placeId: item.placeId,
          phone: item.phone,
          text: item.message,
          leadName: item.name,
          city: item.city,
          publishedUrl: item.publishedUrl,
          forceResend,
        }),
      })
      const data = await res.json().catch(() => ({}))
      if (res.status === 409 && data.alreadySent && !forceResend) {
        if (confirm(`${data.error || 'Já foi enviada uma mensagem para este estabelecimento.'}\n\nDeseja reenviar mesmo assim?`)) {
          setRetryingIdx(null)
          return retrySingleSend(item, true)
        }
      }
      setItems(prev => prev.map(x => x.placeId === item.placeId ? {
        ...x,
        status: res.ok ? 'sent' : data.alreadySent ? 'already_contacted' : data.noWhatsApp ? 'no_whatsapp' : 'failed',
        error: res.ok ? undefined : (data.error || 'Falha no reenvio'),
        sentAt: res.ok ? new Date().toISOString() : x.sentAt,
      } : x))
      if (res.ok) refreshSentHistory(historyQuery)
    } catch { /* ignore */ }
    setRetryingIdx(null)
  }

  const isWaConnected = Boolean(waStatus?.connected)

  return (
    <>
      <span className="shell-area-tag" style={{ marginBottom: 14, display: 'inline-block' }}>
        AUTOMAÇÃO COMPLETA
      </span>
      <h1 style={{ fontSize: 'clamp(24px, 3vw, 36px)', marginBottom: 8 }}>
        Prospecção no piloto automático.
      </h1>
      <p style={{ color: 'var(--muted)', fontSize: 13, marginBottom: 24, lineHeight: 1.8, maxWidth: 680 }}>
        Conecte seu WhatsApp, escolha o nicho, a cidade e quantos sites deseja criar. O sistema busca empresas sem site,
        monta os sites personalizados, publica na nuvem, gera as mensagens e dispara automático com intervalo anti-ban.
      </p>

      {/* Bloco 1: Conexão do WhatsApp */}
      <div className="dash-panel" style={{ padding: 22, marginBottom: 20 }}>
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: 12, marginBottom: 14 }}>
          <div>
            <h2 style={{ fontSize: 16, margin: 0, display: 'flex', alignItems: 'center', gap: 8 }}>
              <span
                style={{
                  width: 9,
                  height: 9,
                  borderRadius: '50%',
                  background: isWaConnected ? 'var(--ok)' : waStatus?.status === 'qr' ? 'var(--warn)' : 'var(--danger)',
                  boxShadow: isWaConnected ? '0 0 10px var(--ok)' : 'none',
                }}
              />
              1. Conectar WhatsApp para envio automático
            </h2>
            <small style={{ fontSize: 12, color: 'var(--muted)' }}>
              {isWaConnected
                ? `Conectado via ${waProvider === 'baileys' ? `WhatsApp Web (${waStatus?.mePhone ? `+${waStatus.mePhone}` : 'ativo'})` : waProvider.toUpperCase()}`
                : 'Escolha como conectar seu número para enviar as mensagens automaticamente.'}
            </small>
          </div>

          <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
            <button
              type="button"
              className="button button-small button-glass"
              onClick={() => setShowDeployModal(true)}
              style={deployStatus.configured ? { borderColor: '#3d9d5f55', color: 'var(--ok)' } : { borderColor: '#d8b56a55', color: 'var(--warn)' }}
            >
              {deployStatus.configured
                ? `Hospedagem: ${deployStatus.activeProvider?.toUpperCase()} ✓`
                : 'Vincular Vercel / Netlify'}
            </button>
          </div>
        </div>

        {/* Seletor de provedor WhatsApp */}
        <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap', marginBottom: 16 }}>
          {[
            { id: 'baileys' as WaProvider, label: 'QR Code no PC (Grátis)' },
            { id: 'evolution' as WaProvider, label: 'Evolution API' },
            { id: 'zapi' as WaProvider, label: 'Z-API' },
            { id: 'webhook' as WaProvider, label: 'UAZAPI / Webhook' },
            { id: 'meta' as WaProvider, label: 'Meta API Oficial' },
          ].map(p => (
            <button
              key={p.id}
              type="button"
              className={`seek-chip ${waProvider === p.id ? 'active' : ''}`}
              onClick={() => selectProvider(p.id)}
            >
              {p.label}
            </button>
          ))}
        </div>

        {waProvider === 'baileys' && (
          <div style={{ display: 'flex', gap: 20, flexWrap: 'wrap', alignItems: 'center' }}>
            {waStatus?.qrDataUrl && !isWaConnected && (
              <div style={{ background: '#fff', padding: 10, borderRadius: 12, width: 190, height: 190, flexShrink: 0 }}>
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={waStatus.qrDataUrl} alt="QR Code do WhatsApp" style={{ width: '100%', height: '100%', display: 'block' }} />
              </div>
            )}

            <div style={{ flex: 1, minWidth: 260, display: 'flex', flexDirection: 'column', gap: 10 }}>
              {isWaConnected ? (
                <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
                  <div className="seek-badge seek-badge-ok" style={{ alignSelf: 'flex-start', padding: '6px 12px' }}>
                    WhatsApp conectado {waStatus?.meName ? `— ${waStatus.meName}` : ''} {waStatus?.mePhone ? `(+${waStatus.mePhone})` : ''}
                  </div>
                  <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', alignItems: 'center' }}>
                    <input
                      type="text"
                      value={testPhone}
                      onChange={e => setTestPhone(e.target.value)}
                      placeholder="Testar no número (ex: 11999998888)"
                      style={{ padding: '8px 12px', borderRadius: 9, border: '1px solid var(--border)', background: 'var(--ink)', color: 'var(--white)', fontSize: 12.5, minWidth: 220 }}
                    />
                    <button type="button" className="button button-small button-glass" onClick={handleSendTestMessage} disabled={sendingTest || !testPhone.trim()}>
                      {sendingTest ? 'Enviando...' : 'Testar envio'}
                    </button>
                    <button type="button" className="button button-small button-glass" onClick={handleDisconnectBaileys} disabled={waBusy} style={{ color: 'var(--danger)' }}>
                      Desconectar
                    </button>
                  </div>
                </div>
              ) : (
                <>
                  <p style={{ fontSize: 12.5, color: 'var(--muted)', lineHeight: 1.6, margin: 0 }}>
                    {waStatus?.qrDataUrl
                      ? 'Abra o WhatsApp no celular → Menu / Ajustes → Aparelhos conectados → Conectar aparelho e escaneie o QR Code ao lado.'
                      : 'Conexão direta e gratuita usando WhatsApp Web integrado neste PC (sem precisar Docker nem pagar API).'}
                  </p>

                  {waStatus?.pairingCode && (
                    <div style={{ padding: '10px 14px', borderRadius: 10, border: '1px solid var(--violet)', background: 'rgba(150, 103, 255, 0.08)' }}>
                      <small style={{ display: 'block', fontSize: 11, color: 'var(--muted)' }}>Digite este código no seu WhatsApp (Conectar com número):</small>
                      <strong style={{ fontSize: 22, letterSpacing: '0.2em', color: 'var(--white)' }}>{waStatus.pairingCode}</strong>
                    </div>
                  )}

                  <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', alignItems: 'center' }}>
                    <button
                      type="button"
                      className="button button-small button-primary"
                      onClick={() => handleConnectBaileys(false)}
                      disabled={waBusy}
                    >
                      {waBusy ? 'Gerando...' : waStatus?.qrDataUrl ? 'Atualizar QR Code' : 'Conectar WhatsApp (Gerar QR Code)'}
                    </button>
                    <button
                      type="button"
                      className="button button-small button-glass"
                      onClick={() => setShowPairingInput(v => !v)}
                    >
                      {showPairingInput ? 'Ocultar código' : 'Conectar com código'}
                    </button>
                  </div>

                  {showPairingInput && (
                    <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', alignItems: 'center', marginTop: 4 }}>
                      <input
                        type="text"
                        value={pairingPhone}
                        onChange={e => setPairingPhone(e.target.value)}
                        placeholder="Seu número com DDD (ex: 11999998888)"
                        style={{ padding: '8px 12px', borderRadius: 9, border: '1px solid var(--border)', background: 'var(--ink)', color: 'var(--white)', fontSize: 12.5, minWidth: 230 }}
                      />
                      <button
                        type="button"
                        className="button button-small button-glass"
                        onClick={() => handleConnectBaileys(true)}
                        disabled={waBusy || pairingPhone.replace(/\D/g, '').length < 10}
                      >
                        Gerar código de 8 dígitos
                      </button>
                    </div>
                  )}
                </>
              )}
            </div>
          </div>
        )}

        {waProvider === 'evolution' && (
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(210px, 1fr))', gap: 10 }}>
            <input
              type="url"
              value={evolutionUrl}
              onChange={e => setEvolutionUrl(e.target.value)}
              placeholder="URL da Evolution API (ex: http://localhost:8080)"
              style={{ padding: '10px 12px', borderRadius: 9, border: '1px solid var(--border)', background: 'var(--ink)', color: 'var(--white)', fontSize: 12.5 }}
            />
            <input
              type="text"
              value={evolutionInstance}
              onChange={e => setEvolutionInstance(e.target.value)}
              placeholder="Nome da instância (ex: seeker)"
              style={{ padding: '10px 12px', borderRadius: 9, border: '1px solid var(--border)', background: 'var(--ink)', color: 'var(--white)', fontSize: 12.5 }}
            />
            <input
              type="password"
              value={evolutionApiKey}
              onChange={e => setEvolutionApiKey(e.target.value)}
              placeholder={waStatus?.config?.hasEvolutionKey ? 'API Key salva (digite para trocar)' : 'API Key da Evolution'}
              style={{ padding: '10px 12px', borderRadius: 9, border: '1px solid var(--border)', background: 'var(--ink)', color: 'var(--white)', fontSize: 12.5 }}
            />
          </div>
        )}

        {waProvider === 'zapi' && (
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(210px, 1fr))', gap: 10 }}>
            <input
              type="text"
              value={zapiInstanceId}
              onChange={e => setZapiInstanceId(e.target.value)}
              placeholder="Z-API Instance ID"
              style={{ padding: '10px 12px', borderRadius: 9, border: '1px solid var(--border)', background: 'var(--ink)', color: 'var(--white)', fontSize: 12.5 }}
            />
            <input
              type="password"
              value={zapiToken}
              onChange={e => setZapiToken(e.target.value)}
              placeholder={waStatus?.config?.hasZapiToken ? 'Token salvo (digite para trocar)' : 'Z-API Token'}
              style={{ padding: '10px 12px', borderRadius: 9, border: '1px solid var(--border)', background: 'var(--ink)', color: 'var(--white)', fontSize: 12.5 }}
            />
            <input
              type="password"
              value={zapiClientToken}
              onChange={e => setZapiClientToken(e.target.value)}
              placeholder="Client-Token de segurança (opcional)"
              style={{ padding: '10px 12px', borderRadius: 9, border: '1px solid var(--border)', background: 'var(--ink)', color: 'var(--white)', fontSize: 12.5 }}
            />
          </div>
        )}

        {waProvider === 'webhook' && (
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(240px, 1fr))', gap: 10 }}>
            <input
              type="url"
              value={webhookUrl}
              onChange={e => setWebhookUrl(e.target.value)}
              placeholder="URL Webhook (n8n, Make, UAZAPI, WPPConnect POST JSON)"
              style={{ padding: '10px 12px', borderRadius: 9, border: '1px solid var(--border)', background: 'var(--ink)', color: 'var(--white)', fontSize: 12.5 }}
            />
            <input
              type="password"
              value={webhookAuthHeader}
              onChange={e => setWebhookAuthHeader(e.target.value)}
              placeholder={waStatus?.config?.hasWebhookAuth ? 'Authorization salvo (digite para trocar)' : 'Header Authorization (opcional)'}
              style={{ padding: '10px 12px', borderRadius: 9, border: '1px solid var(--border)', background: 'var(--ink)', color: 'var(--white)', fontSize: 12.5 }}
            />
          </div>
        )}

        {waProvider === 'meta' && (
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(210px, 1fr))', gap: 10 }}>
            <input
              type="text"
              value={metaPhoneNumberId}
              onChange={e => setMetaPhoneNumberId(e.target.value)}
              placeholder="Phone Number ID (Meta Developers)"
              style={{ padding: '10px 12px', borderRadius: 9, border: '1px solid var(--border)', background: 'var(--ink)', color: 'var(--white)', fontSize: 12.5 }}
            />
            <input
              type="password"
              value={metaAccessToken}
              onChange={e => setMetaAccessToken(e.target.value)}
              placeholder={waStatus?.config?.hasMetaToken ? 'Access Token salvo (digite para trocar)' : 'Meta Permanent Access Token'}
              style={{ padding: '10px 12px', borderRadius: 9, border: '1px solid var(--border)', background: 'var(--ink)', color: 'var(--white)', fontSize: 12.5 }}
            />
            <input
              type="text"
              value={metaTemplateName}
              onChange={e => setMetaTemplateName(e.target.value)}
              placeholder="Nome do template aprovado (opcional)"
              style={{ padding: '10px 12px', borderRadius: 9, border: '1px solid var(--border)', background: 'var(--ink)', color: 'var(--white)', fontSize: 12.5 }}
            />
          </div>
        )}

        {waProvider !== 'baileys' && (
          <div style={{ display: 'flex', gap: 10, alignItems: 'center', flexWrap: 'wrap', marginTop: 12 }}>
            <button type="button" className="button button-small button-primary" onClick={handleSaveExternalProvider} disabled={waBusy}>
              {waBusy ? 'Salvando...' : 'Salvar e verificar conexão'}
            </button>
            <input
              type="text"
              value={testPhone}
              onChange={e => setTestPhone(e.target.value)}
              placeholder="Número para teste (ex: 11999998888)"
              style={{ padding: '8px 12px', borderRadius: 9, border: '1px solid var(--border)', background: 'var(--ink)', color: 'var(--white)', fontSize: 12.5, minWidth: 220 }}
            />
            <button type="button" className="button button-small button-glass" onClick={handleSendTestMessage} disabled={sendingTest || !testPhone.trim()}>
              {sendingTest ? 'Enviando...' : 'Testar envio'}
            </button>
          </div>
        )}

        {waError && <p style={{ color: 'var(--danger)', fontSize: 12, marginTop: 10 }}>{waError}</p>}
        {waNotice && <p style={{ color: 'var(--ok)', fontSize: 12, marginTop: 10 }}>{waNotice}</p>}
      </div>

      {/* Bloco 1B: Resposta Automática no WhatsApp (IA Vendedora) */}
      <div className="dash-panel" style={{ padding: 22, marginBottom: 20 }}>
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: 12 }}>
          <div>
            <h2 style={{ fontSize: 16, margin: 0, display: 'flex', alignItems: 'center', gap: 8 }}>
              <span
                style={{
                  width: 9,
                  height: 9,
                  borderRadius: '50%',
                  background: arEnabled ? 'var(--ok)' : 'var(--muted)',
                  boxShadow: arEnabled ? '0 0 10px var(--ok)' : 'none',
                }}
              />
              Resposta Automática no WhatsApp (IA)
            </h2>
            <small style={{ fontSize: 12, color: 'var(--muted)' }}>
              Quando um cliente responder no WhatsApp, a IA responde com contexto do site/lead e atualiza o CRM para &quot;Respondeu&quot;.
            </small>
          </div>

          <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
            <span className={`seek-badge ${arEnabled ? 'seek-badge-ok' : ''}`}>
              {arEnabled ? 'Ativa 24h' : 'Desativada'}
            </span>
            {arStats.totalInbound > 0 && (
              <span className="seek-badge">
                Recebidas: {arStats.totalInbound} · Respondidas IA: {arStats.totalAutoReplied}
              </span>
            )}
            <button
              type="button"
              className={`button button-small ${arEnabled ? 'button-glass' : 'button-primary'}`}
              disabled={arSaving}
              onClick={() => saveAutoReplySettings(!arEnabled)}
              style={arEnabled ? { borderColor: '#f0a1a155', color: 'var(--danger)' } : undefined}
            >
              {arSaving ? 'Salvando...' : arEnabled ? 'Pausar resposta automática' : 'Ativar resposta automática'}
            </button>
            <button
              type="button"
              className="button button-small button-glass"
              onClick={() => setArExpanded(v => !v)}
            >
              {arExpanded ? 'Ocultar ajustes' : 'Configurar IA & Ver mensagens'}
            </button>
          </div>
        </div>

        {arNotice && <p style={{ color: 'var(--ok)', fontSize: 12, marginTop: 10, marginBottom: 0 }}>{arNotice}</p>}

        {arExpanded && (
          <div style={{ marginTop: 16, paddingTop: 16, borderTop: '1px solid var(--border)', display: 'flex', flexDirection: 'column', gap: 14 }}>
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))', gap: 12 }}>
              <div>
                <label style={{ display: 'block', fontSize: 11.5, color: 'var(--muted)', marginBottom: 6 }}>Modo de resposta</label>
                <select
                  value={arMode}
                  onChange={e => setArMode(e.target.value as AutoReplyMode)}
                  style={{ width: '100%', padding: '9px 12px', borderRadius: 9, border: '1px solid var(--border)', background: 'var(--ink)', color: 'var(--white)', fontSize: 12.5 }}
                >
                  <option value="ai_with_fallback">IA inteligente + template fallback (recomendado)</option>
                  <option value="ai">Somente IA Gemini (sem fallback)</option>
                  <option value="fixed">Somente mensagem fixa / template</option>
                </select>
              </div>

              <div>
                <label style={{ display: 'block', fontSize: 11.5, color: 'var(--muted)', marginBottom: 6 }}>Delay humano antes de responder (seg)</label>
                <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                  <input
                    type="number"
                    min={1}
                    max={60}
                    value={arDelayMin}
                    onChange={e => setArDelayMin(Math.max(1, Number(e.target.value) || 4))}
                    style={{ width: 68, padding: '8px', borderRadius: 9, border: '1px solid var(--border)', background: 'var(--ink)', color: 'var(--white)', fontSize: 12.5, textAlign: 'center' }}
                  />
                  <span style={{ fontSize: 12, color: 'var(--muted)' }}>até</span>
                  <input
                    type="number"
                    min={2}
                    max={120}
                    value={arDelayMax}
                    onChange={e => setArDelayMax(Math.max(arDelayMin, Number(e.target.value) || 10))}
                    style={{ width: 68, padding: '8px', borderRadius: 9, border: '1px solid var(--border)', background: 'var(--ink)', color: 'var(--white)', fontSize: 12.5, textAlign: 'center' }}
                  />
                  <span style={{ fontSize: 12, color: 'var(--muted)' }}>seg</span>
                </div>
              </div>

              <div>
                <label style={{ display: 'block', fontSize: 11.5, color: 'var(--muted)', marginBottom: 6 }}>Máx. respostas automáticas por contato</label>
                <input
                  type="number"
                  min={1}
                  max={20}
                  value={arMaxReplies}
                  onChange={e => setArMaxReplies(Math.max(1, Math.min(20, Number(e.target.value) || 4)))}
                  style={{ width: 88, padding: '8px 10px', borderRadius: 9, border: '1px solid var(--border)', background: 'var(--ink)', color: 'var(--white)', fontSize: 12.5, textAlign: 'center' }}
                />
              </div>
            </div>

            <label style={{ display: 'inline-flex', alignItems: 'center', gap: 8, fontSize: 12.5, color: 'var(--fg2)', cursor: 'pointer' }}>
              <input type="checkbox" checked={arOnlyProspects} onChange={e => setArOnlyProspects(e.target.checked)} />
              Responder apenas leads/contatos que já receberam nossa prospecção (protege amigos e conversas pessoais)
            </label>

            {arMode !== 'fixed' && (
              <div>
                <label style={{ display: 'block', fontSize: 11.5, color: 'var(--muted)', marginBottom: 6 }}>
                  Instruções da IA vendedora (tom, preços, regras de agendamento e objeções)
                </label>
                <textarea
                  value={arPrompt}
                  onChange={e => setArPrompt(e.target.value)}
                  rows={4}
                  style={{ width: '100%', padding: '10px 12px', borderRadius: 10, border: '1px solid var(--border)', background: 'var(--ink)', color: 'var(--white)', fontSize: 12.5, fontFamily: 'inherit', resize: 'vertical' }}
                />
              </div>
            )}

            <div>
              <label style={{ display: 'block', fontSize: 11.5, color: 'var(--muted)', marginBottom: 6 }}>
                Mensagem fixa / fallback (variáveis: <code>{'{nome}'}</code>, <code>{'{cidade}'}</code>, <code>{'{link}'}</code>, <code>{'{link_frase}'}</code>)
              </label>
              <textarea
                value={arFixedTemplate}
                onChange={e => setArFixedTemplate(e.target.value)}
                rows={2}
                style={{ width: '100%', padding: '10px 12px', borderRadius: 10, border: '1px solid var(--border)', background: 'var(--ink)', color: 'var(--white)', fontSize: 12.5, fontFamily: 'inherit', resize: 'vertical' }}
              />
            </div>

            <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap', alignItems: 'center' }}>
              <button type="button" className="button button-small button-primary" onClick={() => saveAutoReplySettings()} disabled={arSaving}>
                {arSaving ? 'Salvando...' : 'Salvar regras da resposta automática'}
              </button>
              <span style={{ fontSize: 11, color: 'var(--muted)' }}>
                Webhook externo (Evolution / Z-API / Meta): <code>POST /api/whatsapp/webhook</code>
              </span>
            </div>

            {/* Simulador de resposta da IA */}
            <div style={{ padding: 14, borderRadius: 10, border: '1px solid var(--border)', background: 'rgba(150,103,255,0.04)' }}>
              <strong style={{ display: 'block', fontSize: 12.5, color: 'var(--white)', marginBottom: 8 }}>
                Simular resposta da IA antes de ativar
              </strong>
              <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
                <input
                  type="text"
                  value={arSimInput}
                  onChange={e => setArSimInput(e.target.value)}
                  placeholder="Digite o que um cliente perguntaria no WhatsApp..."
                  style={{ flex: 1, minWidth: 240, padding: '8px 12px', borderRadius: 9, border: '1px solid var(--border)', background: 'var(--ink)', color: 'var(--white)', fontSize: 12.5 }}
                />
                <button type="button" className="button button-small button-glass" onClick={handleSimulateAutoReply} disabled={arSimBusy || !arSimInput.trim()}>
                  {arSimBusy ? 'Gerando...' : 'Testar resposta IA'}
                </button>
              </div>
              {arSimResult && (
                <pre className="lead-output-text" style={{ marginTop: 10, marginBottom: 0, whiteSpace: 'pre-wrap' }}>
                  {arSimResult}
                </pre>
              )}
            </div>

            {/* Caixa de entrada / log de respostas */}
            <div>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 8 }}>
                <strong style={{ fontSize: 13, color: 'var(--white)' }}>
                  Últimas mensagens recebidas & respostas automáticas ({arReplies.length})
                </strong>
                <div style={{ display: 'flex', gap: 8 }}>
                  <button type="button" className="button button-small button-glass" onClick={() => refreshWaStatus(false)}>
                    Atualizar
                  </button>
                  {arReplies.length > 0 && (
                    <button type="button" className="button button-small button-glass" onClick={handleClearReplies} style={{ color: 'var(--danger)' }}>
                      Limpar log
                    </button>
                  )}
                </div>
              </div>

              {arReplies.length === 0 ? (
                <p style={{ fontSize: 12, color: 'var(--muted)', margin: 0 }}>
                  Nenhuma mensagem recebida ainda. Quando alguém responder no WhatsApp conectado, aparecerá aqui em tempo real.
                </p>
              ) : (
                <div style={{ display: 'flex', flexDirection: 'column', gap: 8, maxHeight: 300, overflowY: 'auto' }}>
                  {arReplies.slice(0, 30).map(item => {
                    const replyKey = item.jid || item.phone
                    return (
                      <div
                        key={item.id}
                        style={{
                          padding: '10px 12px',
                          borderRadius: 10,
                          border: `1px solid ${item.direction === 'in' ? '#d8b56a44' : '#3d9d5f44'}`,
                          background: 'var(--ink)',
                          fontSize: 12,
                        }}
                      >
                        <div style={{ display: 'flex', justifyContent: 'space-between', gap: 8, flexWrap: 'wrap', marginBottom: 4 }}>
                          <div>
                            <span className={`seek-badge ${item.direction === 'in' ? '' : 'seek-badge-ok'}`} style={{ marginRight: 8 }}>
                              {item.direction === 'in' ? 'Cliente respondeu' : item.autoReplied ? '✓ IA respondeu' : 'Resposta manual'}
                            </span>
                            <strong style={{ color: 'var(--white)' }}>{item.leadName || item.pushName || item.phone}</strong>
                            {item.phone && <span style={{ color: 'var(--muted)', marginLeft: 8 }}>{item.phone}</span>}
                          </div>
                          <div style={{ display: 'flex', gap: 8, alignItems: 'center' }}>
                            <span style={{ fontSize: 11, color: 'var(--muted)' }}>
                              {new Date(item.timestamp).toLocaleString('pt-BR')}
                            </span>
                            {item.leadId && (
                              <Link href={`/app/leads/${item.leadId}`} className="button button-small button-glass" style={{ padding: '2px 8px', fontSize: 11 }}>
                                Lead →
                              </Link>
                            )}
                          </div>
                        </div>
                        <p style={{ margin: '4px 0 0', color: 'var(--fg2)', whiteSpace: 'pre-wrap' }}>{item.text}</p>
                        {item.error && <p style={{ margin: '4px 0 0', color: 'var(--danger)', fontSize: 11 }}>Erro: {item.error}</p>}
                        {item.direction === 'in' && isWaConnected && (
                          <div style={{ display: 'flex', gap: 6, marginTop: 8 }}>
                            <input
                              type="text"
                              value={manualReplyText[replyKey] || ''}
                              onChange={e => setManualReplyText(prev => ({ ...prev, [replyKey]: e.target.value }))}
                              placeholder="Responder manualmente..."
                              style={{ flex: 1, padding: '6px 10px', borderRadius: 8, border: '1px solid var(--border)', background: 'var(--panel)', color: 'var(--white)', fontSize: 12 }}
                            />
                            <button
                              type="button"
                              className="button button-small button-primary"
                              onClick={() => handleManualReplySend(item)}
                              disabled={manualReplyBusy === replyKey || !(manualReplyText[replyKey] || '').trim()}
                            >
                              {manualReplyBusy === replyKey ? '...' : 'Enviar'}
                            </button>
                          </div>
                        )}
                      </div>
                    )
                  })}
                </div>
              )}
            </div>
          </div>
        )}
      </div>

      {/* Bloco 2: Configuração da Automação */}
      <div className="dash-panel" style={{ padding: 22, marginBottom: 20 }}>
        <h2 style={{ fontSize: 16, marginBottom: 14 }}>2. Configurar lote de automação</h2>

        <div className="seek-form">
          <div className="seek-field">
            <span>O que você vende</span>
            <select value={service} onChange={e => { setService(e.target.value); setOnlyWithoutSite(e.target.value === 'sites' || e.target.value === 'redesign_sites') }} disabled={running}>
              {Object.entries(categories).map(([cat, svcs]) => (
                <optgroup key={cat} label={cat}>
                  {svcs.map(s => (
                    <option key={s.slug} value={s.slug}>{s.nome}</option>
                  ))}
                </optgroup>
              ))}
            </select>
          </div>

          <div className="seek-field">
            <span style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 6 }}>
              Nicho
              <button
                type="button"
                disabled={running}
                onClick={() => setNiche('Todos')}
                style={{
                  background: isAllNiches(niche) ? 'var(--violet)' : 'rgba(150,103,255,.14)',
                  color: isAllNiches(niche) ? '#fff' : 'var(--violet-light)',
                  borderRadius: 99,
                  padding: '1px 8px',
                  fontSize: 10,
                  fontWeight: 600,
                  cursor: 'pointer',
                }}
              >
                Todos
              </button>
            </span>
            <SuggestionInput
              value={niche}
              onChange={setNiche}
              suggestions={niches}
              placeholder="Ex: Todos, Barbearias, Dentistas..."
            />
          </div>

          <div className="seek-field seek-field-grow">
            <span style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 6 }}>
              Cidade / Região
              <button
                type="button"
                disabled={running}
                onClick={() => setCity('Todos os locais')}
                style={{
                  background: isAllCities(city) ? 'var(--violet)' : 'rgba(150,103,255,.14)',
                  color: isAllCities(city) ? '#fff' : 'var(--violet-light)',
                  borderRadius: 99,
                  padding: '1px 8px',
                  fontSize: 10,
                  fontWeight: 600,
                  cursor: 'pointer',
                }}
              >
                Todos locais
              </button>
            </span>
            <SuggestionInput
              value={city}
              onChange={setCity}
              suggestions={allCities}
              placeholder="Ex: Todos os locais, São Paulo, SP, Grande SP..."
            />
          </div>

          <div className="seek-field seek-field-refine">
            <span>Refinar <em>(opcional)</em></span>
            <SuggestionInput
              value={refine}
              onChange={setRefine}
              suggestions={refineSuggestions}
              placeholder="Bairro, região..."
            />
          </div>
        </div>

        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))', gap: 16, marginTop: 18, paddingTop: 16, borderTop: '1px solid var(--border)' }}>
          <div>
            <label style={{ display: 'block', fontSize: 12, color: 'var(--muted)', marginBottom: 8 }}>
              <strong style={{ color: 'var(--white)' }}>Automação — Quantos criar e enviar:</strong>
            </label>
            <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
              <input
                type="number"
                min={1}
                max={100}
                value={quantity}
                disabled={running}
                onChange={e => setQuantity(Math.max(1, Math.min(100, Number(e.target.value) || 1)))}
                style={{ width: 82, padding: '9px 12px', borderRadius: 9, border: '1px solid var(--violet)', background: 'var(--ink)', color: 'var(--white)', fontSize: 15, fontWeight: 700, textAlign: 'center' }}
              />
              {[3, 5, 10, 20, 30, 50, 100].map(q => (
                <button
                  key={q}
                  type="button"
                  disabled={running}
                  className={`seek-chip ${quantity === q ? 'active' : ''}`}
                  onClick={() => setQuantity(q)}
                >
                  {q}
                </button>
              ))}
            </div>
          </div>

          <div>
            <label style={{ display: 'block', fontSize: 12, color: 'var(--muted)', marginBottom: 8 }}>
              <strong style={{ color: 'var(--white)' }}>Intervalo anti-ban entre mensagens (seg):</strong>
            </label>
            <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
              <input
                type="number"
                min={5}
                max={180}
                value={delayMinSec}
                disabled={running}
                onChange={e => setDelayMinSec(Math.max(5, Number(e.target.value) || 10))}
                style={{ width: 72, padding: '9px 10px', borderRadius: 9, border: '1px solid var(--border)', background: 'var(--ink)', color: 'var(--white)', fontSize: 13, textAlign: 'center' }}
              />
              <span style={{ color: 'var(--muted)', fontSize: 12 }}>até</span>
              <input
                type="number"
                min={5}
                max={300}
                value={delayMaxSec}
                disabled={running}
                onChange={e => setDelayMaxSec(Math.max(delayMinSec, Number(e.target.value) || 30))}
                style={{ width: 72, padding: '9px 10px', borderRadius: 9, border: '1px solid var(--border)', background: 'var(--ink)', color: 'var(--white)', fontSize: 13, textAlign: 'center' }}
              />
              <span style={{ color: 'var(--muted)', fontSize: 12 }}>seg</span>
            </div>
          </div>
        </div>

        <div style={{ marginTop: 16, paddingTop: 14, borderTop: '1px solid var(--border)' }}>
          <label style={{ display: 'block', fontSize: 12, color: 'var(--muted)', marginBottom: 8 }}>
            <strong style={{ color: 'var(--white)' }}>Templates 3D dos sites (agendamento por conversa, sem ligação):</strong>
          </label>
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6 }}>
            <button
              type="button"
              disabled={running}
              className={`seek-chip ${siteTemplate === 'auto' ? 'active' : ''}`}
              onClick={() => setSiteTemplate('auto')}
              title="Alterna entre os estilos 3D compatíveis com cada barbearia ou loja do lote"
            >
              Automático · Variar 3D por loja
            </button>
            {SITE_TEMPLATE_LIST.map(tpl => (
              <button
                key={tpl.id}
                type="button"
                disabled={running}
                className={`seek-chip ${siteTemplate === tpl.id ? 'active' : ''}`}
                onClick={() => setSiteTemplate(tpl.id)}
                title={tpl.description}
              >
                {tpl.label}
              </button>
            ))}
          </div>
        </div>

        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(260px, 1fr))', gap: 10, marginTop: 16 }}>
          <label style={{ display: 'inline-flex', alignItems: 'center', gap: 8, fontSize: 12.5, color: 'var(--fg2)', cursor: 'pointer' }}>
            <input type="checkbox" checked={onlyWithoutSite} onChange={e => setOnlyWithoutSite(e.target.checked)} disabled={running} />
            Filtrar apenas estabelecimentos sem site próprio
          </label>
          <label style={{ display: 'inline-flex', alignItems: 'center', gap: 8, fontSize: 12.5, color: 'var(--fg2)', cursor: 'pointer' }}>
            <input type="checkbox" checked={publishSite} onChange={e => setPublishSite(e.target.checked)} disabled={running} />
            Publicar sites na nuvem e apagar cópia local do PC
          </label>
          <label style={{ display: 'inline-flex', alignItems: 'center', gap: 8, fontSize: 12.5, color: 'var(--fg2)', cursor: 'pointer' }}>
            <input type="checkbox" checked={sendWhatsApp} onChange={e => setSendWhatsApp(e.target.checked)} disabled={running} />
            Enviar mensagem automática no WhatsApp após criar site
          </label>
          <label style={{ display: 'inline-flex', alignItems: 'center', gap: 8, fontSize: 12.5, color: 'var(--fg2)', cursor: 'pointer' }}>
            <input type="checkbox" checked={onlyMobileWhatsApp} onChange={e => setOnlyMobileWhatsApp(e.target.checked)} disabled={running} />
            Apenas celulares com WhatsApp provável (9xxxx-xxxx)
          </label>
          <label style={{ display: 'inline-flex', alignItems: 'center', gap: 8, fontSize: 12.5, color: 'var(--fg2)', cursor: 'pointer' }}>
            <input type="checkbox" checked={skipAlreadyContacted} onChange={e => setSkipAlreadyContacted(e.target.checked)} disabled={running} />
            Pular leads já contatados anteriormente
          </label>
        </div>

        <div style={{ display: 'flex', alignItems: 'center', gap: 12, marginTop: 20, flexWrap: 'wrap' }}>
          {!running ? (
            <button
              type="button"
              className="button button-primary"
              onClick={startAutomation}
              disabled={!niche.trim() || !city.trim()}
            >
              Iniciar Automação ({quantity} {quantity === 1 ? 'lead' : 'leads'})
            </button>
          ) : (
            <button
              type="button"
              className="button button-glass"
              onClick={stopAutomation}
              style={{ borderColor: '#f0a1a155', color: 'var(--danger)' }}
            >
              Parar Automação
            </button>
          )}
          {sendWhatsApp && !isWaConnected && (
            <span style={{ fontSize: 12, color: 'var(--warn)' }}>
              Conecte o WhatsApp acima para habilitar o disparo automático (ou desmarque &quot;Enviar mensagem automática&quot; para só preparar tudo no CRM).
            </span>
          )}
        </div>

        {runError && (
          <div role="alert" style={{ marginTop: 14, padding: '10px 14px', borderRadius: 10, border: '1px solid #f0a1a144', color: 'var(--danger)', fontSize: 12.5 }}>
            {runError}
          </div>
        )}
      </div>

      {/* Bloco 3: Progresso e Fila ao Vivo */}
      {(running || logs.length > 0 || items.length > 0) && (
        <div className="dash-panel" style={{ padding: 22 }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 10, marginBottom: 10, flexWrap: 'wrap' }}>
            <strong style={{ fontSize: 14, color: 'var(--white)' }}>
              {running
                ? waitRemaining > 0
                  ? `Pausa anti-ban: próximo envio em ${waitRemaining}s...`
                  : (logs[logs.length - 1]?.message || 'Executando...')
                : (logs[logs.length - 1]?.message || 'Execução finalizada')}
            </strong>
            <span style={{ fontSize: 12, fontWeight: 700, color: running ? 'var(--violet-light)' : 'var(--ok)' }}>
              {progress}%
            </span>
          </div>

          <div style={{ height: 6, borderRadius: 99, background: 'var(--border)', overflow: 'hidden', marginBottom: 14 }}>
            <div
              style={{
                width: `${progress}%`,
                height: '100%',
                background: 'linear-gradient(90deg, var(--violet), var(--ok))',
                transition: 'width .25s ease',
              }}
            />
          </div>

          {summary && (
            <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap', marginBottom: 16 }}>
              <span className="seek-badge seek-badge-ok">Sites criados: {summary.sitesCreated}</span>
              <span className="seek-badge seek-badge-ok">Publicados: {summary.publishedCount}</span>
              <span className="seek-badge seek-badge-ok">WhatsApps enviados: {summary.sentCount}</span>
              {(summary.skippedCount ?? 0) > 0 && <span className="seek-badge">Já contatados pulados: {summary.skippedCount}</span>}
              {summary.noWhatsAppCount > 0 && <span className="seek-badge seek-badge-gap">Sem WhatsApp: {summary.noWhatsAppCount}</span>}
              {summary.failedCount > 0 && <span className="seek-badge seek-badge-gap">Falhas: {summary.failedCount}</span>}
            </div>
          )}

          {logs.length > 0 && (
            <div style={{ display: 'flex', flexDirection: 'column', gap: 4, fontSize: 12, color: 'var(--muted)', marginBottom: items.length > 0 ? 18 : 0, maxHeight: 160, overflowY: 'auto' }}>
              {logs.map((l, idx) => (
                <div key={`${l.step}-${idx}`} style={{ display: 'flex', gap: 8 }}>
                  <span style={{ fontFamily: 'monospace', opacity: 0.6 }}>{l.time}</span>
                  <span>› {l.message}</span>
                </div>
              ))}
            </div>
          )}

          {items.length > 0 && (
            <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
              {items.map(item => {
                const st = ITEM_STATUS_LABELS[item.status]
                const cleanWa = item.phone.replace(/\D/g, '')
                const waMeDigits = cleanWa.startsWith('55') ? cleanWa : `55${cleanWa}`
                return (
                  <div key={item.placeId} style={{ padding: '14px 16px', borderRadius: 12, border: '1px solid var(--border)', background: 'var(--ink)' }}>
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 10, flexWrap: 'wrap' }}>
                      <div>
                        <strong style={{ fontSize: 14, color: 'var(--white)' }}>
                          {item.index + 1}. {item.name}
                        </strong>
                        <span style={{ fontSize: 12, color: 'var(--muted)', marginLeft: 10 }}>
                          {item.city}{item.phone ? ` · ${item.phone}` : ''}
                        </span>
                      </div>
                      <span className={st.badgeClass}>{st.label}</span>
                    </div>

                    {item.error && (
                      <p style={{ fontSize: 11.5, color: 'var(--danger)', marginTop: 6 }}>{item.error}</p>
                    )}

                    <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', marginTop: 10 }}>
                      {item.publishedUrl && (
                        <a href={item.publishedUrl} target="_blank" rel="noopener noreferrer" className="button button-small button-glass" style={{ color: 'var(--ok)', borderColor: '#3d9d5f55' }}>
                          Site no ar ↗
                        </a>
                      )}
                      {item.message && (
                        <button
                          type="button"
                          className="button button-small button-glass"
                          onClick={() => setExpandedMsgIdx(expandedMsgIdx === item.index ? null : item.index)}
                        >
                          {expandedMsgIdx === item.index ? 'Ocultar mensagem' : 'Ver mensagem'}
                        </button>
                      )}
                      {item.message && item.phone && (item.status === 'prepared' || item.status === 'failed') && isWaConnected && (
                        <button
                          type="button"
                          className="button button-small button-primary"
                          onClick={() => retrySingleSend(item)}
                          disabled={retryingIdx === item.index}
                        >
                          {retryingIdx === item.index ? 'Enviando...' : 'Enviar automático'}
                        </button>
                      )}
                      {item.message && cleanWa && (
                        <a
                          href={`https://wa.me/${waMeDigits}?text=${encodeURIComponent(item.message)}`}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="button button-small button-glass"
                        >
                          Abrir wa.me ↗
                        </a>
                      )}
                      {item.leadId && (
                        <Link href={`/app/leads/${item.leadId}`} className="button button-small button-glass" style={{ marginLeft: 'auto' }}>
                          Abrir lead →
                        </Link>
                      )}
                    </div>

                    {expandedMsgIdx === item.index && item.message && (
                      <pre className="lead-output-text" style={{ marginTop: 10, whiteSpace: 'pre-wrap' }}>
                        {item.message}
                      </pre>
                    )}
                  </div>
                )
              })}
            </div>
          )}
        </div>
      )}

      {/* Bloco 4: Consulta rápida de histórico anti-duplicidade */}
      <div className="dash-panel" style={{ padding: 22, marginTop: 20 }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 12, marginBottom: 12 }}>
          <div>
            <h2 style={{ fontSize: 16, margin: 0 }}>Verificar se já enviou mensagem para o estabelecimento</h2>
            <small style={{ fontSize: 12, color: 'var(--muted)' }}>
              Base persistente com <strong style={{ color: 'var(--white)' }}>{historyTotal}</strong> estabelecimento(s) contatado(s). Impede reenvios mesmo entre buscas diferentes ou leads apagados.
            </small>
          </div>
          <div style={{ display: 'flex', gap: 8, alignItems: 'center', flexWrap: 'wrap' }}>
            <input
              type="text"
              value={historyQuery}
              onChange={e => {
                const v = e.target.value
                setHistoryQuery(v)
                void refreshSentHistory(v)
              }}
              placeholder="Buscar por nome, cidade ou telefone..."
              style={{ padding: '8px 12px', borderRadius: 9, border: '1px solid var(--border)', background: 'var(--ink)', color: 'var(--white)', fontSize: 12.5, minWidth: 260 }}
            />
            <button
              type="button"
              className="button button-small button-glass"
              onClick={() => refreshSentHistory(historyQuery)}
              disabled={historyLoading}
            >
              {historyLoading ? 'Buscando...' : 'Verificar'}
            </button>
          </div>
        </div>

        {historyQuery.trim() && (
          <div style={{ marginBottom: 12, fontSize: 12.5 }}>
            {historyRecords.length > 0 ? (
              <span className="seek-badge seek-badge-ok">
                ✓ Encontrado(s) {historyRecords.length} registro(s) — já recebeu mensagem anteriormente
              </span>
            ) : (
              <span className="seek-badge">
                Nenhum envio encontrado para &quot;{historyQuery.trim()}&quot; — liberado para contato
              </span>
            )}
          </div>
        )}

        {historyRecords.length === 0 ? (
          <p style={{ fontSize: 12.5, color: 'var(--muted)', margin: 0 }}>
            {historyQuery.trim() ? 'Sem correspondências no histórico.' : 'Nenhum envio registrado ainda.'}
          </p>
        ) : (
          <div style={{ display: 'flex', flexDirection: 'column', gap: 8, maxHeight: 320, overflowY: 'auto' }}>
            {historyRecords.slice(0, 40).map(rec => (
              <div
                key={rec.id}
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                  gap: 10,
                  flexWrap: 'wrap',
                  padding: '10px 12px',
                  borderRadius: 10,
                  border: '1px solid var(--border)',
                  background: 'var(--ink)',
                  fontSize: 12,
                }}
              >
                <div>
                  <strong style={{ color: 'var(--white)' }}>{rec.leadName}</strong>
                  <span style={{ color: 'var(--muted)', marginLeft: 8 }}>
                    {rec.city || ''}{(rec.whatsapp || rec.phone) ? ` · ${rec.whatsapp || rec.phone}` : ''}
                  </span>
                </div>
                <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
                  <span className="seek-badge seek-badge-ok" style={{ fontSize: 10 }}>
                    ✓ {new Date(rec.sentAt).toLocaleString('pt-BR')} · {rec.provider}
                  </span>
                  {rec.publishedUrl && (
                    <a href={rec.publishedUrl} target="_blank" rel="noopener noreferrer" className="button button-small button-glass" style={{ padding: '3px 8px', fontSize: 11 }}>
                      Site ↗
                    </a>
                  )}
                  {rec.leadId && (
                    <Link href={`/app/leads/${rec.leadId}`} className="button button-small button-glass" style={{ padding: '3px 8px', fontSize: 11 }}>
                      Lead →
                    </Link>
                  )}
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      {showDeployModal && (
        <DeployConfigModal
          onClose={() => setShowDeployModal(false)}
          onSavedAndRetry={() => {
            setShowDeployModal(false)
            refreshDeploy()
          }}
        />
      )}
    </>
  )
}
