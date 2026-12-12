import fs from 'fs'
import path from 'path'
import { Lead, SearchJob, PipelineStage, GeneratedSite } from './types'

const DATA_DIR = path.join(process.cwd(), 'data')
const LEADS_FILE = path.join(DATA_DIR, 'leads.json')
const SEARCHES_FILE = path.join(DATA_DIR, 'searches.json')
const SITES_FILE = path.join(DATA_DIR, 'sites.json')

function ensureDir() {
  if (!fs.existsSync(DATA_DIR)) fs.mkdirSync(DATA_DIR, { recursive: true })
}

function readLeads(): Lead[] {
  ensureDir()
  if (!fs.existsSync(LEADS_FILE)) return []
  return JSON.parse(fs.readFileSync(LEADS_FILE, 'utf-8'))
}

function writeLeads(leads: Lead[]) {
  ensureDir()
  fs.writeFileSync(LEADS_FILE, JSON.stringify(leads, null, 2))
}

function readSearches(): SearchJob[] {
  ensureDir()
  if (!fs.existsSync(SEARCHES_FILE)) return []
  return JSON.parse(fs.readFileSync(SEARCHES_FILE, 'utf-8'))
}

function writeSearches(searches: SearchJob[]) {
  ensureDir()
  fs.writeFileSync(SEARCHES_FILE, JSON.stringify(searches, null, 2))
}

export function getAllLeads(): Lead[] {
  return readLeads()
}

export function getLeadById(id: string): Lead | undefined {
  return readLeads().find(l => l.id === id)
}

export function createLead(data: Omit<Lead, 'id' | 'createdAt' | 'stage' | 'notes' | 'outputs'>): Lead {
  const leads = readLeads()
  if (data.placeId) {
    const existingIdx = leads.findIndex(l => l.placeId === data.placeId)
    if (existingIdx !== -1) {
      leads[existingIdx] = {
        ...leads[existingIdx],
        ...data,
        id: leads[existingIdx].id,
        stage: leads[existingIdx].stage,
        notes: leads[existingIdx].notes,
        createdAt: leads[existingIdx].createdAt,
        outputs: leads[existingIdx].outputs,
      }
      writeLeads(leads)
      return leads[existingIdx]
    }
  }
  const lead: Lead = {
    ...data,
    id: crypto.randomUUID(),
    stage: 'novo',
    notes: '',
    createdAt: new Date().toISOString(),
    outputs: {},
  }
  leads.push(lead)
  writeLeads(leads)
  return lead
}

export function updateLead(id: string, updates: Partial<Lead>): Lead | null {
  const leads = readLeads()
  const idx = leads.findIndex(l => l.id === id)
  if (idx === -1) return null
  leads[idx] = { ...leads[idx], ...updates, id }
  writeLeads(leads)
  return leads[idx]
}

export function deleteLead(id: string): boolean {
  const leads = readLeads()
  const filtered = leads.filter(l => l.id !== id)
  if (filtered.length === leads.length) return false
  writeLeads(filtered)
  return true
}

export function getLeadsByStage(stage: PipelineStage): Lead[] {
  return readLeads().filter(l => l.stage === stage)
}

export function saveSearch(job: SearchJob) {
  const searches = readSearches()
  searches.unshift(job)
  if (searches.length > 10) searches.length = 10
  writeSearches(searches)
}

export function getSearches(): SearchJob[] {
  return readSearches()
}

export function getStats() {
  const leads = readLeads()
  const searches = readSearches()
  return {
    totalLeads: leads.length,
    totalSearches: searches.length,
    byStage: {
      novo: leads.filter(l => l.stage === 'novo').length,
      contatado: leads.filter(l => l.stage === 'contatado').length,
      respondeu: leads.filter(l => l.stage === 'respondeu').length,
      proposta: leads.filter(l => l.stage === 'proposta').length,
      ganho: leads.filter(l => l.stage === 'ganho').length,
      perdido: leads.filter(l => l.stage === 'perdido').length,
    },
    revenue: leads
      .filter(l => l.stage === 'ganho' && l.wonValue)
      .reduce((sum, l) => sum + (l.wonValue || 0), 0),
  }
}

function readSites(): GeneratedSite[] {
  ensureDir()
  if (!fs.existsSync(SITES_FILE)) return []
  return JSON.parse(fs.readFileSync(SITES_FILE, 'utf-8'))
}

function writeSites(sites: GeneratedSite[]) {
  ensureDir()
  fs.writeFileSync(SITES_FILE, JSON.stringify(sites, null, 2))
}

export function slugifySite(name: string, city?: string): string {
  const base = [name, city?.split(',')[0]].filter(Boolean).join('-')
  const clean = base
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 72)
  return clean || `site-${Date.now()}`
}

export function saveSite(site: GeneratedSite): GeneratedSite {
  const sites = readSites().filter(s => s.slug !== site.slug)
  sites.unshift(site)
  if (sites.length > 100) sites.length = 100
  writeSites(sites)
  return site
}

export function getSiteBySlug(slug: string): GeneratedSite | undefined {
  const found = readSites().find(s => s.slug === slug)
  if (found) return found
  const lead = readLeads().find(l => l.outputs?.siteSlug === slug && l.outputs?.siteHtml)
  if (!lead || !lead.outputs.siteHtml) return undefined
  return {
    slug,
    leadId: lead.id,
    name: lead.name,
    category: lead.category,
    city: lead.city,
    palette: 'otica',
    html: lead.outputs.siteHtml,
    createdAt: lead.createdAt,
  }
}

export function getAllSites(): GeneratedSite[] {
  return readSites()
}

export function deleteSiteBySlug(slug: string): boolean {
  const sites = readSites()
  const filtered = sites.filter(s => s.slug !== slug)
  if (filtered.length === sites.length) return false
  writeSites(filtered)
  return true
}
