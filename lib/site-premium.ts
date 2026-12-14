import type { SiteTemplateMeta } from './site-templates'
import { campaignArt, campaignHero } from './site-campaign'
import type { SiteReview } from './site-enrichment'
import type { Experience, Offer } from './site-commerce'

export const html = (s: unknown) => String(s ?? '').replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]!))
export const brl = (cents: number) => new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' }).format(cents / 100)

type Page = {
  name: string; city: string; title: string; intro: string; photos: string[]; poster: string; material:string; campaignPhoto:string; videoUrl?:string; secondaryVideoUrl?:string; shaderMode?:string; personalAccent?:string; customTitle?:boolean; customIntro?:boolean; team?: {name:string;role:string}[]; meta: SiteTemplateMeta
  experience: Experience; offers: Offer[]; demo: boolean; address?: string; hours?: Record<string,string>; maps?: string; instagram?: string; reviews?: SiteReview[]
}
/** Rvela o último trecho do texto em serifa itálica — contraste editorial. */
function emTail(s: string): string {
  const words = s.trim().split(/\s+/)
  if (words.length < 3) return html(s)
  const last = words.pop()!
  return `${html(words.join(' '))} <i class="cp-em-word" aria-hidden="true">${html(last)}</i>`
}
/** Atraso escalonado para a revelação no scroll. */
const d = (s: number) => ` style="--d:${s}s"`

