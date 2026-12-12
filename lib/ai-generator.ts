import { generateText } from 'ai'
import { createOpenAICompatible } from '@ai-sdk/openai-compatible'
import { createGoogleGenerativeAI } from '@ai-sdk/google'
import { saveSite, slugifySite } from '@/lib/db'
import { fetchMapsReviewsAndPhotos } from '@/lib/site-enrichment'
import {
  cleanBusinessName,
  buildFallbackSiteCopy,
  buildSiteHtml,
  inferPalette,
  SiteBuildInput,
  SiteCopy,
  VALID_PALETTES,
} from '@/lib/site-builder'
import { cleanDesign, type SiteDesign } from './site-commerce'
import { resolveSiteTemplate, SITE_TEMPLATES } from '@/lib/site-templates'

function getModels() {
  const models = []
  const googleKey = process.env.GOOGLE_AI_KEY
  if (googleKey) {
    const google = createGoogleGenerativeAI({ apiKey: googleKey })
    models.push(google('gemini-3.5-flash-lite'))
    models.push(google('gemini-flash-latest'))
  }

  const gatewayKey = process.env.AI_GATEWAY_API_KEY
  if (gatewayKey) {
    const gateway = createOpenAICompatible({
      name: 'ai-gateway',
      baseURL: 'https://ai-gateway.vercel.sh/v1',
      apiKey: gatewayKey,
    })
    models.push(gateway('google/gemini-3.5-flash-lite'))
  }

  return models
}

export async function generateWithFallback(prompt: string): Promise<string | null> {
  const models = getModels()
  for (const model of models) {
    try {
      const { text } = await generateText({ model, prompt })
      if (text?.trim()) return text.trim()
    } catch (err) {
      console.error('AI model attempt failed:', err instanceof Error ? err.message : err)
    }
  }
  return null
}

export const generateAiText = generateWithFallback

