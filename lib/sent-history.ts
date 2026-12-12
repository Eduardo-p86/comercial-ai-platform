import crypto from 'crypto'
import fs from 'fs'
import path from 'path'
import type { SentRecord } from './types'
import { getAllLeads } from './db'
import { stripBusinessSuffix } from './website-verify'

const DATA_DIR = path.join(process.cwd(), 'data')
const SENT_FILE = path.join(DATA_DIR, 'sent-messages.json')

function ensureDir() {
  if (!fs.existsSync(DATA_DIR)) fs.mkdirSync(DATA_DIR, { recursive: true })
}

export function normalizePhoneMatchKey(phone?: string): string {
  if (!phone) return ''
  let d = phone.replace(/\D/g, '')
  if (!d) return ''
  if (d.startsWith('0') && d.length >= 11) d = d.slice(1)
  if (d.startsWith('55') && d.length >= 12) d = d.slice(2)
  if (d.length < 10) return ''
  // Unifies 8-digit and 9-digit Brazilian mobile numbers under DDD + last 8 digits
  return `${d.slice(0, 2)}-${d.slice(-8)}`
}

function extractPhoneKeyFromJid(jid?: string): string {
  if (!jid || jid.endsWith('@lid')) return ''
  const userPart = jid.split('@')[0]?.split(':')[0] || ''
  return normalizePhoneMatchKey(userPart)
}

export function normalizeNameCityKey(name?: string, city?: string): string {
  if (!name) return ''
  const core = stripBusinessSuffix(name)
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '')
  if (core.length < 4) return ''
  const c = (city || '')
    .split(',')[0]
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '')
  return `${core}|${c}`
}

function readSentRaw(): SentRecord[] {
  ensureDir()
  if (!fs.existsSync(SENT_FILE)) return []
  try {
    const data = JSON.parse(fs.readFileSync(SENT_FILE, 'utf-8'))
    return Array.isArray(data) ? (data as SentRecord[]) : []
  } catch {
    return []
  }
}

function writeSentRaw(records: SentRecord[]) {
  ensureDir()
  fs.writeFileSync(SENT_FILE, JSON.stringify(records, null, 2))
}

let seededOnce = false

function syncMissingFromLeads(existing: SentRecord[]): SentRecord[] {
  const leads = getAllLeads()
  const knownIds = new Set(existing.map(r => r.leadId).filter(Boolean))
  const knownPlaces = new Set(existing.map(r => r.placeId).filter(Boolean))
  const knownPhones = new Set(
    existing.flatMap(r => [normalizePhoneMatchKey(r.phone), normalizePhoneMatchKey(r.whatsapp)]).filter(Boolean)
  )

  let added = false
  const out = [...existing]
  for (const lead of leads) {
    const isContacted = Boolean(lead.outputs?.whatsappSentAt) || lead.outputs?.whatsappStatus === 'sent' || lead.stage !== 'novo'
    if (!isContacted) continue

    const pKey1 = normalizePhoneMatchKey(lead.phone)
    const pKey2 = normalizePhoneMatchKey(lead.whatsapp)
    if (
      (lead.id && knownIds.has(lead.id))
      || (lead.placeId && knownPlaces.has(lead.placeId))
      || (pKey1 && knownPhones.has(pKey1))
      || (pKey2 && knownPhones.has(pKey2))
    ) {
      continue
    }

    out.push({
      id: crypto.randomUUID(),
      placeId: lead.placeId || undefined,
      cid: lead.cid || undefined,
      leadId: lead.id,
      leadName: lead.name,
      city: lead.city,
      phone: lead.phone || undefined,
      whatsapp: lead.whatsapp || undefined,
      provider: lead.outputs?.whatsappSentAt ? 'baileys' : 'crm',
      publishedUrl: lead.outputs?.publishedUrl,
      messagePreview: lead.outputs?.message?.slice(0, 140),
      sentAt: lead.outputs?.whatsappSentAt || lead.createdAt,
    })
    if (lead.id) knownIds.add(lead.id)
    if (lead.placeId) knownPlaces.add(lead.placeId)
    if (pKey1) knownPhones.add(pKey1)
    if (pKey2) knownPhones.add(pKey2)
    added = true
  }

  if (added || !fs.existsSync(SENT_FILE)) {
    out.sort((a, b) => Date.parse(b.sentAt) - Date.parse(a.sentAt))
    writeSentRaw(out)
  }
  return out
}