export function commercialSection(e: Experience, offers: Offer[], demo: boolean) {
  const categories = [...new Set(offers.map(o => o.category))]
  const filters = categories.length < 2 ? '' : `<div class="pk-filters" role="group" aria-label="Categorias"><button type="button" aria-pressed="true" data-cat="">Todos</button>${categories.map(c => `<button type="button" aria-pressed="false" data-cat="${html(c)}">${html(c)}</button>`).join('')}</div>`
  return `<section class="pk-shop" id="selecao" aria-labelledby="pk-menu-title"><header class="cp-reveal"><div><p>${html(e.action)}</p><h2 id="pk-menu-title">${html(e.menu)}</h2></div>${filters}</header>
  <div class="pk-order-grid"><div class="pk-list">${offers.map((o,i) => `<article class="cp-reveal"${d(Math.min(.4, i * .06))} data-category="${html(o.category)}"><div><small>${html(o.category)}</small><h3>${html(o.name)}</h3><p>${html(o.description)}</p></div><div class="pk-offer-action"><strong>${o.cents === undefined ? 'Sob consulta' : brl(o.cents)}</strong><button data-select="${i}" type="button">${e.mode === 'order' ? 'Montar' : 'Selecionar'}<span class="pk-sr"> ${html(o.name)}</span></button></div></article>`).join('')}</div>
  <form class="pk-receipt cp-reveal"${d(.12)} id="pedido"><h3>${e.mode === 'order' ? 'Seu pedido' : 'Sua solicitação'}</h3><label>${e.mode === 'order' ? 'Produto' : 'Interesse'}<select name="offer">${offers.map((o,i)=>`<option value="${i}">${html(o.name)}</option>`).join('')}</select></label>
  ${e.selections.length ? `<label>Opção<select name="variant">${e.selections.map(s=>`<option>${html(s)}</option>`).join('')}</select></label>` : ''}
  ${e.extras.length ? `<fieldset><legend>Personalizar</legend>${e.extras.map(s=>`<label><input type="checkbox" name="extra" value="${html(s)}"/> ${html(s)}</label>`).join('')}</fieldset>` : ''}
  ${e.mode === 'order' || e.mode === 'catalog' ? '<label>Quantidade<input name="quantity" type="number" min="1" max="99" step="1" value="1" required></label><button type="button" data-add>Adicionar à seleção</button><ul data-lines aria-label="Itens selecionados"></ul><p data-total></p>' : ''}
  ${e.mode === 'booking' ? '<label>Solicitação<select name="request"><option>Agendar</option><option>Remarcar</option><option>Cancelar</option></select></label><label>Data de preferência<input type="date" name="date"></label><label>Horário de preferência<input type="time" name="time"></label><label>Preferência de profissional<input name="pro" maxlength="80" placeholder="Opcional"></label>' : ''}
  <label>Seu nome<input name="customer" autocomplete="given-name" maxlength="90" placeholder="Opcional"/></label>
  <label>${e.mode === 'brief' ? 'Conte o que você precisa' : 'Observações'}<textarea name="notes" rows="2" maxlength="500"></textarea></label>
  <button type="submit" class="pk-action">${demo ? 'Ver mensagem de exemplo' : 'Preparar mensagem'}</button>
  <div data-summary hidden><pre></pre><a class="pk-action" target="_blank" rel="noopener noreferrer" hidden>Continuar no WhatsApp</a><p data-contact-status></p></div>
  <p role="status" class="pk-feedback"></p></form></div></section>`
}
export function renderPremium(p: Page) {
  const { meta, offers, experience: e } = p;
  const art = campaignArt[meta.sceneMode] || campaignArt.gelato!;
  const photos = [...new Set([p.campaignPhoto, ...p.photos].filter(Boolean))].slice(0,3);

  const moments = `<section class="cp-spread px-spread" id="colecao" aria-label="Galeria"><header class="cp-reveal"><div><small class="cp-section-label">Arquivo visual</small><h2>Galeria</h2></div><div class="cp-spread-controls"><output aria-live="polite">1 / ${photos.length}</output><button type="button" data-step="-1" aria-label="Imagem anterior">←</button><button type="button" data-step="1" aria-label="Próxima imagem">→</button></div></header><div class="cp-slides">${photos.map((photo,i)=>`<figure class="cp-reveal"${d(i*.1)}${i===0?' data-active':i===1?' data-next':''}><img src="${html(photo)}" loading="lazy" decoding="async" alt="${html(meta.editorialChapters[i] || meta.segment)}"/><figcaption><b>0${i+1}</b> ${html(meta.editorialChapters[i] || meta.segment)}</figcaption></figure>`).join('')}</div></section>`;
  const chapters = meta.editorialChapters.slice(0,3).map((chapter, i) => {
    const offer = p.offers[i % Math.max(1, p.offers.length)]
    const photo = i % 2 === 0 ? p.campaignPhoto : p.material
    const text = offer?.description || art.detail
    const artMedia = i === 0 && (p.secondaryVideoUrl || p.videoUrl)
      ? `<video src="${html(p.secondaryVideoUrl || p.videoUrl)}" poster="${html(photo)}" autoplay loop muted playsinline preload="auto"></video>`
      : `<img src="${html(photo)}" loading="lazy" decoding="async" alt="${html(chapter)}"/>`
    return `<section class="cp-chapter px-chapter" data-chapter="${i}" aria-labelledby="cp-chapter-${i}"><div class="cp-chapter-copy"><small class="cp-section-label cp-reveal">Capítulo 0${i+1} — ${html(meta.segment)}</small><h2 id="cp-chapter-${i}" class="cp-reveal"${d(.08)}>${html(chapter)}</h2><p class="cp-reveal"${d(.16)}>${html(text)}</p><a href="#selecao" class="cp-chapter-link cp-reveal"${d(.24)}>${html(offer?.name || e.action)} <span aria-hidden="true">↗</span></a></div><figure class="cp-chapter-art cp-reveal">${artMedia}<figcaption>0${i+1}</figcaption></figure></section>`
  }).join('')
  const specs = `<section class="cp-specs px-specs" id="detalhes" aria-labelledby="cp-spec-title"><div class="cp-spec-head cp-reveal"><small class="cp-section-label">Escolha com contexto</small><h2 id="cp-spec-title">${html(e.menu)}</h2><p>${html(art.intro)}</p></div><div class="cp-spec-list">${p.offers.slice(0,4).map((offer,i)=>`<article class="cp-reveal"${d(Math.min(.3, i * .07))}><span>0${i+1}</span><div><h3>${html(offer.name)}</h3><p>${html(offer.description || 'Consulte a equipe para combinar os detalhes.')}</p></div><strong>${offer.cents === undefined ? 'Sob consulta' : brl(offer.cents)}</strong></article>`).join('')}</div></section>`
  const shop = commercialSection(e,p.offers,p.demo)
  const reviews = (p.reviews || []).filter(review => review.text).slice(0,3)
  const testimonials = reviews.length ? `<section class="cp-proof px-proof"><small class="cp-section-label cp-reveal">De quem já chegou até aqui</small><h2 class="cp-reveal"${d(.08)}>Avaliações</h2><div>${reviews.map((review,i)=>`<blockquote class="cp-reveal"${d(.14 + i*.08)}><p>${html(review.text)}</p><cite>${html(review.authorName)}</cite></blockquote>`).join('')}</div></section>` : ''
  const links = [[p.maps,'Ver no mapa'],[p.instagram,'Instagram']].filter(([url])=>url && /^https?:\/\//i.test(url)).map(([url,label])=>`<a target="_blank" rel="noopener noreferrer" href="${html(url)}">${html(label)}</a>`).join(' ')
  const team = p.team?.length ? `<section class="cp-team px-team"><div><small class="cp-section-label cp-reveal">A equipe por trás do gesto</small><h2 class="cp-reveal"${d(.08)}>Quem faz acontecer.</h2></div><div>${p.team.map((member,i)=>`<article class="cp-reveal"${d(Math.min(.3, i * .07))}><span>0${i+1}</span><strong>${html(member.name)}</strong><p>${html(member.role)}</p></article>`).join('')}</div></section>` : ''
  const stripWords = [...new Set([...p.offers.map(o => o.category), ...meta.marqueeWords])].slice(0,10)
  const stripHtml = stripWords.map(w => `<span class="cp-strip-word">${html(w)}</span><span class="cp-strip-star" aria-hidden="true">✦</span>`).join('')
  const strip = stripWords.length > 1 ? `<div class="cp-marquee" aria-hidden="true"><div class="cp-marquee-row">${stripHtml}${stripHtml}</div></div>` : ''
  const hoursHtml = Object.entries(p.hours || {}).map(([day,h])=>`<span><b>${html(day)}</b> ${html(h)}</span>`).join('')
  return `<div class="pk-site cp-site" data-layout="${e.layout}" style="--cp-stock:${html(art.palette[0])};--cp-type:${html(art.palette[1])};--cp-spot:${p.personalAccent || art.palette[2]}">
  <div class="cp-cursor" data-cp-cursor aria-hidden="true"><span></span></div>
  <main>${campaignHero(p,html)}<section class="cp-intro px-intro"><small class="cp-section-label cp-reveal">Uma experiência de ${html(meta.segment)}</small><h2 class="cp-reveal"${d(.08)}>${emTail(p.customIntro ? p.intro : art.intro)}</h2><p class="cp-reveal"${d(.16)}>${html(art.detail)}</p></section><div class="cp-chapters">${chapters}</div>${specs}${moments}<section class="cp-commerce" id="pedido">${shop}</section>${team}${testimonials}</main>
  <footer class="pk-footer cp-footer px-footer" id="contato">${strip}<div class="px-footer-grid"><div class="cp-reveal"><small class="cp-section-label">Fale com a equipe</small><strong>${html(p.name)}</strong>${p.demo ? '' : `<a class="px-footer-cta" href="#selecao">${html(e.action)} ↗</a>`}</div><div class="cp-reveal"${d(.08)}><small class="cp-section-label">Onde estamos</small><p>${html(p.address || p.city)}</p></div><div class="cp-reveal"${d(.16)}><small class="cp-section-label">Horários</small><div class="px-hours">${hoursHtml || `<span><b>Seg a Sáb</b> Consulte a equipe</span>`}</div></div><nav class="cp-reveal"${d(.24)} aria-label="Links finais">${links}<a href="#ch-hero">Voltar ao início ↑</a></nav></div></footer></div>`
}
