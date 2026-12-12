import Link from 'next/link'
import { getAllLeads } from '@/lib/db'
import { STAGES } from '@/lib/types'
import LeadsList from './leads-list'

export const dynamic = 'force-dynamic'

export default function LeadsPage() {
  const leads = getAllLeads()

  return (
    <>
      <span className="shell-area-tag" style={{ marginBottom: 14, display: 'inline-block' }}>
        PIPELINE
      </span>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: 16, marginBottom: 6, flexWrap: 'wrap' }}>
        <div>
          <h1 style={{ fontSize: 'clamp(28px, 3.8vw, 42px)', marginBottom: 8 }}>Seus leads.</h1>
          <p style={{ color: 'var(--muted)', fontSize: 13, lineHeight: 1.7, maxWidth: 640 }}>
            Cada card já traz os sinais do estabelecimento e as ações de IA do seu serviço — gere a mensagem,
            a estratégia, o site ou a imagem sem sair da lista.
          </p>
        </div>
        <Link href="/app/buscar" className="button button-primary button-small">
          <svg xmlns="http://www.w3.org/2000/svg" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><circle cx="11" cy="11" r="8"/><path d="m21 21-4.3-4.3"/></svg>
          Buscar mais
        </Link>
      </div>

      <LeadsList initialLeads={leads} stages={STAGES} />
    </>
  )
}
