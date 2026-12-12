'use client'

import { useEffect, useState } from 'react'

interface Props {
  onSavedAndRetry?: () => void
  onClose: () => void
}

export default function DeployConfigModal({ onSavedAndRetry, onClose }: Props) {
  const [provider, setProvider] = useState<'github' | 'vercel' | 'netlify'>('github')
  const [token, setToken] = useState('')
  const [hasExistingToken, setHasExistingToken] = useState({ github: false, vercel: false, netlify: false })
  const [githubRepo, setGithubRepo] = useState('')
  const [githubPrivate, setGithubPrivate] = useState(false)
  const [publicBaseUrl, setPublicBaseUrl] = useState('')
  const [autoPublish, setAutoPublish] = useState(true)
  const [deleteLocalAfterPublish, setDeleteLocalAfterPublish] = useState(true)
  const [defaultTtlDays, setDefaultTtlDays] = useState(7)
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState('')
  const [tokenWarning, setTokenWarning] = useState('')
  const [warningProvider, setWarningProvider] = useState<string>('')
  const [accountLabel, setAccountLabel] = useState('')

  useEffect(() => {
    fetch('/api/deploy?verify=1')
      .then(r => r.json())
      .then(d => {
        if (d.activeProvider) setProvider(d.activeProvider)
        setHasExistingToken({
          github: Boolean(d.hasGithub),
          vercel: Boolean(d.hasVercel),
          netlify: Boolean(d.hasNetlify),
        })
        if (d.githubRepo) setGithubRepo(d.githubRepo)
        if (typeof d.githubPrivate === 'boolean') setGithubPrivate(d.githubPrivate)
        if (d.publicBaseUrl) setPublicBaseUrl(d.publicBaseUrl)
        if (typeof d.autoPublish === 'boolean') setAutoPublish(d.autoPublish)
        if (typeof d.deleteLocalAfterPublish === 'boolean') setDeleteLocalAfterPublish(d.deleteLocalAfterPublish)
        if (typeof d.defaultTtlDays === 'number') setDefaultTtlDays(d.defaultTtlDays)
        if (d.tokenWarning) {
          setTokenWarning(String(d.tokenWarning))
          setWarningProvider(String(d.activeProvider || ''))
        }
        if (d.accountLabel) setAccountLabel(String(d.accountLabel))
      })
      .catch(() => {})
  }, [])

  async function saveConfig() {
    const alreadyHasToken = hasExistingToken[provider]
    if (!token.trim() && !alreadyHasToken) {
      setError('Cole o token de acesso para vincular a conta.')
      return
    }
    if (provider === 'github' && githubPrivate && !/^https?:\/\//i.test(publicBaseUrl.trim())) {
      setError('Com repositório privado, informe a URL do seu projeto na Vercel ou Cloudflare Pages (ex: https://minhas-previas.vercel.app).')
      return
    }

    setSaving(true)
    setError('')
    try {
      const payload: Record<string, unknown> = {
        provider,
        autoPublish,
        deleteLocalAfterPublish,
        defaultTtlDays,
      }
      if (token.trim()) {
        if (provider === 'github') payload.githubToken = token.trim()
        if (provider === 'vercel') payload.vercelToken = token.trim()
        if (provider === 'netlify') payload.netlifyToken = token.trim()
      }
      if (provider === 'github') {
        payload.githubRepo = githubRepo.trim()
        payload.githubPrivate = githubPrivate
        payload.publicBaseUrl = publicBaseUrl.trim()
      }

      const res = await fetch('/api/deploy', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      })
      const resData = await res.json().catch(() => ({}))
      if (!res.ok) throw new Error(resData.error || 'Falha ao salvar configuração.')
      setTokenWarning('')
      if (onSavedAndRetry) onSavedAndRetry()
      else onClose()
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Erro ao salvar.')
    }
    setSaving(false)
  }

  return (
    <div className="pix-overlay" onClick={onClose}>
      <div className="dash-panel" style={{ width: 'min(580px, 100%)', padding: 24, maxHeight: '90vh', overflowY: 'auto' }} onClick={e => e.stopPropagation()}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 12 }}>
          <strong style={{ fontSize: 16, color: 'var(--white)' }}>Vincular GitHub / Hospedagem gratuita</strong>
          <button type="button" className="button button-small button-glass" onClick={onClose}>Fechar</button>
        </div>

        <p style={{ fontSize: 12.5, color: 'var(--muted)', lineHeight: 1.6, marginBottom: 14 }}>
          Vincule uma conta gratuita (sem cartão). Ao gerar um site, o envio e a mensagem com link acontecem automaticamente.
        </p>

        <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap', marginBottom: 14 }}>
          <button type="button" className={`seek-chip ${provider === 'github' ? 'active' : ''}`} onClick={() => { setProvider('github'); setError('') }}>
            GitHub {hasExistingToken.github ? '✓' : ''}
          </button>
          <button type="button" className={`seek-chip ${provider === 'vercel' ? 'active' : ''}`} onClick={() => { setProvider('vercel'); setError('') }}>
            Vercel (.vercel.app) {hasExistingToken.vercel ? '✓' : ''}
          </button>
          <button type="button" className={`seek-chip ${provider === 'netlify' ? 'active' : ''}`} onClick={() => { setProvider('netlify'); setError('') }}>
            Netlify (.netlify.app) {hasExistingToken.netlify ? '✓' : ''}
          </button>
        </div>

        <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
          {provider === 'github' && (
            <>
              <div style={{ fontSize: 12, color: 'var(--muted)', padding: '10px 12px', borderRadius: 10, border: '1px solid #ab7bcd26', background: 'rgba(255,255,255,.02)', lineHeight: 1.6 }}>
                1. Crie um Personal Access Token em <code>github.com/settings/tokens</code> marcando a permissão <code>repo</code>.<br />
                2. Cada prévia é salva em uma pasta secreta (<code>/nome-xxxxxx/</code>) com <code>robots.txt</code>, <code>noindex</code> e página raiz bloqueada sem lista de clientes.
              </div>

              <input
                type="password"
                value={token}
                onChange={e => setToken(e.target.value)}
                placeholder={hasExistingToken.github ? 'Token GitHub já salvo (cole outro para trocar)' : 'Cole seu token do GitHub (ghp_... ou github_pat_...)'}
                style={{ width: '100%', padding: '10px 12px', borderRadius: 10, border: '1px solid var(--border)', background: 'var(--ink)', color: 'var(--white)', fontSize: 13 }}
              />

              <input
                type="text"
                value={githubRepo}
                onChange={e => setGithubRepo(e.target.value)}
                placeholder="Repositório (ex: seuuser/previas) — deixe vazio para criar automático"
                style={{ width: '100%', padding: '10px 12px', borderRadius: 10, border: '1px solid var(--border)', background: 'var(--ink)', color: 'var(--white)', fontSize: 12.5 }}
              />

              <div style={{ display: 'flex', flexDirection: 'column', gap: 8, padding: '10px 12px', borderRadius: 10, border: '1px solid #ab7bcd22', background: 'rgba(255,255,255,.015)' }}>
                <label style={{ display: 'flex', alignItems: 'flex-start', gap: 8, fontSize: 12, color: 'var(--fg2)', cursor: 'pointer' }}>
                  <input type="radio" checked={!githubPrivate} onChange={() => setGithubPrivate(false)} style={{ marginTop: 3 }} />
                  <span>
                    <strong>GitHub Pages direto (só precisa do GitHub):</strong> link secreto <code>usuario.github.io/repo/nome-xxxxxx/</code>, página raiz oculta e <code>robots.txt</code> bloqueando buscadores. <em>(Obs: no GitHub Free o repositório precisa ficar público para o Pages funcionar.)</em>
                  </span>
                </label>
                <label style={{ display: 'flex', alignItems: 'flex-start', gap: 8, fontSize: 12, color: 'var(--fg2)', cursor: 'pointer' }}>
                  <input type="radio" checked={githubPrivate} onChange={() => setGithubPrivate(true)} style={{ marginTop: 3 }} />
                  <span>
                    <strong>Repositório 100% Privado + Vercel / Cloudflare Pages grátis:</strong> código e pasta dos clientes ficam privados no GitHub e só quem tem a URL exata abre o site.
                  </span>
                </label>

                {githubPrivate && (
                  <input
                    type="url"
                    value={publicBaseUrl}
                    onChange={e => setPublicBaseUrl(e.target.value)}
                    placeholder="URL base da Vercel / Cloudflare ligada ao repo (ex: https://previas.vercel.app)"
                    style={{ width: '100%', padding: '9px 11px', borderRadius: 8, border: '1px solid var(--border)', background: 'var(--ink)', color: 'var(--white)', fontSize: 12.5, marginTop: 2 }}
                  />
                )}
              </div>
            </>
          )}

          {tokenWarning && (!warningProvider || warningProvider === provider) && (
            <div style={{ fontSize: 12, color: '#ff9b9b', padding: '10px 12px', borderRadius: 10, border: '1px solid #ef444455', background: 'rgba(239,68,68,.08)', lineHeight: 1.55 }}>
              <strong>⚠️ Problema no token salvo{accountLabel ? ` (${accountLabel})` : ''}:</strong> {tokenWarning}
            </div>
          )}

          {provider !== 'github' && (
            <>
              <div style={{ fontSize: 12, color: 'var(--muted)', padding: '10px 12px', borderRadius: 10, border: '1px solid #ab7bcd26', background: 'rgba(255,255,255,.02)', lineHeight: 1.6 }}>
                {provider === 'vercel' ? (
                  <>
                    1. Crie um <strong>Account Token</strong> em{' '}
                    <a href="https://vercel.com/account/tokens" target="_blank" rel="noopener noreferrer" style={{ color: 'var(--violet-light)', textDecoration: 'underline' }}>
                      vercel.com/account/tokens
                    </a>{' '}
                    (100 GB/mês grátis sem cartão).<br />
                    2. Em <strong>Scope</strong> escolha <code>Full Account</code> e em <strong>Expiration</strong> escolha <code>No Expiration</code>.<br />
                    <span style={{ color: '#facc15' }}>Importante:</span> NÃO cole chave <code>vck_...</code> do AI Gateway — ela só gera IA e dá erro <em>&quot;You don&apos;t have permission to create a project&quot;</em>.
                  </>
                ) : (
                  <>
                    Crie um Personal Access Token grátis em{' '}
                    <a href="https://app.netlify.com/user/applications" target="_blank" rel="noopener noreferrer" style={{ color: 'var(--violet-light)', textDecoration: 'underline' }}>
                      app.netlify.com/user/applications
                    </a>{' '}
                    (100 GB/mês grátis sem cartão).
                  </>
                )}
              </div>
              <input
                type="password"
                value={token}
                onChange={e => setToken(e.target.value)}
                placeholder={hasExistingToken[provider] ? `Token ${provider} já salvo (cole outro para trocar)` : `Cole seu token da ${provider}`}
                style={{ width: '100%', padding: '10px 12px', borderRadius: 10, border: '1px solid var(--border)', background: 'var(--ink)', color: 'var(--white)', fontSize: 13 }}
              />
            </>
          )}

          <div style={{ display: 'flex', flexDirection: 'column', gap: 6, marginTop: 2 }}>
            <span style={{ fontSize: 11.5, color: 'var(--muted)' }}>Tempo no ar antes de deletar automaticamente (libera cota de projetos):</span>
            <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
              {[
                { days: 7, label: '7 dias (recomendado)' },
                { days: 14, label: '14 dias' },
                { days: 30, label: '30 dias' },
                { days: 0, label: 'Sem expiração' },
              ].map(opt => (
                <button
                  key={opt.days}
                  type="button"
                  className={`seek-chip ${defaultTtlDays === opt.days ? 'active' : ''}`}
                  onClick={() => setDefaultTtlDays(opt.days)}
                >
                  {opt.label}
                </button>
              ))}
            </div>
          </div>

          <label style={{ display: 'inline-flex', alignItems: 'center', gap: 8, fontSize: 12.5, color: 'var(--white)', cursor: 'pointer', marginTop: 4 }}>
            <input type="checkbox" checked={autoPublish} onChange={e => setAutoPublish(e.target.checked)} />
            Publicar automático e já gerar a mensagem com link ao clicar em &quot;Gerar site&quot;
          </label>

          <label style={{ display: 'inline-flex', alignItems: 'center', gap: 8, fontSize: 12.5, color: 'var(--white)', cursor: 'pointer' }}>
            <input type="checkbox" checked={deleteLocalAfterPublish} onChange={e => setDeleteLocalAfterPublish(e.target.checked)} />
            Deletar cópia local do PC após publicar (mantém só o link leve)
          </label>

          {error && <p style={{ color: 'var(--danger)', fontSize: 12, margin: 0 }}>{error}</p>}

          <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 8, marginTop: 6 }}>
            <button type="button" className="button button-small button-primary" onClick={saveConfig} disabled={saving}>
              {saving ? 'Salvando...' : onSavedAndRetry ? 'Salvar e publicar' : 'Salvar configuração'}
            </button>
          </div>
        </div>
      </div>
    </div>
  )
}
