import type { SiteTemplateId } from './site-templates'

export type Offer = { name: string; description: string; category: string; cents?: number }
export type SiteDesign = { name?:string; gallery?:string[]; selections?:string[]; extras?:string[]; team?:{name:string;role:string}[]; headline?: string; introduction?: string; accent?: string; font?: 'original' | 'serif' | 'sans' | 'mono'; photo?: string; whatsapp?: string; offers?: Offer[] }
export type Experience = {
  mode: 'order' | 'catalog' | 'booking' | 'brief'
  layout: 'counter' | 'poster' | 'journal' | 'gallery' | 'index'
  title: string
  action: string
  menu: string
  selections: string[]
  extras: string[]
  offers: Offer[]
}
type Row = [string, string, string, number?]
function menu(mode: Experience['mode'], layout: Experience['layout'], title: string, action: string, label: string, rows: Row[], selections: string[] = [], extras: string[] = []): Experience {
  return { mode, layout, title, action, menu: label, selections, extras, offers: rows.map(([name, description, category, cents]) => ({ name, description, category, cents })) }
}
export const experiences: Record<SiteTemplateId, Experience> = {
  'sorvete-orbit-3d': menu('order','counter','Uma volta pelo sabor.','Montar meu copo','Sabores',[['Pistache','Gelato de pistache com castanha tostada.','Gelatos',1800],['Morango com nata','Morango batido e creme de nata.','Gelatos',1600],['Açaí da casa','Açaí com banana e guaraná.','Açaí',2000]],['Copo pequeno','Copo grande'],['Granola','Calda de frutas','Leite em pó']),
  'burger-stack-3d': menu('order','poster','Da chapa, camada por camada.','Montar meu combo','Cardápio',[['Smash clássico','Carne na chapa, cheddar e picles no pão tostado.','Burgers',2900],['Duplo da casa','Dois discos de carne, queijo e cebola.','Burgers',3900],['Combo da chapa','Smash, fritas e uma bebida.','Combos',4500]],['Individual','Para compartilhar'],['Bacon','Cheddar extra','Sem cebola']),
  'pizza-forge-3d': menu('order','gallery','Tudo começa no forno.','Escolher minha pizza','Pizzas',[['Margherita','Tomate, mozzarella e manjericão.','Clássicas',4400],['Funghi','Cogumelos salteados e parmesão.','Especiais',5200],['Dupla do forno','Duas pizzas clássicas para dividir.','Combos',8000]],['Individual','Família'],['Borda recheada','Manjericão extra','Sem queijo']),
  'cafe-ritual-3d': menu('order','journal','O tempo de um café.','Escolher no balcão','Carta do café',[['Espresso','Extração curta e corpo intenso.','Cafés',900],['Latte','Espresso com leite vaporizado.','Cafés',1600],['Bolo de laranja','Fatia de bolo com raspas de laranja.','Confeitaria',1400]],['Para viagem','Consumir na casa'],['Leite vegetal','Sem açúcar']),
  'nail-chrome-3d': menu('booking','gallery','Cor na ponta dos dedos.','Solicitar um horário','Rituais',[['Esmaltação em gel','Preparo, escolha do tom e acabamento.','Unhas',7500],['Chrome','Pó cromado sobre a cor de base.','Nail art',9500],['Spa das mãos','Hidratação e cuidado das cutículas.','Spa',6000]]),
  'tattoo-ink-3d': menu('brief','poster','Do papel para a pele.','Enviar minha ideia','Portfólio',[['Flash','Escolha um desenho da seleção do estúdio.','Flash'],['Projeto autoral','Compartilhe tamanho, região e referências.','Custom'],['Sessão de retoque','Descreva a peça e a data da sessão.','Sessões']]),
  'pet-club-3d': menu('booking','counter','Cuidado do focinho à cauda.','Consultar a equipe','Produtos e serviços',[['Banho e tosa','Informe porte, pelagem e cuidados do seu pet.','Serviços'],['Consulta veterinária','Consulte o profissional e a data de preferência.','Veterinária'],['Kit de passeio','Consulte tamanhos de guia e coleira.','Loja']]),
  'gym-pulse-3d': menu('brief','poster','Encontre o seu ritmo.','Marcar aula experimental','Planos e aulas',[['Treino de força','Treino orientado na área de musculação.','Modalidades'],['Aula funcional','Converse sobre turmas e professores.','Modalidades'],['Plano mensal','Consulte valores, estrutura e acesso às aulas.','Planos']]),
  'tech-future-3d': menu('catalog','index','Som em cada detalhe.','Consultar um produto','Equipamentos',[['Headphone Studio','Modelo circumaural com almofadas acolchoadas.','Áudio',49900],['Teclado compacto','Layout compacto para o seu espaço de trabalho.','Periféricos',23900],['Monitor de mesa','Consulte opções de tamanho e conexão.','Displays']]),
  'jewelry-vault-3d': menu('catalog','gallery','Luz lapidada.','Consultar uma peça','Coleções',[['Solitário','Aro dourado com pedra central lapidada.','Anéis'],['Argola fina','Acabamento polido e fecho discreto.','Brincos'],['Corrente elo','Consulte os comprimentos disponíveis.','Colares']]),
  'realty-portal-3d': menu('booking','index','Espaço para uma nova vida.','Solicitar visita','Imóveis',[['Casa com jardim','Área externa e integração entre sala e cozinha.','Casas'],['Apartamento urbano','Planta compacta e varanda.','Apartamentos'],['Sala comercial','Consulte a localização e a metragem.','Comercial']]),
  'photo-frame-3d': menu('brief','gallery','Um instante ganha corpo.','Solicitar proposta','Ensaios',[['Retrato','Ensaio individual no estúdio ou em locação.','Retratos'],['Reportagem de casamento','Conte a data, o local e a duração.','Eventos'],['Editorial','Fotografia de produto e campanha.','Marcas']]),
  'agency-grid-3d': menu('brief','index','Ideias que tomam forma.','Enviar um briefing','Especialidades',[['Identidade visual','Sistema gráfico, tipografia e aplicações.','Design'],['Produto digital','Pesquisa, interface e desenvolvimento.','Produto'],['Campanha','Direção de arte e produção digital.','Comunicação']]),
  'barber-noir-3d': menu('booking','journal','Precisão na lâmina.','Solicitar agendamento','Serviços',[['Corte','Corte e finalização.','Cabelo',6500],['Barboterapia','Toalha quente e contorno.','Barba',5500]]),
  'atelier-glass-3d': menu('booking','journal','Um ritual seu.','Consultar a agenda','Serviços',[['Corte e escova','Diagnóstico e finalização.','Cabelo'],['Coloração','Consulta de tons e orçamento.','Cor']]),
  'bistro-stage-3d': menu('order','journal','Da cozinha à mesa.','Escolher pratos','Cardápio',[['Prato da casa','Seleção do dia.','Cozinha'],['Mesa para o jantar','Informe o número de pessoas.','Reservas']]),
  'loja-vitrine-3d': menu('catalog','gallery','Uma nova silhueta.','Consultar peça','Coleção',[['Camisa de linho','Modelagem reta.','Roupas'],['Calça de alfaiataria','Cintura alta.','Roupas']],['P','M','G']),
  'clinic-precision-3d': menu('booking','index','Cuidado individual.','Solicitar avaliação','Especialidades',[['Avaliação inicial','Converse sobre a especialidade desejada.','Consultas']]),
  'cyber-neon-3d': menu('brief','poster','Ritmo próprio.','Consultar o estúdio','Serviços',[['Sessão de estúdio','Planeje sua sessão com a equipe.','Consultas']]),
  'negocio-local-3d': menu('brief','index','Atendimento de perto.','Pedir orçamento','Serviços',[['Atendimento','Informe o serviço de que precisa.','Atendimento']]),
}

