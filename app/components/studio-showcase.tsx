'use client'
import { useEffect, useMemo, useRef, useState } from 'react'
import dynamic from 'next/dynamic'
import Link from 'next/link'
import Image from 'next/image'
import { SITE_TEMPLATE_LIST, SITE_TEMPLATES, type SiteTemplateId } from '@/lib/site-templates'
import { experiences } from '@/lib/site-commerce'
import './studio-library.css'

const StudioStage = dynamic(() => import('./studio-stage'), { ssr:false })
function normalize(text: string) { return text.toLocaleLowerCase('pt-BR').normalize('NFD').replace(/[\u0300-\u036f]/g,'') }
export default function StudioShowcase() {
  const [selected,select] = useState<SiteTemplateId>('sorvete-orbit-3d')
  const [query,setQuery] = useState('')
  const [segment,setSegment] = useState('')
  const [preview,setPreview] = useState<SiteTemplateId | null>(null)
  const [inspect,setInspect] = useState(false)
  const [narrow,setNarrow] = useState(false)
  const modal=useRef<HTMLDialogElement>(null)
  const active=SITE_TEMPLATES[selected]
  const order=useMemo(()=>[...SITE_TEMPLATE_LIST.slice(7),...SITE_TEMPLATE_LIST.slice(0,7)],[])
  const filtered=order.filter(t=>(!segment || t.segment===segment) && normalize([t.label,t.shortLabel,t.segment,t.badge,t.description].join(' ')).includes(normalize(query.trim())))
  useEffect(()=>{if(preview && !modal.current?.open) modal.current?.showModal()},[preview])
  function see(id:SiteTemplateId){setNarrow(false);setPreview(id)}
  return <div className="sl-library">
    <nav className="sl-nav" aria-label="Estúdio"><Link href="/" className="sl-logo">Comercial<span>AI</span></Link><div><a href="#biblioteca">Biblioteca</a><Link href="/app/portfolio">Portfólio</Link><Link className="sl-platform" href="/app">Plataforma</Link></div></nav>
    <main><section className="sl-feature"><div className="sl-feature-text"><p className="sl-label">Estúdio de templates</p><h1>{active.shortLabel.replace(/\s*3D$/,'')}</h1><p className="sl-segment">{active.segment}</p><p className="sl-description">{active.description}</p>
      <div className="sl-ctas"><button className="sl-solid" onClick={()=>see(selected)}>Explorar demonstração</button><Link href={`/app/portfolio?template=${selected}`}>Usar template</Link></div>
      <label className="sl-select">Modelo em destaque<select aria-label="Modelo em destaque" value={selected} onChange={e=>{select(e.target.value as SiteTemplateId);setInspect(false)}}>{order.map(t=><option key={t.id} value={t.id}>{t.shortLabel}</option>)}</select></label></div>
      <div className="sl-art">{inspect ? <StudioStage activeMeta={active}/> : <button type="button" className="sl-cover" onClick={()=>see(selected)} aria-label={`Explorar ${active.label}`}><Image width={1000} height={650} sizes="(max-width: 760px) 100vw, 66vw" loading="eager" src={`/template-covers/${selected}.webp`} alt={`Página inicial de ${active.label}`}/></button>}<div className="sl-art-caption"><span>{inspect ? 'Arraste para girar' : active.segment}</span><button type="button" onClick={()=>setInspect(value=>!value)}>{inspect ? 'Ver composição' : 'Inspecionar objeto 3D'}</button></div></div></section>
    <section className="sl-catalog" id="biblioteca"><div className="sl-catalog-head"><div><p className="sl-label">Biblioteca</p><h2>Experiências comerciais</h2></div><div className="sl-filters"><label>Pesquisar<input type="search" value={query} onChange={e=>setQuery(e.target.value)} placeholder="Nome, segmento ou estilo"/></label><label>Segmento<select aria-label="Segmento" value={segment} onChange={e=>setSegment(e.target.value)}><option value="">Todos</option>{order.map(t=><option key={t.id}>{t.segment}</option>)}</select></label></div></div>
    <p className="sl-count" role="status">{filtered.length} {filtered.length===1?'template':'templates'}</p>
    <div className="sl-cards">{filtered.map(t=><article key={t.id}><button className="sl-image" type="button" onClick={()=>see(t.id)} aria-label={`Ver demonstração de ${t.label}`}><Image width={1000} height={650} sizes="(max-width: 650px) 100vw, (max-width: 960px) 50vw, 32vw" loading="lazy" src={`/template-covers/${t.id}.webp`} alt={`Composição de ${t.label}`}/></button><div className="sl-card-title"><div><p>{t.segment}</p><h3>{t.shortLabel.replace(/\s*3D$/,'')}</h3></div><i style={{background:t.lando.accent}} aria-hidden="true"/></div><p className="sl-card-detail">{t.editorialChapters[0]} · {experiences[t.id].menu}</p><div className="sl-card-actions"><button onClick={()=>see(t.id)}>Demonstração</button><Link href={`/app/portfolio?template=${t.id}`}>Usar template</Link><button aria-label={`Inspecionar modelo de ${t.label}`} onClick={()=>{select(t.id);setInspect(true);window.scrollTo({top:0,behavior:'instant'})}}>Ver em 3D</button></div></article>)}</div>
    {!filtered.length && <div className="sl-empty"><p>Nenhuma experiência corresponde à busca.</p><button onClick={()=>{setQuery('');setSegment('')}}>Limpar filtros</button></div>}</section></main>
    {preview && <dialog ref={modal} className="sl-dialog" aria-label="Demonstração de template" onClose={()=>setPreview(null)}><div className="sl-tools"><b>{SITE_TEMPLATES[preview].shortLabel}</b><div><button aria-pressed={!narrow} onClick={()=>setNarrow(false)}>Desktop</button><button aria-pressed={narrow} onClick={()=>setNarrow(true)}>Celular</button><a href={`/api/demo-site?template=${preview}`} target="_blank" rel="noreferrer">Nova aba</a><button onClick={()=>modal.current?.close()}>Fechar</button></div></div><iframe title={SITE_TEMPLATES[preview].label} src={`/api/demo-site?template=${preview}`} style={{width:narrow?'min(390px,100%)':'100%'}}/></dialog>}
  </div>
}
