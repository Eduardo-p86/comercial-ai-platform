import type { SiteTemplateMeta } from './site-templates'
import type { Experience } from './site-commerce'

type Art = {
  brand: string
  headline: [string,string]
  close: [string,string]
  intro: string
  detail: string
  palette: [string,string,string]
  style: 'cut' | 'arc' | 'spread' | 'signal'
}
export const campaignArt: Partial<Record<SiteTemplateMeta['sceneMode'],Art>> = {
  gelato:{brand:'Órbita Gelateria',headline:['Doce','órbita.'],close:['Pistache','& calda.'],intro:'Gelatos, caldas e crocantes para montar a sua taça.',detail:'Gire a taça para ver os sabores, a calda de frutas e o wafer.',palette:['#f4eddc','#512234','#cced8d'],style:'arc'},
  burger:{brand:'Brasa Smash',headline:['Fogo','alto.'],close:['Camada','por camada.'],intro:'Smash na chapa, queijo derretido e a sua escolha de adicionais.',detail:'O pão, a carne e o cheddar se separam para revelar a montagem.',palette:['#231713','#fff1d4','#ff7842'],style:'cut'},
  coffee:{brand:'Ritual Café',headline:['Tempo','de café.'],close:['Crema','& vapor.'],intro:'Do primeiro espresso à fatia de bolo que pede mais um minuto.',detail:'Aproxime o olhar da porcelana, do vapor e do desenho no leite.',palette:['#ece2ca','#30281d','#ba7939'],style:'spread'},
  pizza:{brand:'Forno Vivo',headline:['Massa','viva.'],close:['Borda','em brasa.'],intro:'Escolha a massa, o sabor e o que vai na borda da sua pizza.',detail:'A luz do forno revela o relevo da massa e as folhas de manjericão.',palette:['#ffdac0','#641e14','#f48a46'],style:'cut'},
  nail:{brand:'Ateliê Croma',headline:['Cor','líquida.'],close:['Brilho','cromado.'],intro:'Esmaltação, nail art e acabamentos para escolher com a profissional.',detail:'O pincel se afasta do frasco enquanto a luz percorre o esmalte.',palette:['#eddeef','#462642','#d1a0ff'],style:'spread'},
  tattoo:{brand:'Tinta Estúdio',headline:['Sob','a pele.'],close:['Traço','a traço.'],intro:'Explore os estilos e conte ao estúdio a ideia da sua próxima peça.',detail:'Inspecione a máquina, da empunhadura à ponta.',palette:['#1c191b','#f2ead9','#e55c4c'],style:'cut'},
  pet:{brand:'Clube do Pet',headline:['Hora do','passeio.'],close:['Laço','de afeto.'],intro:'Banho, tosa, acessórios e cuidados para combinar com a equipe.',detail:'Veja os detalhes que acompanham o passeio do seu pet.',palette:['#e5eace','#164b3c','#c7e676'],style:'arc'},
  gym:{brand:'Pulso Treinamento',headline:['Pulso','forte.'],close:['Peso','livre.'],intro:'Conheça as modalidades e combine sua primeira aula.',detail:'O giro do halter mostra o eixo, a pegada e as anilhas.',palette:['#191c1d','#eae9db','#ff8153'],style:'signal'},
  tech:{brand:'Frequência Audio',headline:['Ouça','de perto.'],close:['Som','em foco.'],intro:'Explore áudio e equipamentos. Consulte a equipe sobre cada modelo.',detail:'Gire o headphone para inspecionar o arco e as conchas acústicas.',palette:['#102024','#e6f3ed','#85e8fa'],style:'signal'},
  jewelry:{brand:'Maison Aura',headline:['Luz','lapidada.'],close:['Ouro','& facetas.'],intro:'Anéis, correntes e peças para uma escolha acompanhada.',detail:'A rotação faz a luz passar pela cravação e pelas faces da pedra.',palette:['#221e1a','#f7ead3','#e1bc79'],style:'spread'},
  realty:{brand:'Pátio Arquitetura Imobiliária',headline:['Espaço','aberto.'],close:['Luz','natural.'],intro:'Explore a seleção de imóveis e escolha uma visita com a equipe.',detail:'A maquete revela o volume da casa e a relação com o jardim.',palette:['#eae5d4','#343f34','#b9ca9a'],style:'cut'},
  photo:{brand:'Estúdio Quadro',headline:['Luz em','silêncio.'],close:['Outro','ângulo.'],intro:'Retratos, editoriais e histórias em imagens. Conte a sua.',detail:'O corpo da câmera gira para revelar a lente e seus controles.',palette:['#1d1c20','#f2ede2','#ff9a70'],style:'spread'},
  agency:{brand:'Forma Oficina Digital',headline:['Forma','livre.'],close:['Nova','dimensão.'],intro:'Identidade, campanhas e produtos digitais. Apresente seu projeto.',detail:'Os módulos se deslocam e recompõem a marca no espaço.',palette:['#26213c','#f5eedf','#e9a1ff'],style:'signal'},
}

