import React, { useEffect, useRef, useState } from 'react'
import { LuTriangleAlert, LuUserCheck, LuUsers, LuClipboardList, LuCheck } from 'react-icons/lu'
import LoadingSpinner from '../LoadingSpinner'
import { SM, COLS, INP } from './HomeCommon'
import { toLocalDateString } from '../../utils/date'

const FOCUSABLE_SELECTOR = [
  'button:not([disabled])',
  'a[href]',
  'input:not([disabled])',
  'select:not([disabled])',
  'textarea:not([disabled])',
  '[tabindex]:not([tabindex="-1"])'
].join(', ')

export function ModalShell({ isOpen = true, onClose, labelledBy, describedBy, children }) {
  const overlayRef = useRef(null)
  const lastFocusedRef = useRef(null)

  useEffect(() => {
    if (!isOpen) return

    lastFocusedRef.current = document.activeElement

    const onKeyDown = (e) => {
      if (e.key === 'Escape') {
        e.preventDefault()
        onClose?.()
        return
      }
      if (e.key !== 'Tab') return

      const el = overlayRef.current
      if (!el) return

      const nodes = el.querySelectorAll(FOCUSABLE_SELECTOR)
      if (!nodes.length) {
        e.preventDefault()
        el.focus()
        return
      }

      const first = nodes[0]
      const last = nodes[nodes.length - 1]
      const active = document.activeElement

      if (e.shiftKey && active === first) {
        e.preventDefault()
        last.focus()
      } else if (!e.shiftKey && active === last) {
        e.preventDefault()
        first.focus()
      }
    }

    document.addEventListener('keydown', onKeyDown)
    return () => {
      document.removeEventListener('keydown', onKeyDown)
      if (lastFocusedRef.current && typeof lastFocusedRef.current.focus === 'function') {
        lastFocusedRef.current.focus()
      }
    }
  }, [isOpen, onClose])

  if (!isOpen) return null

  return (
    <div
      ref={overlayRef}
      onClick={e => e.target === e.currentTarget && onClose?.()}
      role="dialog"
      aria-modal="true"
      aria-labelledby={labelledBy}
      aria-describedby={describedBy}
      tabIndex={-1}
      className="animate-fade-in"
      style={{ position:'fixed',inset:0,zIndex:9999,display:'flex',alignItems:'center',justifyContent:'center',padding:16,background:'var(--overlay)',backdropFilter:'blur(8px)' }}
    >
      {children}
    </div>
  )
}

export function ConfirmModal({ isOpen, onClose, onConfirm, session }) {
  return (
    <ModalShell
      isOpen={isOpen}
      onClose={onClose}
      labelledBy="confirm-modal-title"
      describedBy="confirm-modal-description"
    >
      <div style={{ width:'100%',maxWidth:360,background:'var(--surface-1)',border:'1px solid var(--rose-a20)',borderRadius:20,padding:28,position:'relative',animation:'popIn .3s cubic-bezier(0.16, 1, 0.3, 1)', textAlign: 'center', boxShadow:'var(--shadow-panel)' }}>
        <div style={{ position:'absolute',top:0,left:0,right:0,height:2,background:'linear-gradient(90deg,transparent,var(--accent-rose),#c0392b,transparent)',borderRadius:'20px 20px 0 0' }}/>
        <button type="button" onClick={onClose} aria-label="ປິດ modal" style={{ position:'absolute',top:14,right:14,width:30,height:30,borderRadius:'50%',background:'var(--surface-2)',border:'1px solid var(--border-soft)',color:'var(--text-muted)',cursor:'pointer',fontSize:14,display:'inline-flex',alignItems:'center',justifyContent:'center',padding:0,flexShrink:0,boxSizing:'border-box',transition:'background .2s' }}>✕</button>
        <div style={{ width: 64, height: 64, borderRadius: '50%', background: 'var(--rose-a10)', display: 'flex', alignItems: 'center', justifyContent: 'center', margin: '0 auto 16px', color: 'var(--accent-rose)' }}>
          <LuTriangleAlert size={32} />
        </div>
        <h2 id="confirm-modal-title" style={{ fontSize:18,fontWeight:700,marginBottom:8,color:'var(--text-main)' }}>ແນ່ໃຈບໍ່?</h2>
        <p id="confirm-modal-description" style={{ fontSize:14,color:'var(--secondary-text)',marginBottom:24, lineHeight: 1.5 }}>
          ຕ້ອງການບັນທຶກຄົນຂາດສຳລັບຊ່ວງ <strong style={{color: 'var(--accent-rose)'}}>{session === 'morning' ? 'ຕອນເຊົ້າ' : 'ຕອນສວາຍ'}</strong> ທັນທີບໍ່? ການກະທຳນີ້ບໍ່ສາມາດແກ້ໄຂໄດ້.
        </p>
        <div style={{ display:'flex',gap:12 }}>
          <button type="button" onClick={onClose} style={{ flex: 1, padding:'10px 0',borderRadius:12,fontSize:14,fontWeight:600,background:'var(--surface-2)',color:'var(--secondary-text)',border:'1px solid var(--border-soft)',cursor:'pointer',fontFamily:'inherit', transition: 'all .2s' }}>ຍົກເລີກ</button>
          <button type="button" onClick={() => { onConfirm(); onClose(); }} style={{ flex: 1, padding:'10px 0',borderRadius:12,fontSize:14,fontWeight:600,background:'linear-gradient(135deg,var(--accent-rose),#c0392b)',color:'var(--text-on-primary)',border:'none',cursor:'pointer',fontFamily:'inherit',boxShadow:'0 4px 16px var(--rose-a25)', transition: 'all .2s' }}>ຢືນຢັນ</button>
        </div>
      </div>
    </ModalShell>
  )
}

