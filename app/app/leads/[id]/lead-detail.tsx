'use client'

import { useEffect, useRef, useState } from 'react'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import type { GeneratedPostOutput, Lead, PipelineStage, SentRecord } from '@/lib/types'
import { STAGES } from '@/lib/types'
import { getServiceBySlug } from '@/lib/services'
import { SITE_TEMPLATE_LIST, SITE_TEMPLATES, isValidSiteTemplate } from '@/lib/site-templates'
import { renderPromoCardPng } from '@/lib/card-canvas'
import SitePreviewModal from '@/app/app/_components/site-preview-modal'
import DeployConfigModal from '@/app/app/_components/deploy-modal'

const POST_FORMATS = ['Feed 1:1', 'Feed 4:5', 'Carrossel'] as const
const POST_THEMES = [
  'Promoção da semana', 'Oferta do dia', 'Happy hour', 'Novidade',
  'Serviço em destaque', 'Bastidores', 'Depoimento', 'Dica do nicho', 'Personalizado',
] as const

async function resizeImageToDataUrl(file: File, maxDim = 900): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader()
    reader.onload = () => {
      const img = new Image()
      img.onload = () => {
        const scale = Math.min(1, maxDim / Math.max(img.width, img.height))
        const w = Math.round(img.width * scale)
        const h = Math.round(img.height * scale)
        const canvas = document.createElement('canvas')
        canvas.width = w
        canvas.height = h
        canvas.getContext('2d')!.drawImage(img, 0, 0, w, h)
        resolve(canvas.toDataURL('image/jpeg', 0.82))
      }
      img.onerror = reject
      img.src = String(reader.result)
    }
    reader.onerror = reject
    reader.readAsDataURL(file)
  })
}

