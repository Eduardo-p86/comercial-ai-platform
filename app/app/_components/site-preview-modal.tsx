'use client'

import { useEffect, useRef, useState } from 'react'

interface Props {
  title: string
  html: string
  filename?: string
  onClose: () => void
}

export default function SitePreviewModal({ title, html, filename = 'site-preview', onClose }: Props) {
  const [viewport, setViewport] = useState<'desktop' | 'mobile'>('desktop')
  const iframeRef = useRef<HTMLIFrameElement>(null)

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose()
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [onClose])

  function downloadHtml() {
    const blob = new Blob([html], { type: 'text/html;charset=utf-8' })
    const url = URL.createObjectURL(blob)
    const a = document.createElement('a')
    a.href = url
    a.download = `${filename}.html`
    a.click()
    setTimeout(() => URL.revokeObjectURL(url), 1000)
  }

  function openInBlobTab() {
    const baseTag = `<base href="${window.location.origin}/"/>`
    const withBase = /<head>/i.test(html) ? html.replace(/<head>/i, `<head>${baseTag}`) : `${baseTag}${html}`
    const blob = new Blob([withBase], { type: 'text/html;charset=utf-8' })
    const url = URL.createObjectURL(blob)
    window.open(url, '_blank', 'noopener')
  }

  function printPdf() {
    iframeRef.current?.contentWindow?.focus()
    iframeRef.current?.contentWindow?.print()
  }

  return (
    <div
      style={{
        position: 'fixed',
        inset: 0,
        zIndex: 9999,
        background: 'rgba(8, 8, 12, 0.88)',
        backdropFilter: 'blur(8px)',
        display: 'flex',
        flexDirection: 'column',
      }}
      onClick={onClose}
    >
      <div
        onClick={e => e.stopPropagation()}
        style={{
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          gap: 12,
          padding: '12px 18px',
          background: 'var(--panel)',
          borderBottom: '1px solid var(--border)',
          flexWrap: 'wrap',
        }}
      >
        <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
          <strong style={{ fontSize: 14, color: 'var(--white)' }}>{title}</strong>
          <span className="seek-badge" style={{ fontSize: 11 }}>Prévia em memória (sem URL pública)</span>
        </div>

        <div style={{ display: 'flex', alignItems: 'center', gap: 6, flexWrap: 'wrap' }}>
          <button
            type="button"
            className={`seek-chip ${viewport === 'desktop' ? 'active' : ''}`}
            onClick={() => setViewport('desktop')}
          >
            Desktop
          </button>
          <button
            type="button"
            className={`seek-chip ${viewport === 'mobile' ? 'active' : ''}`}
            onClick={() => setViewport('mobile')}
          >
            Celular (390px)
          </button>
          <button type="button" className="button button-small button-glass" onClick={openInBlobTab}>
            Aba Blob (RAM)
          </button>
          <button type="button" className="button button-small button-glass" onClick={downloadHtml}>
            Baixar HTML offline
          </button>
          <button type="button" className="button button-small button-glass" onClick={printPdf}>
            Salvar PDF
          </button>
          <button type="button" className="button button-small button-primary" onClick={onClose}>
            Fechar
          </button>
        </div>
      </div>

      <div
        onClick={e => e.stopPropagation()}
        style={{
          flex: 1,
          display: 'flex',
          justifyContent: 'center',
          alignItems: 'stretch',
          padding: viewport === 'mobile' ? 20 : 0,
          overflow: 'hidden',
        }}
      >
        <iframe
          ref={iframeRef}
          srcDoc={html}
          title={`Prévia de ${title}`}
          sandbox="allow-scripts allow-same-origin allow-forms allow-popups allow-modals"
          style={{
            width: viewport === 'mobile' ? 390 : '100%',
            height: '100%',
            border: viewport === 'mobile' ? '10px solid #1b1b22' : 'none',
            borderRadius: viewport === 'mobile' ? 26 : 0,
            background: '#fff',
            boxShadow: viewport === 'mobile' ? '0 24px 80px rgba(0,0,0,.6)' : 'none',
          }}
        />
      </div>
    </div>
  )
}