export function AddModal({ members, onSave, onClose }) {
  const getNext = () => {
    let max = 0
    members.forEach(m => {
      const match = m.studentId?.match(/^STU(\d+)$/)
      if (match) max = Math.max(max, parseInt(match[1]))
    })
    return `STU${String(max + 1).padStart(3, '0')}`
  }
  const nextId = getNext()

  const [f, setF] = useState({ name:'',password:'',phone:'' })
  const [err, setErr] = useState(''); const [ld, setLd] = useState(false)
  const r2=useRef(), r3=useRef(), r4=useRef()
  const set = (k,v) => setF(p=>({...p,[k]:v}))
  
  const save = async () => {
    if (!f.name||!f.password) { setErr('ກະລຸນາໃສ່ຂໍ້ມູນໃຫ້ຄົບ'); return }
    if (f.password.length < 6) { setErr('ລະຫັດຜ່ານຕ້ອງມີຢ່າງໜ້ອຍ 6 ຕົວ'); return }
    setLd(true); setErr('')
    try { await onSave(f); onClose() } catch(e) { setErr(e.response?.data?.error||'ເກີດຂໍ້ຜິດພາດ') } finally { setLd(false) }
  }

  return (
    <ModalShell
      onClose={onClose}
      labelledBy="add-member-modal-title"
      describedBy="add-member-modal-description"
    >
      <div style={{ width:'100%',maxWidth:420,background:'var(--surface-1)',border:'1px solid rgba(23,158,143,0.2)',borderRadius:20,padding:28,position:'relative',animation:'popIn .3s cubic-bezier(0.16, 1, 0.3, 1)',boxShadow:'var(--shadow-panel)' }}>
        <div style={{ position:'absolute',top:0,left:0,right:0,height:2,background:'linear-gradient(90deg,transparent,var(--primary),var(--accent-cyan),transparent)',borderRadius:'20px 20px 0 0' }}/>
        <button type="button" onClick={onClose} aria-label="ປິດ modal" tabIndex={-1} style={{ position:'absolute',top:14,right:14,width:32,height:32,borderRadius:10,background:'var(--surface-2)',border:'1px solid var(--border-soft)',color:'var(--text-muted)',cursor:'pointer',fontSize:14,display:'inline-flex',alignItems:'center',justifyContent:'center',padding:0,flexShrink:0,boxSizing:'border-box',transition:'all .2s' }}>✕</button>
        <h2 id="add-member-modal-title" style={{ fontSize:17,fontWeight:700,marginBottom:4,color:'var(--text-main)' }}>ເພີ່ມສະມາຊິກ</h2>
        <p id="add-member-modal-description" style={{ fontSize:12,color:'var(--secondary-text)',marginBottom:20 }}>Admin ເພີ່ມໂດຍກົງ — approved ທັນທີ</p>
        <div style={{ display:'flex',flexDirection:'column',gap:11 }}>
          <div>
            <div style={{ fontSize:11,fontWeight:600,color:'var(--secondary-text)',marginBottom:5 }}>ລະຫັດສະມາຊິກ (ອັດຕະໂນມັດ)</div>
            <div style={{ ...INP, background:'var(--surface-3)', color:'var(--text-muted)', border:'1px dashed var(--border-strong)' }}>{nextId}</div>
          </div>
          <div><div style={{ fontSize:11,fontWeight:600,color:'var(--secondary-text)',marginBottom:5 }}>ຊື່-ນາມສະກຸນ</div><input autoFocus ref={r2} style={INP} value={f.name} onChange={e=>set('name',e.target.value)} onKeyDown={e=>e.key==='Enter'&&r3.current.focus()} placeholder="ຊື່ ນາມສະກຸນ"/></div>
          <div><div style={{ fontSize:11,fontWeight:600,color:'var(--secondary-text)',marginBottom:5 }}>ລະຫັດຜ່ານ</div><input ref={r3} style={INP} type="password" value={f.password} onChange={e=>set('password',e.target.value)} onKeyDown={e=>e.key==='Enter'&&r4.current.focus()} placeholder="ຕັ້ງລະຫັດ"/></div>
          <div><div style={{ fontSize:11,fontWeight:600,color:'var(--secondary-text)',marginBottom:5 }}>ເບີໂທ</div><input ref={r4} style={INP} value={f.phone} onChange={e=>set('phone',e.target.value)} onKeyDown={e=>e.key==='Enter'&&save()} placeholder="020-xxx"/></div>
        </div>
        {err&&<div style={{ marginTop:12,fontSize:13,color:'var(--accent-rose)',padding:'8px 12px',borderRadius:8,background:'var(--rose-a8)', border:'1px solid var(--rose-a20)' }}>{err}</div>}
        <div style={{ display:'flex',gap:8,marginTop:18,justifyContent:'flex-end' }}>
          <button type="button" onClick={onClose} style={{ padding:'8px 16px',borderRadius:9,fontSize:13,fontWeight:600,background:'var(--surface-2)',color:'var(--secondary-text)',border:'1px solid var(--border-soft)',cursor:'pointer',fontFamily:'inherit' }}>ຍົກເລີກ</button>
          <button type="button" onClick={save} disabled={ld} style={{ padding:'8px 18px',borderRadius:9,fontSize:13,fontWeight:600,background:'var(--primary)',color:'var(--text-on-primary)',border:'none',cursor:ld?'default':'pointer',opacity:ld?0.7:1,fontFamily:'inherit',display:'flex',alignItems:'center',gap:6,boxShadow:'var(--shadow-action)' }}>{ld?<><LoadingSpinner size={14} color="currentColor" /> ບັນທຶກ...</>:'+ ເພີ່ມ'}</button>
        </div>
      </div>
    </ModalShell>
  )
}

