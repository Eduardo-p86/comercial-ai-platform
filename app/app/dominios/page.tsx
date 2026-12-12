'use client'

import { useState } from 'react'

interface Domain {
  id: string
  domain: string
  status: 'available' | 'registered' | 'checking'
}

export default function DominiosPage() {
  const [search, setSearch] = useState('')
  const [results, setResults] = useState<Domain[]>([])
  const [checking, setChecking] = useState(false)

  function checkDomain() {
    if (!search) return
    setChecking(true)
    // Simulate domain check
    const base = search.toLowerCase().replace(/[^a-z0-9-]/g, '')
    const domains: Domain[] = [
      { id: '1', domain: `${base}.com.br`, status: Math.random() > 0.4 ? 'available' : 'registered' },
      { id: '2', domain: `${base}.com`, status: Math.random() > 0.5 ? 'available' : 'registered' },
      { id: '3', domain: `${base}.net.br`, status: 'available' },
      { id: '4', domain: `${base}.app.br`, status: 'available' },
      { id: '5', domain: `${base}.site`, status: Math.random() > 0.3 ? 'available' : 'registered' },
    ]
    setTimeout(() => {
      setResults(domains)
      setChecking(false)
    }, 800)
  }

  return (
    <>
      <span className="shell-area-tag" style={{ marginBottom: 14, display: 'inline-block' }}>DOMÍNIOS</span>
      <h1 style={{ fontSize: 'clamp(24px, 3vw, 36px)', marginBottom: 8 }}>Verificar domínios</h1>
      <p style={{ color: 'var(--muted)', fontSize: 13, marginBottom: 24 }}>
        Verifique a disponibilidade de domínios para os sites dos seus clientes.
      </p>

      <div className="seek-form" style={{ marginBottom: 24 }}>
        <div className="seek-field seek-field-grow">
          <span>Nome do domínio</span>
          <input
            value={search}
            onChange={e => setSearch(e.target.value)}
            placeholder="Ex: barbearia-do-joao"
            onKeyDown={e => e.key === 'Enter' && checkDomain()}
          />
        </div>
        <button className="button button-primary" onClick={checkDomain} disabled={checking || !search}>
          {checking ? 'Verificando...' : 'Verificar'}
        </button>
      </div>

      {results.length > 0 && (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
          {results.map(d => (
            <div key={d.id} className="dash-panel" style={{ padding: '14px 20px', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
              <div>
                <strong style={{ color: 'var(--white)', fontSize: 15 }}>{d.domain}</strong>
              </div>
              <span className={`seek-badge ${d.status === 'available' ? 'seek-badge-ok' : 'seek-badge-gap'}`}>
                {d.status === 'available' ? '✓ Disponível' : '✗ Registrado'}
              </span>
            </div>
          ))}
          <p style={{ color: 'var(--muted)', fontSize: 11, marginTop: 8 }}>
            * Verificação simulada. Para registrar, use registro.br ou um registrador de domínios.
          </p>
        </div>
      )}

      {results.length === 0 && !checking && (
        <div className="seek-empty">
          <svg xmlns="http://www.w3.org/2000/svg" width="28" height="28" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" style={{ marginBottom: 8, opacity: 0.5 }}><circle cx="12" cy="12" r="10"/><path d="M12 2a14.5 14.5 0 0 0 0 20 14.5 14.5 0 0 0 0-20"/><path d="M2 12h20"/></svg>
          Digite um nome para verificar a disponibilidade de domínios.
        </div>
      )}
    </>
  )
}
