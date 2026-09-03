import React, { useEffect, useState } from 'react'
import { QrCode, Sun, CloudSun, RefreshCw, Check, ClipboardList, Lock, CheckCircle2, Target } from 'lucide-react'
import QRCode from 'qrcode'
import { Reveal } from '../Reveal'
import LoadingSpinner from '../LoadingSpinner'
import { SH, SEC, W, card, INP } from './HomeCommon'
import api from '../../api/client'
import AdminScannerSection from './AdminScannerSection'

export default function QRSection({
  qrRef,
  qrSess,
  qrStat,
  qrTok,
  clock,
  user,
  today,
  act,
  members,
  headLoading,
  markAbsentLd,
  markedSessions,
  genQR,
  headSignIn,
  markAbsent,
  setViewImage,
  toast
}) {
  const [activeEvent, setActiveEvent] = useState(null)
  const [activeEventToken, setActiveEventToken] = useState(null)

  const checkActiveEvent = async () => {
    try {
      const { data } = await api.get('/events/active')
      if (data.active && data.event) {
        setActiveEvent(data.event)
        setActiveEventToken(data.token)
      } else {
        setActiveEvent(null)
        setActiveEventToken(null)
      }
    } catch (err) {
      console.error(err)
    }
  }

  useEffect(() => {
    genQR(qrSess)
    checkActiveEvent()
    const timer = setInterval(checkActiveEvent, 30000) // check every 30 seconds
    return () => clearInterval(timer)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  useEffect(() => {
    if (activeEvent && activeEventToken && qrRef.current) {
      // Draw Event QR to Canvas
      const payload = JSON.stringify({
        type: 'event_qr',
        eventId: activeEvent.id,
        roomId: user?.roomId
      })
      QRCode.toCanvas(qrRef.current, payload, {
        width: 240,
        margin: 2,
        color: { dark: '#0f172a', light: '#ffffff' }
      })
    } else if (!activeEvent) {
      genQR(qrSess)
    }
  }, [activeEvent, activeEventToken, qrSess])

  const presentToday = act.filter(r => r.session === qrSess && r.date === today && (r.status === 'present' || r.status === 'late'))
  const isAttendanceClosed = qrStat.open !== true
  const isAdminChecked = user?.adminName && act.some(r => r.member?.name?.trim().toLowerCase() === user.adminName?.trim().toLowerCase() && r.date === today && r.session === qrSess)
  const isHeadSignInDisabled = headLoading || isAttendanceClosed || !user?.adminName || isAdminChecked

  return (
    <section id="qr" style={SEC('var(--primary-a3)')}>
      <div style={W}>
        <Reveal><SH icon={<QrCode size={20} />} title="ສ້າງ QR Code"/></Reveal>
        <div style={{display:'grid',gridTemplateColumns:'repeat(auto-fit,minmax(min(100%, 300px),1fr))',gap:16}}>
          <Reveal d={0}>
            <div style={{...card,padding:28,textAlign:'center'}}>
              {!activeEvent && <div style={{display:'flex',gap:8,justifyContent:'center',marginBottom:16,flexWrap:'wrap'}}>
                {['morning','afternoon'].map(s=>(
                  <button key={s} onClick={()=>genQR(s)} style={{minWidth:132,padding:'9px 16px',borderRadius:8,fontSize:13,fontWeight:700,cursor:'pointer',border:qrSess===s?'1px solid var(--primary)':'1px solid var(--border-soft)',fontFamily:'inherit',background:qrSess===s?'var(--primary)':'var(--surface-2)',color:qrSess===s?'var(--text-on-primary)':'var(--secondary-text)',boxShadow:'none',transition:'background-color .2s, border-color .2s, color .2s',display:'inline-flex',alignItems:'center',justifyContent:'center',gap:6}}
                    onMouseEnter={e=>{if(qrSess!==s)e.currentTarget.style.background='var(--surface-3)'}}
                    onMouseLeave={e=>{if(qrSess!==s)e.currentTarget.style.background='var(--surface-2)'}}>
                    {s==='morning' ? <><Sun size={14} /> ຕອນເຊົ້າ</> : <><CloudSun size={14} /> ຕອນສວາຍ</>}
                  </button>
                ))}
              </div>}

              {activeEvent ? (
                <div style={{
                  padding: '10px 14px',
                  borderRadius: 12,
                  marginBottom: 18,
                  fontSize: 13,
                  fontWeight: 700,
                  background: 'var(--primary-alpha-12)',
                  border: '1px solid var(--primary-alpha-22)',
                  color: 'var(--primary)',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  gap: 8
                }}>
                  <Target size={18} />
                  <span>Event ກຳລັງດຳເນີນການ: <strong>{activeEvent.title}</strong> ({activeEvent.startTime} - {activeEvent.endTime})</span>
                </div>
              ) : (
                <div style={{
                  padding:'8px 14px',
                  borderRadius:10,
                  marginBottom:18,
                  fontSize:12,
                  fontWeight:600,
                  background: qrStat.open ? 'var(--green-a10)' : 'var(--rose-a10)',
                  border: `1px solid ${qrStat.open ? 'var(--green-a20)' : 'var(--rose-a25)'}`,
                  color: qrStat.open ? 'var(--accent-green)' : 'var(--accent-rose)'
                }}>
                  {qrStat.open ? (
                    <div>
                      <div style={{display:'flex',alignItems:'center',justifyContent:'center',gap:4}}>
                        <CheckCircle2 size={14} /> ເປີດຮັບ · {qrSess==='morning'?'ຕົງ ≤08:40 / ຊ້າ ≤09:00':'ຕົງ ≤13:40 / ຊ້າ ≤14:00'}
                      </div>
                      {qrStat.reason && (
                        <div style={{marginTop:6, fontSize:11, color:'var(--primary)', borderTop:'1px dashed var(--primary-a22)', paddingTop:4}}>
                          ℹ️ {qrStat.reason}
                        </div>
                      )}
                    </div>
                  ) : (
                    <div style={{display:'flex',alignItems:'center',justifyContent:'center',gap:4}}>
                      <Lock size={14} /> {qrStat.reason}
                    </div>
                  )}
                </div>
              )}

              <div style={{display:'flex',justifyContent:'center',marginBottom:18}}>
                <div style={{background:'var(--surface-1)',borderRadius:16,padding:14,boxShadow:'0 0 0 1px var(--primary-a22),0 0 28px var(--primary-a12)',position:'relative',overflow:'hidden'}}>
                  {(activeEvent || qrStat.open) && <div style={{position:'absolute',top:0,left:0,right:0,height:2,background:'linear-gradient(90deg,transparent,var(--primary),var(--accent-cyan),transparent)',animation:'scanbar 2.4s linear infinite',pointerEvents:'none'}}/>}
                  <canvas ref={qrRef} style={{display: (activeEvent || qrStat.open) ? 'block' : 'none'}}/>
                  {!activeEvent && !qrStat.open && (
                    <div style={{width: 220, height: 220, display:'flex',flexDirection:'column',alignItems:'center',justifyContent:'center',background:'var(--surface-2)',borderRadius:12,border:'2px dashed var(--border-strong)'}}>
                      <Lock size={32} style={{color:'var(--secondary-text)',marginBottom:8}} />
                      <span style={{fontSize:13,color:'var(--secondary-text)',fontWeight:700,textAlign:'center'}}>ປິດຮັບສະແກນແລ້ວ</span>
                    </div>
                  )}
                </div>
              </div>

              <div style={{fontSize:40,fontWeight:700,letterSpacing:'-3px',fontFamily:'monospace',color:'var(--text-main)',marginBottom:14}}>{clock}</div>
              
              <button onClick={()=>genQR(qrSess)} style={{padding:'8px 18px',borderRadius:10,fontSize:13,fontWeight:600,background:'var(--surface-2)',color:'var(--secondary-text)',border:'1px solid var(--border-soft)',cursor:'pointer',fontFamily:'inherit',transition:'all .15s',display:'inline-flex',alignItems:'center',gap:6}}
                onMouseEnter={e=>{e.currentTarget.style.background='var(--surface-3)';e.currentTarget.style.color='var(--text-main)'}}
                onMouseLeave={e=>{e.currentTarget.style.background='var(--surface-2)';e.currentTarget.style.color='var(--secondary-text)'}}>
                <RefreshCw size={14} /> ສ້າງໃໝ່
              </button>

              <div style={{marginTop:24, paddingTop:24, borderTop:'1px solid var(--border-soft)'}}>
                <div style={{fontSize:11, fontWeight:700, color:'var(--secondary-text)', textAlign:'left', marginBottom:8, marginLeft:4, textTransform:'uppercase', letterSpacing:'0.5px'}}>ເຊັກຊື່ຫົວໜ້າຫ້ອງ (Admin)</div>
                <div style={{display:'flex', gap:8, alignItems:'center'}}>
                  <div style={{...INP, flex:1, color: user?.adminName ? 'var(--text-main)' : 'var(--accent-rose)', background:'var(--surface-2)', cursor:'not-allowed'}}>
                    {user?.adminName || 'ກະລຸນາແຈ້ງ Super Admin ໃຫ້ຕັ້ງຊື່'}
                  </div>
                  <button 
                    onClick={headSignIn} 
                    disabled={isHeadSignInDisabled}
                    title={isAttendanceClosed ? qrStat.reason : ''}
                    style={{padding:'0 16px', height:40, borderRadius:10, background:'var(--primary)', color:'var(--text-on-primary)', border:'none', cursor:isHeadSignInDisabled?'default':'pointer', fontSize:13, fontWeight:700, transition:'all .2s', opacity:isHeadSignInDisabled?0.5:1, boxShadow:'var(--shadow-action)'}}
                  >
                    {headLoading ? <LoadingSpinner size={16} color="var(--text-on-primary)" /> : isAdminChecked ? '✓ ເຊັກແລ້ວ' : isAttendanceClosed ? 'ປິດເຊັກຊື່' :
                     (user?.adminName && act.some(r => r.member?.name?.trim().toLowerCase() === user.adminName?.trim().toLowerCase() && r.date === today && r.session === qrSess)) ? '✓ ເຊັກແລ້ວ' : '✓ ເຊັກຊື່'}
                  </button>
                </div>
                <div style={{marginTop:12, display:'flex', justifyContent:'flex-end'}}>
                  {(() => {
                    const sessionRecs = act.filter(r => r.session === qrSess && r.date === today);
                    const hasAbsents = sessionRecs.some(r => r.status === 'absent');
                    const isAllChecked = members.length > 0 && sessionRecs.length >= members.length;
                    const isMarked = markedSessions[qrSess] || hasAbsents || isAllChecked;
                    const isDisabled = markAbsentLd || isMarked || isAttendanceClosed;
                    
                    return (
                      <button 
                        onClick={markAbsent} 
                        disabled={isDisabled}
                        title={isAttendanceClosed ? qrStat.reason : ''}
                        style={{
                          padding:'8px 16px', borderRadius:10, fontSize:12, fontWeight:600, 
                          background: isDisabled ? 'var(--surface-2)' : 'var(--rose-a10)', 
                          color: isDisabled ? 'var(--text-muted)' : 'var(--accent-rose)', 
                          border: isDisabled ? '1px solid var(--border-soft)' : '1px solid var(--rose-a20)', 
                          cursor: isDisabled ? 'default' : 'pointer', 
                          fontFamily:'inherit', transition:'all .15s',
                          opacity: isDisabled ? 0.7 : 1,
                          display: 'inline-flex', alignItems: 'center', gap: 6
                        }}
                        onMouseEnter={e=>{if(!isDisabled) e.currentTarget.style.background='var(--rose-a20)'}}
                        onMouseLeave={e=>{if(!isDisabled) e.currentTarget.style.background='var(--rose-a10)'}}
                      >
                        {markAbsentLd ? <><LoadingSpinner size={14} color="currentColor" /> ກຳລັງບັນທຶກ...</> : 
                         isMarked ? <><Check size={14} /> ໄດ້ບັນທຶກລາຍຊື່ໄປແລ້ວ</> :
                         <><ClipboardList size={14} /> ບັນທຶກຄົນຂາດທັນທີ (ຊ່ວງ{qrSess==='morning'?'ເຊົ້າ':'ສວາຍ'})</>}
                      </button>
                    )
                  })()}
                </div>
              </div>
            </div>
          </Reveal>

          <Reveal d={.1}>
            <div style={{...card,padding:20}}>
              <div style={{fontSize:10,fontWeight:700,color:'var(--secondary-text)',textTransform:'uppercase',letterSpacing:'1px',marginBottom:14}}>ມາຮຽນມື້ນີ້ ({presentToday.length})</div>
              {presentToday.slice(0,8).map((r,i)=>(
                <div key={r.id || r.member?.id || i} style={{display:'flex',alignItems:'center',gap:10,padding:'9px 0',borderBottom:i<Math.min(7,presentToday.length-1)?'1px solid var(--border-soft)':'none'}}>
                  {r.member?.avatar ? (
                    <img src={r.member.avatar} onClick={()=>setViewImage(r.member.avatar)} style={{width:32,height:32,borderRadius:'50%',objectFit:'cover',flexShrink:0,cursor:'pointer'}} alt=""/>
                  ) : (
                    <div style={{width:32,height:32,borderRadius:'50%',flexShrink:0,display:'flex',alignItems:'center',justifyContent:'center',fontSize:12,fontWeight:700,background:r.member?.color?r.member.color+'18':'var(--primary-a18)',color:r.member?.color||'var(--primary)'}}>
                      {r.member?.name?.[0]||'?'}
                    </div>
                  )}
                  <div style={{flex:1,minWidth:0}}>
                    <div style={{fontSize:13,fontWeight:600,color:'var(--text-main)',overflow:'hidden',textOverflow:'ellipsis',whiteSpace:'nowrap'}}>{r.member?.name}</div>
                    <div style={{fontSize:11,color:'var(--secondary-text)'}}>{r.member?.studentId}</div>
                  </div>
                  <span style={{fontSize:11,fontWeight:700,padding:'2px 9px',borderRadius:20,background:r.status==='late'?'var(--amber-a12)':'var(--green-a10)',color:r.status==='late'?'var(--accent-amber)':'var(--accent-green)',flexShrink:0}}>{r.status==='late'?'ມາຊ້າ':'ມາ'}</span>
                </div>
              ))}
              {presentToday.length===0&&<p style={{fontSize:13,color:'var(--text-muted)'}}>ຍັງບໍ່ມີຄົນມາ</p>}
            </div>
          </Reveal>
        </div>
        <AdminScannerSection user={user} members={members} toast={toast} />
      </div>
    </section>
  )
}
