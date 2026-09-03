import React, { Suspense, lazy, useEffect, useState } from 'react'
import { Camera, CalendarRange, MapPin, UserCheck, QrCode, Lock, Check, Clock, Tag } from 'lucide-react'
import { Reveal } from '../Reveal'
import LoadingSpinner from '../LoadingSpinner'
import { SH, SEC, W, card, Badge } from './HomeCommon'
import api from '../../api/client'
import { useAuth } from '../../context/AuthContext'
import { useNavigate } from 'react-router-dom'
import QRCode from 'qrcode'

const Cam = lazy(() => import('./Cam'))

function formatTime(isoString) {
  if (!isoString) return ''
  const d = new Date(isoString)
  if (isNaN(d.getTime())) return ''
  return d.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', hour12: false })
}

function PersonalQRCard({ scannerSession }) {
  const { user } = useAuth()
  const qrCanvasRef = React.useRef(null)

  useEffect(() => {
    if (qrCanvasRef.current && user) {
      const payload = JSON.stringify({
        type: 'member_qr',
        studentId: user.studentId,
        roomId: user.roomId,
        name: user.name
      })
      QRCode.toCanvas(qrCanvasRef.current, payload, {
        width: 180,
        margin: 2,
        color: { dark: '#0f172a', light: '#ffffff' }
      }).catch(err => console.error(err))
    }
  }, [user])

  if (!user || user.role !== 'member') return null

  return (
    <div style={{ ...card, padding: 24, marginTop: 24, textAlign: 'center' }}>
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 8, fontSize: 14, fontWeight: 800, color: 'var(--text-main)', marginBottom: 4 }}>
        <QrCode size={18} color="var(--primary)" />
        <span>My Personal QR</span>
      </div>
      <p style={{ fontSize: 12, color: 'var(--secondary-text)', margin: '0 0 16px 0' }}>
        ສະແດງ QR ຂອງທ່ານໃຫ້ຜູ້ຮັບສິດສະແກນ (Scanner) ສະແກນເຊັກຊື່
      </p>

      <div style={{ margin: '0 auto 16px', maxWidth: 320, padding: '10px 14px', borderRadius: 12, background: 'var(--primary-a8)', border: '1px solid var(--primary-a22)', fontSize: 12, color: 'var(--secondary-text)', lineHeight: 1.5 }}>
        <strong style={{ color: 'var(--text-main)' }}>{scannerSession.member?.name || 'Scanner'}</strong>{' '}
        has been assigned to scan attendance. Available {formatTime(scannerSession.startTime) || '--:--'} – {formatTime(scannerSession.endTime) || '--:--'}.
      </div>

      <div style={{ display: 'inline-block', padding: 12, borderRadius: 16, background: 'var(--surface-1)', border: '1px solid var(--border-soft)', boxShadow: '0 4px 20px rgba(0,0,0,0.08)' }}>
        <canvas ref={qrCanvasRef} style={{ display: 'block', borderRadius: 8 }} />
      </div>

      <div style={{ marginTop: 12 }}>
        <div style={{ fontSize: 15, fontWeight: 800, color: 'var(--text-main)' }}>{user.name}</div>
        <div style={{ fontSize: 12, fontWeight: 700, color: 'var(--primary)', fontFamily: 'monospace', marginTop: 2 }}>
          Student ID: {user.studentId}
        </div>
      </div>
    </div>
  )
}

