import React from 'react'

export default function Skeleton({ width = '100%', height = '20px', borderRadius = '8px', style = {} }) {
  return (
    <div style={{
      width,
      height,
      borderRadius,
      background: 'var(--surface-2)',
      position: 'relative',
      overflow: 'hidden',
      ...style
    }}>
      <div style={{
        position: 'absolute',
        top: 0,
        left: '-100%',
        width: '100%',
        height: '100%',
        background: 'linear-gradient(90deg, transparent, var(--shimmer-highlight), transparent)',
        animation: 'shimmer 2s infinite'
      }} />
    </div>
  )
}
