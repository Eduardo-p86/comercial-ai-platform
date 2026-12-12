import Link from 'next/link'
import { getAllLeads, getSearches, getStats } from '@/lib/db'

export const dynamic = 'force-dynamic'

export default function Dashboard() {
  const stats = getStats()
  const leads = getAllLeads()
  const searches = getSearches()
  const recentLeads = leads.slice(-5).reverse()
  const recentSearches = searches.slice(0, 5)

  return (
    <>
      <h1 style={{ fontSize: 'clamp(24px, 3vw, 36px)', marginBottom: 8 }}>
        Bem-vindo, Eduardo 👋
      </h1>
      <p style={{ color: 'var(--muted)', fontSize: 14, marginBottom: 26 }}>
        Versão local — créditos ilimitados, sem restrições.
      </p>

      <div className="stat-grid">
        <div className="stat-card">
          <div className="stat-icon">
            <svg xmlns="http://www.w3.org/2000/svg" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M4 14a1 1 0 0 1-.78-1.63l9.9-10.2a.5.5 0 0 1 .86.46l-1.92 6.02A1 1 0 0 0 13 10h7a1 1 0 0 1 .78 1.63l-9.9 10.2a.5.5 0 0 1-.86-.46l1.92-6.02A1 1 0 0 0 11 14z"/></svg>
          </div>
          <small>CRÉDITOS</small>
          <strong>∞</strong>
          <span className="stat-sub">Ilimitado — versão local</span>
        </div>

        <div className="stat-card">
          <div className="stat-icon">
            <svg xmlns="http://www.w3.org/2000/svg" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2"/><circle cx="9" cy="7" r="4"/></svg>
          </div>
          <small>LEADS SALVOS</small>
          <strong>{stats.totalLeads}</strong>
          <span className="stat-sub">{stats.byStage.novo} novos</span>
        </div>

        <div className="stat-card">
          <div className="stat-icon">
            <svg xmlns="http://www.w3.org/2000/svg" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><circle cx="11" cy="11" r="8"/><path d="m21 21-4.3-4.3"/></svg>
          </div>
          <small>BUSCAS REALIZADAS</small>
          <strong>{stats.totalSearches}</strong>
          <span className="stat-sub">Sem limite</span>
        </div>

        <div className="stat-card">
          <div className="stat-icon">
            <svg xmlns="http://www.w3.org/2000/svg" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M12 2v20M17 5H9.5a3.5 3.5 0 0 0 0 7h5a3.5 3.5 0 0 1 0 7H6"/></svg>
          </div>
          <small>RECEITA FECHADA</small>
          <strong>R$ {stats.revenue.toLocaleString('pt-BR', { minimumFractionDigits: 2 })}</strong>
          <span className="stat-sub">{stats.byStage.ganho} leads ganhos</span>
        </div>
      </div>

      <div className="dash-grid">
        <div className="dash-panel">
          <h2>
            <svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M3 3v16a2 2 0 0 0 2 2h16"/><path d="m19 9-5 5-4-4-3 3"/></svg>
            Uso
          </h2>
          <ul className="dash-usage">
            <li>Buscas realizadas <strong>{stats.totalSearches}</strong></li>
            <li>Leads salvos <strong>{stats.totalLeads}</strong></li>
            <li>Leads contatados <strong>{stats.byStage.contatado}</strong></li>
            <li>Propostas enviadas <strong>{stats.byStage.proposta}</strong></li>
          </ul>
        </div>

        <div className="dash-panel">
          <h2>
            <svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M15 14c.2-1 .7-1.7 1.5-2.5 1-.9 1.5-2.2 1.5-3.5A6 6 0 0 0 6 8c0 1 .2 2.2 1.5 3.5.7.7 1.3 1.5 1.5 2.5"/><path d="M9 18h6"/><path d="M10 22h4"/></svg>
            Próximos passos
          </h2>
          <ul className="dash-actions">
            <li>
              <Link href="/app/buscar">
                <svg xmlns="http://www.w3.org/2000/svg" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><circle cx="11" cy="11" r="8"/><path d="m21 21-4.3-4.3"/></svg>
                <div>
                  <strong>Buscar clientes</strong>
                  <small>Escolha um nicho e uma cidade para começar</small>
                </div>
              </Link>
            </li>
            <li>
              <Link href="/app/automacao">
                <svg xmlns="http://www.w3.org/2000/svg" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M12 8V4H8"/><rect width="16" height="12" x="4" y="8" rx="2"/><path d="M2 14h2"/><path d="M20 14h2"/><path d="M15 13v2"/><path d="M9 13v2"/></svg>
                <div>
                  <strong>Automação completa</strong>
                  <small>Conecte seu WhatsApp e crie + envie em lote</small>
                </div>
              </Link>
            </li>
            <li>
              <Link href="/app/leads">
                <svg xmlns="http://www.w3.org/2000/svg" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2"/><circle cx="9" cy="7" r="4"/></svg>
                <div>
                  <strong>Gerenciar leads</strong>
                  <small>Acompanhe o pipeline e mova leads entre etapas</small>
                </div>
              </Link>
            </li>
          </ul>
        </div>
      </div>

      {recentSearches.length > 0 && (
        <div className="dash-panel" style={{ marginBottom: 22 }}>
          <h2>
            <svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><circle cx="12" cy="12" r="10"/><polyline points="12 6 12 12 16 14"/></svg>
            Buscas recentes
          </h2>
          <ul className="dash-ops">
            {recentSearches.map((s) => (
              <li key={s.id}>
                <span>{s.niche} — {s.city}</span>
                <span className="dash-op-meta">{s.results.length} resultados · {new Date(s.createdAt).toLocaleDateString('pt-BR')}</span>
              </li>
            ))}
          </ul>
        </div>
      )}

      {recentLeads.length > 0 && (
        <div className="dash-panel">
          <h2>
            <svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2"/><circle cx="9" cy="7" r="4"/></svg>
            Leads recentes
          </h2>
          <ul className="dash-ops">
            {recentLeads.map((l) => (
              <li key={l.id}>
                <Link href={`/app/leads/${l.id}`} style={{ color: 'var(--white)' }}>{l.name}</Link>
                <span className="dash-op-meta">{l.stage} · {l.city}</span>
              </li>
            ))}
          </ul>
        </div>
      )}
    </>
  )
}
