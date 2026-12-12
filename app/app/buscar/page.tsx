'use client'

import { useEffect, useState } from 'react'
import Link from 'next/link'
import { services, niches, popularCities, refineSuggestions, getServicesByCategory, isAllCities, isAllNiches } from '@/lib/services'
import type { SearchResult } from '@/lib/types'
import SuggestionInput from '@/app/app/_components/suggestion-input'

export default function BuscarPage() {
  const [service, setService] = useState(services[0].slug)
  const [onlyWithoutSite, setOnlyWithoutSite] = useState(services[0].slug === 'sites')
  const [niche, setNiche] = useState('Barbearias')
  const [city, setCity] = useState('São Paulo, SP')
  const [refine, setRefine] = useState('')
  const [results, setResults] = useState<SearchResult[]>([])
  const [loading, setLoading] = useState(false)
  const [isPartial, setIsPartial] = useState(false)
  const [searched, setSearched] = useState(false)
  const [saving, setSaving] = useState<Record<string, boolean>>({})
  const [savedIds, setSavedIds] = useState<Record<string, string>>({})
  const [checkingIg, setCheckingIg] = useState<Record<string, boolean>>({})
  const [filters, setFilters] = useState<string[]>([])
  const [estimatedCount, setEstimatedCount] = useState<string | null>(null)
  const [searchError, setSearchError] = useState('')
  const [photosMissing, setPhotosMissing] = useState(false)
  const [searchLogs, setSearchLogs] = useState<Array<{ step: string; message: string; progress: number; time: string }>>([])
  const [searchProgress, setSearchProgress] = useState(0)
  const [logExpanded, setLogExpanded] = useState(true)
  const [pagesCount, setPagesCount] = useState(6)
  const [deepVerify, setDeepVerify] = useState(true)
  const [includeOsm, setIncludeOsm] = useState(true)
  const [sortBy, setSortBy] = useState<'score' | 'reviews' | 'rating'>('score')
  const [currentPage, setCurrentPage] = useState(1)
  const [showAllPages, setShowAllPages] = useState(false)
  const [searchStats, setSearchStats] = useState<{ totalAnalyzed: number; filteredOutWithSite: number; closedFiltered?: number; pagesFetched: number; durationMs?: number; sourcesUsed?: string[] } | null>(null)
  const [allCities, setAllCities] = useState<string[]>(popularCities)

  useEffect(() => {
    fetch('/api/cities')
      .then(r => r.ok ? r.json() : [])
      .then((cities: string[]) => {
        if (Array.isArray(cities) && cities.length > 0) setAllCities(cities)
      })
      .catch(() => {})
  }, [])

  const categories = getServicesByCategory()
  const onlyWithoutSiteMode = onlyWithoutSite

  async function handleSearch() {
    setLoading(true)
    setIsPartial(false)
    setSearched(true)
    setSearchError('')
    setPhotosMissing(false)
    setResults([])
    setEstimatedCount(null)
    setSearchProgress(5)
    setLogExpanded(true)
    setCurrentPage(1)
    setShowAllPages(false)
    setSearchStats(null)
    setSearchLogs([
      {
        step: 'init',
        message: 'Iniciando radar e conectando às APIs...',
        progress: 5,
        time: new Date().toLocaleTimeString('pt-BR'),
      },
    ])

    try {
      const res = await fetch('/api/search', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Accept: 'text/event-stream',
        },
        body: JSON.stringify({
          service,
          niche,
          city,
          refine,
          pages: pagesCount,
          onlyWithoutSite: onlyWithoutSiteMode,
          deepVerify,
          includeOsm,
          stream: true,
        }),
      })

      const contentType = res.headers.get('content-type') || ''
      if (!contentType.includes('text/event-stream') || !res.body) {
        const data = await res.json()
        if (!res.ok) throw new Error(data.error || 'A busca não foi concluída.')
        setResults(data.results || [])
        setEstimatedCount(data.estimatedCount || null)
        setPhotosMissing(Boolean(data.photosMissing))
        setSearchStats({
          totalAnalyzed: data.totalAnalyzed || (data.results?.length ?? 0),
          filteredOutWithSite: data.filteredOutWithSite || 0,
          closedFiltered: data.closedFiltered || 0,
          pagesFetched: data.pagesFetched || pagesCount,
          sourcesUsed: Array.isArray(data.sourcesUsed) ? data.sourcesUsed : [],
        })
        setSearchProgress(100)
        return
      }

      const reader = res.body.getReader()
      const decoder = new TextDecoder()
      let buffer = ''

      while (true) {
        const { done, value } = await reader.read()
        if (done) break
        buffer += decoder.decode(value, { stream: true })

        let sepIndex = buffer.indexOf('\n\n')
        while (sepIndex !== -1) {
          const rawEvent = buffer.slice(0, sepIndex)
          buffer = buffer.slice(sepIndex + 2)
          sepIndex = buffer.indexOf('\n\n')

          let eventName = 'message'
          let dataLine = ''
          for (const line of rawEvent.split('\n')) {
            if (line.startsWith('event:')) eventName = line.slice(6).trim()
            else if (line.startsWith('data:')) dataLine += line.slice(5).trim()
          }
          if (!dataLine) continue

          const parsed = JSON.parse(dataLine)
          if (eventName === 'log') {
            setSearchProgress(parsed.progress || 0)
            setSearchLogs(prev => {
              const time = new Date().toLocaleTimeString('pt-BR')
              const last = prev[prev.length - 1]
              if (last && last.step === parsed.step && parsed.step !== 'done') {
                return [...prev.slice(0, -1), { step: parsed.step, message: parsed.message, progress: parsed.progress, time }]
              }
              return [...prev, { step: parsed.step, message: parsed.message, progress: parsed.progress, time }]
            })
          } else if (eventName === 'partial') {
            if (Array.isArray(parsed.results) && parsed.results.length > 0) {
              setResults(parsed.results)
              setIsPartial(true)
            }
          } else if (eventName === 'error') {
            throw new Error(parsed.error || 'Erro durante a busca.')
          } else if (eventName === 'done') {
            setResults(parsed.results || [])
            setIsPartial(false)
            setEstimatedCount(parsed.estimatedCount || null)
            setPhotosMissing(Boolean(parsed.photosMissing))
            setSearchStats({
              totalAnalyzed: parsed.totalAnalyzed || (parsed.results?.length ?? 0),
              filteredOutWithSite: parsed.filteredOutWithSite || 0,
              closedFiltered: parsed.closedFiltered || 0,
              pagesFetched: parsed.pagesFetched || pagesCount,
              durationMs: typeof parsed.durationMs === 'number' ? parsed.durationMs : undefined,
              sourcesUsed: Array.isArray(parsed.sourcesUsed) ? parsed.sourcesUsed : [],
            })
            setSearchProgress(100)
          }
        }
      }
    } catch (error) {
      setResults([])
      setIsPartial(false)
      setSearchError(error instanceof Error ? error.message : 'Erro inesperado durante a busca.')
    } finally {
      setLoading(false)
      setIsPartial(false)
    }
  }

  async function handleSaveLead(result: SearchResult) {
    setSaving(s => ({ ...s, [result.placeId]: true }))
    try {
      const res = await fetch('/api/leads', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ ...result, service }),
      })
      if (!res.ok) throw new Error('Não foi possível salvar este lead.')
      const lead = await res.json()
      if (lead?.id) {
        setSavedIds(s => ({ ...s, [result.placeId]: lead.id }))
      }
    } catch (error) {
      setSearchError(error instanceof Error ? error.message : 'Erro ao salvar o lead.')
    }
    setSaving(s => ({ ...s, [result.placeId]: false }))
  }

  async function handleCheckInstagram(result: SearchResult) {
    setCheckingIg(c => ({ ...c, [result.placeId]: true }))
    try {
      const res = await fetch('/api/instagram', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          name: result.name,
          city: result.city || city,
          website: result.website,
        }),
      })
      if (res.ok) {
        const data = await res.json()
        setResults(prev => prev.map(item => {
          if (item.placeId !== result.placeId) return item
          const nextSignals = item.signals.filter(s => s.type !== 'sem_instagram')
          if (!data.instagramUrl) {
            nextSignals.push({ type: 'sem_instagram', label: 'Sem Instagram encontrado', positive: false })
          }
          return {
            ...item,
            instagramUrl: data.instagramUrl || undefined,
            instagramFollowers: data.instagramFollowers || undefined,
            instagramChecked: true,
            signals: nextSignals,
          }
        }))
      }
    } catch { /* ignore */ }
    setCheckingIg(c => ({ ...c, [result.placeId]: false }))
  }

  const toggleFilter = (f: string) => {
    setCurrentPage(1)
    setFilters(prev => prev.includes(f) ? prev.filter(x => x !== f) : [...prev, f])
  }

  const baseResults = onlyWithoutSiteMode
    ? results.filter(r => r.websiteStatus ? (r.websiteStatus === 'not_found' || r.websiteStatus === 'directory') : !r.website)
    : results

  const filtered = baseResults
    .filter(r => {
      if (filters.length === 0) return true
      return filters.every(f => {
        if (f === 'sem_site') return r.websiteStatus ? (r.websiteStatus === 'not_found' || r.websiteStatus === 'directory') : !r.website
        if (f === 'site_offline') return r.websiteStatus === 'offline'
        if (f === 'site_fraco') return Boolean(r.websiteAudit && (r.websiteAudit.qualityScore < 75 || !r.websiteAudit.httpsOk || !r.websiteAudit.hasViewport))
        if (f === 'sem_pixel') return Boolean(r.websiteAudit && !r.websiteAudit.hasPixel && !r.websiteAudit.hasAnalytics)
        if (f === 'com_whatsapp') return Boolean(r.whatsapp)
        if (f === 'com_email') return Boolean(r.email)
        if (f === 'nota_alta') return r.rating >= 4
        if (f === 'com_instagram') return Boolean(r.instagramUrl)
        if (f === 'sem_instagram') return !r.instagramUrl
        if (f === 'alta_oportunidade') return (r.opportunityScore || 0) >= 70 || r.signals.filter(s => !s.positive).length >= 3
        if (f === 'nao_contatados') return !r.alreadyContacted
        if (f === 'ja_contatados') return Boolean(r.alreadyContacted)
        return true
      })
    })
    .sort((a, b) => {
      if (sortBy === 'reviews') return (b.reviewCount || 0) - (a.reviewCount || 0)
      if (sortBy === 'rating') return (b.rating || 0) - (a.rating || 0)
      const ds = (b.opportunityScore || 0) - (a.opportunityScore || 0)
      if (ds !== 0) return ds
      return (b.reviewCount || 0) - (a.reviewCount || 0)
    })

  function exportCsv() {
    const cols = ['Nome', 'Categoria', 'Score', 'JaContatado', 'DataContato', 'Nota', 'Avaliacoes', 'Telefone', 'WhatsApp', 'TelefonesExtras', 'Email', 'Endereco', 'Cidade', 'UF', 'Instagram', 'Facebook', 'TikTok', 'Site', 'StatusSite', 'FalhasSite', 'Fontes', 'Maps']
    const esc = (v: unknown) => `"${String(v ?? '').replace(/"/g, '""')}"`
    const lines = [
      cols.join(';'),
      ...filtered.map(r => [
        r.name, r.category, r.opportunityScore ?? '',
        r.alreadyContacted ? 'Sim' : 'Não',
        r.alreadyContacted ? new Date(r.alreadyContacted.sentAt).toLocaleString('pt-BR') : '',
        r.rating || '', r.reviewCount || '',
        r.phone, r.whatsapp || '', (r.phones || []).join(', '), r.email || '', r.address, r.city, r.state,
        r.instagramUrl || '', r.facebookUrl || '', r.tiktokUrl || '', r.website || '', r.websiteStatus || '',
        (r.websiteAudit?.gaps || []).join(', '), (r.sources || []).join('+'), r.mapsUrl || '',
      ].map(esc).join(';')),
    ]
    const blob = new Blob([`\uFEFF${lines.join('\r\n')}`], { type: 'text/csv;charset=utf-8;' })
    const url = URL.createObjectURL(blob)
    const a = document.createElement('a')
    a.href = url
    a.download = `leads-${niche.toLowerCase().replace(/[^a-z0-9]+/g, '-')}-${city.toLowerCase().replace(/[^a-z0-9]+/g, '-')}.csv`
    a.click()
    URL.revokeObjectURL(url)
  }

  const pageSize = filtered.length > 60
    ? 20
    : filtered.length >= 18
      ? Math.max(6, Math.ceil(filtered.length / 6))
      : 20
  const totalPages = showAllPages ? 1 : Math.max(1, Math.ceil(filtered.length / pageSize))
  const safePage = Math.min(currentPage, totalPages)
  const visibleResults = showAllPages
    ? filtered
    : filtered.slice((safePage - 1) * pageSize, safePage * pageSize)

  return (
    <>
      <span className="shell-area-tag" style={{ marginBottom: 14, display: 'inline-block' }}>
        RADAR DE OPORTUNIDADES
      </span>
      <h1 style={{ fontSize: 'clamp(24px, 3vw, 36px)', marginBottom: 8 }}>
        Encontre quem precisa de você.
      </h1>
      <p style={{ color: 'var(--muted)', fontSize: 13, marginBottom: 24, lineHeight: 1.8, maxWidth: 600 }}>
        Escolha o serviço, o nicho e a cidade — o radar traz os estabelecimentos reais com os sinais
        de oportunidade (sem site, avaliação, telefone, WhatsApp verificado).
      </p>

      <div className="seek-form">
        <div className="seek-field">
          <span>O que você vende</span>
          <select
            value={service}
            onChange={e => {
              const next = e.target.value
              setService(next)
              setOnlyWithoutSite(next === 'sites' || next === 'redesign_sites')
              setCurrentPage(1)
            }}
          >
            {Object.entries(categories).map(([cat, svcs]) => (
              <optgroup key={cat} label={cat}>
                {svcs.map(s => (
                  <option key={s.slug} value={s.slug}>{s.nome}</option>
                ))}
              </optgroup>
            ))}
          </select>
        </div>

        <div className="seek-field">
          <span style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 6 }}>
            Nicho
            <button
              type="button"
              onClick={() => setNiche('Todos')}
              style={{
                background: isAllNiches(niche) ? 'var(--violet)' : 'rgba(150,103,255,.14)',
                color: isAllNiches(niche) ? '#fff' : 'var(--violet-light)',
                borderRadius: 99,
                padding: '1px 8px',
                fontSize: 10,
                fontWeight: 600,
                cursor: 'pointer',
              }}
            >
              Todos
            </button>
          </span>
          <SuggestionInput
            value={niche}
            onChange={setNiche}
            suggestions={niches}
            placeholder="Ex: Todos, Barbearias, Restaurantes..."
            onEnterSubmit={handleSearch}
          />
        </div>

        <div className="seek-field seek-field-grow">
          <span style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 6 }}>
            Cidade / Região
            <button
              type="button"
              onClick={() => setCity('Todos os locais')}
              style={{
                background: isAllCities(city) ? 'var(--violet)' : 'rgba(150,103,255,.14)',
                color: isAllCities(city) ? '#fff' : 'var(--violet-light)',
                borderRadius: 99,
                padding: '1px 8px',
                fontSize: 10,
                fontWeight: 600,
                cursor: 'pointer',
              }}
            >
              Todos locais
            </button>
          </span>
          <SuggestionInput
            value={city}
            onChange={setCity}
            suggestions={allCities}
            placeholder="Ex: Todos os locais, São Paulo, SP, Grande SP..."
            onEnterSubmit={handleSearch}
          />
        </div>

        <div className="seek-field seek-field-refine">
          <span>Refinar <em>(opcional)</em></span>
          <SuggestionInput
            value={refine}
            onChange={setRefine}
            suggestions={refineSuggestions}
            placeholder="Bairro ou vários separados por ;"
            onEnterSubmit={handleSearch}
          />
        </div>

        <div className="seek-field">
          <span>Profundidade</span>
          <select value={pagesCount} onChange={e => setPagesCount(Number(e.target.value))}>
            <option value={1}>Rápida (até ~45 locais · ~3s)</option>
            <option value={3}>Equilibrada (até ~135 locais)</option>
            <option value={6}>Completa (até ~270 locais)</option>
            <option value={10}>Máxima Geo-Grid 2x2 (450+ locais)</option>
            <option value={20}>Expansão Total 3x3 (até 900 locais)</option>
          </select>
        </div>

        <button className="button button-primary" onClick={handleSearch} disabled={loading || !niche || !city}>
          {loading ? (
            <svg className="spin" xmlns="http://www.w3.org/2000/svg" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M21 12a9 9 0 1 1-6.219-8.56"/></svg>
          ) : (
            <svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><circle cx="11" cy="11" r="8"/><path d="m21 21-4.3-4.3"/></svg>
          )}
          Buscar
        </button>
      </div>

      <div style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: 16, marginTop: 12, fontSize: 12, color: 'var(--muted)' }}>
        <label style={{ display: 'inline-flex', alignItems: 'center', gap: 6, cursor: 'pointer' }}>
          <input type="checkbox" checked={onlyWithoutSite} onChange={e => setOnlyWithoutSite(e.target.checked)} />
          Apenas sem site próprio
        </label>
        <label style={{ display: 'inline-flex', alignItems: 'center', gap: 6, cursor: 'pointer' }}>
          <input type="checkbox" checked={deepVerify} onChange={e => setDeepVerify(e.target.checked)} />
          Auditoria profunda (Google Web, Pixel, SSL, Linktree & Instagram)
        </label>
        <label style={{ display: 'inline-flex', alignItems: 'center', gap: 6, cursor: 'pointer' }}>
          <input type="checkbox" checked={includeOsm} onChange={e => setIncludeOsm(e.target.checked)} />
          Complementar com OpenStreetMap (grátis)
        </label>
        <Link
          href={`/app/automacao?service=${encodeURIComponent(service)}&niche=${encodeURIComponent(niche)}&city=${encodeURIComponent(city)}${refine ? `&refine=${encodeURIComponent(refine)}` : ''}&onlyWithoutSite=${onlyWithoutSite ? '1' : '0'}`}
          style={{ marginLeft: 'auto', color: 'var(--violet-light)', fontWeight: 600 }}
        >
          Abrir na Automação (criar & enviar no WhatsApp) →
        </Link>
      </div>

      {estimatedCount && (
        <p className="seek-meta" style={{ marginTop: 14 }}>
          <svg xmlns="http://www.w3.org/2000/svg" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" style={{ verticalAlign: -2, marginRight: 4 }}><path d="M15 14c.2-1 .7-1.7 1.5-2.5 1-.9 1.5-2.2 1.5-3.5A6 6 0 0 0 6 8c0 1 .2 2.2 1.5 3.5.7.7 1.3 1.5 1.5 2.5"/><path d="M9 18h6"/><path d="M10 22h4"/></svg>
          Estimativa: <strong style={{ color: 'var(--white)' }}>+{estimatedCount}</strong> estabelecimentos na região
        </p>
      )}

      {onlyWithoutSiteMode && (
        <div className="seek-meta" style={{ marginTop: 12, fontSize: 12, color: 'var(--violet-light)' }}>
          Filtro <strong>sem site próprio</strong> ativo — profundidade <strong>{pagesCount >= 15 ? 'Expansão Total 3x3' : pagesCount >= 10 ? 'Máxima Geo-Grid 2x2' : `${pagesCount} págs`}</strong> ({isAllCities(city) ? 'Múltiplas cidades' : city} · Google Maps + Places + OpenStreetMap).
        </div>
      )}

      {searched && results.length > 0 && (
        <>
        <div className="seek-filters" style={{ marginTop: 14, marginBottom: 4 }}>
          <span className="seek-filters-label">
            <svg xmlns="http://www.w3.org/2000/svg" width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><polygon points="22 3 2 3 10 12.46 10 19 14 21 14 12.46 22 3"/></svg>
            Filtros
          </span>
          {[
            { key: 'sem_site', label: 'Sem site' },
            { key: 'site_offline', label: 'Site fora do ar' },
            { key: 'site_fraco', label: 'Site fraco / Sem SSL' },
            { key: 'sem_pixel', label: 'Sem Pixel / GA4' },
            { key: 'com_whatsapp', label: 'WhatsApp móvel' },
            { key: 'com_email', label: 'Com E-mail' },
            { key: 'nota_alta', label: 'Nota 4.0+' },
            { key: 'com_instagram', label: 'Com Instagram' },
            { key: 'sem_instagram', label: 'Sem Instagram' },
            { key: 'alta_oportunidade', label: 'Score 70+' },
            { key: 'nao_contatados', label: 'Não contatados' },
            { key: 'ja_contatados', label: 'Já contatados' },
          ].map(f => (
            <button
              key={f.key}
              className={`seek-chip ${filters.includes(f.key) ? 'active' : ''}`}
              onClick={() => toggleFilter(f.key)}
            >
              {f.label}
            </button>
          ))}
        </div>
        </>
      )}

      {searchError && (
        <div role="alert" className="seek-empty" style={{ marginTop: 18, color: 'var(--danger)' }}>
          {searchError}
        </div>
      )}

      {(loading || (searched && searchLogs.length > 0)) && (
        <div className="dash-panel" style={{ marginTop: 20, padding: '16px 20px' }}>
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 12, marginBottom: loading || logExpanded ? 10 : 0 }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: 10, color: loading ? 'var(--violet-light)' : 'var(--ok)' }}>
              {loading ? (
                <svg className="spin" xmlns="http://www.w3.org/2000/svg" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M21 12a9 9 0 1 1-6.219-8.56"/></svg>
              ) : (
                <svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round"><polyline points="20 6 9 17 4 12"/></svg>
              )}
              <strong style={{ fontSize: 13, color: 'var(--white)' }}>
                {loading
                  ? (searchLogs[searchLogs.length - 1]?.message || 'Buscando oportunidades...')
                  : `${searchLogs[searchLogs.length - 1]?.message || 'Verificação concluída'} · ${results.filter(r => r.websiteStatus === 'online').length} sites online · ${results.filter(r => r.instagramUrl).length} Instagrams · ${results.filter(r => r.photoUrl).length} fotos`
                }
              </strong>
            </div>
            <div style={{ display: 'flex', alignItems: 'center', gap: 10, flexShrink: 0 }}>
              <span style={{ fontSize: 12, fontWeight: 600, color: loading ? 'var(--violet-light)' : 'var(--ok)' }}>{searchProgress}%</span>
              {!loading && (
                <button
                  type="button"
                  className="button button-small button-glass"
                  onClick={() => setLogExpanded(v => !v)}
                  style={{ padding: '4px 10px', fontSize: 11 }}
                >
                  {logExpanded ? 'Ocultar log' : `Ver log (${searchLogs.length})`}
                </button>
              )}
            </div>
          </div>

          {(loading || logExpanded) && (
            <>
              <div style={{ height: 5, borderRadius: 99, background: 'var(--border)', overflow: 'hidden', marginBottom: 12 }}>
                <div
                  style={{
                    width: `${searchProgress}%`,
                    height: '100%',
                    background: 'linear-gradient(90deg, var(--violet), var(--violet-light))',
                    transition: 'width .25s ease',
                  }}
                />
              </div>

              <div style={{ display: 'flex', flexDirection: 'column', gap: 5, fontSize: 12, color: 'var(--muted)' }}>
                {searchLogs.map((log, idx) => {
                  const isCurrent = loading && idx === searchLogs.length - 1
                  return (
                    <div key={`${log.step}-${idx}`} style={{ display: 'flex', alignItems: 'center', gap: 8, color: isCurrent ? 'var(--white)' : 'var(--muted)' }}>
                      <span style={{ fontFamily: 'monospace', opacity: 0.6, fontSize: 11 }}>{log.time}</span>
                      <span style={{ color: isCurrent ? 'var(--violet-light)' : 'var(--ok)' }}>{isCurrent ? '›' : '✓'}</span>
                      <span>{log.message}</span>
                    </div>
                  )
                })}
              </div>
            </>
          )}
        </div>
      )}

      {!loading && searched && !searchError && filtered.length === 0 && (
        <div className="seek-empty">
          <svg xmlns="http://www.w3.org/2000/svg" width="28" height="28" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" style={{ marginBottom: 8, opacity: 0.5 }}><circle cx="11" cy="11" r="8"/><path d="m21 21-4.3-4.3"/></svg>
          Nenhum resultado encontrado. Tente outro nicho ou cidade.
        </div>
      )}

      {filtered.length > 0 && (
        <>
          <div style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'space-between', gap: 10, margin: '14px 0' }}>
            <p style={{ color: 'var(--muted)', fontSize: 12, margin: 0 }}>
              Mostrando <strong style={{ color: 'var(--white)' }}>{visibleResults.length}</strong> de <strong style={{ color: 'var(--white)' }}>{filtered.length}</strong> estabelecimentos
              {isPartial && loading && (
                <span style={{ color: 'var(--violet-light)', marginLeft: 8 }}>· Prévia ao vivo (enriquecendo redes e auditoria)...</span>
              )}
              {searchStats && (
                <span>
                  {' '}· {searchStats.pagesFetched} págs ({searchStats.totalAnalyzed} únicos{searchStats.filteredOutWithSite > 0 ? `, ${searchStats.filteredOutWithSite} com site ocultados` : ''}{searchStats.closedFiltered ? `, ${searchStats.closedFiltered} fechados` : ''}{results.filter(x => x.alreadyContacted).length > 0 ? `, ${results.filter(x => x.alreadyContacted).length} já contatados` : ''})
                  {typeof searchStats.durationMs === 'number' ? ` · ${(searchStats.durationMs / 1000).toFixed(1)}s` : ''}
                </span>
              )}
            </p>
            <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
              <select
                value={sortBy}
                onChange={e => { setSortBy(e.target.value as 'score' | 'reviews' | 'rating'); setCurrentPage(1) }}
                className="seek-chip"
                style={{ padding: '4px 10px', cursor: 'pointer', background: 'var(--panel)' }}
              >
                <option value="score">Ordenar: Maior oportunidade</option>
                <option value="reviews">Ordenar: Mais avaliações</option>
                <option value="rating">Ordenar: Melhor nota</option>
              </select>
              <button
                type="button"
                className="button button-small button-glass"
                onClick={exportCsv}
                style={{ padding: '4px 10px', minHeight: 28, fontSize: 11 }}
              >
                Exportar CSV ({filtered.length})
              </button>
              {filtered.length > 10 && (
                <>
                  {!showAllPages && Array.from({ length: totalPages }, (_, idx) => idx + 1).map(p => (
                    <button
                      key={p}
                      type="button"
                      className={`seek-chip ${safePage === p ? 'active' : ''}`}
                      onClick={() => setCurrentPage(p)}
                      style={{ padding: '4px 10px', minWidth: 32 }}
                    >
                      {p}
                    </button>
                  ))}
                  <button
                    type="button"
                    className={`seek-chip ${showAllPages ? 'active' : ''}`}
                    onClick={() => { setShowAllPages(v => !v); setCurrentPage(1) }}
                    style={{ padding: '4px 10px' }}
                  >
                    {showAllPages ? 'Paginar' : `Ver todos (${filtered.length})`}
                  </button>
                </>
              )}
            </div>
          </div>
          {photosMissing && (
            <div role="status" className="seek-empty" style={{ marginBottom: 14, padding: '12px 14px', textAlign: 'left', fontSize: 12 }}>
              A API do Google Places retornou os estabelecimentos sem o campo <code>photos</code>. Chaves gratuitas / Maps Demo Key sem conta de faturamento ativa no Google Cloud bloqueiam fotos e avaliações na resposta da API.
            </div>
          )}

          <div className="seek-grid">
            {visibleResults.map((r) => (
              <div key={r.placeId} className="seek-card">
                {r.photoUrl ? (
                  <div className="seek-card-img" style={{ backgroundImage: `url(${r.photoUrl})`, backgroundSize: 'cover', backgroundPosition: 'center' }}>
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img src={r.photoUrl} referrerPolicy="no-referrer" alt={`Foto do estabelecimento ${r.name} no Google Maps`} onError={event => { event.currentTarget.style.display = 'none' }} style={{ width: '100%', height: '100%', objectFit: 'cover', display: 'block' }} />
                  </div>
                ) : (
                  <div className="seek-card-img seek-card-img-empty">
                    <svg xmlns="http://www.w3.org/2000/svg" width="32" height="32" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round"><path d="M20 10c0 4.993-5.539 10.193-7.399 11.799a1 1 0 0 1-1.202 0C9.539 20.193 4 14.993 4 10a8 8 0 0 1 16 0"/><circle cx="12" cy="10" r="3"/></svg>
                  </div>
                )}

                <div className="seek-card-body">
                  <div className="seek-card-top">
                    <h3>{r.name}</h3>
                    <div style={{ display: 'flex', alignItems: 'center', gap: 6, flexShrink: 0 }}>
                      {typeof r.opportunityScore === 'number' && (
                        <span className="seek-badge seek-badge-ok" style={{ fontSize: 10, padding: '2px 7px' }} title="Score de oportunidade (0-100)">
                          {r.opportunityScore} pts
                        </span>
                      )}
                      {r.rating > 0 && (
                        <span className="seek-score">
                          <svg width="10" height="10" viewBox="0 0 24 24"><polygon points="12 2 15.09 8.26 22 9.27 17 14.14 18.18 21.02 12 17.77 5.82 21.02 7 14.14 2 9.27 8.91 8.26 12 2" fill="currentColor"/></svg>
                          {r.rating.toFixed(1)}
                        </span>
                      )}
                    </div>
                  </div>

                  <span className="seek-category">{r.category}</span>
                  {r.alreadyContacted && (
                    <div
                      style={{
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'space-between',
                        gap: 8,
                        padding: '6px 10px',
                        borderRadius: 8,
                        border: '1px solid #d8b56a55',
                        background: 'rgba(216, 181, 106, 0.12)',
                        color: 'var(--warn)',
                        fontSize: 11,
                        fontWeight: 600,
                        marginTop: 6,
                      }}
                      title={`Detectado por ${r.alreadyContacted.reason} (${r.alreadyContacted.leadName})`}
                    >
                      <span>
                        ✓ Msg enviada em {new Date(r.alreadyContacted.sentAt).toLocaleDateString('pt-BR')} · {r.alreadyContacted.reason}
                      </span>
                      {r.alreadyContacted.leadId && (
                        <Link href={`/app/leads/${r.alreadyContacted.leadId}`} style={{ color: 'var(--white)', textDecoration: 'underline', flexShrink: 0 }}>
                          Ver lead ↗
                        </Link>
                      )}
                    </div>
                  )}
                  {r.photoAttributions?.map((attribution, index) => (
                    <small key={`${attribution.displayName}-${index}`} style={{ display: 'block', color: 'var(--muted)', fontSize: 10, marginTop: 5 }}>
                      Foto: {attribution.uri ? <a href={attribution.uri} target="_blank" rel="noopener noreferrer" style={{ color: 'inherit', textDecoration: 'underline' }}>{attribution.displayName}</a> : attribution.displayName}
                    </small>
                  ))}

                  <div className="seek-line">
                    <svg xmlns="http://www.w3.org/2000/svg" width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M20 10c0 4.993-5.539 10.193-7.399 11.799a1 1 0 0 1-1.202 0C9.539 20.193 4 14.993 4 10a8 8 0 0 1 16 0"/><circle cx="12" cy="10" r="3"/></svg>
                    <span>{r.address || `${r.city} - ${r.state}`}</span>
                  </div>

                  {(r.phone || r.whatsapp) && (
                    <div className="seek-line">
                      <svg xmlns="http://www.w3.org/2000/svg" width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M22 16.92v3a2 2 0 0 1-2.18 2 19.79 19.79 0 0 1-8.63-3.07 19.5 19.5 0 0 1-6-6 19.79 19.79 0 0 1-3.07-8.67A2 2 0 0 1 4.11 2h3a2 2 0 0 1 2 1.72 12.84 12.84 0 0 0 .7 2.81 2 2 0 0 1-.45 2.11L8.09 9.91a16 16 0 0 0 6 6l1.27-1.27a2 2 0 0 1 2.11-.45 12.84 12.84 0 0 0 2.81.7A2 2 0 0 1 22 16.92z"/></svg>
                      <span>{r.phone || r.whatsapp}</span>
                    </div>
                  )}

                  {r.email && (
                    <div className="seek-line">
                      <svg xmlns="http://www.w3.org/2000/svg" width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><rect width="20" height="16" x="2" y="4" rx="2"/><path d="m22 7-8.97 5.7a1.94 1.94 0 0 1-2.06 0L2 7"/></svg>
                      <span>{r.email}</span>
                    </div>
                  )}

                  {r.website && (
                    <div className="seek-line">
                      <svg xmlns="http://www.w3.org/2000/svg" width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><circle cx="12" cy="12" r="10"/><path d="M12 2a14.5 14.5 0 0 0 0 20 14.5 14.5 0 0 0 0-20"/><path d="M2 12h20"/></svg>
                      <a href={r.website} target="_blank" rel="noopener noreferrer" style={{ color: r.websiteStatus === 'offline' ? 'var(--danger)' : 'var(--violet-light)', textDecoration: 'underline', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                        {r.website.replace(/^https?:\/\/(www\.)?/i, '').split('/')[0]}
                        {r.websiteStatus === 'offline' ? ' (fora do ar)' : ''}
                      </a>
                      {r.websiteAudit && (
                        <span style={{ fontSize: 10, color: r.websiteAudit.qualityScore >= 75 ? 'var(--ok)' : 'var(--warn)', marginLeft: 6, flexShrink: 0 }}>
                          {r.websiteAudit.cms ? `${r.websiteAudit.cms} · ` : ''}{r.websiteAudit.qualityScore}/100
                        </span>
                      )}
                    </div>
                  )}

                  {(r.facebookUrl || r.tiktokUrl || r.linkedinUrl || r.youtubeUrl) && (
                    <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap', marginTop: 4 }}>
                      {r.facebookUrl && (
                        <a href={r.facebookUrl} target="_blank" rel="noopener noreferrer" className="seek-badge" style={{ fontSize: 10 }}>
                          Facebook ↗
                        </a>
                      )}
                      {r.tiktokUrl && (
                        <a href={r.tiktokUrl} target="_blank" rel="noopener noreferrer" className="seek-badge" style={{ fontSize: 10 }}>
                          TikTok ↗
                        </a>
                      )}
                      {r.linkedinUrl && (
                        <a href={r.linkedinUrl} target="_blank" rel="noopener noreferrer" className="seek-badge" style={{ fontSize: 10 }}>
                          LinkedIn ↗
                        </a>
                      )}
                      {r.youtubeUrl && (
                        <a href={r.youtubeUrl} target="_blank" rel="noopener noreferrer" className="seek-badge" style={{ fontSize: 10 }}>
                          YouTube ↗
                        </a>
                      )}
                    </div>
                  )}

                  <div className="seek-badges">
                    {r.signals.map((s, i) => (
                      <span key={i} className={`seek-badge ${s.positive ? 'seek-badge-ok' : 'seek-badge-gap'}`}>
                        {s.positive ? (
                          <svg xmlns="http://www.w3.org/2000/svg" width="11" height="11" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round"><polyline points="20 6 9 17 4 12"/></svg>
                        ) : (
                          <svg xmlns="http://www.w3.org/2000/svg" width="11" height="11" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round"><path d="m21.73 18-8-14a2 2 0 0 0-3.48 0l-8 14A2 2 0 0 0 4 21h16a2 2 0 0 0 1.73-3"/><path d="M12 9v4"/><path d="M12 17h.01"/></svg>
                        )}
                        {s.label}
                      </span>
                    ))}
                  </div>

                  {r.instagramUrl ? (
                    <a className="seek-ig" href={r.instagramUrl} target="_blank" rel="noopener noreferrer">
                      <div className="seek-ig-head">
                        <span className="seek-ig-pic seek-ig-pic-empty" style={{ width: 20, height: 20 }}>
                          <svg xmlns="http://www.w3.org/2000/svg" width="10" height="10" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><rect width="20" height="20" x="2" y="2" rx="5" ry="5"/><path d="M16 11.37A4 4 0 1 1 12.63 8 4 4 0 0 1 16 11.37z"/><line x1="17.5" x2="17.51" y1="6.5" y2="6.5"/></svg>
                        </span>
                        <span className="seek-ig-handle">{r.instagramUrl.split('/').pop()}</span>
                      </div>
                      {r.instagramFollowers && (
                        <div className="seek-ig-stats">
                          <span className="seek-ig-stat">
                            <svg xmlns="http://www.w3.org/2000/svg" width="10" height="10" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2"/><circle cx="9" cy="7" r="4"/></svg>
                            {r.instagramFollowers.toLocaleString('pt-BR')} seguidores
                          </span>
                        </div>
                      )}
                    </a>
                  ) : (
                    <div className="seek-ig seek-ig-miss" style={{ justifyContent: 'space-between' }}>
                      <span style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}>
                        <svg xmlns="http://www.w3.org/2000/svg" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><rect width="20" height="20" x="2" y="2" rx="5" ry="5"/><path d="M16 11.37A4 4 0 1 1 12.63 8 4 4 0 0 1 16 11.37z"/><line x1="17.5" x2="17.51" y1="6.5" y2="6.5"/></svg>
                        {r.instagramChecked ? 'Sem Instagram encontrado' : 'Instagram não verificado'}
                      </span>
                      <button
                        type="button"
                        className="button button-small button-glass"
                        onClick={() => handleCheckInstagram(r)}
                        disabled={checkingIg[r.placeId]}
                        style={{ padding: '4px 8px', fontSize: 11 }}
                      >
                        {checkingIg[r.placeId] ? '...' : 'Verificar'}
                      </button>
                    </div>
                  )}

                  <div className="seek-card-actions">
                    {r.mapsUrl && <a className="button button-small button-glass" href={r.mapsUrl} target="_blank" rel="noopener noreferrer">Maps ↗</a>}
                    {savedIds[r.placeId] ? (
                      <Link className="button button-primary button-small" href={`/app/leads/${savedIds[r.placeId]}`} style={{ flex: 1, justifyContent: 'center' }}>
                        <svg xmlns="http://www.w3.org/2000/svg" width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round"><polyline points="20 6 9 17 4 12"/></svg>
                        Abrir lead →
                      </Link>
                    ) : (
                      <button
                        className="button button-primary button-small"
                        onClick={() => handleSaveLead(r)}
                        disabled={saving[r.placeId]}
                        style={{ flex: 1 }}
                      >
                        {saving[r.placeId] ? (
                          <svg className="spin" xmlns="http://www.w3.org/2000/svg" width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="M21 12a9 9 0 1 1-6.219-8.56"/></svg>
                        ) : (
                          <>
                            <svg xmlns="http://www.w3.org/2000/svg" width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="m19 21-7-4-7 4V5a2 2 0 0 1 2-2h10a2 2 0 0 1 2 2v16z"/></svg>
                            Salvar lead
                          </>
                        )}
                      </button>
                    )}
                  </div>
                </div>
              </div>
            ))}
          </div>
          {!showAllPages && totalPages > 1 && (
            <div style={{ display: 'flex', justifyContent: 'center', alignItems: 'center', gap: 6, marginTop: 22, flexWrap: 'wrap' }}>
              <button
                type="button"
                className="button button-small button-glass"
                disabled={safePage <= 1}
                onClick={() => { setCurrentPage(p => Math.max(1, p - 1)); window.scrollTo({ top: 0, behavior: 'smooth' }) }}
              >
                ← Anterior
              </button>
              {Array.from({ length: totalPages }, (_, idx) => idx + 1).map(p => (
                <button
                  key={p}
                  type="button"
                  className={`seek-chip ${safePage === p ? 'active' : ''}`}
                  onClick={() => { setCurrentPage(p); window.scrollTo({ top: 0, behavior: 'smooth' }) }}
                  style={{ minWidth: 34 }}
                >
                  Pág. {p}
                </button>
              ))}
              <button
                type="button"
                className="button button-small button-glass"
                disabled={safePage >= totalPages}
                onClick={() => { setCurrentPage(p => Math.min(totalPages, p + 1)); window.scrollTo({ top: 0, behavior: 'smooth' }) }}
              >
                Próxima →
              </button>
            </div>
          )}
        </>
      )}

      {!searched && (
        <div className="seek-first" style={{ marginTop: 24 }}>
          <div className="seek-first-ic">
            <svg xmlns="http://www.w3.org/2000/svg" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><circle cx="11" cy="11" r="8"/><path d="m21 21-4.3-4.3"/></svg>
          </div>
          <div>
            <strong>Faça a primeira busca por nicho e cidade.</strong>
            <p>Salve leads, gere o site de apresentação e envie a mensagem pronta.</p>
          </div>
        </div>
      )}
    </>
  )
}
