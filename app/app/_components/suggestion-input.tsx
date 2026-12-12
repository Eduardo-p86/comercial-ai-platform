'use client'

import { useEffect, useMemo, useRef, useState } from 'react'

interface Props {
  value: string
  onChange: (next: string) => void
  suggestions: string[]
  placeholder?: string
  showAllOnExactMatch?: boolean
  onEnterSubmit?: () => void
}

function normalize(s: string): string {
  return s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().trim()
}

export default function SuggestionInput({
  value,
  onChange,
  suggestions,
  placeholder,
  showAllOnExactMatch = true,
  onEnterSubmit,
}: Props) {
  const [open, setOpen] = useState(false)
  const [typedSinceOpen, setTypedSinceOpen] = useState(false)
  const [activeIdx, setActiveIdx] = useState(-1)
  const wrapRef = useRef<HTMLDivElement>(null)

  useEffect(() => {
    function handleOutside(e: MouseEvent) {
      if (wrapRef.current && !wrapRef.current.contains(e.target as Node)) {
        setOpen(false)
        setTypedSinceOpen(false)
        setActiveIdx(-1)
      }
    }
    document.addEventListener('mousedown', handleOutside)
    return () => document.removeEventListener('mousedown', handleOutside)
  }, [])

  const filtered = useMemo(() => {
    const q = normalize(value)
    if (!q) return suggestions.slice(0, 80)
    const exactMatch = suggestions.some(item => normalize(item) === q)
    if (showAllOnExactMatch && exactMatch && !typedSinceOpen) {
      return suggestions.slice(0, 80)
    }
    if (!typedSinceOpen && showAllOnExactMatch) {
      return suggestions.slice(0, 80)
    }
    const matches = suggestions.filter(item => normalize(item).includes(q))
    return (matches.length > 0 ? matches : suggestions).slice(0, 80)
  }, [value, suggestions, showAllOnExactMatch, typedSinceOpen])

  function pick(item: string) {
    onChange(item)
    setOpen(false)
    setTypedSinceOpen(false)
    setActiveIdx(-1)
  }

  return (
    <div ref={wrapRef} style={{ position: 'relative', width: '100%' }}>
      <div style={{ position: 'relative', display: 'flex', alignItems: 'center' }}>
        <input
          value={value}
          placeholder={placeholder}
          autoComplete="off"
          onFocus={() => {
            setOpen(true)
            setTypedSinceOpen(false)
            setActiveIdx(-1)
          }}
          onClick={() => {
            setOpen(true)
            setTypedSinceOpen(false)
          }}
          onChange={e => {
            onChange(e.target.value)
            setTypedSinceOpen(true)
            setOpen(true)
            setActiveIdx(-1)
          }}
          onKeyDown={e => {
            if (!open && (e.key === 'ArrowDown' || e.key === 'ArrowUp')) {
              setOpen(true)
              return
            }
            if (e.key === 'Escape') {
              setOpen(false)
              setTypedSinceOpen(false)
            } else if (e.key === 'ArrowDown') {
              e.preventDefault()
              setActiveIdx(i => (i + 1) % Math.max(1, filtered.length))
            } else if (e.key === 'ArrowUp') {
              e.preventDefault()
              setActiveIdx(i => (i <= 0 ? filtered.length - 1 : i - 1))
            } else if (e.key === 'Enter') {
              if (open && activeIdx >= 0 && filtered[activeIdx]) {
                e.preventDefault()
                pick(filtered[activeIdx])
              } else if (!open && onEnterSubmit) {
                onEnterSubmit()
              } else {
                setOpen(false)
              }
            }
          }}
          style={{ width: '100%', paddingRight: 34 }}
        />
        <button
          type="button"
          aria-label="Mostrar sugestões"
          tabIndex={-1}
          onClick={() => {
            setOpen(v => !v)
            setTypedSinceOpen(false)
          }}
          style={{
            position: 'absolute',
            right: 8,
            top: '50%',
            transform: 'translateY(-50%)',
            background: 'transparent',
            border: 'none',
            color: 'var(--muted)',
            cursor: 'pointer',
            padding: 4,
            display: 'inline-flex',
            alignItems: 'center',
            justifyContent: 'center',
          }}
        >
          <svg
            xmlns="http://www.w3.org/2000/svg"
            width="14"
            height="14"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="2"
            strokeLinecap="round"
            strokeLinejoin="round"
            style={{ transform: open ? 'rotate(180deg)' : 'none', transition: 'transform .15s' }}
          >
            <path d="m6 9 6 6 6-6" />
          </svg>
        </button>
      </div>

      {open && filtered.length > 0 && (
        <div
          role="listbox"
          style={{
            position: 'absolute',
            top: 'calc(100% + 6px)',
            left: 0,
            right: 0,
            zIndex: 60,
            maxHeight: 260,
            overflowY: 'auto',
            borderRadius: 10,
            border: '1px solid #b387d144',
            background: 'var(--panel, #140f1d)',
            boxShadow: '0 18px 42px rgba(0, 0, 0, 0.55)',
            padding: 5,
          }}
        >
          {filtered.map((item, idx) => {
            const isSelected = normalize(item) === normalize(value)
            const isActive = idx === activeIdx
            return (
              <button
                key={item}
                type="button"
                role="option"
                aria-selected={isSelected}
                onMouseDown={e => {
                  e.preventDefault()
                  pick(item)
                }}
                onMouseEnter={() => setActiveIdx(idx)}
                style={{
                  width: '100%',
                  textAlign: 'left',
                  padding: '8px 11px',
                  borderRadius: 7,
                  border: 'none',
                  cursor: 'pointer',
                  fontSize: 13,
                  fontFamily: 'inherit',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                  background: isActive || isSelected ? 'rgba(161, 119, 255, 0.18)' : 'transparent',
                  color: isSelected ? 'var(--violet-light)' : 'var(--white)',
                  fontWeight: isSelected ? 600 : 400,
                }}
              >
                <span>{item}</span>
                {isSelected && <span style={{ fontSize: 11, color: 'var(--violet-light)' }}>✓</span>}
              </button>
            )
          })}
        </div>
      )}
    </div>
  )
}
