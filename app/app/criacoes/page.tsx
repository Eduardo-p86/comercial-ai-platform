'use client'

import { useState, useEffect } from 'react'
import SitePreviewModal from '@/app/app/_components/site-preview-modal'
import { isValidSiteTemplate, SITE_TEMPLATES } from '@/lib/site-templates'

interface Creation {
  id: string
  leadName: string
  type: 'message' | 'strategy' | 'siteHtml'
  content: string
  siteSlug?: string
  siteTemplate?: string
  publishedUrl?: string
  sentAt?: string
  createdAt: string
}

export default function CriacoesPage() {
  const [creations, setCreations] = useState<Creation[]>([])
  const [loading, setLoading] = useState(true)
  const [activeTab, setActiveTab] = useState<'all' | 'message' | 'strategy' | 'siteHtml'>('all')
  const [expanded, setExpanded] = useState<string | null>(null)
  const [modalCreation, setModalCreation] = useState<Creation | null>(null)

  useEffect(() => {
    fetch('/api/leads')
      .then(r => r.json())
      .then(leads => {
        const items: Creation[] = []
        for (const lead of leads) {
          if (lead.outputs?.message) {
            items.push({ id: `${lead.id}-msg`, leadName: lead.name, type: 'message', content: lead.outputs.message, sentAt: lead.outputs.whatsappSentAt, createdAt: lead.createdAt })
          }
          if (lead.outputs?.strategy) {
            items.push({ id: `${lead.id}-str`, leadName: lead.name, type: 'strategy', content: lead.outputs.strategy, createdAt: lead.createdAt })
          }
          if (lead.outputs?.siteHtml || lead.outputs?.publishedUrl) {
            items.push({
              id: `${lead.id}-site`,
              leadName: lead.name,
              type: 'siteHtml',
              content: lead.outputs.siteHtml || '',
              siteSlug: lead.outputs.siteSlug,
              siteTemplate: lead.outputs.siteTemplate,
              publishedUrl: lead.outputs.publishedUrl,
              createdAt: lead.createdAt,
            })
          }
        }
        setCreations(items)
        setLoading(false)
      })
      .catch(() => setLoading(false))
  }, [])

  const typeLabels: Record<string, string> = { message: '💬 Mensagem', strategy: '📊 Estratégia', siteHtml: '🌐 Site' }
  const filtered = activeTab === 'all' ? creations : creations.filter(c => c.type === activeTab)

  return (
    <>
      <span className="shell-area-tag" style={{ marginBottom: 14, display: 'inline-block' }}>CRIAÇÕES</span>
      <h1 style={{ fontSize: 'clamp(24px, 3vw, 36px)', marginBottom: 8 }}>Suas criações</h1>
      <p style={{ color: 'var(--muted)', fontSize: 13, marginBottom: 24 }}>
        Mensagens, estratégias e sites gerados pela IA para seus leads.
      </p>

      <div className="lead-filters">
        {[
          { key: 'all' as const, label: `Todos (${creations.length})` },
          { key: 'message' as const, label: `Mensagens (${creations.filter(c => c.type === 'message').length})` },
          { key: 'strategy' as const, label: `Estratégias (${creations.filter(c => c.type === 'strategy').length})` },
          { key: 'siteHtml' as const, label: `Sites (${creations.filter(c => c.type === 'siteHtml').length})` },
        ].map(tab => (
          <button key={tab.key} className={activeTab === tab.key ? 'active' : ''} onClick={() => setActiveTab(tab.key)}>
            {tab.label}
          </button>
        ))}
      </div>

      {loading ? (
        <div style={{ textAlign: 'center', padding: '60px 0', color: 'var(--violet-light)' }}>
          <svg className="spin" xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="M21 12a9 9 0 1 1-6.219-8.56"/></svg>
        </div>
      ) : filtered.length === 0 ? (
        <div className="seek-empty" style={{ marginTop: 24 }}>
          <svg xmlns="http://www.w3.org/2000/svg" width="28" height="28" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" style={{ marginBottom: 8, opacity: 0.5 }}><path d="M14.5 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V7.5L14.5 2z"/><polyline points="14 2 14 8 20 8"/></svg>
          Nenhuma criação ainda. Acesse um lead e gere mensagens, estratégias ou sites.
        </div>
      ) : (
        <div style={{ marginTop: 20, display: 'flex', flexDirection: 'column', gap: 12 }}>
          {filtered.map(c => (
            <div key={c.id} className="dash-panel" style={{ padding: 16 }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 8 }}>
                <div>
                  <span style={{ fontSize: 13, fontWeight: 600, color: 'var(--white)' }}>{typeLabels[c.type]}</span>
                  <span style={{ fontSize: 12, color: 'var(--muted)', marginLeft: 8 }}>para {c.leadName}</span>
                  {c.siteTemplate && isValidSiteTemplate(c.siteTemplate) && (
                    <span className="seek-badge" style={{ marginLeft: 8 }}>
                      {SITE_TEMPLATES[c.siteTemplate].shortLabel}
                    </span>
                  )}
                  {c.sentAt && (
                    <span className="seek-badge seek-badge-ok" style={{ marginLeft: 8 }}>
                      ✓ Enviada {new Date(c.sentAt).toLocaleDateString('pt-BR')}
                    </span>
                  )}
                </div>
                <div style={{ display: 'flex', gap: 6 }}>
                  {c.type === 'siteHtml' && c.publishedUrl && (
                    <a className="button button-small button-primary" href={c.publishedUrl} target="_blank" rel="noopener noreferrer">
                      No ar ↗
                    </a>
                  )}
                  {c.type === 'siteHtml' && c.content && (
                    <button type="button" className="button button-small button-primary" onClick={() => setModalCreation(c)}>
                      Prévia (sem URL)
                    </button>
                  )}
                  {c.type === 'siteHtml' && c.siteSlug && c.content && (
                    <a className="button button-small button-glass" href={`/site/${c.siteSlug}`} target="_blank" rel="noopener noreferrer">
                      Abrir URL ↗
                    </a>
                  )}
                  {c.content && (
                    <button
                      className="button button-small button-glass"
                      onClick={() => navigator.clipboard.writeText(c.content).then(() => alert('Copiado!'))}
                    >
                      Copiar
                    </button>
                  )}
                  {(c.content || c.publishedUrl) && (
                    <button
                      className="button button-small button-glass"
                      onClick={() => setExpanded(expanded === c.id ? null : c.id)}
                    >
                      {expanded === c.id ? 'Fechar' : 'Ver'}
                    </button>
                  )}
                </div>
              </div>
              {expanded === c.id && (
                <div style={{ marginTop: 8, borderTop: '1px solid var(--border)', paddingTop: 12 }}>
                  {c.type === 'siteHtml' ? (
                    <iframe
                      srcDoc={c.content || undefined}
                      src={c.content ? undefined : c.publishedUrl}
                      sandbox={c.content ? 'allow-scripts allow-forms allow-popups' : undefined}
                      style={{ width: '100%', height: 400, border: '1px solid var(--border)', borderRadius: 8 }}
                      title="Preview"
                    />
                  ) : (
                    <pre style={{ whiteSpace: 'pre-wrap', fontSize: 13, color: 'var(--ink)', lineHeight: 1.7, maxHeight: 400, overflow: 'auto' }}>{c.content}</pre>
                  )}
                </div>
              )}
            </div>
          ))}
        </div>
      )}

      {modalCreation && (
        <SitePreviewModal
          title={modalCreation.leadName}
          html={modalCreation.content}
          filename={modalCreation.siteSlug || modalCreation.leadName.toLowerCase().replace(/[^a-z0-9]+/g, '-')}
          onClose={() => setModalCreation(null)}
        />
      )}
    </>
  )
}