export function getAllSentMessages(): SentRecord[] {
  const current = readSentRaw()
  if (!seededOnce || !fs.existsSync(SENT_FILE)) {
    seededOnce = true
    return syncMissingFromLeads(current)
  }
  return current
}

export interface SentMatchResult {
  alreadySent: boolean
  reason?: string
  record?: SentRecord
}

export function findSentMessage(query: {
  placeId?: string
  cid?: string
  leadId?: string
  phone?: string
  whatsapp?: string
  jid?: string
  name?: string
  city?: string
}): SentMatchResult {
  const records = getAllSentMessages()

  const qPhone1 = normalizePhoneMatchKey(query.phone)
  const qPhone2 = normalizePhoneMatchKey(query.whatsapp)
  const qJidPhone = extractPhoneKeyFromJid(query.jid)
  const phoneKeys = new Set([qPhone1, qPhone2, qJidPhone].filter(Boolean))
  const nameCityKey = normalizeNameCityKey(query.name, query.city)

  for (const r of records) {
    if (query.placeId && r.placeId && query.placeId === r.placeId) {
      return { alreadySent: true, reason: 'mesmo Google Place ID', record: r }
    }
    if (query.cid && r.cid && query.cid === r.cid) {
      return { alreadySent: true, reason: 'mesmo CID do Maps', record: r }
    }
    if (query.leadId && r.leadId && query.leadId === r.leadId) {
      return { alreadySent: true, reason: 'mesmo lead no CRM', record: r }
    }
    if (query.jid && r.jid && query.jid === r.jid) {
      return { alreadySent: true, reason: 'mesmo JID do WhatsApp', record: r }
    }
    if (phoneKeys.size > 0) {
      const rKeys = [
        normalizePhoneMatchKey(r.phone),
        normalizePhoneMatchKey(r.whatsapp),
        extractPhoneKeyFromJid(r.jid),
      ].filter(Boolean)
      if (rKeys.some(k => phoneKeys.has(k))) {
        return { alreadySent: true, reason: 'mesmo número de telefone/WhatsApp', record: r }
      }
    }
    if (nameCityKey && r.leadName) {
      const rNameKey = normalizeNameCityKey(r.leadName, r.city)
      if (rNameKey && rNameKey === nameCityKey) {
        return { alreadySent: true, reason: 'mesmo nome e cidade', record: r }
      }
    }
  }

  return { alreadySent: false }
}

export function recordSentMessage(entry: Omit<SentRecord, 'id' | 'sentAt'> & { sentAt?: string }): SentRecord {
  const records = getAllSentMessages()
  const existing = findSentMessage({
    placeId: entry.placeId,
    cid: entry.cid,
    leadId: entry.leadId,
    phone: entry.phone,
    whatsapp: entry.whatsapp,
    jid: entry.jid,
    name: entry.leadName,
    city: entry.city,
  })

  const record: SentRecord = {
    ...entry,
    id: existing.record?.id || crypto.randomUUID(),
    sentAt: entry.sentAt || new Date().toISOString(),
    messagePreview: entry.messagePreview ? entry.messagePreview.slice(0, 180) : existing.record?.messagePreview,
  }

  const next = [record, ...records.filter(r => r.id !== record.id)]
  if (next.length > 2000) next.length = 2000
  writeSentRaw(next)
  return record
}

export function searchSentMessages(q: string): SentRecord[] {
  const records = getAllSentMessages()
  const norm = q.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().trim()
  const qPhone = normalizePhoneMatchKey(q)
  const qDigits = q.replace(/\D/g, '')

  if (!norm && !qDigits) return records.slice(0, 40)

  return records.filter(r => {
    const nameMatch = r.leadName.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().includes(norm)
    const cityMatch = r.city.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().includes(norm)
    const p1 = normalizePhoneMatchKey(r.phone)
    const p2 = normalizePhoneMatchKey(r.whatsapp)
    const digitsAll = `${r.phone || ''} ${r.whatsapp || ''}`.replace(/\D/g, '')
    const phoneMatch = (qPhone && (p1 === qPhone || p2 === qPhone)) || (qDigits.length >= 4 && digitsAll.includes(qDigits))
    return nameMatch || cityMatch || Boolean(phoneMatch)
  })
}
