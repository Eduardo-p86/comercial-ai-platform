'use client'
import type { SiteDesign, Offer } from '@/lib/site-commerce'

type Props = { value: SiteDesign; onChange: (value: SiteDesign) => void }
export default function SiteDesignFields({ value, onChange }: Props) {
  const set = (changes: Partial<SiteDesign>) => onChange({ ...value, ...changes })
  const offers = value.offers || []
  function update(i: number, patch: Partial<Offer>) { set({ offers:offers.map((item,n)=>n===i ? {...item,...patch} : item) }) }
  return <fieldset className="design-fields"><legend>Personalizar site</legend>
    <label>Nome de exibição<input maxLength={100} value={value.name || ''} placeholder="Nome do negócio" onChange={e=>set({name:e.target.value})}/></label>
    <label>Título principal<input maxLength={110} value={value.headline || ''} onChange={e=>set({headline:e.target.value})} placeholder="Título do template"/></label>
    <label>Apresentação<textarea maxLength={420} value={value.introduction || ''} onChange={e=>set({introduction:e.target.value})}/></label>
    <label>WhatsApp com DDD<input type="tel" value={value.whatsapp ?? ''} onChange={e=>set({whatsapp:e.target.value})} placeholder="+55 11 …"/></label>
    <label>Imagem principal (URL)<input type="url" value={value.photo || ''} onChange={e=>set({photo:e.target.value})} placeholder="https://…"/></label>
    <label>Cor de destaque<input type="color" value={value.accent || '#bb8050'} onChange={e=>set({accent:e.target.value})}/></label>
    <label>Tipografia<select value={value.font || 'original'} onChange={e=>set({font:e.target.value as SiteDesign['font']})}><option value="original">Do template</option><option value="serif">Serifada</option><option value="sans">Sem serifa</option><option value="mono">Monoespaçada</option></select></label>
    <label>Galeria (uma URL por linha)<textarea value={(value.gallery || []).join('\n')} onChange={e=>set({gallery:e.target.value.split('\n')})}/></label>
    <label>Tamanhos ou variações (um por linha)<textarea placeholder="Opções do template" value={(value.selections || []).join('\n')} onChange={e=>set({selections:e.target.value.split('\n')})}/></label>
    <label>Adicionais (um por linha)<textarea value={(value.extras || []).join('\n')} placeholder="Adicionais do template" onChange={e=>set({extras:e.target.value.split('\n')})}/></label>
    <div className="design-offers"><strong>Equipe</strong>{(value.team || []).map((m,i)=><div className="design-offer" key={i}><label>Profissional<input value={m.name} onChange={e=>set({team:value.team!.map((v,n)=>n===i?{...v,name:e.target.value}:v)})}/></label><label>Especialidade<input value={m.role} onChange={e=>set({team:value.team!.map((v,n)=>n===i?{...v,role:e.target.value}:v)})}/></label><button type="button" className="seek-chip" onClick={()=>set({team:value.team!.filter((_,n)=>n!==i)})}>Remover profissional</button></div>)}<button type="button" className="seek-chip" onClick={()=>set({team:[...(value.team || []),{name:'',role:''}]})}>Adicionar profissional</button></div>
    <div className="design-offers"><strong>Produtos e serviços</strong>
    {offers.map((o,i)=><div className="design-offer" key={i}>
      <label>Nome<input maxLength={90} value={o.name} onChange={e=>update(i,{name:e.target.value})}/></label>
      <label>Categoria<input maxLength={48} value={o.category} onChange={e=>update(i,{category:e.target.value})}/></label>
      <label>Preço (R$)<input type="number" min="0" step="0.01" placeholder="Sob consulta" value={o.cents===undefined?'':o.cents/100} onChange={e=>update(i,{cents:e.target.value==='' ? undefined : Math.round(Number(e.target.value)*100)})}/></label>
      <label>Descrição<input maxLength={240} value={o.description} onChange={e=>update(i,{description:e.target.value})}/></label>
      <button className="seek-chip" type="button" onClick={()=>set({offers:offers.filter((_,n)=>n!==i)})}>Remover item</button>
    </div>)}
    <button type="button" className="seek-chip" disabled={offers.length>=40} onClick={()=>set({offers:[...offers,{name:'',category:'',description:''}]})}>Adicionar produto ou serviço</button></div>
  </fieldset>
}