export function campaignHero(p: {
  meta:SiteTemplateMeta; experience:Experience; name:string; city:string; title:string; intro:string
  customTitle?:boolean; customIntro?:boolean; material:string; campaignPhoto:string; poster:string; videoUrl?:string; shaderMode?:string; personalAccent?:string
}, esc:(value:unknown)=>string) {
  const a=campaignArt[p.meta.sceneMode]!
  const swatches=a.palette
  const headline=p.customTitle ? esc(p.title) : a.headline.map((word,i)=>`<span${i?' class="cp-em"':''}>${esc(word)}</span>`).join(' ')
  const detail=a.close.map((word,i)=>`<span${i?' class="cp-em"':''}>${esc(word)}</span>`).join(' ')
  const nav=`<nav class="cp-nav" aria-label="Principal"><a class="cp-wordmark" href="#ch-hero"><i aria-hidden="true"></i>${esc(p.name)}</a><div><a href="#colecao">Galeria</a><a class="cp-nav-action" href="#selecao">${esc(p.experience.menu)} <span aria-hidden="true">↗</span></a></div></nav>`
  const videoTag = p.videoUrl ? `<video class="cp-video-src" data-cp-video src="${esc(p.videoUrl)}" poster="${esc(p.campaignPhoto)}" autoplay loop muted playsinline preload="auto"></video><canvas class="cp-video-gl" aria-hidden="true"></canvas>` : ''
  return `<section class="cp-track" id="ch-hero" data-art="${a.style}" data-shader-mode="${esc(p.shaderMode || 'lando')}" style="--stock:${swatches[0]};--type:${swatches[1]};--spot:${p.personalAccent || swatches[2]}"><div class="cp-screen">
    <div class="cp-material" aria-hidden="true"><img class="cp-mat-bg" src="${esc(p.material)}" alt=""><img class="cp-primary" src="${esc(p.campaignPhoto)}" alt="" fetchpriority="high">${videoTag}</div><div class="cp-print" aria-hidden="true"></div>
    ${nav}
    <div class="cp-body"><div class="cp-caption"><p class="cp-kicker">${esc(p.meta.segment)} <span aria-hidden="true">/</span> ${esc(p.city.split(',')[0])}</p>
      <div class="cp-titles"><h1 class="cp-title${p.customTitle?' cp-custom':''}">${headline}</h1><p aria-hidden="true" class="cp-title cp-detail-title">${detail}</p></div>
      <div class="cp-intros"><p>${esc(p.customIntro ? p.intro : a.intro)}</p><p aria-hidden="true">${esc(a.detail)}</p></div>
      <a class="cp-buy" href="#selecao">${esc(p.experience.action)} <span aria-hidden="true">↗</span></a></div>
      <figure class="pk-object cp-model" data-3d-anchor="hero" data-3d-drag aria-label="${esc(p.meta.modelLabel)}"><img class="pk-poster" src="${esc(p.poster)}" alt="${esc(p.meta.modelLabel)}"></figure></div>
    <div class="cp-foot"><a href="#colecao">Galeria <span aria-hidden="true">↓</span></a><div class="cp-controls" role="group" aria-label="Enquadramento do produto"><button type="button" data-shot="0" aria-pressed="true">Visão geral</button><i aria-hidden="true"></i><button type="button" data-shot="1" aria-pressed="false">Detalhe</button></div><button type="button" class="cp-drag" data-inspect>Explorar em 3D ↗</button></div>
    </div></section>`
}
