'use client'

import { useState, useEffect } from 'react'
import SitePreviewModal from '@/app/app/_components/site-preview-modal'
import DeployConfigModal from '@/app/app/_components/deploy-modal'
import { SITE_TEMPLATE_LIST } from '@/lib/site-templates'

import SiteDesignFields from '@/app/app/_components/site-design-fields'
import { isValidSiteTemplate, SITE_TEMPLATES } from '@/lib/site-templates'
import { experiences, whatsappDigits, type SiteDesign } from '@/lib/site-commerce'
import type { GeneratedSite } from '@/lib/types'

interface PortfolioItem {
  draft?: GeneratedSite['draft']
  revision?: string
  slug: string
  name: string
  category: string
  city: string
  html: string
  publishedUrl?: string
  expiresAt?: string
  createdAt: string
  copyId?: string
  localOnly?: boolean
}

export default function PortfolioPage() {
  const [creating, setCreating] = useState(false)
  const [form, setForm] = useState({ name: '', niche: 'Barbearias', city: 'São Paulo, SP', siteTemplate: 'auto', skipSaveUrl: false })
  const [portfolio, setPortfolio] = useState<PortfolioItem[]>([])
  const [previewItem, setPreviewItem] = useState<PortfolioItem | null>(null)
  const [deployTarget, setDeployTarget] = useState<PortfolioItem | null>(null)
  const [deployingSlug, setDeployingSlug] = useState<string | null>(null)
  const [design,setDesign] = useState<SiteDesign>({})
  const [editing,setEditing] = useState<PortfolioItem | null>(null)
  const [editDesign,setEditDesign] = useState<SiteDesign>({})
  const [saving,setSaving] = useState(false)
  const [error, setError] = useState('')

  useEffect(() => {
    const requested = new URLSearchParams(window.location.search).get('template')
    if(isValidSiteTemplate(requested)) setForm(f=>({...f,siteTemplate:requested,niche:SITE_TEMPLATES[requested].segment}))
    fetch('/api/sites')
      .then(r => r.json())
      .then(data => {
        if (Array.isArray(data)) setPortfolio(data)
      })
      .catch(() => {})
  }, [])

  async function createSite() {
    if (design.whatsapp && !whatsappDigits(design.whatsapp)) {setError('Confira o número do WhatsApp, com DDD.');return}
    setCreating(true)
    setError('')
    try {
      const res = await fetch('/api/ai', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          type: 'site', design,
          skipSaveUrl: form.skipSaveUrl,
          siteTemplate: form.siteTemplate,
          leadName: form.name,
          leadCity: form.city,
          leadCategory: form.niche,
          leadSignals: [],
        }),
      })
      const data = await res.json()
      if (!res.ok) throw new Error(data.error || 'Falha ao gerar site.')
      const fallbackSlug = `${form.name.toLowerCase().replace(/[^a-z0-9]+/g, '-')}-${Date.now()}`
      const newItem: PortfolioItem = {
        slug: data.slug || fallbackSlug,
        name: design.name || form.name,
        category: form.niche,
        city: form.city,
        html: data.content,
        draft:data.draft,
        revision:data.revision,
        createdAt: new Date().toISOString(),
        localOnly: !data.slug,
      }
      setPortfolio(prev => [newItem, ...prev.filter(i => i.slug !== newItem.slug)])
      if (!data.slug) setPreviewItem(newItem)
      setDesign({})
      setForm({ name: '', niche: 'Barbearias', city: 'São Paulo, SP', siteTemplate: form.siteTemplate, skipSaveUrl: form.skipSaveUrl })
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Erro ao gerar site.')
    }
    setCreating(false)
  }

  async function openDesign(item: PortfolioItem) {
    setError('')
    setSaving(true)
    try {
      let {draft,copyId} = item
      if (!draft) {
        const res=await fetch('/api/sites',{method:'PATCH',headers:{'Content-Type':'application/json'},body:JSON.stringify({slug:item.slug,revision:item.revision || item.createdAt,prepare:true})})
        const data=await res.json()
        if(!res.ok) throw new Error(data.error || 'Falha ao abrir o arquivo.')
        draft=data.draft; copyId=data.copyId
      }
      if(!draft) throw new Error('Os dados do site estão indisponíveis.')
      const {input,copy} = draft
      const preset = isValidSiteTemplate(input.template) ? experiences[input.template] : undefined
      setEditDesign({name:input.leadName,whatsapp:input.leadPhone,photo:input.leadPhotoUrl,gallery:input.leadGalleryUrls,
        selections:preset?.selections,extras:preset?.extras,offers:copy.services?.map(s=>({name:s.name,category:s.category,description:s.desc})),...input.design})
      setEditing({...item,draft,copyId})
    } catch(e) {setError(e instanceof Error ? e.message : 'Falha ao abrir o editor.')}
    finally {setSaving(false)}
  }

  async function applyDesign(preview: boolean) {
    if(!editing || !editing.draft) return
    if(editDesign.whatsapp && !whatsappDigits(editDesign.whatsapp)) {setError('Confira o número do WhatsApp, com DDD.');return}
    setSaving(true);setError('')
    try {
      const transient = !!editing.localOnly
      const res = await fetch(transient ? '/api/demo-site' : '/api/sites',{
        method:transient ? 'POST' : 'PATCH', headers:{'Content-Type':'application/json'},
        body:JSON.stringify(transient ? {draft:editing.draft,design:editDesign} : {slug:editing.slug,copyId:editing.copyId,revision:editing.revision || editing.createdAt,design:editDesign,preview}),
      })
      const data = await res.json()
      if(!res.ok) throw new Error(data.error || 'Não foi possível atualizar o site.')
      const next = transient ? {...editing,name:editDesign.name || editing.draft.input.leadName,html:data.html,draft:{...editing.draft,input:{...editing.draft.input,design:editDesign}}} : preview ? {...editing,...data} : data
      if(preview) setPreviewItem(next)
      else {setPortfolio(all=>editing.copyId ? [next,...all] : all.map(item=>item.slug===next.slug ? next : item));setEditing(null)}
    } catch(e) {setError(e instanceof Error ? e.message : 'Falha ao editar.')} finally {setSaving(false)}
  }

  async function publishItem(item: PortfolioItem) {
    setDeployingSlug(item.slug)
    try {
      const res = await fetch('/api/deploy', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ slug: item.slug, name: item.name, city: item.city, html: item.html }),
      })
      const data = await res.json()
      if (res.status === 428 || data.needsConfig) {
        setDeployTarget(item)
      } else if (!res.ok) {
        throw new Error(data.error || 'Falha ao publicar.')
      } else {
        setPortfolio(prev => prev.map(i => i.slug === item.slug
          ? { ...i, html: data.localDeleted ? '' : i.html, publishedUrl: data.publishedUrl, expiresAt: data.expiresAt }
          : i))
      }
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Erro ao publicar.')
    }
    setDeployingSlug(null)
  }

  async function unpublishItem(item: PortfolioItem) {
    setDeployingSlug(item.slug)
    try {
      await fetch(`/api/deploy?slug=${encodeURIComponent(item.slug)}`, { method: 'DELETE' })
      setPortfolio(prev => item.html
        ? prev.map(i => i.slug === item.slug ? { ...i, publishedUrl: undefined, expiresAt: undefined } : i)
        : prev.filter(i => i.slug !== item.slug))
    } catch { /* ignore */ }
    setDeployingSlug(null)
  }

  async function cleanupExpired() {
    const res = await fetch('/api/deploy', { method: 'PATCH' }).then(r => r.json()).catch(() => ({ cleaned: 0 }))
    if (res.cleaned > 0) {
      const updated = await fetch('/api/sites').then(r => r.json()).catch(() => null)
      if (Array.isArray(updated)) setPortfolio(updated)
    }
  }

  return (
    <>
      <span className="shell-area-tag" style={{ marginBottom: 14, display: 'inline-block' }}>PORTFÓLIO</span>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 12, flexWrap: 'wrap', marginBottom: 8 }}>
        <h1 style={{ fontSize: 'clamp(24px, 3vw, 36px)', margin: 0 }}>Portfólio de sites</h1>
        <button type="button" className="button button-small button-glass" onClick={cleanupExpired}>
          Limpar expirados (7d+)
        </button>
      </div>
      <p style={{ color: 'var(--muted)', fontSize: 13, marginBottom: 24 }}>
        Crie sites de apresentação para mostrar ao cliente antes mesmo de fechar o contrato.
      </p>

      <div className="dash-panel" style={{ padding: 20, marginBottom: 24 }}>
        <h2 style={{ fontSize: 16, marginBottom: 14 }}>Criar novo site</h2>
        <div className="seek-form" style={{ flexDirection: 'column', gap: 10 }}>
          <div className="seek-field" style={{ flex: 'none' }}>
            <span>Nome do negócio</span>
            <input value={form.name} onChange={e => setForm(f => ({ ...f, name: e.target.value }))} placeholder="Ex: Barbearia do João" />
          </div>
          <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap' }}>
            <div className="seek-field" style={{ flex: 1, minWidth: 180 }}>
              <span>Nicho</span>
              <input value={form.niche} onChange={e => setForm(f => ({ ...f, niche: e.target.value }))} placeholder="Ex: Barbearias" />
            </div>
            <div className="seek-field" style={{ flex: 1, minWidth: 180 }}>
              <span>Cidade</span>
              <input value={form.city} onChange={e => setForm(f => ({ ...f, city: e.target.value }))} placeholder="São Paulo, SP" />
            </div>
          </div>
          <div>
            <span style={{ display: 'block', fontSize: 12, color: 'var(--muted)', marginBottom: 6 }}>Experiência 3D / Arquitetura</span>
            <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6 }}>
              <button
                type="button"
                className={`seek-chip ${form.siteTemplate === 'auto' ? 'active' : ''}`}
                onClick={() => setForm(f => ({ ...f, siteTemplate: 'auto' }))}
              >
                Automático (por nicho)
              </button>
              {SITE_TEMPLATE_LIST.map(tpl => (
                <button
                  key={tpl.id}
                  type="button"
                  className={`seek-chip ${form.siteTemplate === tpl.id ? 'active' : ''}`}
                  onClick={() => setForm(f => ({ ...f, siteTemplate: tpl.id }))}
                  title={tpl.description}
                >
                  {tpl.segment} · {tpl.shortLabel}
                </button>
              ))}
            </div>
          </div>
          <details><summary>Conteúdo, aparência e WhatsApp</summary><SiteDesignFields value={design} onChange={setDesign}/></details>
          <div style={{ display: 'flex', alignItems: 'center', gap: 14, flexWrap: 'wrap' }}>
            <button className="button button-primary" onClick={createSite} disabled={creating || !form.name}>
              {creating ? 'Gerando...' : 'Gerar site'}
            </button>
            <label style={{ display: 'inline-flex', alignItems: 'center', gap: 6, fontSize: 12, color: 'var(--muted)', cursor: 'pointer' }}>
              <input type="checkbox" checked={form.skipSaveUrl} onChange={e => setForm(f => ({ ...f, skipSaveUrl: e.target.checked }))} />
              Apenas prévia (não gerar nenhuma URL)
            </label>
          </div>
          {error && <p style={{ color: 'var(--danger)', fontSize: 12 }}>{error}</p>}
        </div>
      </div>

      {portfolio.length === 0 ? (
        <div className="seek-empty">
          <svg xmlns="http://www.w3.org/2000/svg" width="28" height="28" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" style={{ marginBottom: 8, opacity: 0.5 }}><rect width="18" height="18" x="3" y="3" rx="2"/><path d="M3 9h18"/><path d="M9 21V9"/></svg>
          Nenhum site no portfólio. Crie o primeiro acima ou gere um site na página de um lead.
        </div>
      ) : (
        <div className="lead-grid" style={{ marginTop: 20 }}>
          {portfolio.map(item => (
            <div key={item.slug} className="lead-card">
              <div className="lead-card-media" style={{ position: 'relative', overflow: 'hidden' }}>
                {item.html ? (
                  <iframe srcDoc={item.html} sandbox="allow-scripts allow-forms allow-popups" style={{ width: '200%', height: '200%', transform: 'scale(0.5)', transformOrigin: 'top left', border: 'none', pointerEvents: 'none' }} title={item.name} />
                ) : item.publishedUrl ? (
                  <iframe src={item.publishedUrl} style={{ width: '200%', height: '200%', transform: 'scale(0.5)', transformOrigin: 'top left', border: 'none', pointerEvents: 'none' }} title={item.name} />
                ) : (
                  <div className="lead-card-fallback" style={{ fontSize: 22 }}>
                    {item.name.slice(0, 2).toUpperCase()}
                  </div>
                )}
              </div>
              <div className="lead-card-body">
                <h3>{item.name}</h3>
                <div className="seek-line">
                  <span style={{ fontSize: 12, color: 'var(--muted)' }}>
                    {item.category} · {item.city}{!item.html && item.publishedUrl ? ' · Só na nuvem' : ''}
                  </span>
                </div>
                <div className="lead-actions" style={{ marginTop: 8 }}>
                  {item.publishedUrl && (
                    <>
                      <a className="lead-action lead-action-done" href={item.publishedUrl} target="_blank" rel="noopener noreferrer">
                        No ar ↗{item.expiresAt ? ` (${Math.max(0, Math.ceil((Date.parse(item.expiresAt) - Date.now()) / 86400000))}d)` : ''}
                      </a>
                      <button className="lead-action" onClick={() => unpublishItem(item)} disabled={deployingSlug === item.slug}>
                        Tirar do ar
                      </button>
                    </>
                  )}
                  {item.html && (
                    <>
                      <button className="lead-action" onClick={() => publishItem(item)} disabled={deployingSlug === item.slug}>
                        {deployingSlug === item.slug ? 'Publicando...' : item.publishedUrl ? 'Republicar' : 'Publicar grátis'}
                      </button>
                      {!item.localOnly && (
                        <a className="lead-action" href={`/site/${item.slug}`} target="_blank" rel="noopener noreferrer">
                          Local ↗
                        </a>
                      )}
                      <button className="lead-action" disabled={saving} onClick={()=>openDesign(item)}>{item.draft ? 'Personalizar' : 'Criar cópia editável'}</button>
                      <button className="lead-action" onClick={() => setPreviewItem(item)}>
                        Prévia (sem URL)
                      </button>
                      <button className="lead-action" onClick={() => { const b = new Blob([item.html], {type:'text/html'}); const u = URL.createObjectURL(b); const a = document.createElement('a'); a.href=u; a.download=`${item.slug}.html`; a.click() }}>
                        Baixar HTML
                      </button>
                    </>
                  )}
                </div>
              </div>
            </div>
          ))}
        </div>
      )}

      {editing && <div className="design-overlay"><div className="design-dialog" role="dialog" aria-label="Personalizar site"><h2>{editing.name}</h2>{editing.copyId && <p>A cópia usa o template atual. O HTML original continua no portfólio.</p>}<SiteDesignFields value={editDesign} onChange={setEditDesign}/>{error && <p role="alert">{error}</p>}<div className="lead-actions"><button className="seek-chip" disabled={saving} onClick={()=>setEditing(null)}>Fechar</button><button className="seek-chip" disabled={saving} onClick={()=>applyDesign(true)}>Prévia</button><button className="button button-primary" disabled={saving} onClick={()=>applyDesign(false)}>{editing.copyId ? 'Salvar cópia' : 'Salvar alterações'}</button></div></div></div>}
      {previewItem && (
        <SitePreviewModal
          title={previewItem.name}
          html={previewItem.html}
          filename={previewItem.slug}
          onClose={() => setPreviewItem(null)}
        />
      )}

      {deployTarget && (
        <DeployConfigModal
          onClose={() => setDeployTarget(null)}
          onSavedAndRetry={() => {
            const target = deployTarget
            setDeployTarget(null)
            publishItem(target)
          }}
        />
      )}
    </>
  )
}
