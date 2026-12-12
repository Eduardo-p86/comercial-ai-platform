export type PipelineStage = 'novo' | 'contatado' | 'respondeu' | 'proposta' | 'ganho' | 'perdido'

export interface Service {
  slug: string
  nome: string
  categoria: string
}

export interface Signal {
  type: string
  label: string
  positive: boolean
}

export interface WebsiteAudit {
  httpsOk: boolean
  hasViewport: boolean
  hasPixel: boolean
  hasAnalytics: boolean
  hasChatWidget: boolean
  hasSeoTags: boolean
  cms?: string
  qualityScore: number
  gaps: string[]
}

export interface SentRecord {
  id: string
  placeId?: string
  cid?: string
  leadId?: string
  leadName: string
  city: string
  phone?: string
  whatsapp?: string
  jid?: string
  provider: string
  publishedUrl?: string
  messagePreview?: string
  sentAt: string
}

export interface SearchResult {
  placeId: string
  cid?: string
  service?: string
  name: string
  address: string
  city: string
  state: string
  phone: string
  phones?: string[]
  whatsapp?: string
  email?: string
  emails?: string[]
  website: string
  websiteStatus?: 'online' | 'offline' | 'directory' | 'not_found'
  websiteChecked?: boolean
  websiteAudit?: WebsiteAudit
  rating: number
  reviewCount: number
  category: string
  photoUrl: string
  photoAttributions?: { displayName: string; uri: string }[]
  mapsUrl?: string
  openingHours?: Record<string, string>
  signals: Signal[]
  opportunityScore?: number
  alreadyContacted?: {
    sentAt: string
    leadId?: string
    leadName: string
    reason: string
  }
  instagramUrl?: string
  instagramFollowers?: number
  instagramChecked?: boolean
  facebookUrl?: string
  tiktokUrl?: string
  youtubeUrl?: string
  linkedinUrl?: string
  sources?: string[]
}

export interface Lead {
  id: string
  placeId?: string
  cid?: string
  service?: string
  name: string
  address: string
  city: string
  state: string
  phone: string
  phones?: string[]
  whatsapp: string
  email?: string
  emails?: string[]
  website: string
  websiteStatus?: 'online' | 'offline' | 'directory' | 'not_found'
  websiteChecked?: boolean
  websiteAudit?: WebsiteAudit
  rating: number
  reviewCount: number
  category: string
  photoUrl: string
  photoAttributions?: { displayName: string; uri: string }[]
  mapsUrl?: string
  openingHours?: Record<string, string>
  signals: Signal[]
  opportunityScore?: number
  stage: PipelineStage
  notes: string
  createdAt: string
  instagramUrl?: string
  instagramFollowers?: number
  instagramChecked?: boolean
  facebookUrl?: string
  tiktokUrl?: string
  youtubeUrl?: string
  linkedinUrl?: string
  outputs: LeadOutputs
  wonValue?: number
}

export interface GeneratedPostOutput {
  id: string
  format: string
  theme: string
  headline: string
  subline: string
  cta: string
  caption: string
  imageDataUrl?: string
  createdAt: string
}

export interface SupportImageOutput {
  headline: string
  subline: string
  cta: string
  imageDataUrl?: string
}

export interface LeadOutputs {
  strategy?: string
  message?: string
  siteHtml?: string
  siteSlug?: string
  siteTemplate?: string
  publishedUrl?: string
  deployPath?: string
  deployProjectId?: string
  deployProvider?: string
  expiresAt?: string
  whatsappSentAt?: string
  whatsappStatus?: 'sent' | 'failed' | 'no_whatsapp'
  whatsappError?: string
  referenceImages?: string[]
  supportImage?: SupportImageOutput
  posts?: GeneratedPostOutput[]
}

export interface GeneratedSite {
  revision?: string
  draft?: { input: import('./site-builder').SiteBuildInput; copy: Partial<import('./site-builder').SiteCopy> }
  slug: string
  leadId?: string
  name: string
  category: string
  city: string
  palette: string
  template?: string
  html: string
  publishedUrl?: string
  deployPath?: string
  deployProjectId?: string
  deployProvider?: string
  expiresAt?: string
  createdAt: string
}

export interface SearchJob {
  id: string
  service: string
  niche: string
  city: string
  refine?: string
  results: SearchResult[]
  createdAt: string
}

export const STAGES: { value: PipelineStage; label: string; color: string }[] = [
  { value: 'novo', label: 'Novo', color: 'var(--info)' },
  { value: 'contatado', label: 'Contatado', color: 'var(--warn)' },
  { value: 'respondeu', label: 'Respondeu', color: 'var(--violet-light)' },
  { value: 'proposta', label: 'Proposta', color: 'var(--warn2)' },
  { value: 'ganho', label: 'Ganho', color: 'var(--ok)' },
  { value: 'perdido', label: 'Perdido', color: 'var(--muted)' },
]
