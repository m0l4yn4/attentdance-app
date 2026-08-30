import { useEffect, useRef, useState } from 'react'

function useVis(threshold = 0.05) {
  const ref = useRef()
  const [v, setV] = useState(false)
  useEffect(() => {
    const el = ref.current
    if (!el) return
    const io = new IntersectionObserver(
      ([e]) => { if (e.isIntersecting) { setV(true); io.unobserve(el) } },
      { threshold }
    )
    io.observe(el)
    return () => io.disconnect()
  }, [])
  return [ref, v]
}

/** Fade + slide-up on scroll into view */
export function Reveal({ children, d = 0, y = 24, x = 0 }) {
  const [ref, v] = useVis()
  return (
    <div
      ref={ref}
      style={{
        opacity: v ? 1 : 0,
        transform: v ? 'none' : `translate(${x}px, ${y}px)`,
        transition: `opacity .45s ${d}s cubic-bezier(0.16, 1, 0.3, 1), transform .45s ${d}s cubic-bezier(0.16, 1, 0.3, 1)`,
      }}
    >
      {children}
    </div>
  )
}

/** Animated counting number */
export function Num({ n, color }) {
  const [ref, v] = useVis()
  const [cur, setCur] = useState(0)
  useEffect(() => {
    if (!v) return
    const t = parseInt(n)
    if (isNaN(t)) { setCur(n); return }
    let c = 0
    const s = Math.max(1, Math.ceil(t / 20))
    const i = setInterval(() => { c = Math.min(c + s, t); setCur(c); if (c >= t) clearInterval(i) }, 40)
    return () => clearInterval(i)
  }, [v, n])
  return (
    <div ref={ref} style={{ fontSize: 34, fontWeight: 700, letterSpacing: '-1.5px', color, fontFamily: 'monospace' }}>
      {typeof n === 'string' && n.includes('/') ? n : cur}
    </div>
  )
}

export default Reveal
