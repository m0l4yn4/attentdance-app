import { useEffect, useRef, useState } from 'react'

const VIEWPORT_OPTIONS = {
  // Starts the reveal once the element is roughly 20% into the viewport.
  rootMargin: '0px 0px -20% 0px',
  threshold: 0.01,
}

function useInViewport(options = VIEWPORT_OPTIONS) {
  const ref = useRef(null)
  const [isReady, setIsReady] = useState(false)
  const [isVisible, setIsVisible] = useState(true)

  useEffect(() => {
    const element = ref.current
    setIsReady(true)

    if (!element || !('IntersectionObserver' in window)) return undefined

    const observer = new IntersectionObserver(([entry]) => {
      setIsVisible(previous => previous === entry.isIntersecting ? previous : entry.isIntersecting)
    }, options)

    observer.observe(element)
    return () => observer.disconnect()
  }, [options])

  return [ref, isReady, isVisible]
}

/**
 * Reusable, viewport-aware entrance animation.
 *
 * Elements are visible by default, then Intersection Observer controls their
 * transform and opacity after mount. This keeps content usable if JavaScript
 * is unavailable, while allowing an element to animate again on scroll-up.
 */
export function Reveal({
  children,
  d = 0,
  y = 20,
  x = 0,
  variant = 'up',
  className = '',
  style,
}) {
  const [ref, isReady, isVisible] = useInViewport()
  const delay = Math.max(0, Number(d) || 0)

  return (
    <div
      ref={ref}
      className={[
        'scroll-reveal',
        `scroll-reveal--${variant}`,
        isReady && 'is-motion-ready',
        isVisible && 'is-visible',
        className,
      ].filter(Boolean).join(' ')}
      style={{
        '--reveal-delay': `${delay}s`,
        '--reveal-x': `${x}px`,
        '--reveal-y': `${y}px`,
        ...style,
      }}
    >
      {children}
    </div>
  )
}

/** Wrap repeated items to reveal them in a short, capped sequence. */
export function RevealList({ children, stagger = 0.07, variant = 'up', className = '' }) {
  return (
    <div className={className}>
      {Array.isArray(children) && children.map((child, index) => (
        <Reveal key={child?.key ?? index} d={Math.min(index, 8) * stagger} variant={variant}>
          {child}
        </Reveal>
      ))}
    </div>
  )
}

/** Animated counting number. */
export function Num({ n, color }) {
  const [ref, isReady, isVisible] = useInViewport()
  const [cur, setCur] = useState(0)
  const countedValue = useRef(null)

  useEffect(() => {
    if (!isReady || !isVisible || countedValue.current === n) return undefined
    const target = parseInt(n, 10)
    if (Number.isNaN(target)) {
      setCur(n)
      countedValue.current = n
      return undefined
    }

    countedValue.current = n
    let current = 0
    const step = Math.max(1, Math.ceil(target / 20))
    const interval = setInterval(() => {
      current = Math.min(current + step, target)
      setCur(current)
      if (current >= target) clearInterval(interval)
    }, 40)

    return () => clearInterval(interval)
  }, [isReady, isVisible, n])

  return (
    <div ref={ref} style={{ fontSize: 34, fontWeight: 700, letterSpacing: '-1.5px', color, fontFamily: 'monospace' }}>
      {typeof n === 'string' && n.includes('/') ? n : cur}
    </div>
  )
}

export default Reveal
