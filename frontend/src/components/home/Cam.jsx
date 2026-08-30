import React, { useEffect, useRef, useState } from 'react'

export default function Cam({ onScan, onClose }) {
  const vr = useRef(), cr = useRef(), sr = useRef(), lr = useRef(), alive = useRef(true)
  const [err, setErr] = useState('')
  
  useEffect(() => {
    alive.current = true
    const go = async () => {
      try {
        if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
          throw new Error('HTTPS_REQUIRED')
        }
        const stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: 'environment' } })
        if (!alive.current) { stream.getTracks().forEach(t => t.stop()); return }
        sr.current = stream; vr.current.srcObject = stream
        await vr.current.play().catch(e => { if (e.name !== 'AbortError') throw e })
        if (!alive.current) return
        const ctx = cr.current.getContext('2d', { willReadFrequently: true })
        lr.current = setInterval(async () => {
          if (!alive.current || vr.current?.readyState !== 4) return
          cr.current.width = vr.current.videoWidth; cr.current.height = vr.current.videoHeight
          ctx.drawImage(vr.current, 0, 0)
          try {
            const { default: jsQR } = await import('jsqr')
            const d = ctx.getImageData(0, 0, cr.current.width, cr.current.height)
            const code = jsQR(d.data, d.width, d.height, { inversionAttempts: 'dontInvert' })
            if (code?.data && alive.current) { clearInterval(lr.current); onScan(code.data) }
          } catch (_) { }
        }, 250)
      } catch (e) {
        console.error('cam:', e)
        if (e.message === 'HTTPS_REQUIRED') {
          setErr('ບໍ່ສາມາດໃຊ້ກ້ອງໄດ້: ລະບົບຕ້ອງການການເຊື່ອມຕໍ່ແບບປອດໄພ (HTTPS)')
        } else if (e.name === 'NotAllowedError' || e.name === 'PermissionDeniedError') {
          setErr('ບໍ່ສາມາດໃຊ້ກ້ອງໄດ້: ກະລຸນາອະນຸຍາດໃຫ້ເຂົ້າເຖິງກ້ອງຖ່າຍຮູບໃນບຣາວເຊີ')
        } else {
          setErr(`ບໍ່ສາມາດເປີດກ້ອງໄດ້: ${e.message || e.toString()}`)
        }
      }
    }
    go()
    return () => { alive.current = false; clearInterval(lr.current); sr.current?.getTracks().forEach(t => t.stop()) }
  }, [onScan])

  return (
    <div>
      <div style={{ position: 'relative', borderRadius: 14, overflow: 'hidden', background: '#000', aspectRatio: '4/3', display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center' }}>
        {err ? (
          <div style={{ padding: 20, color: 'var(--accent-rose)', textAlign: 'center', fontSize: 13 }}>
            <div style={{ fontSize: 32, marginBottom: 12 }}>⚠️</div>
            <div style={{ fontWeight: 600 }}>{err}</div>
          </div>
        ) : (
          <>
            <video ref={vr} playsInline muted style={{ width: '100%', height: '100%', objectFit: 'cover', display: 'block' }} />
            <canvas ref={cr} style={{ display: 'none' }} />
            <div style={{ position: 'absolute', inset: 0, display: 'flex', alignItems: 'center', justifyContent: 'center', pointerEvents: 'none' }}>
              <div style={{ position: 'relative', width: 180, height: 180 }}>
                {[{ top: 0, left: 0, borderTop: '3px solid var(--primary)', borderLeft: '3px solid var(--primary)', borderRadius: '8px 0 0 0' },
                { top: 0, right: 0, borderTop: '3px solid var(--primary)', borderRight: '3px solid var(--primary)', borderRadius: '0 8px 0 0' },
                { bottom: 0, left: 0, borderBottom: '3px solid var(--primary)', borderLeft: '3px solid var(--primary)', borderRadius: '0 0 0 8px' },
                { bottom: 0, right: 0, borderBottom: '3px solid var(--primary)', borderRight: '3px solid var(--primary)', borderRadius: '0 0 8px 0' }
                ].map((s, i) => <div key={i} style={{ position: 'absolute', width: 22, height: 22, ...s }} />)}
                <div style={{ position: 'absolute', left: 0, right: 0, height: 2, background: 'linear-gradient(90deg,transparent,var(--primary),var(--accent-cyan),transparent)', animation: 'scanbar 1.8s linear infinite', borderRadius: 2 }} />
              </div>
            </div>
          </>
        )}
      </div>
      <button onClick={onClose} style={{ marginTop: 8, width: '100%', padding: '9px', borderRadius: 10, fontSize: 13, fontWeight: 600, background: 'var(--rose-a10)', color: 'var(--accent-rose)', border: '1px solid var(--rose-a20)', cursor: 'pointer', fontFamily: 'inherit' }}>
        {err ? 'ປິດ' : '⏹ ປິດກ້ອງ'}
      </button>
    </div>
  )
}
