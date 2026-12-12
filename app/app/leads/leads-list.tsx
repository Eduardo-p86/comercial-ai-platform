'use client'

import { useState } from 'react'
import Link from 'next/link'
import type { Lead, PipelineStage } from '@/lib/types'
import { getServiceBySlug } from '@/lib/services'
import { renderPromoCardPng } from '@/lib/card-canvas'
import SitePreviewModal from '@/app/app/_components/site-preview-modal'

interface Props {
  initialLeads: Lead[]
  stages: { value: PipelineStage; label: string; color: string }[]
}

function getLeadTip(lead: Lead): string {
  if (lead.websiteStatus === 'offline') {
    return 'Site fora do ar — proponha uma renovação imediata.'
  }
  if (!lead.website || lead.websiteStatus === 'not_found' || lead.websiteStatus === 'directory') {
    return 'Sem site — ofereça a primeira presença digital dele.'
  }
  if (!lead.instagramUrl) {
    return 'Sem Instagram identificado — ofereça gestão de presença local.'
  }
  if (lead.reviewCount < 20) {
    return 'Poucas avaliações — destaque a autoridade e captação digital.'
  }
  return 'Presença ativa — apresente uma página focada em conversão.'
}

export default function LeadsList({ initialLeads, stages }: Props) {
  const [filter, setFilter] = useState<PipelineStage | 'todos'>('todos')
  const [leads, setLeads] = useState(initialLeads)
  const [generating, setGenerating] = useState<Record<string, string | null>>({})
  const [siteModal, setSiteModal] = useState<{ title: string; html: string; filename: string } | null>(null)
  const [textModal, setTextModal] = useState<{ title: string; text: string; phone?: string; sentAt?: string } | null>(null)
  const [imageModal, setImageModal] = useState<{ title: string; dataUrl: string } | null>(null)

  const filtered = filter === 'todos'
    ? leads
    : leads.filter(l => l.stage === filter)

  const stageLabel = (stage: PipelineStage) => stages.find(x => x.value === stage)?.label || stage

  async function saveOutputs(lead: Lead, nextOutputs: Lead['outputs']) {
    const res = await fetch('/api/leads', {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ id: lead.id, outputs: nextOutputs }),
    })
    if (res.ok) {
      const updated = await res.json()
      setLeads(prev => prev.map(l => l.id === lead.id ? updated : l))
      return updated as Lead
    }
    return { ...lead, outputs: nextOutputs }
  }

  async function quickAction(lead: Lead, action: 'message' | 'strategy' | 'site' | 'support_image') {
    if (action === 'site' && lead.outputs?.siteHtml) {
      setSiteModal({
        title: lead.name,
        html: lead.outputs.siteHtml,
        filename: lead.outputs.siteSlug || lead.name.toLowerCase().replace(/[^a-z0-9]+/g, '-'),
      })
      return
    }
    if (action === 'site' && lead.outputs?.publishedUrl) {
      window.open(lead.outputs.publishedUrl, '_blank', 'noopener')
      return
    }
    if (action === 'support_image' && lead.outputs?.supportImage?.imageDataUrl) {
      setImageModal({ title: lead.name, dataUrl: lead.outputs.supportImage.imageDataUrl })
      return
    }
    if (action === 'message' && lead.outputs?.message) {
      setTextModal({ title: `Mensagem — ${lead.name}`, text: lead.outputs.message, phone: lead.whatsapp || lead.phone, sentAt: lead.outputs.whatsappSentAt })
      return
    }
    if (action === 'strategy' && lead.outputs?.strategy) {
      setTextModal({ title: `Estratégia — ${lead.name}`, text: lead.outputs.strategy })
      return
    }

    setGenerating(g => ({ ...g, [lead.id]: action }))
    try {
      const res = await fetch('/api/ai', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          type: action,
          leadId: lead.id,
          leadCid: lead.cid,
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
          leadSiteUrl: lead.outputs?.publishedUrl || undefined,
        }),
      })
      const data = await res.json()
      if (!res.ok) throw new Error(data.error || 'Erro ao gerar conteúdo.')

      if (action === 'site') {
        let nextOutputs: Lead['outputs'] = {
          ...lead.outputs,
          siteHtml: data.content,
          siteSlug: data.slug || lead.outputs?.siteSlug,
        }
        const depCfg = await fetch('/api/deploy').then(r => r.json()).catch(() => null)
        if (depCfg?.configured && depCfg?.autoPublish) {
          const depRes = await fetch('/api/deploy', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
              leadId: lead.id,
              slug: data.slug || lead.outputs?.siteSlug,
              deployPath: lead.outputs?.deployPath,
              name: lead.name,
              city: lead.city,
              html: data.content,
            }),
          })
          const depData = await depRes.json().catch(() => ({}))
          if (depRes.ok && depData.publishedUrl) {
            const purgeLocal = Boolean(depData.localDeleted)
            nextOutputs = {
              ...nextOutputs,
              ...(purgeLocal ? { siteHtml: undefined, referenceImages: undefined } : {}),
              publishedUrl: depData.publishedUrl,
              deployPath: depData.deployPath || lead.outputs?.deployPath,
              deployProjectId: depData.deployProjectId || lead.outputs?.deployProjectId,
              deployProvider: depData.provider,
              expiresAt: depData.expiresAt,
            }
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
          }
        }
        await saveOutputs(lead, nextOutputs)
        if (nextOutputs.siteHtml) {
          setSiteModal({ title: lead.name, html: nextOutputs.siteHtml, filename: data.slug || 'site' })
        } else if (nextOutputs.publishedUrl) {
          window.open(nextOutputs.publishedUrl, '_blank', 'noopener')
        }
      } else if (action === 'support_image') {
        const pngUrl = await renderPromoCardPng({
          businessName: lead.name,
          category: lead.category,
          city: lead.city,
          headline: data.headline,
          subline: data.subline,
          cta: data.cta,
          photoUrl: lead.photoUrl,
          phone: lead.phone,
        })
        const nextOutputs = {
          ...lead.outputs,
          supportImage: { headline: data.headline, subline: data.subline, cta: data.cta, imageDataUrl: pngUrl },
        }
        await saveOutputs(lead, nextOutputs)
        setImageModal({ title: lead.name, dataUrl: pngUrl })
      } else {
        const nextOutputs = { ...lead.outputs, [action]: data.content }
        await saveOutputs(lead, nextOutputs)
        setTextModal({
          title: `${action === 'message' ? 'Mensagem' : 'Estratégia'} — ${lead.name}`,
          text: data.content,
          phone: action === 'message' ? (lead.whatsapp || lead.phone) : undefined,
          sentAt: action === 'message' ? lead.outputs?.whatsappSentAt : undefined,
        })
      }
    } catch (e) {
      alert(e instanceof Error ? e.message : 'Erro ao gerar.')
    }
    setGenerating(g => ({ ...g, [lead.id]: null }))
  }

  const visibleStages = stages.filter(s => leads.some(l => l.stage === s.value))

  return (
    <>
      <div className="lead-filters" style={{ marginTop: 18 }}>
        <button className={filter === 'todos' ? 'active' : ''} onClick={() => setFilter('todos')}>
          Todos ({leads.length})
        </button>
        {visibleStages.map(s => {
          const count = leads.filter(l => l.stage === s.value).length
          return (
            <button
              key={s.value}
              className={filter === s.value ? 'active' : ''}
              onClick={() => setFilter(s.value)}
            >
              {s.label} ({count})
            </button>
          )
        })}
      </div>

      {filtered.length === 0 ? (
        <div className="seek-empty" style={{ marginTop: 24 }}>
          <svg xmlns="http://www.w3.org/2000/svg" width="28" height="28" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" style={{ marginBottom: 8, opacity: 0.5 }}>
            <path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2"/><circle cx="9" cy="7" r="4"/>
          </svg>
          {filter === 'todos'
            ? 'Nenhum lead salvo ainda. Faça uma busca e salve seus primeiros leads!'
            : `Nenhum lead na etapa "${stageLabel(filter as PipelineStage)}".`
          }
        </div>
      ) : (
        <div className="lead-grid">
          {filtered.map(lead => {
            const serviceObj = lead.service ? getServiceBySlug(lead.service) : undefined
            const hasSiteSignal = lead.websiteStatus === 'online'
            const isOffline = lead.websiteStatus === 'offline'
            const igHandle = lead.instagramUrl?.replace(/\/+$/, '').split('/').pop()
            const busy = generating[lead.id]

            return (
              <div key={lead.id} className="lead-card">
                <div className="lead-card-media">
                  {lead.photoUrl ? (
                    /* eslint-disable-next-line @next/next/no-img-element */
                    <img src={lead.photoUrl} referrerPolicy="no-referrer" alt={lead.name} />
                  ) : (
                    <div className="lead-card-fallback">
                      {lead.name.split(' ').map(w => w[0]).filter(Boolean).join('').slice(0, 2).toUpperCase()}
                    </div>
                  )}
                  <span className={`lead-status lead-status-${lead.stage}`} style={{ padding: '5px 11px' }}>
                    {stageLabel(lead.stage)}
                  </span>
                </div>

                <div className="lead-card-body">
                  <h3><Link href={`/app/leads/${lead.id}`}>{lead.name}</Link></h3>

                  <div className="lead-row-meta" style={{ marginTop: 0, gap: 8 }}>
                    <span>{lead.category}</span>
                    <span>
                      <svg xmlns="http://www.w3.org/2000/svg" width="11" height="11" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="M20 10c0 4.993-5.539 10.193-7.399 11.799a1 1 0 0 1-1.202 0C9.539 20.193 4 14.993 4 10a8 8 0 0 1 16 0"/><circle cx="12" cy="10" r="3"/></svg>
                      {lead.city}{lead.state ? `/${lead.state}` : ''}
                    </span>
                    {lead.rating > 0 && (
                      <span className="seek-score" style={{ padding: '2px 7px', fontSize: 10 }}>
                        ★ {lead.rating.toFixed(1)} ({lead.reviewCount})
                      </span>
                    )}
                    {lead.phone && (
                      <span>
                        <svg xmlns="http://www.w3.org/2000/svg" width="11" height="11" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="M22 16.92v3a2 2 0 0 1-2.18 2 19.79 19.79 0 0 1-8.63-3.07 19.5 19.5 0 0 1-6-6 19.79 19.79 0 0 1-3.07-8.67A2 2 0 0 1 4.11 2h3a2 2 0 0 1 2 1.72 12.84 12.84 0 0 0 .7 2.81 2 2 0 0 1-.45 2.11L8.09 9.91a16 16 0 0 0 6 6l1.27-1.27a2 2 0 0 1 2.11-.45 12.84 12.84 0 0 0 2.81.7A2 2 0 0 1 22 16.92z"/></svg>
                        {lead.phone}
                      </span>
                    )}
                  </div>

                  <div className="seek-badges">
                    <span className="seek-badge">
                      {serviceObj?.nome || 'Presença digital'}
                    </span>
                    <span className={`seek-badge ${hasSiteSignal ? 'seek-badge-ok' : 'seek-badge-gap'}`}>
                      {hasSiteSignal ? 'Site verificado' : isOffline ? 'Site fora do ar' : 'Sem site'}
                    </span>
                    {(lead.outputs?.whatsappStatus === 'sent' || lead.outputs?.whatsappSentAt) && (
                      <span className="seek-badge seek-badge-ok">
                        ✓ Msg enviada{lead.outputs.whatsappSentAt ? ` ${new Date(lead.outputs.whatsappSentAt).toLocaleDateString('pt-BR')}` : ''}
                      </span>
                    )}
                  </div>

                  {lead.instagramUrl ? (
                    <a
                      href={lead.instagramUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="seek-ig"
                      style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', padding: '8px 11px' }}
                    >
                      <span className="seek-ig-head" style={{ flex: 1 }}>
                        <span className="seek-ig-pic seek-ig-pic-empty" style={{ width: 22, height: 22 }}>
                          <svg xmlns="http://www.w3.org/2000/svg" width="11" height="11" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><rect width="20" height="20" x="2" y="2" rx="5" ry="5"/><path d="M16 11.37A4 4 0 1 1 12.63 8 4 4 0 0 1 16 11.37z"/><line x1="17.5" x2="17.51" y1="6.5" y2="6.5"/></svg>
                        </span>
                        <span className="seek-ig-handle" style={{ fontSize: 11.5 }}>@{igHandle}</span>
                      </span>
                      <span className="seek-ig-ext" style={{ fontSize: 11 }}>↗</span>
                    </a>
                  ) : (
                    <div className="seek-ig seek-ig-miss" style={{ padding: '8px 11px' }}>
                      <svg xmlns="http://www.w3.org/2000/svg" width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><rect width="20" height="20" x="2" y="2" rx="5" ry="5"/><path d="M16 11.37A4 4 0 1 1 12.63 8 4 4 0 0 1 16 11.37z"/><line x1="17.5" x2="17.51" y1="6.5" y2="6.5"/></svg>
                      <span>Instagram não encontrado</span>
                    </div>
                  )}

                  <p className="lead-tip">
                    <svg xmlns="http://www.w3.org/2000/svg" width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="m12 3-1.912 5.813a2 2 0 0 1-1.275 1.275L3 12l5.813 1.912a2 2 0 0 1 1.275 1.275L12 21l1.912-5.813a2 2 0 0 1 1.275-1.275L21 12l-5.813-1.912a2 2 0 0 1-1.275-1.275L12 3Z"/></svg>
                    <span>{getLeadTip(lead)}</span>
                  </p>

                  <div className="lead-actions">
                    <button
                      type="button"
                      className={`lead-action ${lead.outputs?.message ? 'lead-action-done' : ''}`}
                      onClick={() => quickAction(lead, 'message')}
                      disabled={Boolean(busy)}
                    >
                      {busy === 'message' ? '...' : lead.outputs?.message ? '✓ Mensagem' : '💬 Mensagem'}
                    </button>
                    <button
                      type="button"
                      className={`lead-action ${lead.outputs?.strategy ? 'lead-action-done' : ''}`}
                      onClick={() => quickAction(lead, 'strategy')}
                      disabled={Boolean(busy)}
                    >
                      {busy === 'strategy' ? '...' : lead.outputs?.strategy ? '✓ Estratégia' : '🌐 Estratégia'}
                    </button>
                    <button
                      type="button"
                      className={`lead-action ${lead.outputs?.siteHtml || lead.outputs?.publishedUrl ? 'lead-action-done' : ''}`}
                      onClick={() => quickAction(lead, 'site')}
                      disabled={Boolean(busy)}
                    >
                      {busy === 'site' ? '...' : (lead.outputs?.siteHtml || lead.outputs?.publishedUrl) ? '✓ Site' : '🖥 Site'}
                    </button>
                    <button
                      type="button"
                      className={`lead-action ${lead.outputs?.supportImage?.imageDataUrl ? 'lead-action-done' : ''}`}
                      onClick={() => quickAction(lead, 'support_image')}
                      disabled={Boolean(busy)}
                    >
                      {busy === 'support_image' ? '...' : lead.outputs?.supportImage?.imageDataUrl ? '✓ Imagem' : '🖼 Imagem'}
                    </button>
                  </div>

                  <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', paddingTop: 4 }}>
                    {lead.phone ? (
                      <a
                        href={`https://wa.me/55${lead.phone.replace(/\D/g, '')}`}
                        target="_blank"
                        rel="noopener noreferrer"
                        style={{ fontSize: 11, color: 'var(--ok)', textDecoration: 'none', fontWeight: 600 }}
                      >
                        WhatsApp
                      </a>
                    ) : <span />}
                    <Link href={`/app/leads/${lead.id}`} className="lead-open">
                      Abrir ↗
                    </Link>
                  </div>
                </div>
              </div>
            )
          })}
        </div>
      )}

      {siteModal && (
        <SitePreviewModal
          title={siteModal.title}
          html={siteModal.html}
          filename={siteModal.filename}
          onClose={() => setSiteModal(null)}
        />
      )}

      {textModal && (
        <div className="pix-overlay" onClick={() => setTextModal(null)}>
          <div className="dash-panel" style={{ width: 'min(580px, 100%)', padding: 24, maxHeight: '85vh', overflowY: 'auto' }} onClick={e => e.stopPropagation()}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 14 }}>
              <strong style={{ fontSize: 16, color: 'var(--white)' }}>{textModal.title}</strong>
              <button type="button" className="button button-small button-glass" onClick={() => setTextModal(null)}>Fechar</button>
            </div>
            {textModal.sentAt && (
              <div className="seek-badge" style={{ marginBottom: 10, color: 'var(--warn)', borderColor: '#d8b56a55' }}>
                ✓ Mensagem já enviada anteriormente em {new Date(textModal.sentAt).toLocaleString('pt-BR')}
              </div>
            )}
            <pre className="lead-output-text" style={{ maxHeight: '55vh' }}>{textModal.text}</pre>
            <div style={{ display: 'flex', gap: 8, marginTop: 12 }}>
              <button type="button" className="button button-small button-primary" onClick={() => navigator.clipboard.writeText(textModal.text)}>
                Copiar texto
              </button>
              {textModal.phone && (
                <a
                  href={`https://wa.me/55${textModal.phone.replace(/\D/g, '')}?text=${encodeURIComponent(textModal.text)}`}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="button button-small button-glass"
                >
                  Enviar no WhatsApp ↗
                </a>
              )}
            </div>
          </div>
        </div>
      )}

      {imageModal && (
        <div className="pix-overlay" onClick={() => setImageModal(null)}>
          <div className="dash-panel" style={{ width: 'min(520px, 100%)', padding: 24 }} onClick={e => e.stopPropagation()}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 14 }}>
              <strong style={{ fontSize: 16, color: 'var(--white)' }}>Imagem de apoio — {imageModal.title}</strong>
              <button type="button" className="button button-small button-glass" onClick={() => setImageModal(null)}>Fechar</button>
            </div>
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={imageModal.dataUrl} alt={imageModal.title} style={{ width: '100%', borderRadius: 12, marginBottom: 14 }} />
            <a href={imageModal.dataUrl} download={`${imageModal.title.toLowerCase().replace(/[^a-z0-9]+/g, '-')}.png`} className="button button-small button-primary">
              Baixar PNG
            </a>
          </div>
        </div>
      )}
    </>
  )
}
