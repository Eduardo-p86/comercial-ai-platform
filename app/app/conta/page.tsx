export const dynamic = 'force-dynamic'

export default function ContaPage() {
  return (
    <>
      <h1 style={{ fontSize: 'clamp(24px, 3vw, 36px)', marginBottom: 8 }}>Minha conta</h1>
      <p style={{ color: 'var(--muted)', fontSize: 13, marginBottom: 24 }}>Gerencie suas informações.</p>

      <div className="dash-panel" style={{ maxWidth: 500 }}>
        <h2>Informações pessoais</h2>
        <div style={{ display: 'flex', flexDirection: 'column', gap: 16, marginTop: 16 }}>
          <div>
            <label style={{ fontSize: 11, color: 'var(--muted)', textTransform: 'uppercase', letterSpacing: '.06em', fontWeight: 700, marginBottom: 6, display: 'block' }}>Nome</label>
            <input
              type="text"
              defaultValue="EDUARDO PEREIRA ROCHA"
              style={{ width: '100%', minHeight: 44, padding: '10px 12px', border: '1px solid #b387d133', background: 'var(--panel)', color: 'var(--white)', borderRadius: 8, fontSize: 14 }}
            />
          </div>
          <div>
            <label style={{ fontSize: 11, color: 'var(--muted)', textTransform: 'uppercase', letterSpacing: '.06em', fontWeight: 700, marginBottom: 6, display: 'block' }}>Email</label>
            <input
              type="email"
              defaultValue="marmitagotosa030@gmail.com"
              style={{ width: '100%', minHeight: 44, padding: '10px 12px', border: '1px solid #b387d133', background: 'var(--panel)', color: 'var(--white)', borderRadius: 8, fontSize: 14 }}
            />
          </div>
          <button className="button button-primary button-small" style={{ alignSelf: 'flex-start' }}>Salvar</button>
        </div>
      </div>
    </>
  )
}