export function cleanDesign(raw: unknown): SiteDesign {
  if (!raw || typeof raw !== 'object') return {}
  const value = raw as Record<string, unknown>
  const result: SiteDesign = {}
  const text = (v: unknown, limit: number) => typeof v === 'string' ? v.trim().slice(0, limit) : ''
  if (value.name) result.name=text(value.name,100)
  const strings=(v:unknown)=>Array.isArray(v)?v.filter((s):s is string=>typeof s==='string').map(s=>s.trim()).filter(Boolean):[]
  if(Array.isArray(value.gallery)) result.gallery=strings(value.gallery).filter(s=>/^https?:\/\//i.test(s)).slice(0,8).map(s=>s.slice(0,2048))
  if(Array.isArray(value.selections)) result.selections=strings(value.selections).slice(0,16).map(s=>s.slice(0,64))
  if(Array.isArray(value.extras)) result.extras=strings(value.extras).slice(0,16).map(s=>s.slice(0,64))
  if(Array.isArray(value.team)) result.team=value.team.filter(m=>m && typeof m.name==='string' && m.name.trim()).slice(0,12).map(m=>({name:text(m.name,90),role:text(m.role,120)}))
  if (typeof value.whatsapp === 'string') result.whatsapp = text(value.whatsapp, 32)
  if (value.headline) result.headline = text(value.headline, 110)
  if (value.introduction) result.introduction = text(value.introduction, 420)
  if (typeof value.accent === 'string' && /^#[a-f0-9]{6}$/i.test(value.accent)) result.accent = value.accent
  if (value.font === 'serif' || value.font === 'sans' || value.font === 'mono') result.font = value.font
  if (typeof value.photo === 'string' && /^https?:\/\//i.test(value.photo)) result.photo = text(value.photo, 2048)
  if (Array.isArray(value.offers)) result.offers = value.offers.slice(0, 40).flatMap(o => {
    if (!o || typeof o !== 'object' || !text(o.name, 90)) return []
    return [{ name: text(o.name, 90), description: text(o.description, 240), category: text(o.category, 48) || 'Seleção', cents: Number.isSafeInteger(o.cents) && o.cents >= 0 && o.cents <= 1000000000 ? o.cents : undefined }]
  })
  return result
}
export function whatsappDigits(raw: string = '') {
  const number = raw.replace(/\D/g, '')
  const candidate = raw.trim().startsWith('+') ? number : number.length === 10 || number.length === 11 ? '55' + number : number
  return /^[1-9]\d{7,14}$/.test(candidate) ? candidate : ''
}
