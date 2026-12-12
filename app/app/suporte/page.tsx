export default function SuportePage() {
  return (
    <>
      <h1 style={{ fontSize: 'clamp(24px, 3vw, 36px)', marginBottom: 8 }}>Suporte</h1>
      <p style={{ color: 'var(--muted)', fontSize: 13, marginBottom: 24 }}>Precisa de ajuda? Estamos aqui.</p>

      <div className="dash-panel" style={{ maxWidth: 600 }}>
        <h2>
          <svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><circle cx="12" cy="12" r="10"/><path d="M9.09 9a3 3 0 0 1 5.83 1c0 2-3 3-3 3"/><path d="M12 17h.01"/></svg>
          Versão Local
        </h2>
        <p style={{ color: 'var(--muted)', fontSize: 13, lineHeight: 1.8, marginTop: 8 }}>
          Esta é a versão local do SeekerAi, rodando em <code style={{ color: 'var(--violet-light)' }}>localhost</code>. 
          Todos os recursos estão desbloqueados e os dados são salvos localmente na pasta <code style={{ color: 'var(--violet-light)' }}>data/</code> do projeto.
        </p>

        <div style={{ marginTop: 24, display: 'flex', flexDirection: 'column', gap: 12 }}>
          <div className="lead-tip">
            <svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M15 14c.2-1 .7-1.7 1.5-2.5 1-.9 1.5-2.2 1.5-3.5A6 6 0 0 0 6 8c0 1 .2 2.2 1.5 3.5.7.7 1.3 1.5 1.5 2.5"/><path d="M9 18h6"/><path d="M10 22h4"/></svg>
            <span>Para busca real: adicione <code>GOOGLE_PLACES_API_KEY</code> no arquivo <code>.env.local</code></span>
          </div>
          <div className="lead-tip">
            <svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M15 14c.2-1 .7-1.7 1.5-2.5 1-.9 1.5-2.2 1.5-3.5A6 6 0 0 0 6 8c0 1 .2 2.2 1.5 3.5.7.7 1.3 1.5 1.5 2.5"/><path d="M9 18h6"/><path d="M10 22h4"/></svg>
            <span>Para IA real: adicione <code>OPENAI_API_KEY</code> no arquivo <code>.env.local</code></span>
          </div>
        </div>
      </div>
    </>
  )
}
