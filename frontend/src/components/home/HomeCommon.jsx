import React from 'react'

export const SM = {
  present: ['Present', 'var(--accent-green)', 'var(--green-a10)'],
  late: ['Late', 'var(--accent-amber)', 'var(--amber-a12)'],
  absent: ['Absent', 'var(--accent-rose)', 'var(--rose-a10)'],
  excused: ['Excused', 'var(--accent-cyan)', 'var(--cyan-a10)'],
  none: ['Not checked', 'var(--text-muted)', 'rgba(168,183,202,.18)'],
}

export function Badge({ s }) {
  const [label, color, bg] = SM[s] || SM.none
  return (
    <span style={{
      display: 'inline-flex',
      alignItems: 'center',
      minHeight: 24,
      fontSize: 11,
      fontWeight: 800,
      padding: '3px 10px',
      borderRadius: 999,
      color,
      background: bg,
      whiteSpace: 'nowrap',
      border: '1px solid color-mix(in srgb, currentColor 26%, transparent)'
    }}>
      {label}
    </span>
  )
}

export function SH({ icon, title }) {
  return (
    <div style={{ display: 'flex', alignItems: 'center', gap: 12, marginBottom: 28 }}>
      <div style={{
        width: 42,
        height: 42,
        borderRadius: 12,
        background: 'var(--primary-a10)',
        border: '1px solid var(--primary-a22)',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        fontSize: 19,
        color: 'var(--primary)',
        flexShrink: 0
      }}>{icon}</div>
      <h2 style={{ fontSize: 22, fontWeight: 800, margin: 0, color: 'var(--text-main)', lineHeight: 1.2 }}>{title}</h2>
    </div>
  )
}

export const COLS = [
  // Blues & Cyans
  '#3b82f6', '#2563eb', '#06b6d4', '#0891b2', '#38bdf8',
  // Greens & Teals
  '#10b981', '#059669', '#14b8a6', '#0d9488', '#4ade80',
  // Purples & Violets
  '#8b5cf6', '#7c3aed', '#a855f7', '#6366f1', '#c084fc',
  // Pinks & Roses
  '#f43f5e', '#e11d48', '#ec4899', '#db2777', '#f472b6',
  // Oranges & Ambers
  '#f59e0b', '#d97706', '#fb923c', '#ea580c', '#fbbf24',
  // Limes & Yellows
  '#84cc16', '#65a30d', '#22c55e', '#16a34a',
  // Slates & Roses (neutral-warm)
  '#64748b', '#7f6b9e', '#c2765a', '#5b8fa8',
]

export const SEC = (bg) => ({
  minHeight: 'calc(100dvh - 64px)',
  padding: '76px var(--page-gutter) 60px',
  background: bg || 'transparent',
  position: 'relative',
  zIndex: 1
})

export const W = { maxWidth: 1080, margin: '0 auto', width: '100%' }

export const card = {
  background: 'var(--surface-1)',
  border: '1px solid var(--border-soft)',
  borderRadius: 12,
  boxShadow: 'var(--shadow-panel)'
}

export const INP = {
  padding: '10px 14px',
  background: 'var(--surface-2)',
  border: '1px solid var(--border-soft)',
  borderRadius: 10,
  color: 'var(--text-main)',
  fontSize: 13,
  fontFamily: 'inherit',
  width: '100%'
}