export default function MemberScanSection({
  today,
  todayR,
  showCam,
  setShowCam,
  handleScan,
  qrStat,
  eventScanResult,
  setEventScanResult
}) {
  const navigate = useNavigate()
  const [memberEvents, setMemberEvents] = useState([])
  const [scannerSession, setScannerSession] = useState(null)
  const [personalQRSession, setPersonalQRSession] = useState(null)

  useEffect(() => {
    const fetchMemberEvents = async () => {
      try {
        const { data } = await api.get('/events')
        setMemberEvents(data || [])
      } catch (err) {
        console.error(err)
      }
    }
    fetchMemberEvents()
  }, [])

  useEffect(() => {
    const fetchScannerSession = async () => {
      try {
        const { data } = await api.get('/scanner-sessions/my-invitation')
        setScannerSession(data?.invitation || null)
      } catch (err) {
        setScannerSession(null)
      }
    }
    fetchScannerSession()
    const timer = setInterval(fetchScannerSession, 10000)
    return () => clearInterval(timer)
  }, [])

  useEffect(() => {
    const fetchPersonalQRSession = async () => {
      try {
        const { data } = await api.get('/scanner-sessions/broadcast')
        setPersonalQRSession(data?.session || null)
      } catch (err) {
        setPersonalQRSession(null)
      }
    }

    fetchPersonalQRSession()
    const timer = setInterval(fetchPersonalQRSession, 5000)
    return () => clearInterval(timer)
  }, [])

  useEffect(() => {
    if (!personalQRSession?.endTime) return undefined

    const millisecondsUntilEnd = new Date(personalQRSession.endTime).getTime() - Date.now()
    if (millisecondsUntilEnd <= 0) {
      setPersonalQRSession(null)
      return undefined
    }

    const timer = setTimeout(() => setPersonalQRSession(null), millisecondsUntilEnd)
    return () => clearTimeout(timer)
  }, [personalQRSession?.endTime])

  return (
    <section id="scan" style={SEC()}>
      <div style={W}>
        <Reveal><SH icon={<Camera size={20} />} title="ສະແກນ QR ເຂົ້າຮຽນ"/></Reveal>

        {/* SCANNER ACCESS STATUS CARD (Phase 4.5) */}
        {scannerSession && (scannerSession.logicalStatus === 'ACCEPTED' || scannerSession.logicalStatus === 'ACTIVE') && (
          <Reveal d={0}>
            <div style={{ ...card, padding: 24, marginBottom: 20, border: scannerSession.logicalStatus === 'ACTIVE' ? '1px solid var(--green-a20)' : '1px solid var(--primary-a22)', background: 'var(--surface-1)' }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: 12, marginBottom: 14 }}>
                <div style={{ width: 40, height: 40, borderRadius: '50%', background: scannerSession.logicalStatus === 'ACTIVE' ? 'var(--green-a10)' : 'var(--primary-a10)', color: scannerSession.logicalStatus === 'ACTIVE' ? 'var(--accent-green)' : 'var(--primary)', display: 'grid', placeItems: 'center', fontWeight: 800, fontSize: 20 }}>
                  <Check size={20} />
                </div>
                <div>
                  <div style={{ fontSize: 16, fontWeight: 800, color: 'var(--text-main)' }}>
                    {scannerSession.logicalStatus === 'ACTIVE' ? 'Scanner Access Active' : 'Scanner Access Accepted'}
                  </div>
                  <div style={{ fontSize: 12, color: 'var(--secondary-text)' }}>
                    Room: {scannerSession.room?.name || 'Class'}
                  </div>
                </div>
              </div>

              <div style={{ background: 'var(--surface-2)', padding: '12px 16px', borderRadius: 14, border: '1px solid var(--border-soft)', marginBottom: 14, display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 12, textAlign: 'center' }}>
                <div>
                  <div style={{ fontSize: 11, color: 'var(--secondary-text)', fontWeight: 700, textTransform: 'uppercase', letterSpacing: '0.5px' }}>Starts</div>
                  <div style={{ fontSize: 16, fontWeight: 800, color: 'var(--text-main)', marginTop: 2 }}>
                    {formatTime(scannerSession.startTime) || '--:--'}
                  </div>
                </div>
                <div>
                  <div style={{ fontSize: 11, color: 'var(--secondary-text)', fontWeight: 700, textTransform: 'uppercase', letterSpacing: '0.5px' }}>Ends</div>
                  <div style={{ fontSize: 16, fontWeight: 800, color: 'var(--text-main)', marginTop: 2 }}>
                    {formatTime(scannerSession.endTime) || '--:--'}
                  </div>
                </div>
              </div>

              <div style={{ fontSize: 12, color: 'var(--secondary-text)', lineHeight: 1.5, textAlign: 'center' }}>
                <div>{scannerSession.logicalStatus === 'ACTIVE' ? 'Scanner access is currently active.' : 'Scanner access has been granted.'}</div>
              </div>
            </div>
          </Reveal>
        )}

        <div style={{display:'grid',gridTemplateColumns:'repeat(auto-fit,minmax(min(100%, 300px),1fr))',gap:20}}>
          <Reveal d={0}>
            <div style={{...card,padding:28,textAlign:'center'}}>
              <div style={{fontSize:13,color:'var(--secondary-text)',marginBottom:24}}>ວັນທີ {today}</div>
              
              {qrStat && qrStat.open && (qrStat.isWeekend || qrStat.isHoliday) && (
                <div style={{padding:'8px 14px',borderRadius:10,marginBottom:18,fontSize:12,fontWeight:600,background:'var(--primary-a10)',border:'1px solid var(--primary-a22)',color:'var(--primary)',textAlign:'center'}}>
                  {qrStat.reason}
                </div>
              )}
              
              {qrStat && !qrStat.open ? (
                <div style={{padding:'24px',borderRadius:20,background:'var(--rose-a10)',border:'1px solid var(--rose-a25)',color:'var(--accent-rose)',display:'flex',flexDirection:'column',alignItems:'center',gap:12}}>
                  <Lock size={36} />
                  <div style={{fontWeight:700,fontSize:16}}>ບໍ່ສາມາດສະແກນໄດ້</div>
                  <div style={{fontSize:13}}>{qrStat.reason}</div>
                </div>
              ) : showCam ? (
                <Suspense fallback={<div style={{ height: 320, display:'flex', alignItems:'center', justifyContent:'center' }}><LoadingSpinner size={28} color="var(--primary)" /></div>}>
                  <Cam onScan={handleScan} onClose={()=>setShowCam(false)} />
                </Suspense>
              ) : (
                <button onClick={()=>setShowCam(true)} style={{width:'100%',aspectRatio:'1/1',borderRadius:24,background:'var(--surface-2)',border:'2px dashed var(--primary-a22)',color:'var(--primary)',cursor:'pointer',display:'flex',flexDirection:'column',alignItems:'center',justifyContent:'center',gap:16,transition:'all .3s'}} onMouseEnter={e=>{e.currentTarget.style.background='var(--primary-a8)';e.currentTarget.style.borderColor='var(--primary)'}}>
                  <div style={{width:80,height:80,borderRadius:'50%',background:'var(--primary-a10)',display:'flex',alignItems:'center',justifyContent:'center'}}><Camera size={40}/></div>
                  <div style={{fontWeight:700,fontSize:16}}>ເປີດກ້ອງສະແກນ</div>
                </button>
              )}
            </div>
          </Reveal>
          <Reveal d={.1}>
            <div style={{display:'flex',flexDirection:'column',gap:20}}>
              <div style={{...card,padding:24}}>
                <div style={{fontSize:11,fontWeight:700,color:'var(--secondary-text)',textTransform:'uppercase',letterSpacing:'1px',marginBottom:16}}>ບັນທຶກຂອງເຈົ້າມື້ນີ້</div>
                <div style={{display:'flex',flexDirection:'column',gap:12}}>
                  {['morning','afternoon'].map(s=>{
                    const r = todayR.find(x=>x.session===s)
                    return (
                      <div key={s} style={{display:'flex',alignItems:'center',justifyContent:'space-between',padding:'12px 16px',background:'var(--surface-2)',borderRadius:14,border:'1px solid var(--border-soft)'}}>
                        <div><div style={{fontSize:13,fontWeight:700,color:'var(--text-main)'}}>{s==='morning'?'ຕອນເຊົ້າ':'ຕອນສວາຍ'}</div><div style={{fontSize:11,color:'var(--secondary-text)'}}>{r?r.scanTime:'ຍັງບໍ່ມີຂໍ້ມູນ'}</div></div>
                        {r ? <Badge s={r.status}/> : <span style={{fontSize:11,color:'var(--text-muted)'}}>–</span>}
                      </div>
                    )
                  })}
                </div>
              </div>

              {/* EVENTS CARD FOR MEMBER */}
              {memberEvents.length > 0 && (
                <div style={{...card,padding:24}}>
                  <div style={{display:'flex',alignItems:'center',gap:8,fontSize:11,fontWeight:700,color:'var(--primary)',textTransform:'uppercase',letterSpacing:'1px',marginBottom:14}}>
                    <CalendarRange size={16} /> ກິດຈະກຳ/ປະຊຸມ (Events) ({memberEvents.length})
                  </div>
                  <div style={{display:'flex',flexDirection:'column',gap:10}}>
                    {memberEvents.map(ev => (
                      <div key={ev.id} style={{padding:'12px 14px',background:'var(--surface-2)',borderRadius:12,border:'1px solid var(--border-soft)'}}>
                        <div style={{fontSize:14,fontWeight:800,color:'var(--text-main)',marginBottom:4}}>{ev.title}</div>
                        <div style={{fontSize:11,color:'var(--secondary-text)',display:'flex',flexDirection:'column',gap:3}}>
                          <div><Clock size={12} style={{display:'inline',marginRight:4}}/> ເວລາ: {ev.startTime} - {ev.endTime} ({ev.dates?.join(', ')})</div>
                          {ev.location && <div><MapPin size={12} style={{display:'inline',marginRight:4}}/> ສະຖານທີ່: {ev.location}</div>}
                          {ev.organizer && <div><UserCheck size={12} style={{display:'inline',marginRight:4}}/> ຜູ້ຈັດ: {ev.organizer}</div>}
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </div>
          </Reveal>
        </div>

        {/* Personal QR is available only while Admin has announced a scanner assignment. */}
        {personalQRSession && (
          <Reveal d={0.2}>
            <PersonalQRCard scannerSession={personalQRSession} />
          </Reveal>
        )}
      </div>

      {/* EVENT SCAN SUCCESS POPUP */}
      {eventScanResult && (
        <div onClick={event => event.target === event.currentTarget && setEventScanResult(null)} style={{ position: 'fixed', inset: 0, zIndex: 1000, background: 'rgba(0,0,0,0.65)', backdropFilter: 'blur(6px)', display: 'flex', alignItems: 'center', justifyContent: 'center', padding: 16 }}>
          <div style={{ width: '100%', maxWidth: 400, background: 'var(--surface-1)', borderRadius: 20, border: '1px solid var(--border-soft)', padding: 24, textAlign: 'center', boxShadow: 'var(--shadow-panel)', animation: 'scaleUp 0.25s var(--ease-out-expo)' }}>
            {eventScanResult.event?.coverImage ? (
              <img src={eventScanResult.event.coverImage} alt="" style={{ width: '100%', height: 140, objectFit: 'cover', borderRadius: 14, marginBottom: 16 }} />
            ) : (
              <div style={{ width: 64, height: 64, borderRadius: '50%', background: 'var(--green-a10)', color: 'var(--accent-green)', display: 'grid', placeItems: 'center', margin: '0 auto 16px', fontSize: 32 }}>
                <Check size={32} />
              </div>
            )}

            <div style={{ fontSize: 13, fontWeight: 800, color: 'var(--accent-green)', letterSpacing: '0.5px', textTransform: 'uppercase', marginBottom: 4 }}>
              ບັນທຶກການເຂົ້າຮ່ວມສຳເລັດແລ້ວ!
            </div>

            <div style={{ fontSize: 18, fontWeight: 800, color: 'var(--text-main)', marginBottom: 8 }}>
              {eventScanResult.event?.title}
            </div>

            <div style={{ display: 'flex', flexDirection: 'column', gap: 6, fontSize: 12, color: 'var(--secondary-text)', background: 'var(--surface-2)', padding: '12px 16px', borderRadius: 12, marginBottom: 20, border: '1px solid var(--border-soft)', textAlign: 'left' }}>
              <div><Clock size={12} style={{display:'inline',marginRight:4}}/> ເວລາທີ່ສະແກນ: <strong style={{ color: 'var(--text-main)' }}>{eventScanResult.scanTime}</strong></div>
              <div><Clock size={12} style={{display:'inline',marginRight:4}}/> ຊ່ວງເວລາຈັດ: <strong style={{ color: 'var(--text-main)' }}>{eventScanResult.event?.startTime} - {eventScanResult.event?.endTime}</strong></div>
              {eventScanResult.event?.location && <div><MapPin size={12} style={{display:'inline',marginRight:4}}/> ສະຖານທີ່: <strong style={{ color: 'var(--text-main)' }}>{eventScanResult.event.location}</strong></div>}
              {eventScanResult.event?.organizer && <div><UserCheck size={12} style={{display:'inline',marginRight:4}}/> ຜູ້ຈັດ: <strong style={{ color: 'var(--text-main)' }}>{eventScanResult.event.organizer}</strong></div>}
              <div><Tag size={12} style={{display:'inline',marginRight:4}}/> ສະຖານະ: <strong style={{ color: eventScanResult.status === 'late' ? 'var(--accent-amber)' : 'var(--accent-green)' }}>{eventScanResult.status === 'late' ? 'ມາຊ້າ' : 'ມາຕົງເວລາ'}</strong></div>
            </div>

            <button
              onClick={() => setEventScanResult(null)}
              style={{ width: '100%', padding: '11px', borderRadius: 12, background: 'var(--primary)', color: 'var(--text-on-primary)', border: 0, fontWeight: 800, fontSize: 14, cursor: 'pointer', boxShadow: 'var(--shadow-action)' }}
            >
              ຕົກລົງ
            </button>
          </div>
        </div>
      )}
    </section>
  )
}