export function EditModal({ member, onSave, onClose }) {
  const [f, setF] = useState({ name:member.name,password:'',phone:member.phone||'' })
  const [err, setErr] = useState(''); const [ld, setLd] = useState(false)
  const r1=useRef(), r2=useRef(), r3=useRef()
  const set = (k,v) => setF(p=>({...p,[k]:v}))

  useEffect(() => {
    if (r1.current) {
      r1.current.focus()
    }
  }, [])

  const save = async () => {
    if (!f.name) { setErr('ກະລຸນາໃສ່ຊື່'); return }
    if (f.password && f.password.length < 6) {
      setErr('ລະຫັດຜ່ານໃໝ່ຕ້ອງມີຢ່າງໜ້ອຍ 6 ຕົວ'); return
    }
    setLd(true); setErr('')
    try {
      // Don't send password if it's empty (means keep existing)
      const dataToSend = { name: f.name, phone: f.phone }
      if (f.password) dataToSend.password = f.password
      await onSave(dataToSend); onClose()
    } catch(e) { setErr(e.response?.data?.error||'ເກີດຂໍ້ຜິດພາດ') } finally { setLd(false) }
  }

  return (
    <ModalShell
      onClose={onClose}
      labelledBy="edit-member-modal-title"
      describedBy="edit-member-modal-description"
    >
      <div style={{ width:'100%',maxWidth:420,background:'var(--surface-1)',border:'1px solid rgba(23,158,143,0.2)',borderRadius:20,padding:28,position:'relative',animation:'popIn .3s cubic-bezier(0.16, 1, 0.3, 1)',boxShadow:'var(--shadow-panel)' }}>
        <div style={{ position:'absolute',top:0,left:0,right:0,height:2,background:'linear-gradient(90deg,transparent,var(--primary),var(--accent-cyan),transparent)',borderRadius:'20px 20px 0 0' }}/>
        <button type="button" onClick={onClose} aria-label="ປິດ modal" tabIndex={-1} style={{ position:'absolute',top:14,right:14,width:32,height:32,borderRadius:10,background:'var(--surface-2)',border:'1px solid var(--border-soft)',color:'var(--text-muted)',cursor:'pointer',fontSize:14,display:'inline-flex',alignItems:'center',justifyContent:'center',padding:0,flexShrink:0,boxSizing:'border-box',transition:'all .2s' }}>✕</button>
        <h2 id="edit-member-modal-title" style={{ fontSize:17,fontWeight:700,marginBottom:4,color:'var(--text-main)' }}>ແກ້ໄຂສະມາຊິກ</h2>
        <p id="edit-member-modal-description" style={{ fontSize:12,color:'var(--secondary-text)',marginBottom:20 }}>{member.studentId}</p>
        <div style={{ display:'flex',flexDirection:'column',gap:11 }}>
          <div><div style={{ fontSize:11,fontWeight:600,color:'var(--secondary-text)',marginBottom:5 }}>ຊື່-ນາມສະກຸນ</div><input ref={r1} style={INP} value={f.name} onChange={e=>set('name',e.target.value)} onKeyDown={e=>{ if(e.key==='Enter') { e.preventDefault(); r2.current?.focus(); } }}/></div>
          <div><div style={{ fontSize:11,fontWeight:600,color:'var(--secondary-text)',marginBottom:5 }}>ລະຫັດຜ່ານໃໝ່</div><input ref={r2} style={INP} type="password" value={f.password} onChange={e=>set('password',e.target.value)} onKeyDown={e=>{ if(e.key==='Enter') { e.preventDefault(); r3.current?.focus(); } }} placeholder="ປ່ອຍວ່າງຖ້າບໍ່ປ່ຽນ"/></div>
          <div><div style={{ fontSize:11,fontWeight:600,color:'var(--secondary-text)',marginBottom:5 }}>ເບີໂທ</div><input ref={r3} style={INP} value={f.phone} onChange={e=>set('phone',e.target.value)} onKeyDown={e=>{ if(e.key==='Enter') { e.preventDefault(); save(); } }}/></div>
          <div>
            <div style={{ fontSize:11,fontWeight:600,color:'var(--secondary-text)',marginBottom:8 }}>ສີໂປຣໄຟລ໌</div>
            <div style={{ display:'flex',alignItems:'center',gap:10 }}>
              <div style={{ width:34,height:34,borderRadius:10,background:member.color||COLS[0],flexShrink:0,boxShadow:'0 0 0 2px var(--border-strong)' }} />
              <span style={{ fontSize:11,color:'var(--text-muted)',fontStyle:'italic' }}>ສີຖືກກຳນົດອັດຕະໂນມັດ · ບໍ່ສາມາດປ່ຽນໄດ້</span>
            </div>
          </div>
        </div>
        {err&&<div style={{ marginTop:12,fontSize:13,color:'var(--accent-rose)',padding:'8px 12px',borderRadius:8,background:'var(--rose-a8)', border:'1px solid var(--rose-a20)' }}>{err}</div>}
        <div style={{ display:'flex',gap:8,marginTop:18,justifyContent:'flex-end' }}>
          <button type="button" onClick={onClose} style={{ padding:'8px 16px',borderRadius:9,fontSize:13,fontWeight:600,background:'var(--surface-2)',color:'var(--secondary-text)',border:'1px solid var(--border-soft)',cursor:'pointer',fontFamily:'inherit' }}>ຍົກເລີກ</button>
          <button type="button" onClick={save} disabled={ld} style={{ padding:'8px 18px',borderRadius:9,fontSize:13,fontWeight:600,background:'var(--primary)',color:'var(--text-on-primary)',border:'none',cursor:ld?'default':'pointer',opacity:ld?0.7:1,fontFamily:'inherit',display:'flex',alignItems:'center',gap:6,boxShadow:'var(--shadow-action)' }}>{ld?<><LoadingSpinner size={14} color="currentColor" /> ບັນທຶກ...</>:'💾 ບັນທຶກ'}</button>
        </div>
      </div>
    </ModalShell>
  )
}