function parseSiteJson(raw: string): Partial<SiteCopy> | null {
  try {
    const cleaned = raw
      .replace(/^```json\s*/i, '')
      .replace(/^```\s*/i, '')
      .replace(/\s*```$/i, '')
      .trim()
    const start = cleaned.indexOf('{')
    const end = cleaned.lastIndexOf('}')
    if (start === -1 || end <= start) return null
    const parsed = JSON.parse(cleaned.slice(start, end + 1))
    if (!parsed || typeof parsed !== 'object') return null
    return parsed as Partial<SiteCopy>
  } catch {
    return null
  }
}

export interface AiGenerateParams {
  type?: 'site' | 'message' | 'strategy' | 'support_image' | 'post' | string
  leadId?: string
  leadCid?: string
  siteTemplate?: string
  design?: SiteDesign
  templateVariantIndex?: number
  skipSaveUrl?: boolean
  leadReferenceImages?: string[]
  postFormat?: string
  postTheme?: string
  postDetails?: string
  leadSiteUrl?: string
  leadName?: string
  leadCity?: string
  leadCategory?: string
  leadSignals?: string[]
  leadPhone?: string
  leadAddress?: string
  leadWebsite?: string
  leadPhotoUrl?: string
  leadRating?: number
  leadReviewCount?: number
  leadInstagramUrl?: string
  leadMapsUrl?: string
  leadOpeningHours?: Record<string, string>
}

export async function generateAiSite(params: AiGenerateParams) {
  const leadName = params.leadName || 'Negócio Local'
  const leadCity = params.leadCity || 'São Paulo, SP'
  const leadCategory = params.leadCategory || 'Serviços locais'
  const leadSignals = Array.isArray(params.leadSignals) ? params.leadSignals : []
  const skipSaveUrl = Boolean(params.skipSaveUrl)
  const serperKey = process.env.SERPER_API_KEY
  const templateId = resolveSiteTemplate(leadCategory, leadName, params.siteTemplate, params.templateVariantIndex || 0)
  const templateMeta = SITE_TEMPLATES[templateId]
  const suggestedPalette = templateMeta.compatiblePalettes[0] || inferPalette(leadCategory, leadName)

  const prompt = `Você é diretor criativo digital de experiências 3D cinematográficas inspiradas em marcas internacionais e no design editorial de https://landonorris.com/. Gere APENAS um JSON válido (sem markdown, sem explicações) para o template "${templateMeta.label}" (arquitetura: ${templateMeta.architectureSummary}) do estabelecimento "${cleanBusinessName(leadName)}" (${leadCategory} em ${leadCity}).

Dados confirmados (NUNCA invente telefone, endereço, nota, avaliações ou horários específicos):
- Endereço: ${params.leadAddress || leadCity}
- WhatsApp/Contato: ${params.leadPhone || 'não informado'}
- Avaliação: ${params.leadRating ? `${params.leadRating} (${params.leadReviewCount || 0} avaliações)` : 'não informada'}
- Sinais: ${leadSignals.join(', ') || 'nenhum'}

REGRAS OBRIGATÓRIAS:
- Linguagem impactante, minimalista e editorial (headlines monumentais curtas e sofisticadas, nada de texto comercial clichê).
- Todo agendamento acontece 100% POR CONVERSA (concierge interativo no chat e WhatsApp). NUNCA diga "ligue agora", "marque por ligação" nem sugira telefone.
- Escolha uma paleta de "${VALID_PALETTES.join('", "')}" (recomendado: "${suggestedPalette}").

Formato exato do JSON:
{
  "palette": "${suggestedPalette}",
  "tagline": "assinatura editorial curta (4 a 7 palavras)",
  "navAboutLabel": "Manifesto / Essência (1 palavra)",
  "navServicesLabel": "Menu / Lookbook (1 palavra)",
  "heroEyebrow": "${leadCategory.toUpperCase()} · ${leadCity.split(',')[0].trim().toUpperCase()}",
  "heroTitlePrefix": "2 a 3 palavras impactantes (ex: Precisão, estilo e)",
  "heroTitleEm": "1 a 2 palavras finais de impacto",
  "heroDesc": "1 frase cinematográfica mencionando ${leadCity.split(',')[0].trim()}, especialidade e agendamento pelo concierge sem ligação",
  "scrollHint": "Role para explorar em 3D",
  "aboutTitle": "Título editorial de 2-3 palavras",
  "aboutP1": "Parágrafo editorial 1 destacando atmosfera e acabamento do estabelecimento (2 frases)",
  "aboutP2": "Parágrafo editorial 2 explicando escolha de serviço, equipe, horários e confirmação ou remarcação pelo chat sem ligar (2 frases)",
  "servicesEyebrow": "Curadoria",
  "servicesTitlePrefix": "Título 2 palavras",
  "servicesTitleEm": "ênfase",
  "services": [
    { "category": "Categoria curta", "name": "Nome do serviço/prato/peça/protocolo", "desc": "Descrição sensorial e objetiva em 1 frase", "duration": "" }
  ],
  "perksEyebrow": "Padrão",
  "perksTitlePrefix": "Pensado nos",
  "perksTitleEm": "detalhes",
  "perks": ["6 diferenciais curtos plausíveis incluindo agendamento por conversa com escolha de profissional e remarcação no chat"],
  "faq": [
    { "q": "Pergunta frequente realista do nicho?", "a": "Resposta clara incentivando o concierge no chat/WhatsApp (nunca telefone)." }
  ],
  "bannerTitle": "Chamada editorial convidando para viver a experiência?",
  "footerTitlePrefix": "Reserve sem ligar,",
  "footerTitleEm": "tudo na conversa",
  "giantWord": "PALAVRA_EM_MAIUSCULO_DO_NICHO"
}
Nunca invente horários disponíveis, reservas confirmadas, avaliações, credenciais ou preços. Descreva pedidos de agendamento como solicitações à equipe pelo WhatsApp. Gere 5 itens em "services" e 4 itens em "faq".`

  const userRefs = Array.isArray(params.leadReferenceImages)
    ? params.leadReferenceImages.filter((x): x is string => typeof x === 'string' && x.length > 0).slice(0, 5)
    : []

  const [aiText, mapsData] = await Promise.all([
    generateWithFallback(prompt),
    fetchMapsReviewsAndPhotos({ cid: params.leadCid, mapsUrl: params.leadMapsUrl }, params.leadPhotoUrl, serperKey),
  ])

  const mergedGallery = [...userRefs, ...mapsData.mapsPhotos].slice(0, 8)
  const effectiveHeroPhoto = userRefs[0] || params.leadPhotoUrl || mapsData.mapsPhotos[0]
  const leadReviews = mapsData.reviews
  const slug = slugifySite(leadName, leadCity)

  const siteInput: SiteBuildInput = {
    slug,
    leadName,
    leadCity,
    leadCategory,
    design: cleanDesign(params.design),
    leadPhone: params.leadPhone,
    leadAddress: params.leadAddress,
    leadWebsite: params.leadWebsite,
    leadPhotoUrl: effectiveHeroPhoto,
    leadRating: params.leadRating,
    leadReviewCount: params.leadReviewCount,
    leadInstagramUrl: params.leadInstagramUrl,
    leadMapsUrl: params.leadMapsUrl,
    leadOpeningHours: params.leadOpeningHours,
    leadReviews,
    leadGalleryUrls: mergedGallery,
    template: templateId,
    templateVariantIndex: params.templateVariantIndex,
  }

  const parsedCopy = aiText ? parseSiteJson(aiText) : null
  const finalCopy = parsedCopy || buildFallbackSiteCopy(siteInput)
  const html = buildSiteHtml(siteInput, { ...finalCopy, template: templateId })
  const palette = VALID_PALETTES.includes((finalCopy.palette || '') as (typeof VALID_PALETTES)[number])
    ? (finalCopy.palette as string)
    : suggestedPalette

  const revision = crypto.randomUUID()
  if (!skipSaveUrl) {
    saveSite({
      revision,
      slug,
      leadId: typeof params.leadId === 'string' ? params.leadId : undefined,
      name: siteInput.design?.name || leadName,
      category: leadCategory,
      city: leadCity,
      palette,
      template: templateId,
      html,
      draft: { input:siteInput, copy:{ ...finalCopy, template:templateId } },
      createdAt: new Date().toISOString(),
    })
  }

  return {
    content: html,
    revision,
    slug: skipSaveUrl ? null : slug,
    siteUrl: skipSaveUrl ? null : `/site/${slug}`,
    palette,
    template: templateId,
    templateLabel: templateMeta.label,
    draft:{ input:siteInput, copy:{...finalCopy, template:templateId} },
    reviewsCount: leadReviews.length,
    galleryCount: mergedGallery.length,
    source: parsedCopy ? 'ai' : 'template',
  }
}

export async function generateAiMessageOrStrategy(params: AiGenerateParams): Promise<{ content: string; source: 'ai' | 'template' }> {
  const type = params.type === 'strategy' ? 'strategy' : 'message'
  const leadName = params.leadName || 'Negócio Local'
  const leadCity = params.leadCity || 'São Paulo, SP'
  const leadCategory = params.leadCategory || 'Serviços locais'
  const leadSignals = Array.isArray(params.leadSignals) ? params.leadSignals : []

  const publicSiteUrl = typeof params.leadSiteUrl === 'string'
    && /^https?:\/\//i.test(params.leadSiteUrl)
    && !/localhost|127\.0\.0\.1/i.test(params.leadSiteUrl)
    ? params.leadSiteUrl.trim()
    : ''

  const prompts: Record<'strategy' | 'message', string> = {
    strategy: `Você é um consultor de prospecção B2B experiente. Crie uma estratégia completa de abordagem para "${leadName}", um estabelecimento de ${leadCategory} em ${leadCity}.

Sinais de oportunidade identificados: ${leadSignals.join(', ') || 'nenhum específico'}.

Estruture assim:
📊 ANÁLISE DO CENÁRIO
- Analise o perfil do negócio
- Identifique as dores baseado nos sinais

📋 3 ABORDAGENS POSSÍVEIS
1. Abordagem direta
2. Abordagem por valor
3. Abordagem social

📅 PLANO DE AÇÃO (cronograma de 10 dias)

💡 DICAS DE PERSONALIZAÇÃO

Responda em português brasileiro, de forma prática e direta.`,

    message: `Escreva uma mensagem de prospecção via WhatsApp para "${leadName}", um estabelecimento de ${leadCategory} em ${leadCity}.

Sinais identificados: ${leadSignals.join(', ') || 'oportunidades de melhoria digital'}.
${publicSiteUrl ? `Link da prévia publicada no ar: ${publicSiteUrl}` : 'Ainda sem link público publicado — mencione que montou uma prévia exclusiva e pode enviar o link ou arquivo aqui mesmo.'}

Regras obrigatórias:
- Curta e natural (máx 4 parágrafos curtos, estilo conversa real de WhatsApp)
- Tom humano, profissional e amigável (sem parecer robô ou spam)
- Mencione algo específico que você notou sobre o negócio (ex: ausência de site, boas avaliações ou perfil em ${leadCity})
- Deixe EXPLICITAMENTE claro que o site montado é **apenas uma prévia/modelo** sem compromisso, e que se eles quiserem seguir, dá para **personalizar categorias, catálogo de serviços/produtos, fotos reais, preços, textos e domínio próprio** do jeito que trabalham
${publicSiteUrl ? `- Inclua exatamente o link público ${publicSiteUrl} na mensagem` : '- NÃO invente URL nem coloque link localhost'}
- Termine com uma pergunta leve e aberta convidando a olhar a prévia

Responda APENAS a mensagem pronta para enviar, sem explicações.`,
  }

  const aiText = await generateWithFallback(prompts[type])
  if (aiText) {
    const cleanText = type === 'message' ? aiText.replace(/\*\*([^*]+)\*\*/g, '*$1*') : aiText
    return { content: cleanText, source: 'ai' }
  }

  if (type === 'strategy') {
    return {
      source: 'template',
      content: `📊 ESTRATÉGIA DE ABORDAGEM — ${leadName}

📍 ${leadCategory} em ${leadCity}

═══ ANÁLISE DO CENÁRIO ═══

Sinais identificados:
${leadSignals.map(s => `  • ${s}`).join('\n')}

═══ ABORDAGENS RECOMENDADAS ═══

1️⃣ Abordagem Direta (WhatsApp)
Envie uma mensagem curta e personalizada mencionando o(s) sinal(is) de oportunidade.

2️⃣ Abordagem por Valor (Amostra grátis)
Envie o link da prévia do site pronto criado sob medida para ${leadName}.

3️⃣ Abordagem Social (Instagram/Google)
Interaja com o perfil e depois faça o contato privado com contexto.

═══ PLANO DE AÇÃO (10 dias) ═══

□ Dia 1 — Primeira mensagem via WhatsApp com prévia
□ Dia 3 — Follow-up se não respondeu
□ Dia 5 — Enviar mini-diagnóstico gratuito
□ Dia 7 — Retomada leve por conversa no WhatsApp
□ Dia 10 — Proposta formal na conversa`,
    }
  }

  return {
    source: 'template',
    content: `Olá! Tudo bem? 👋

Vi o ${leadName} aqui em ${leadCity} e curti muito o trabalho de vocês! Notei que vocês ${leadSignals.includes('Sem site') ? 'ainda não têm um site próprio no Google — hoje muita gente pesquisa antes de ir até o local' : 'têm um ótimo potencial para converter mais clientes pelo Google e WhatsApp'}.

Montei *apenas uma prévia* exclusiva pra vocês verem como a presença digital do ${leadName} ficaria no ar${publicSiteUrl ? `:\n${publicSiteUrl}` : '.'}

Se curtirem a ideia, a gente ajusta tudo do jeito de vocês: categorias, serviços/produtos, fotos reais, valores e domínio próprio. Posso saber o que acharam ou mandar os detalhes sem compromisso?`,
  }
}

export async function generateAiSupportOrPost(params: AiGenerateParams) {
  const leadName = params.leadName || 'Negócio Local'
  const leadCity = params.leadCity || 'São Paulo, SP'
  const leadCategory = params.leadCategory || 'Serviços locais'
  const leadSignals = Array.isArray(params.leadSignals) ? params.leadSignals : []

  if (params.type === 'support_image') {
    const prompt = `Crie um JSON curto para uma arte de WhatsApp de apoio comercial para "${leadName}" (${leadCategory} em ${leadCity}).
Sinais: ${leadSignals.join(', ') || 'sem site'}.
Retorne APENAS JSON:
{
  "headline": "Título curto e forte (máx 7 palavras)",
  "subline": "Subtítulo direto mostrando valor do atendimento/site em ${leadCity} (máx 14 palavras)",
  "cta": "Chamada de botão (máx 4 palavras)"
}`
    const raw = await generateWithFallback(prompt)
    const parsed = raw ? (parseSiteJson(raw) as { headline?: string; subline?: string; cta?: string } | null) : null
    return {
      headline: parsed?.headline || `${leadName}: novo visual digital`,
      subline: parsed?.subline || `Apresentação moderna pronta para atrair clientes em ${leadCity}.`,
      cta: parsed?.cta || 'Ver prévia agora',
      source: parsed ? 'ai' : 'template',
    }
  }

  const postFormat = params.postFormat || 'Feed 1:1'
  const postTheme = params.postTheme || 'Promoção da semana'
  const postDetails = params.postDetails || ''
  const prompt = `Crie um post para Instagram (${postFormat}, tema "${postTheme}") para "${leadName}" (${leadCategory} em ${leadCity}).
Detalhes extras: ${postDetails || 'destacar atendimento e qualidade'}.
Retorne APENAS JSON válido:
{
  "headline": "Título principal curto pra arte (máx 7 palavras)",
  "subline": "Complemento pra arte (máx 14 palavras)",
  "cta": "CTA curto na arte (ex: Agende no WhatsApp)",
  "caption": "Legenda pronta pro Instagram em português brasileiro com quebra de linha, CTA e 4 hashtags do nicho"
}`
  const raw = await generateWithFallback(prompt)
  const parsed = raw ? (parseSiteJson(raw) as { headline?: string; subline?: string; cta?: string; caption?: string } | null) : null
  return {
    format: postFormat,
    theme: postTheme,
    headline: parsed?.headline || `${postTheme} na ${leadName}`,
    subline: parsed?.subline || `Qualidade e atendimento em ${leadCity} esperando por você.`,
    cta: parsed?.cta || 'Fale no WhatsApp',
    caption: parsed?.caption || `${postTheme} especial na ${leadName}!\n\nAtendimento em ${leadCity} com horário marcado.${params.leadPhone ? `\nWhatsApp: ${params.leadPhone}` : ''}\n\n#${leadCategory.replace(/[^A-Za-zÀ-ÿ0-9]/g, '').toLowerCase()} #${leadCity.split(',')[0].replace(/[^A-Za-zÀ-ÿ0-9]/g, '').toLowerCase()}`,
    source: parsed ? 'ai' : 'template',
  }
}