export default function LeadDetail({ lead: initialLead }: { lead: Lead }) {
  const router = useRouter()
  const fileInputRef = useRef<HTMLInputElement>(null)
  const [lead, setLead] = useState(initialLead)
  const [notes, setNotes] = useState(lead.notes)
  const [generating, setGenerating] = useState<Record<string, boolean>>({})
  const [outputs, setOutputs] = useState(lead.outputs)
  const [refImages, setRefImages] = useState<string[]>(lead.outputs?.referenceImages || [])
  const [savingNotes, setSavingNotes] = useState(false)
  const [checkingIg, setCheckingIg] = useState(false)
  const [skipSaveUrl, setSkipSaveUrl] = useState(false)
  const [siteTemplate, setSiteTemplate] = useState<string>(lead.outputs?.siteTemplate || 'auto')
  const [showSiteModal, setShowSiteModal] = useState(false)
  const [showDeployModal, setShowDeployModal] = useState(false)
  const [deploying, setDeploying] = useState(false)
  const [deployStatus, setDeployStatus] = useState<{ configured: boolean; activeProvider: string | null; autoPublish: boolean }>({
    configured: false,
    activeProvider: null,
    autoPublish: true,
  })
  const [journeyNotice, setJourneyNotice] = useState('')
  const [unlockStep2, setUnlockStep2] = useState(false)
  const [unlockStep3, setUnlockStep3] = useState(false)
  const [showStrategy, setShowStrategy] = useState(false)
  const [postFormat, setPostFormat] = useState<string>('Feed 1:1')
  const [postTheme, setPostTheme] = useState<string>('Promoção da semana')
  const [postDetails, setPostDetails] = useState('')
  const [sendingWa, setSendingWa] = useState(false)
  const [sentMatch, setSentMatch] = useState<{ alreadySent: boolean; reason?: string; record?: SentRecord } | null>(null)
  const [markingManual, setMarkingManual] = useState(false)

  function refreshDeployStatus() {
    fetch('/api/deploy')
      .then(r => r.json())
      .then(d => {
        setDeployStatus({
          configured: Boolean(d.configured),
          activeProvider: d.activeProvider || null,
          autoPublish: d.autoPublish !== false,
        })
      })
      .catch(() => {})
  }

  function refreshSentCheck() {
    fetch('/api/sent-history', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        action: 'check',
        leadId: lead.id,
        placeId: lead.placeId,
        cid: lead.cid,
        phone: lead.phone,
        whatsapp: lead.whatsapp,
        name: lead.name,
        city: lead.city,
      }),
    })
      .then(r => r.ok ? r.json() : null)
      .then(d => {
        if (d) setSentMatch(d)
      })
      .catch(() => {})
  }

  useEffect(() => {
    refreshDeployStatus()
    refreshSentCheck()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  const currentStageIdx = STAGES.findIndex(s => s.value === lead.stage)
  const nextStage = currentStageIdx >= 0 && currentStageIdx < STAGES.length - 1 ? STAGES[currentStageIdx + 1] : null
  const serviceLabel = lead.service ? getServiceBySlug(lead.service)?.nome : undefined
  const igHandle = lead.instagramUrl?.replace(/\/+$/, '').split('/').pop()
  const rawWaPhone = (lead.whatsapp || lead.phone || '').replace(/\D/g, '')
  const waDigits = rawWaPhone ? (rawWaPhone.startsWith('55') && rawWaPhone.length >= 12 ? rawWaPhone : `55${rawWaPhone}`) : ''

  async function persistOutputs(nextOutputs: Lead['outputs']) {
    const res = await fetch('/api/leads', {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ id: lead.id, outputs: nextOutputs }),
    })
    if (!res.ok) throw new Error('Conteúdo gerado, mas não foi possível salvar no lead.')
    const updated = await res.json()
    setOutputs(updated.outputs)
    setLead(updated)
  }

  async function updateStage(stage: PipelineStage) {
    const res = await fetch('/api/leads', {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ id: lead.id, stage }),
    })
    if (res.ok) setLead(await res.json())
  }

  async function saveNotes() {
    setSavingNotes(true)
    await fetch('/api/leads', {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ id: lead.id, notes }),
    })
    setSavingNotes(false)
  }

  async function handleCheckInstagram() {
    setCheckingIg(true)
    try {
      const res = await fetch('/api/instagram', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ name: lead.name, city: lead.city, website: lead.website }),
      })
      if (res.ok) {
        const data = await res.json()
        const nextSignals = lead.signals.filter(s => s.type !== 'sem_instagram')
        if (!data.instagramUrl) {
          nextSignals.push({ type: 'sem_instagram', label: 'Sem Instagram encontrado', positive: false })
        }
        const put = await fetch('/api/leads', {
          method: 'PUT',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            id: lead.id,
            instagramUrl: data.instagramUrl || undefined,
            instagramFollowers: data.instagramFollowers || undefined,
            instagramChecked: true,
            signals: nextSignals,
          }),
        })
        if (put.ok) setLead(await put.json())
      }
    } catch { /* ignore */ }
    setCheckingIg(false)
  }

  async function handleRefFiles(files: FileList | null) {
    if (!files || files.length === 0) return
    const remaining = Math.max(0, 5 - refImages.length)
    const selected = Array.from(files).slice(0, remaining)
    const encoded = await Promise.all(selected.map(f => resizeImageToDataUrl(f)))
    const nextRefs = [...refImages, ...encoded].slice(0, 5)
    setRefImages(nextRefs)
    await persistOutputs({ ...outputs, referenceImages: nextRefs })
  }

  async function removeRefImage(idx: number) {
    const nextRefs = refImages.filter((_, i) => i !== idx)
    setRefImages(nextRefs)
    await persistOutputs({ ...outputs, referenceImages: nextRefs })
  }

  async function generateOutput(type: 'strategy' | 'message' | 'site' | 'support_image' | 'post') {
    setGenerating(g => ({ ...g, [type]: true }))
    try {
      const res = await fetch('/api/ai', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          type,
          leadId: lead.id,
          leadCid: lead.cid,
          siteTemplate,
          skipSaveUrl,
          leadReferenceImages: refImages,
          postFormat,
          postTheme,
          postDetails,
          leadSiteUrl: outputs.publishedUrl || undefined,
          leadName: lead.name,
          leadCity: lead.city,
          leadCategory: lead.category,
          leadSignals: lead.signals.map(s => s.label),
          leadPhone: lead.phone,
          leadAddress: lead.address,
          leadWebsite: lead.website,
          leadPhotoUrl: lead.photoUrl,
          leadRating: lead.rating,
          leadReviewCount: lead.reviewCount,
          leadInstagramUrl: lead.instagramUrl,
          leadMapsUrl: lead.mapsUrl,
          leadOpeningHours: lead.openingHours,
        }),
      })
      const data = await res.json()
      if (!res.ok) throw new Error(data.error || 'Não foi possível gerar o conteúdo.')

      if (type === 'site') {
        let nextOutputs: Lead['outputs'] = {
          ...outputs,
          referenceImages: refImages,
          siteHtml: data.content,
          siteSlug: data.slug || outputs.siteSlug,
          siteTemplate: data.template || (siteTemplate !== 'auto' ? siteTemplate : outputs.siteTemplate),
        }

        if (!skipSaveUrl && deployStatus.configured && deployStatus.autoPublish) {
          setJourneyNotice('1/3 Site montado — publicando no repositório...')
          const depRes = await fetch('/api/deploy', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
              leadId: lead.id,
              slug: data.slug || outputs.siteSlug,
              deployPath: outputs.deployPath,
              name: lead.name,
              city: lead.city,
              html: data.content,
            }),
          })
          const depData = await depRes.json().catch(() => ({}))
          if (depRes.ok && depData.publishedUrl) {
            const purgeLocal = Boolean(depData.localDeleted)
            if (purgeLocal) setRefImages([])
            nextOutputs = {
              ...nextOutputs,
              ...(purgeLocal ? { siteHtml: undefined, referenceImages: undefined } : {}),
              publishedUrl: depData.publishedUrl,
              deployPath: depData.deployPath || outputs.deployPath,
              deployProjectId: depData.deployProjectId || outputs.deployProjectId,
              deployProvider: depData.provider,
              expiresAt: depData.expiresAt,
            }

            setJourneyNotice('2/3 Publicado — gerando mensagem IA com o link...')
            const msgRes = await fetch('/api/ai', {
              method: 'POST',
              headers: { 'Content-Type': 'application/json' },
              body: JSON.stringify({
                type: 'message',
                leadId: lead.id,
                leadSiteUrl: depData.publishedUrl,
                leadName: lead.name,
                leadCity: lead.city,
                leadCategory: lead.category,
                leadSignals: lead.signals.map(s => s.label),
              }),
            })
            const msgData = await msgRes.json().catch(() => ({}))
            if (msgRes.ok && msgData.content) {
              nextOutputs = { ...nextOutputs, message: msgData.content }
            }
            setJourneyNotice('Concluído — site publicado e mensagem pronta com o link.')
          } else {
            setJourneyNotice(depData.error ? `Site gerado, mas erro ao publicar: ${depData.error}` : 'Site gerado.')
          }
        } else {
          setJourneyNotice('')
        }

        await persistOutputs(nextOutputs)
      } else if (type === 'support_image') {
        const pngUrl = await renderPromoCardPng({
          businessName: lead.name,
          category: lead.category,
          city: lead.city,
          headline: data.headline,
          subline: data.subline,
          cta: data.cta,
          photoUrl: refImages[0] || lead.photoUrl,
          phone: lead.phone,
        })
        await persistOutputs({
          ...outputs,
          supportImage: { headline: data.headline, subline: data.subline, cta: data.cta, imageDataUrl: pngUrl },
        })
      } else if (type === 'post') {
        const pngUrl = await renderPromoCardPng({
          businessName: lead.name,
          category: lead.category,
          city: lead.city,
          tag: `${postTheme} · ${postFormat}`,
          headline: data.headline,
          subline: data.subline,
          cta: data.cta,
          photoUrl: refImages[0] || lead.photoUrl,
          aspect: postFormat === 'Feed 4:5' ? '4:5' : '1:1',
          phone: lead.phone,
        })
        const newPost: GeneratedPostOutput = {
          id: crypto.randomUUID(),
          format: postFormat,
          theme: postTheme,
          headline: data.headline,
          subline: data.subline,
          cta: data.cta,
          caption: data.caption,
          imageDataUrl: pngUrl,
          createdAt: new Date().toISOString(),
        }
        await persistOutputs({
          ...outputs,
          posts: [newPost, ...(outputs.posts || [])],
        })
      } else {
        await persistOutputs({ ...outputs, [type]: data.content })
      }
    } catch (error) {
      alert(error instanceof Error ? error.message : 'Não foi possível gerar o conteúdo.')
    }
    setGenerating(g => ({ ...g, [type]: false }))
  }

  async function handlePublishFree() {
    if (!outputs.siteHtml) return
    setDeploying(true)
    try {
      const res = await fetch('/api/deploy', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          leadId: lead.id,
          slug: outputs.siteSlug,
          deployPath: outputs.deployPath,
          name: lead.name,
          city: lead.city,
          html: outputs.siteHtml,
        }),
      })
      const data = await res.json()
      if (res.status === 428 || data.needsConfig) {
        setShowDeployModal(true)
      } else if (!res.ok) {
        throw new Error(data.error || 'Não foi possível publicar.')
      } else {
        if (data.localDeleted) setRefImages([])
        setOutputs(prev => ({
          ...prev,
          ...(data.localDeleted ? { siteHtml: undefined, referenceImages: undefined } : {}),
          publishedUrl: data.publishedUrl,
          deployPath: data.deployPath || prev.deployPath,
          deployProjectId: data.deployProjectId || prev.deployProjectId,
          deployProvider: data.provider,
          expiresAt: data.expiresAt,
        }))
        setJourneyNotice(
          data.localDeleted
            ? `Publicado em ${data.publishedUrl} (cópia local removida do PC)`
            : `Publicado em ${data.publishedUrl}`
        )
      }
    } catch (e) {
      alert(e instanceof Error ? e.message : 'Erro ao publicar grátis.')
    }
    setDeploying(false)
  }

  async function handleUnpublish() {
    setDeploying(true)
    try {
      await fetch(`/api/deploy?slug=${encodeURIComponent(outputs.siteSlug || '')}&leadId=${encodeURIComponent(lead.id)}`, {
        method: 'DELETE',
      })
      setOutputs(prev => ({
        ...prev,
        publishedUrl: undefined,
        deployPath: undefined,
        deployProjectId: undefined,
        deployProvider: undefined,
        expiresAt: undefined,
      }))
      setJourneyNotice('Site removido do servidor (cota liberada).')
    } catch { /* ignore */ }
    setDeploying(false)
  }

  async function handleAutoSendWhatsApp(forceResend = false) {
    if (!outputs.message || !(lead.whatsapp || lead.phone)) return
    const prevDate = outputs.whatsappSentAt || sentMatch?.record?.sentAt
    if (!forceResend && (sentMatch?.alreadySent || outputs.whatsappStatus === 'sent')) {
      const when = prevDate ? new Date(prevDate).toLocaleString('pt-BR') : 'data anterior'
      const reason = sentMatch?.reason ? ` (${sentMatch.reason})` : ''
      if (!confirm(`Já foi enviada uma mensagem para ${lead.name} em ${when}${reason}.\n\nDeseja reenviar mesmo assim?`)) {
        return
      }
      forceResend = true
    }

    setSendingWa(true)
    try {
      const res = await fetch('/api/whatsapp', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          action: 'send',
          leadId: lead.id,
          placeId: lead.placeId,
          cid: lead.cid,
          phone: lead.whatsapp || lead.phone,
          whatsapp: lead.whatsapp,
          text: outputs.message,
          leadName: lead.name,
          city: lead.city,
          publishedUrl: outputs.publishedUrl,
          forceResend,
        }),
      })
      const data = await res.json().catch(() => ({}))
      if (res.status === 409 && data.alreadySent && !forceResend) {
        setSendingWa(false)
        if (confirm(`${data.error || 'Já foi enviada uma mensagem para este estabelecimento.'}\n\nDeseja reenviar mesmo assim?`)) {
          return handleAutoSendWhatsApp(true)
        }
        return
      }
      if (!res.ok) {
        alert(data.error || 'Falha ao enviar pelo WhatsApp conectado.')
      } else {
        const sentAt = new Date().toISOString()
        setJourneyNotice('Mensagem enviada automaticamente pelo WhatsApp conectado ✓')
        setLead(prev => ({
          ...prev,
          stage: prev.stage === 'novo' ? 'contatado' : prev.stage,
          outputs: { ...prev.outputs, whatsappSentAt: sentAt, whatsappStatus: 'sent' },
        }))
        setOutputs(prev => ({ ...prev, whatsappSentAt: sentAt, whatsappStatus: 'sent' }))
        refreshSentCheck()
      }
    } catch {
      alert('Erro ao enviar pelo WhatsApp conectado.')
    }
    setSendingWa(false)
  }

  async function handleMarkManualSent() {
    setMarkingManual(true)
    try {
      const sentAt = new Date().toISOString()
      await fetch('/api/sent-history', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          action: 'record',
          leadId: lead.id,
          placeId: lead.placeId,
          cid: lead.cid,
          leadName: lead.name,
          city: lead.city,
          phone: lead.phone,
          whatsapp: lead.whatsapp,
          provider: 'manual',
          publishedUrl: outputs.publishedUrl,
          messagePreview: outputs.message,
          sentAt,
        }),
      })
      const put = await fetch('/api/leads', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          id: lead.id,
          stage: lead.stage === 'novo' ? 'contatado' : lead.stage,
          outputs: {
            ...outputs,
            whatsappSentAt: sentAt,
            whatsappStatus: 'sent',
            whatsappError: undefined,
          },
        }),
      })
      if (put.ok) {
        const updated = await put.json()
        setLead(updated)
        setOutputs(updated.outputs)
      }
      refreshSentCheck()
      setJourneyNotice('Envio manual registrado no histórico anti-duplicidade ✓')
    } catch { /* ignore */ }
    setMarkingManual(false)
  }

  async function handleDelete() {
    if (!confirm('Tem certeza que deseja excluir este lead?')) return
    await fetch(`/api/leads?id=${lead.id}`, { method: 'DELETE' })
    router.push('/app/leads')
  }

  const step2Unlocked = Boolean(outputs.siteHtml || outputs.publishedUrl || outputs.message || unlockStep2)
  const step3Unlocked = Boolean(outputs.message || outputs.supportImage?.imageDataUrl || unlockStep3)
  const siteDone = Boolean(outputs.siteHtml || outputs.publishedUrl)
  const msgDone = Boolean(outputs.message)

  return (
    <>
      <Link href="/app/leads" className="lead-back" style={{ display: 'inline-flex', alignItems: 'center', gap: 6, color: 'var(--muted)', fontSize: 12, marginBottom: 18, textDecoration: 'none' }}>
        <svg xmlns="http://www.w3.org/2000/svg" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="m15 18-6-6 6-6"/></svg>
        Seus leads
      </Link>

      {/* Header card matching SeekerAI Print 2 */}
      <div className="dash-panel" style={{ padding: '20px 22px', marginBottom: 18 }}>
        <div className="lead-head" style={{ marginTop: 0, gap: 18 }}>
          <div
            className="lead-photo"
            style={{ width: 88, height: 88, borderRadius: 12, overflow: 'hidden', position: 'relative' }}
          >
            {lead.photoUrl ? (
              /* eslint-disable-next-line @next/next/no-img-element */
              <img src={lead.photoUrl} referrerPolicy="no-referrer" alt={lead.name} style={{ width: '100%', height: '100%', objectFit: 'cover', display: 'block' }} />
            ) : (
              <div className="lead-card-fallback" style={{ fontSize: 22 }}>
                {lead.name.split(' ').map(w => w[0]).filter(Boolean).join('').slice(0, 2).toUpperCase()}
              </div>
            )}
          </div>

          <div className="lead-head-main" style={{ gap: 6 }}>
            <div className="lead-head-top" style={{ gap: 10 }}>
              <h1 style={{ fontSize: 'clamp(20px, 2.6vw, 28px)', margin: 0 }}>{lead.name}</h1>

              <select
                value={lead.stage}
                onChange={e => updateStage(e.target.value as PipelineStage)}
                className={`lead-status lead-status-${lead.stage}`}
                style={{ cursor: 'pointer', padding: '5px 12px' }}
              >
                {STAGES.map(s => <option key={s.value} value={s.value}>{s.label}</option>)}
              </select>

              {nextStage && (
                <button
                  type="button"
                  className="button button-small button-glass"
                  onClick={() => updateStage(nextStage.value)}
                  style={{ fontSize: 11, padding: '6px 12px' }}
                >
                  Avançar etapa → {nextStage.label}
                </button>
              )}

              <button className="lead-head-del" onClick={handleDelete} title="Excluir lead" style={{ marginLeft: 'auto' }}>
                <svg xmlns="http://www.w3.org/2000/svg" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M3 6h18"/><path d="M19 6v14c0 1-1 2-2 2H7c-1 0-2-1-2-2V6"/><path d="M8 6V4c0-1 1-2 2-2h4c1 0 2 1 2 2v2"/></svg>
              </button>
            </div>

            <span className="seek-category" style={{ fontSize: 11 }}>
              {lead.category.toUpperCase()}{serviceLabel ? ` · ${serviceLabel.toUpperCase()}` : ''}
            </span>

            <div className="seek-line" style={{ fontSize: 12 }}>
              <svg xmlns="http://www.w3.org/2000/svg" width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M20 10c0 4.993-5.539 10.193-7.399 11.799a1 1 0 0 1-1.202 0C9.539 20.193 4 14.993 4 10a8 8 0 0 1 16 0"/><circle cx="12" cy="10" r="3"/></svg>
              <span>{lead.address ? `${lead.address} · ` : ''}{lead.city}{lead.state ? ` - ${lead.state}` : ''}</span>
            </div>

            <div className="lead-contacts" style={{ marginTop: 4 }}>
              {lead.phone && (
                <a href={`https://wa.me/${waDigits}`} target="_blank" className="seek-badge seek-badge-ok" rel="noopener noreferrer">
                  📞 {lead.phone}
                </a>
              )}
              {lead.rating > 0 && (
                <span className="seek-badge">
                  ★ {lead.rating.toFixed(1)} · {lead.reviewCount} avaliações
                </span>
              )}
              {lead.website ? (
                <a href={lead.website} target="_blank" className={`seek-badge ${lead.websiteStatus === 'offline' ? 'seek-badge-gap' : 'seek-badge-ok'}`} rel="noopener noreferrer">
                  {lead.websiteStatus === 'offline' ? 'Site (fora do ar)' : 'Site verificado'}
                </a>
              ) : (
                <span className="seek-badge seek-badge-gap">Sem site</span>
              )}
              {lead.instagramUrl ? (
                <a href={lead.instagramUrl} target="_blank" className="seek-badge" rel="noopener noreferrer">
                  @{igHandle}{lead.instagramFollowers ? ` (${lead.instagramFollowers.toLocaleString('pt-BR')})` : ''}
                </a>
              ) : (
                <button type="button" className="seek-badge" onClick={handleCheckInstagram} disabled={checkingIg} style={{ cursor: 'pointer', background: 'transparent' }}>
                  {checkingIg ? 'Verificando IG...' : 'Verificar Instagram'}
                </button>
              )}
              {lead.email && (
                <a href={`mailto:${lead.email}`} className="seek-badge">
                  ✉ {lead.email}
                </a>
              )}
              {lead.facebookUrl && (
                <a href={lead.facebookUrl} target="_blank" className="seek-badge" rel="noopener noreferrer">
                  Facebook ↗
                </a>
              )}
              {lead.tiktokUrl && (
                <a href={lead.tiktokUrl} target="_blank" className="seek-badge" rel="noopener noreferrer">
                  TikTok ↗
                </a>
              )}
              {lead.websiteAudit && lead.websiteAudit.gaps.length > 0 && (
                <span className="seek-badge seek-badge-gap" title={lead.websiteAudit.gaps.join(', ')}>
                  Auditoria: {lead.websiteAudit.qualityScore}/100 ({lead.websiteAudit.gaps.slice(0, 2).join(', ')})
                </span>
              )}
              {lead.mapsUrl && (
                <a href={lead.mapsUrl} target="_blank" className="seek-badge" rel="noopener noreferrer">
                  Maps ↗
                </a>
              )}
            </div>
          </div>
        </div>
      </div>

      {/* Jornada de abordagem — Print 2 layout */}
      <div className="dash-panel" style={{ padding: '20px 22px', marginBottom: 22 }}>
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 16, gap: 10, flexWrap: 'wrap' }}>
          <h2 style={{ fontSize: 15, fontWeight: 700, color: 'var(--white)', display: 'flex', alignItems: 'center', gap: 8, margin: 0 }}>
            <svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="var(--violet-light)" strokeWidth="2"><path d="m12 3-1.912 5.813a2 2 0 0 1-1.275 1.275L3 12l5.813 1.912a2 2 0 0 1 1.275 1.275L12 21l1.912-5.813a2 2 0 0 1 1.275-1.275L21 12l-5.813-1.912a2 2 0 0 1-1.275-1.275L12 3Z"/></svg>
            Jornada de abordagem
          </h2>
          <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
            <button
              type="button"
              className="button button-small button-glass"
              onClick={() => setShowDeployModal(true)}
              style={deployStatus.configured ? { fontSize: 11, borderColor: '#3d9d5f55', color: 'var(--ok)' } : { fontSize: 11 }}
            >
              {deployStatus.configured
                ? `${deployStatus.activeProvider?.toUpperCase()} conectado${deployStatus.autoPublish ? ' (auto)' : ''}`
                : 'Vincular GitHub / Hospedagem'}
            </button>
            <button
              type="button"
              className="button button-small button-glass"
              onClick={() => setShowStrategy(v => !v)}
              style={{ fontSize: 11 }}
            >
              {outputs.strategy ? 'Ver estratégia' : showStrategy ? 'Ocultar estratégia' : 'Estratégia B2B'}
            </button>
          </div>
        </div>
        {journeyNotice && (
          <div className="seek-badge seek-badge-ok" style={{ marginBottom: 14, display: 'inline-flex' }}>
            {journeyNotice}
          </div>
        )}
        {(sentMatch?.alreadySent || outputs.whatsappStatus === 'sent' || outputs.whatsappSentAt) && (
          <div
            style={{
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'space-between',
              gap: 10,
              flexWrap: 'wrap',
              padding: '10px 14px',
              marginBottom: 14,
              borderRadius: 10,
              border: '1px solid #d8b56a55',
              background: 'rgba(216, 181, 106, 0.1)',
              color: 'var(--warn)',
              fontSize: 12.5,
            }}
          >
            <div>
              <strong>✓ Mensagem já enviada para este estabelecimento</strong>{' '}
              em{' '}
              <strong>
                {new Date(outputs.whatsappSentAt || sentMatch?.record?.sentAt || lead.createdAt).toLocaleString('pt-BR')}
              </strong>
              {sentMatch?.record?.provider ? ` · via ${sentMatch.record.provider}` : ''}
              {sentMatch?.reason ? ` · (${sentMatch.reason})` : ''}
            </div>
            {sentMatch?.record?.leadId && sentMatch.record.leadId !== lead.id && (
              <Link href={`/app/leads/${sentMatch.record.leadId}`} className="button button-small button-glass" style={{ fontSize: 11 }}>
                Ver registro anterior →
              </Link>
            )}
          </div>
        )}

        {/* Step 1: Site do estabelecimento */}
        <div className="lead-output" style={{ padding: 18, marginBottom: 14, background: 'rgba(161,119,255,.03)' }}>
          <div style={{ display: 'flex', alignItems: 'flex-start', gap: 12, marginBottom: 14 }}>
            <span style={{ width: 26, height: 26, borderRadius: '50%', background: siteDone ? 'var(--ok)' : 'var(--violet)', color: '#fff', display: 'inline-flex', alignItems: 'center', justifyContent: 'center', fontSize: 12, fontWeight: 700, flexShrink: 0 }}>
              {siteDone ? '✓' : '1'}
            </span>
            <div>
              <strong style={{ display: 'block', fontSize: 14, color: 'var(--white)' }}>Site do estabelecimento</strong>
              <small style={{ fontSize: 12, color: 'var(--muted)' }}>A IA monta o site com as fotos e dados reais do lugar.</small>
            </div>
          </div>

          <div style={{ border: '1px solid #ab7bcd26', borderRadius: 12, padding: 14, marginBottom: 14, background: 'rgba(255,255,255,.02)' }}>
            <strong style={{ display: 'flex', alignItems: 'center', gap: 6, fontSize: 12.5, color: 'var(--fg2)', marginBottom: 4 }}>
              🖼 Imagens de referência
            </strong>
            <p style={{ fontSize: 11.5, color: 'var(--muted)', margin: '0 0 12px' }}>
              Até 5 fotos (suas ou do cliente) entram no site junto com as do Instagram e as geradas.
            </p>
            <input
              ref={fileInputRef}
              type="file"
              accept="image/*"
              multiple
              style={{ display: 'none' }}
              onChange={e => handleRefFiles(e.target.files)}
            />
            <div style={{ display: 'flex', flexWrap: 'wrap', gap: 10 }}>
              {refImages.map((src, idx) => (
                <div key={idx} style={{ position: 'relative', width: 72, height: 72, borderRadius: 10, overflow: 'hidden', border: '1px solid #ab7bcd33' }}>
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img src={src} alt={`Referência ${idx + 1}`} style={{ width: '100%', height: '100%', objectFit: 'cover' }} />
                  <button
                    type="button"
                    onClick={() => removeRefImage(idx)}
                    style={{ position: 'absolute', top: 3, right: 3, width: 18, height: 18, borderRadius: '50%', border: 'none', background: 'rgba(0,0,0,.75)', color: '#fff', fontSize: 11, cursor: 'pointer' }}
                    title="Remover foto"
                  >
                    ×
                  </button>
                </div>
              ))}
              {refImages.length < 5 && (
                <button
                  type="button"
                  onClick={() => fileInputRef.current?.click()}
                  style={{
                    width: 72,
                    height: 72,
                    borderRadius: 10,
                    border: '1px dashed #ab7bcd44',
                    background: 'transparent',
                    color: 'var(--muted)',
                    display: 'flex',
                    flexDirection: 'column',
                    alignItems: 'center',
                    justifyContent: 'center',
                    gap: 4,
                    fontSize: 10,
                    cursor: 'pointer',
                  }}
                >
                  <span style={{ fontSize: 16 }}>+</span>
                  <span>Anexar foto</span>
                </button>
              )}
            </div>
          </div>

          <div style={{ border: '1px solid var(--border)', borderRadius: 12, padding: 14, marginBottom: 14, background: 'rgba(255,255,255,.02)' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 10, flexWrap: 'wrap', marginBottom: 4 }}>
              <strong style={{ display: 'flex', alignItems: 'center', gap: 6, fontSize: 12.5, color: 'var(--fg2)' }}>
                🎨 Experiência 3D Cinematográfica (Three.js + GSAP · Agendamento por Conversa)
              </strong>
              {siteTemplate !== 'auto' && isValidSiteTemplate(siteTemplate) && (
                <a
                  href={`/api/demo-site?template=${encodeURIComponent(siteTemplate)}`}
                  target="_blank"
                  rel="noopener noreferrer"
                  style={{ fontSize: 11, fontWeight: 700, color: 'var(--violet-light)' }}
                >
                  Ver demo desse estilo ↗
                </a>
              )}
            </div>
            <p style={{ fontSize: 11.5, color: 'var(--muted)', margin: '0 0 10px' }}>
              {siteTemplate !== 'auto' && isValidSiteTemplate(siteTemplate)
                ? `${SITE_TEMPLATES[siteTemplate].modelLabel} — ${SITE_TEMPLATES[siteTemplate].architectureSummary}.`
                : 'Cada segmento ganha objeto 3D próprio em WebGL, navegação cinematográfica no scroll e concierge por chat (escolha de serviço, equipe, horários, confirmação e remarcação).'}
            </p>
            <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6 }}>
              <button
                type="button"
                className={`seek-chip ${siteTemplate === 'auto' ? 'active' : ''}`}
                onClick={() => setSiteTemplate('auto')}
              >
                Automático (por nicho)
              </button>
              {SITE_TEMPLATE_LIST.map(tpl => (
                <button
                  key={tpl.id}
                  type="button"
                  className={`seek-chip ${siteTemplate === tpl.id ? 'active' : ''}`}
                  onClick={() => setSiteTemplate(tpl.id)}
                  title={tpl.description}
                >
                  {tpl.segment} · {tpl.shortLabel}
                </button>
              ))}
            </div>
          </div>

          <div style={{ display: 'flex', alignItems: 'center', gap: 10, flexWrap: 'wrap' }}>
            <button
              type="button"
              className="button button-small button-primary"
              onClick={() => generateOutput('site')}
              disabled={generating.site}
            >
              {generating.site ? 'Gerando site...' : siteDone ? 'Regerar site' : 'Gerar site'}
            </button>
            <label style={{ display: 'inline-flex', alignItems: 'center', gap: 5, fontSize: 11.5, color: 'var(--muted)', cursor: 'pointer' }}>
              <input type="checkbox" checked={skipSaveUrl} onChange={e => setSkipSaveUrl(e.target.checked)} />
              Só prévia (sem URL)
            </label>
            {outputs.siteHtml && (
              <>
                <button type="button" className="button button-small button-glass" onClick={() => setShowSiteModal(true)}>
                  Prévia (sem URL)
                </button>
                <button
                  type="button"
                  className="button button-small button-glass"
                  onClick={handlePublishFree}
                  disabled={deploying}
                >
                  {deploying ? 'Publicando...' : outputs.publishedUrl ? 'Republicar grátis' : 'Publicar grátis (API)'}
                </button>
                <button
                  type="button"
                  className="button button-small button-glass"
                  onClick={() => {
                    const b = new Blob([outputs.siteHtml!], { type: 'text/html' })
                    const u = URL.createObjectURL(b)
                    const a = document.createElement('a')
                    a.href = u
                    a.download = `${outputs.siteSlug || 'site'}.html`
                    a.click()
                  }}
                >
                  Baixar HTML
                </button>
              </>
            )}
            {outputs.publishedUrl && (
              <>
                <a className="button button-small button-glass" href={outputs.publishedUrl} target="_blank" rel="noopener noreferrer" style={{ color: 'var(--ok)', borderColor: '#3d9d5f55' }}>
                  No ar ↗{outputs.expiresAt ? ` (${Math.max(0, Math.ceil((Date.parse(outputs.expiresAt) - Date.now()) / 86400000))}d)` : ''}
                </a>
                <button type="button" className="button button-small button-glass" onClick={handleUnpublish} disabled={deploying} style={{ color: 'var(--danger)' }}>
                  Tirar do ar
                </button>
                {!outputs.siteHtml && (
                  <span className="seek-badge" style={{ fontSize: 11 }}>Cópia local removida do PC</span>
                )}
              </>
            )}
            {outputs.siteSlug && outputs.siteHtml && (
              <a className="button button-small button-glass" href={`/site/${outputs.siteSlug}`} target="_blank" rel="noopener noreferrer">
                Local ↗
              </a>
            )}
          </div>

          {(outputs.siteHtml || outputs.publishedUrl) && (
            <div style={{ marginTop: 14 }}>
              <iframe
                srcDoc={outputs.siteHtml || undefined}
                src={outputs.siteHtml ? undefined : outputs.publishedUrl}
                className="lead-site-preview"
                style={{ height: 480 }}
                title="Preview do site"
                sandbox={outputs.siteHtml ? 'allow-scripts allow-forms allow-popups' : undefined}
              />
            </div>
          )}
        </div>

        {/* Step 2: Mensagem de abordagem */}
        <div className="lead-output" style={{ padding: 18, marginBottom: 14, opacity: step2Unlocked ? 1 : 0.72 }}>
          <div style={{ display: 'flex', alignItems: 'flex-start', justifyContent: 'space-between', gap: 12 }}>
            <div style={{ display: 'flex', alignItems: 'flex-start', gap: 12 }}>
              <span style={{ width: 26, height: 26, borderRadius: '50%', background: msgDone ? 'var(--ok)' : step2Unlocked ? 'var(--violet)' : 'var(--panel)', border: '1px solid #ab7bcd33', color: step2Unlocked ? '#fff' : 'var(--muted)', display: 'inline-flex', alignItems: 'center', justifyContent: 'center', fontSize: 12, fontWeight: 700, flexShrink: 0 }}>
                {msgDone ? '✓' : step2Unlocked ? '2' : '🔒'}
              </span>
              <div>
                <strong style={{ display: 'block', fontSize: 14, color: 'var(--white)' }}>Mensagem de abordagem</strong>
                <small style={{ fontSize: 12, color: 'var(--muted)', display: 'block' }}>Texto pronto com o link do site, assinado com seu nome.</small>
                {!step2Unlocked && (
                  <small style={{ fontSize: 11, color: 'var(--muted)', display: 'block', marginTop: 6 }}>
                    Conclua a etapa anterior pra liberar.{' '}
                    <button type="button" onClick={() => setUnlockStep2(true)} style={{ background: 'none', border: 'none', color: 'var(--violet-light)', fontSize: 11, cursor: 'pointer', textDecoration: 'underline', padding: 0 }}>
                      Liberar agora
                    </button>
                  </small>
                )}
              </div>
            </div>
            {step2Unlocked && (
              <div style={{ display: 'flex', gap: 8 }}>
                <button type="button" className="button button-small button-primary" onClick={() => generateOutput('message')} disabled={generating.message}>
                  {generating.message ? 'Gerando...' : outputs.message ? 'Regerar' : 'Gerar mensagem'}
                </button>
                {outputs.message && (
                  <button type="button" className="button button-small button-glass" onClick={() => navigator.clipboard.writeText(outputs.message!)}>
                    Copiar
                  </button>
                )}
              </div>
            )}
          </div>
          {outputs.message && (
            <div style={{ marginTop: 14 }}>
              <pre className="lead-output-text">{outputs.message}</pre>
              {(lead.phone || lead.whatsapp) && (
                <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', alignItems: 'center' }}>
                  <button
                    type="button"
                    className="button button-small button-primary"
                    onClick={() => handleAutoSendWhatsApp(false)}
                    disabled={sendingWa}
                  >
                    {sendingWa ? 'Enviando...' : (outputs.whatsappStatus === 'sent' || sentMatch?.alreadySent) ? 'Reenviar automático' : 'Enviar automático (WhatsApp)'}
                  </button>
                  <a
                    href={`https://wa.me/${waDigits}?text=${encodeURIComponent(outputs.message)}`}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="button button-small button-glass"
                    onClick={e => {
                      if (sentMatch?.alreadySent || outputs.whatsappStatus === 'sent') {
                        const when = new Date(outputs.whatsappSentAt || sentMatch?.record?.sentAt || lead.createdAt).toLocaleString('pt-BR')
                        if (!confirm(`Já foi enviada uma mensagem para ${lead.name} em ${when}. Deseja abrir no wa.me mesmo assim?`)) {
                          e.preventDefault()
                        }
                      }
                    }}
                  >
                    Abrir no wa.me ↗
                  </a>
                  {!(outputs.whatsappStatus === 'sent' || sentMatch?.alreadySent) && (
                    <button
                      type="button"
                      className="button button-small button-glass"
                      onClick={handleMarkManualSent}
                      disabled={markingManual}
                    >
                      {markingManual ? 'Registrando...' : '✓ Já enviei manualmente'}
                    </button>
                  )}
                  {(outputs.whatsappStatus === 'sent' || sentMatch?.alreadySent) && (
                    <span className="seek-badge seek-badge-ok">
                      Enviado ✓ ({new Date(outputs.whatsappSentAt || sentMatch?.record?.sentAt || lead.createdAt).toLocaleDateString('pt-BR')})
                    </span>
                  )}
                </div>
              )}
            </div>
          )}
        </div>

        {/* Step 3: Imagem de apoio */}
        <div className="lead-output" style={{ padding: 18, marginBottom: 14, opacity: step3Unlocked ? 1 : 0.72 }}>
          <div style={{ display: 'flex', alignItems: 'flex-start', justifyContent: 'space-between', gap: 12 }}>
            <div style={{ display: 'flex', alignItems: 'flex-start', gap: 12 }}>
              <span style={{ width: 26, height: 26, borderRadius: '50%', background: outputs.supportImage?.imageDataUrl ? 'var(--ok)' : step3Unlocked ? 'var(--violet)' : 'var(--panel)', border: '1px solid #ab7bcd33', color: step3Unlocked ? '#fff' : 'var(--muted)', display: 'inline-flex', alignItems: 'center', justifyContent: 'center', fontSize: 12, fontWeight: 700, flexShrink: 0 }}>
                {outputs.supportImage?.imageDataUrl ? '✓' : step3Unlocked ? '3' : '🔒'}
              </span>
              <div>
                <strong style={{ display: 'block', fontSize: 14, color: 'var(--white)' }}>Imagem de apoio</strong>
                <small style={{ fontSize: 12, color: 'var(--muted)', display: 'block' }}>Uma peça pra enviar junto com a mensagem no WhatsApp.</small>
                {!step3Unlocked && (
                  <small style={{ fontSize: 11, color: 'var(--muted)', display: 'block', marginTop: 6 }}>
                    Conclua a etapa anterior pra liberar.{' '}
                    <button type="button" onClick={() => setUnlockStep3(true)} style={{ background: 'none', border: 'none', color: 'var(--violet-light)', fontSize: 11, cursor: 'pointer', textDecoration: 'underline', padding: 0 }}>
                      Liberar agora
                    </button>
                  </small>
                )}
              </div>
            </div>
            {step3Unlocked && (
              <button type="button" className="button button-small button-primary" onClick={() => generateOutput('support_image')} disabled={generating.support_image}>
                {generating.support_image ? 'Gerando...' : outputs.supportImage?.imageDataUrl ? 'Regerar imagem' : 'Gerar imagem'}
              </button>
            )}
          </div>
          {outputs.supportImage?.imageDataUrl && (
            <div style={{ marginTop: 14, display: 'flex', gap: 16, alignItems: 'flex-start', flexWrap: 'wrap' }}>
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={outputs.supportImage.imageDataUrl} alt="Imagem de apoio" style={{ width: 240, borderRadius: 12, border: '1px solid #ab7bcd33' }} />
              <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
                <strong style={{ fontSize: 13, color: 'var(--white)' }}>{outputs.supportImage.headline}</strong>
                <p style={{ fontSize: 12, color: 'var(--muted)', maxWidth: 360, margin: 0 }}>{outputs.supportImage.subline}</p>
                <a href={outputs.supportImage.imageDataUrl} download={`${lead.name.toLowerCase().replace(/[^a-z0-9]+/g, '-')}-apoio.png`} className="button button-small button-glass" style={{ alignSelf: 'flex-start' }}>
                  Baixar PNG
                </a>
              </div>
            </div>
          )}
        </div>

        {/* Posts prontos */}
        <div className="lead-output" style={{ padding: 18, marginBottom: 0 }}>
          <div style={{ display: 'flex', alignItems: 'flex-start', gap: 12, marginBottom: 14 }}>
            <span style={{ width: 28, height: 28, borderRadius: 8, background: 'rgba(161,119,255,.16)', border: '1px solid #ab7bcd44', color: 'var(--violet-light)', display: 'inline-flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0 }}>
              <svg xmlns="http://www.w3.org/2000/svg" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><rect width="20" height="20" x="2" y="2" rx="5" ry="5"/><path d="M16 11.37A4 4 0 1 1 12.63 8 4 4 0 0 1 16 11.37z"/><line x1="17.5" x2="17.51" y1="6.5" y2="6.5"/></svg>
            </span>
            <div>
              <strong style={{ display: 'block', fontSize: 14, color: 'var(--white)' }}>Posts prontos</strong>
              <small style={{ fontSize: 12, color: 'var(--muted)' }}>Carrossel ou imagem com copy e design profissionais — prontos pro Instagram do lead</small>
            </div>
          </div>

          <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap', marginBottom: 10 }}>
            {POST_FORMATS.map(f => (
              <button
                key={f}
                type="button"
                className={`seek-chip ${postFormat === f ? 'active' : ''}`}
                style={postFormat === f ? { background: 'var(--violet)', borderColor: 'var(--violet)', color: '#fff' } : {}}
                onClick={() => setPostFormat(f)}
              >
                {f}
              </button>
            ))}
          </div>

          <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap', marginBottom: 12 }}>
            {POST_THEMES.map(t => (
              <button
                key={t}
                type="button"
                className={`seek-chip ${postTheme === t ? 'active' : ''}`}
                style={postTheme === t ? { background: 'var(--violet)', borderColor: 'var(--violet)', color: '#fff' } : {}}
                onClick={() => setPostTheme(t)}
              >
                {t}
              </button>
            ))}
          </div>

          <textarea
            value={postDetails}
            onChange={e => setPostDetails(e.target.value)}
            placeholder="Detalhes (opcional): promoção, preço, data, tom da marca..."
            style={{
              width: '100%',
              minHeight: 74,
              padding: '10px 12px',
              borderRadius: 10,
              border: '1px solid var(--border)',
              background: 'var(--ink)',
              color: 'var(--white)',
              fontSize: 12.5,
              fontFamily: 'inherit',
              marginBottom: 12,
              resize: 'vertical',
            }}
          />

          <button
            type="button"
            className="button button-small button-primary"
            onClick={() => generateOutput('post')}
            disabled={generating.post}
          >
            {generating.post ? 'Gerando post...' : 'Gerar post'}
          </button>

          {outputs.posts && outputs.posts.length > 0 && (
            <div style={{ marginTop: 16, display: 'flex', flexDirection: 'column', gap: 14 }}>
              {outputs.posts.map(p => (
                <div key={p.id} style={{ display: 'flex', gap: 14, flexWrap: 'wrap', padding: 12, borderRadius: 10, border: '1px solid #ab7bcd22', background: 'rgba(255,255,255,.02)' }}>
                  {p.imageDataUrl && (
                    /* eslint-disable-next-line @next/next/no-img-element */
                    <img src={p.imageDataUrl} alt={p.headline} style={{ width: 180, borderRadius: 10 }} />
                  )}
                  <div style={{ flex: 1, minWidth: 220 }}>
                    <span className="seek-badge" style={{ marginBottom: 6 }}>{p.format} · {p.theme}</span>
                    <pre className="lead-output-text" style={{ marginTop: 6, marginBottom: 10 }}>{p.caption}</pre>
                    <div style={{ display: 'flex', gap: 8 }}>
                      <button type="button" className="button button-small button-glass" onClick={() => navigator.clipboard.writeText(p.caption)}>
                        Copiar legenda
                      </button>
                      {p.imageDataUrl && (
                        <a href={p.imageDataUrl} download={`post-${p.theme.toLowerCase().replace(/[^a-z0-9]+/g, '-')}.png`} className="button button-small button-glass">
                          Baixar PNG
                        </a>
                      )}
                    </div>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>

      {/* Optional Strategy section */}
      {(showStrategy || outputs.strategy) && (
        <div className="dash-panel" style={{ padding: 20, marginBottom: 22 }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 10 }}>
            <strong style={{ fontSize: 14, color: 'var(--white)' }}>📊 Estratégia de abordagem B2B</strong>
            <div style={{ display: 'flex', gap: 8 }}>
              <button type="button" className="button button-small button-primary" onClick={() => generateOutput('strategy')} disabled={generating.strategy}>
                {generating.strategy ? 'Gerando...' : outputs.strategy ? 'Regerar' : 'Gerar estratégia'}
              </button>
              {outputs.strategy && (
                <button type="button" className="button button-small button-glass" onClick={() => navigator.clipboard.writeText(outputs.strategy!)}>
                  Copiar
                </button>
              )}
            </div>
          </div>
          {outputs.strategy && <pre className="lead-output-text">{outputs.strategy}</pre>}
        </div>
      )}

      {/* Notes */}
      <div className="lead-notes" style={{ marginTop: 24 }}>
        <h2>Anotações</h2>
        <textarea
          value={notes}
          onChange={e => setNotes(e.target.value)}
          placeholder="Adicione notas sobre este lead..."
        />
        <div className="lead-notes-foot">
          <button className="button button-small button-glass" onClick={saveNotes} disabled={savingNotes}>
            {savingNotes ? 'Salvando...' : 'Salvar notas'}
          </button>
        </div>
      </div>

      {showSiteModal && outputs.siteHtml && (
        <SitePreviewModal
          title={lead.name}
          html={outputs.siteHtml}
          filename={outputs.siteSlug || lead.name.toLowerCase().replace(/[^a-z0-9]+/g, '-')}
          onClose={() => setShowSiteModal(false)}
        />
      )}

      {showDeployModal && (
        <DeployConfigModal
          onClose={() => setShowDeployModal(false)}
          onSavedAndRetry={() => {
            setShowDeployModal(false)
            refreshDeployStatus()
            if (outputs.siteHtml) handlePublishFree()
          }}
        />
      )}
    </>
  )
}