export function ToastStack({ toasts }) {
  if (!toasts.length) return null
  const C = { 
    success: ['var(--green-a10)','var(--green-a20)','var(--accent-green)'], 
    warning: ['var(--amber-a12)','var(--amber-a20)','var(--accent-amber)'], 
    error: ['var(--rose-a10)','var(--rose-a25)','var(--accent-rose)'] 
  }
  
  return (
    <div style={{ position:'fixed',bottom:80,right:20,zIndex:500,display:'flex',flexDirection:'column',gap:8,maxWidth:320,width:'calc(100vw - 40px)' }}>
      {toasts.map(t=>{ 
        const [bg,bd,c]=C[t.type]||C.success; 
        return(
          <div key={t.id} style={{ background:'var(--surface-1)',border:`1px solid ${bd}`,borderRadius:12,padding:'11px 16px',fontSize:13,color:'var(--text-soft)',boxShadow:'var(--shadow-toast)',animation:'slideInR 0.3s cubic-bezier(0.16, 1, 0.3, 1)',display:'flex',alignItems:'center',gap:8 }}>
            <span style={{ width:6,height:6,borderRadius:'50%',background:c,boxShadow:`0 0 6px ${c}` }}/>
            <span style={{ color:c,fontWeight:700 }}>{t.msg}</span>
          </div>
        )
      })}
    </div>
  )
}
