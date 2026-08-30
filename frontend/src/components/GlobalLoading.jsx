import React from 'react'
import LoadingSpinner from './LoadingSpinner'

export default function GlobalLoading({ message = 'ກຳລັງປະມວນຜົນ...' }) {
  return (
    <div style={{
      position: 'fixed',
      inset: 0,
      zIndex: 99999,
      display: 'flex',
      flexDirection: 'column',
      alignItems: 'center',
      justifyContent: 'center',
      background: 'color-mix(in srgb, var(--bg-app) 85%, transparent)',
      backdropFilter: 'blur(12px)',
      color: 'var(--text-soft)',
      animation: 'fadeIn .3s ease'
    }}>
      <div style={{
        background: 'var(--surface-1)',
        border: '1px solid var(--border-soft)',
        borderRadius: 24,
        padding: '36px 48px',
        display: 'flex',
        flexDirection: 'column',
        alignItems: 'center',
        gap: 16,
        boxShadow: 'var(--shadow-elevated)',
        animation: 'scaleIn .35s cubic-bezier(0.16, 1, 0.3, 1)'
      }}>
        <div style={{
          width: 64,
          height: 64,
          borderRadius: 20,
          background: 'var(--primary-alpha-8)',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          border: '1px solid var(--primary-alpha-18)',
          boxShadow: '0 0 32px var(--primary-alpha-10)'
        }}>
          <LoadingSpinner size={32} color="var(--primary)" />
        </div>
        <p style={{
          fontSize: 16,
          fontWeight: 600,
          margin: 0,
          letterSpacing: '0.5px',
          color: 'var(--text-soft)'
        }}>
          {message}
        </p>
      </div>
    </div>
  )
}
