import React, { Suspense, lazy, useState, useEffect, useRef, useCallback } from 'react'
import { useLocation, useParams } from 'react-router-dom'
import api from '../api/client'
import { useAuth } from '../context/AuthContext'
import LoadingSpinner from '../components/LoadingSpinner'
import { ConfirmModal, AddModal, EditModal, ToastStack } from '../components/home/HomeModals'
import ImageViewer from '../components/home/ImageViewer'

const DashboardSection = lazy(() => import('../components/home/DashboardSection'))
const QRSection = lazy(() => import('../components/home/QRSection'))
const EventsSection = lazy(() => import('../components/home/EventsSection'))
const ApprovalsSection = lazy(() => import('../components/home/ApprovalsSection'))
const MembersSection = lazy(() => import('../components/home/MembersSection'))
const RecordsSection = lazy(() => import('../components/home/RecordsSection'))
const ExportSection = lazy(() => import('../components/home/ExportSection'))
const MemberScanSection = lazy(() => import('../components/home/MemberScanSection'))
const MemberAbsenceSection = lazy(() => import('../components/home/MemberAbsenceSection'))
const MemberClassmatesSection = lazy(() => import('../components/home/MemberClassmatesSection'))
const TempScannerSection = lazy(() => import('../components/home/TempScannerSection'))

const DN = ['ອາທິດ','ຈັນ','ອັງຄານ','ພຸດ','ພະຫັດ','ສຸກ','ເສົາ']
const MO = ['ມັງກອນ','ກຸມພາ','ມີນາ','ເມສາ','ພຶດສະພາ','ມິຖຸນາ','ກໍລະກົດ','ສິງຫາ','ກັນຍາ','ຕຸລາ','ພະຈິກ','ທັນວາ']

function SectionFallback() {
  return (
    <div style={{ minHeight: 240, display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
      <LoadingSpinner size={32} color="#179E8F" />
    </div>
  )
}

export default function HomePage() {
  const { user } = useAuth()
  const loc = useLocation()
  const { eventId } = useParams()
  const path = loc.pathname
  const [ld, setLd] = useState(true)
  const [initialLoad, setInitialLoad] = useState(true)
  const [now, setNow] = useState(new Date())
  const [members, setMembers] = useState([])
  const [pending, setPending] = useState([])
  const [recs, setRecs] = useState([])
  const [act, setAct] = useState([])
  const [dash, setDash] = useState(null)
  const [hols, setHols] = useState([])
  const [week, setWeek] = useState([])
  const [fullMonthRecs, setFullMonthRecs] = useState([])
  const [absReports, setAbsReports] = useState([])
  
  // Polling control
  const isVisible = useRef(true)

  // QR Logic
  const [qrSess, setQrSess] = useState(new Date().getHours() < 12 ? 'morning' : 'afternoon')
  const [qrStat, setQrStat] = useState({ open: false, reason: '' })
  const [qrTok, setQrTok] = useState('')
  const qrRef = useRef()

  // UI State
  const [toasts, setToasts] = useState([])
  const [showAdd, setShowAdd] = useState(false)
  const [editTarget, setEditTarget] = useState(null)
  const [deleteTarget, setDeleteTarget] = useState(null)
  const [confirmMark, setConfirmMark] = useState(false)
  const [viewImage, setViewImage] = useState(null)
  const [approvalTab, setApprovalTab] = useState('members')
  const [recMo, setRecMo] = useState(new Date().toISOString().slice(0, 7))

  // Auto-switch approval tab if one is empty
  useEffect(() => {
    if (pending.length === 0 && absReports.length > 0 && approvalTab === 'members') {
      setApprovalTab('absences')
    } else if (absReports.length === 0 && pending.length > 0 && approvalTab === 'absences') {
      setApprovalTab('members')
    }
  }, [pending.length, absReports.length, approvalTab])
  const [recDate, setRecDate] = useState(new Date().toISOString().slice(0, 10))
  const [holF, setHolF] = useState({ date:'', name:'' })
  const [exType, setExType] = useState('month')
  const [exDate, setExDate] = useState(new Date().toISOString().slice(0, exType === 'month' ? 7 : 10))
  const [exLd, setExLd] = useState(false)
  const [rejectNote, setRejectNote] = useState({})
  const [headLoading, setHeadLoading] = useState(false)
  const [markAbsentLd, setMarkAbsentLd] = useState(false)
  const [markedSessions, setMarkedSessions] = useState({})

  // Member View State
  const [todayR, setTodayR] = useState([])
  const [cls, setCls] = useState([])
  const [myAbsReports, setMyAbsReports] = useState([])
  const [showCam, setShowCam] = useState(false)
  const [abF, setAbF] = useState({ date: new Date().toISOString().slice(0,10), session:'morning', reason:'' })
  const [abOk, setAbOk] = useState(false)

  const toast = useCallback((msg, type = 'success') => {
    const id = Date.now()
    setToasts(p => [...p, { id, msg, type }])
    setTimeout(() => setToasts(p => p.filter(t => t.id !== id)), 4000)
  }, [])

  const loadAll = useCallback(async () => {
    if (!isVisible.current) return
    try {
      const sess = new Date().getHours() < 12 ? 'morning' : 'afternoon'
      const month = new Date().toISOString().slice(0, 7)
      
      if (user.role === 'admin') {
        if (path === '/dashboard' || path === '/') {
          const [p, d, r, a, ab] = await Promise.all([
            api.get('/members/pending'),
            api.get('/attendance/dashboard'),
            api.get(`/attendance?month=${month}`),
            api.get('/attendance/today'),
            api.get('/absence?status=pending')
          ])
          setPending(p.data)
          setDash(d.data)
          setFullMonthRecs(r.data)
          setAct(a.data)
          setAbsReports(ab.data)

          const days = []
          let offset = 0
          while (days.length < 5) {
            const d = new Date()
            d.setDate(d.getDate() - offset)
            const dayOfWeek = d.getDay()
            if (dayOfWeek !== 0 && dayOfWeek !== 6) {
              const ds = d.toISOString().slice(0, 10)
              const dr = r.data.filter(x => x.date === ds)
              days.unshift({ 
                d: DN[dayOfWeek], 
                "ມາ": dr.filter(x => x.status === 'present').length, 
                "ຊ້າ": dr.filter(x => x.status === 'late').length,
                "ຂາດ": dr.filter(x => x.status === 'absent').length
              })
            }
            offset++
          }
          setWeek(days)
        } else if (path === '/qr') {
          const [m, a, qs] = await Promise.all([
            api.get('/members'),
            api.get('/attendance/today'),
            api.get(`/holidays/qr-status/${qrSess || sess}`)
          ])
          setMembers(m.data)
          setAct(a.data)
          setQrStat(qs.data)
        } else if (path === '/approvals') {
          const [p, ab] = await Promise.all([
            api.get('/members/pending'),
            api.get('/absence?status=pending')
          ])
          setPending(p.data)
          setAbsReports(ab.data)
        } else if (path === '/members') {
          const { data } = await api.get('/members')
          setMembers(data)
        } else if (path === '/holidays') {
          const { data } = await api.get('/holidays')
          setHols(data)
        }
      } else if (path === '/scan' || path === '/') {
        const [tr, qs] = await Promise.all([
          api.get('/attendance?month=' + month),
          api.get(`/holidays/qr-status/${sess}`)
        ])
        const today = new Date().toISOString().slice(0, 10)
        setTodayR(tr.data.filter(r => r.date === today))
        setQrStat(qs.data)
      } else if (path === '/classmates') {
        const { data } = await api.get('/members/classmates')
        setCls(data)
      } else if (path === '/absence') {
        const { data } = await api.get('/absence/mine')
        setMyAbsReports(data)
      }
    } catch (e) {
      console.error('Load failed', e)
    } finally {
      setLd(false)
      setInitialLoad(false)
    }
  }, [path, qrSess, user.role])

  const genQR = async (s) => {
    const sess = s || qrSess
    setQrSess(sess)
    try {
      const stat = await api.get(`/holidays/qr-status/${sess}`)
      setQrStat(stat.data)
      
      if (stat.data.open) {
        const { data } = await api.post('/qr/generate', { session: sess })
        setQrTok(data.token)
        if (qrRef.current) {
          const QRCode = await import('qrcode')
          const qr = QRCode.default || QRCode
          qr.toCanvas(qrRef.current, data.token, { width: 220, margin: 2, color: { dark: '#06080D', light: '#ffffff' } })
        }
      } else {
        if (qrRef.current) {
          const ctx = qrRef.current.getContext('2d');
          ctx.clearRect(0, 0, qrRef.current.width, qrRef.current.height);
        }
        setQrTok('');
      }
    } catch (e) { 
      toast(`Error: ${e.response?.data?.error || e.message}`, 'error') 
    }
  }

  useEffect(() => {
    const handleVisibilityChange = () => {
      isVisible.current = document.visibilityState === 'visible'
      if (isVisible.current) loadAll()
    }
    document.addEventListener('visibilitychange', handleVisibilityChange)
    return () => document.removeEventListener('visibilitychange', handleVisibilityChange)
  }, [loadAll])

  useEffect(() => {
    loadAll()
    const itv = setInterval(loadAll, 10000)
    const t = setInterval(() => setNow(new Date()), 1000)
    return () => { clearInterval(itv); clearInterval(t) }
  }, [user.role, loadAll])

  useEffect(() => {
    const fetchHistory = async () => {
      try {
        const { data } = await api.get(`/attendance?month=${recMo}`)
        setRecs(data)
      } catch (e) {}
    }
    if (user.role === 'admin' && path === '/records') fetchHistory()
  }, [path, recMo, user.role])

  useEffect(() => {
    if (!deleteTarget) return
    const onKeyDown = (e) => {
      if (e.key === 'Escape') setDeleteTarget(null)
    }
    document.addEventListener('keydown', onKeyDown)
    return () => document.removeEventListener('keydown', onKeyDown)
  }, [deleteTarget])

  const approveMember = async (id) => { try { await api.patch(`/members/${id}/approve`); toast('ອະນຸມັດສະມາຊິກແລ້ວ'); loadAll() } catch(e) { toast(e.response?.data?.error || 'ເກີດຂໍ້ຜິດພາດ', 'error') } }
  const rejectMember = async (id) => { try { await api.patch(`/members/${id}/reject`, { reason: rejectNote[id] || '' }); toast('ປະຕິເສດສະມາຊິກແລ້ວ'); loadAll() } catch(e) { toast(e.response?.data?.error || 'ເກີດຂໍ້ຜິດພາດ', 'error') } }
  const approveAbsence = async (id) => { try { await api.patch(`/absence/${id}`, { status: 'approved', adminNote: rejectNote[id] }); toast('ອະນຸມັດການລາແລ້ວ'); loadAll() } catch(e) { toast(e.response?.data?.error || 'ເກີດຂໍ້ຜິດພາດ', 'error') } }
  const rejectAbsence = async (id) => { try { await api.patch(`/absence/${id}`, { status: 'rejected', adminNote: rejectNote[id] }); toast('ປະຕິເສດການລາແລ້ວ'); loadAll() } catch(e) { toast(e.response?.data?.error || 'ເກີດຂໍ້ຜິດພາດ', 'error') } }
  const addMember = async (f) => { try { await api.post('/members', f); toast('ເພີ່ມສະມາຊິກສຳເລັດ'); loadAll() } catch(e) { toast(e.response?.data?.error || 'ເກີດຂໍ້ຜິດພາດ', 'error') } }
  const updateMember = async (f) => {
    try {
      await api.patch(`/members/${editTarget.id}`, f)
      toast('ແກ້ໄຂຂໍ້ມູນສຳເລັດ')
      loadAll()
    } catch(e) {
      toast(e.response?.data?.error || 'ເກີດຂໍ້ຜິດພາດໃນການແກ້ໄຂ', 'error')
    }
  }
  const deleteMember = async () => { try { await api.delete(`/members/${deleteTarget.id}`); toast('ລຶບສະມາຊິກແລ້ວ'); setDeleteTarget(null); loadAll() } catch(e) { toast(e.response?.data?.error || 'ເກີດຂໍ້ຜິດພາດ', 'error') } }
  const addHol = async () => { if (!holF.date) return; await api.post('/holidays', holF); setHolF({ date: '', name: '' }); toast('ເພີ່ມວັນຫຍຸດແລ້ວ'); loadAll() }
  const delHol = async (id) => { await api.delete(`/holidays/${id}`); toast('ລຶບວັນຫຍຸດແລ້ວ'); loadAll() }
  const doExport = async () => {
    setExLd(true)
    try {
      const res = await api.get(`/export/attendance?type=${exType}&date=${exDate}`, { responseType: 'blob' })
      const url = window.URL.createObjectURL(new Blob([res.data]))
      const link = document.createElement('a')
      link.href = url
      link.setAttribute('download', `attendance_${exType}_${exDate}.xlsx`)
      document.body.appendChild(link)
      link.click()
      link.remove()
    } catch (e) { toast('Export failed', 'error') } finally { setExLd(false) }
  }

  const headSignIn = async () => {
    setHeadLoading(true)
    try {
      await api.post('/attendance/head-sign-in', { session: qrSess })
      toast('ຫົວໜ້າຫ້ອງເຊັກຊື່ສຳເລັດ')
      loadAll()
    } catch (e) { toast(e.response?.data?.error || 'Failed', 'error') } finally { setHeadLoading(false) }
  }

  const markAbsent = () => setConfirmMark(true)
  const doMarkAbsent = async () => {
    setMarkAbsentLd(true)
    try {
      const { data } = await api.patch('/attendance/mark-absent', { session: qrSess })
      toast(`ບັນທຶກຂາດຮຽນສຳເລັດ: ${data.marked} ຄົນ`)
      setMarkedSessions(p => ({ ...p, [qrSess]: true }))
      loadAll()
    } catch (e) { toast('Error marking absent', 'error') } finally { setMarkAbsentLd(false) }
  }

  const [eventScanResult, setEventScanResult] = useState(null)

  const handleScan = async (data) => {
    try {
      let parsed = null
      try { parsed = JSON.parse(data) } catch (err) {}

      if (parsed && parsed.type === 'event_qr') {
        const res = await api.post('/events/scan', { eventId: parsed.eventId })
        toast(`ເຂົ້າຮ່ວມ Event "${res.data.event?.title}" ສຳເລັດແລ້ວ!`)
        setShowCam(false)
        setEventScanResult(res.data)
        loadAll()
        return
      }

      await api.post('/attendance/scan', { qrToken: data })
      toast('ສະແກນສຳເລັດ! ບັນທຶກການມາຮຽນແລ້ວ')
      setShowCam(false)
      loadAll()
    } catch (e) { toast(e.response?.data?.error || 'QR ບໍ່ຖືກຕ້ອງ', 'error') }
  }
  const sendAb = async () => {
    if (!abF.reason) return
    try {
      await api.post('/absence', abF)
      setAbOk(true)
      setTimeout(() => setAbOk(false), 3000)
      setAbF(p => ({ ...p, reason: '' }))
      loadAll()
      toast('ສົ່ງຄຳແຈ້ງແລ້ວ')
    } catch (e) { toast('Error sending report', 'error') }
  }

  if (ld && initialLoad) return (
    <div style={{ minHeight: '100vh', display: 'flex', alignItems: 'center', justifyContent: 'center', background: 'var(--bg-app)' }}>
      <div style={{ textAlign: 'center' }}>
        <LoadingSpinner size={48} color="#179E8F" />
        <p style={{ marginTop: 16, color: 'var(--secondary-text)', fontSize: 14 }}>ກຳລັງໂຫຼດຂໍ້ມູນ...</p>
      </div>
    </div>
  )

  const clock = now.toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit', second: '2-digit' })
  const today = now.toISOString().slice(0, 10)
  return (
    <div style={{ minHeight: '100vh', background: 'var(--bg-app)', color: 'var(--text-soft)', fontFamily: "'Noto Sans Lao', sans-serif", paddingBottom: 40 }}>
      <div style={{ maxWidth: 1080, margin: '0 auto', padding: 0 }}>
        <Suspense fallback={<SectionFallback />}>
          <div key={path} className="animate-fade-up" style={{ width: '100%' }}>
            {path === '/dashboard' && (
              <DashboardSection 
                dash={dash} initialLoad={initialLoad} week={week} fullMonthRecs={fullMonthRecs} act={act} 
                now={now} DN={DN} MO={MO} setViewImage={setViewImage} pending={pending} absReports={absReports}
              />
            )}
            {path === '/qr' && (
              <QRSection 
                qrRef={qrRef} qrSess={qrSess} qrStat={qrStat} qrTok={qrTok} clock={clock} user={user} 
                today={today} act={act} members={members} headLoading={headLoading} markAbsentLd={markAbsentLd} 
                markedSessions={markedSessions} genQR={genQR} headSignIn={headSignIn} markAbsent={markAbsent} setViewImage={setViewImage} toast={toast}
              />
            )}
            {path === '/approvals' && (
              <ApprovalsSection 
                approvalTab={approvalTab} pending={pending} absReports={absReports} rejectNote={rejectNote} 
                setApprovalTab={setApprovalTab} setRejectNote={setRejectNote} approveMember={approveMember} rejectMember={rejectMember} 
                approveAbsence={approveAbsence} rejectAbsence={rejectAbsence} setViewImage={setViewImage} 
              />
            )}
            {path === '/members' && (
              <MembersSection 
                members={members} setShowAdd={setShowAdd} setEditTarget={setEditTarget} 
                setDeleteTarget={setDeleteTarget} setViewImage={setViewImage} 
              />
            )}
            {(path === '/events' || path.startsWith('/events/')) && (
              <EventsSection members={members} user={user} selectedEventId={eventId} />
            )}
            {path === '/records' && (
              <RecordsSection recs={recs} recMo={recMo} recDate={recDate} setRecMo={setRecMo} setRecDate={setRecDate} />
            )}
            {path === '/export' && (
              <ExportSection exType={exType} exDate={exDate} exLd={exLd} setExType={setExType} setExDate={setExDate} doExport={doExport} />
            )}

            {/* Member Paths */}
            {path === '/scan' && (
              <MemberScanSection 
                today={DN[now.getDay()]+' '+now.getDate()+' '+MO[now.getMonth()]} 
                todayR={todayR} showCam={showCam} setShowCam={setShowCam} handleScan={handleScan} qrStat={qrStat}
                eventScanResult={eventScanResult} setEventScanResult={setEventScanResult}
              />
            )}
            {path === '/absence' && (
              <MemberAbsenceSection abF={abF} abOk={abOk} setAbF={setAbF} sendAb={sendAb} reports={myAbsReports} />
            )}
            {path === '/classmates' && (
              <MemberClassmatesSection cls={cls} setViewImage={setViewImage} />
            )}
            {path === '/temp-scanner' && (
              <TempScannerSection />
            )}
          </div>
        </Suspense>
      </div>

      {/* Modals */}
      <ConfirmModal isOpen={confirmMark} onClose={()=>setConfirmMark(false)} onConfirm={doMarkAbsent} session={qrSess} />
      {showAdd && <AddModal members={members} onSave={addMember} onClose={()=>setShowAdd(false)} />}
      {editTarget && <EditModal member={editTarget} onSave={updateMember} onClose={()=>setEditTarget(null)} />}
      
      {deleteTarget && (
        <div
          onClick={e=>e.target===e.currentTarget&&setDeleteTarget(null)}
          role="dialog"
          aria-modal="true"
          aria-labelledby="delete-member-title"
          aria-describedby="delete-member-description"
          style={{ position:'fixed',inset:0,zIndex:9999,display:'flex',alignItems:'center',justifyContent:'center',padding:16,background:'rgba(6,8,13,0.5)',backdropFilter:'blur(8px)' }}
        >
          <div style={{ width:'100%',maxWidth:340,background:'var(--surface-1)',border:'1px solid rgba(224,92,106,0.2)',borderRadius:20,padding:24,textAlign:'center',boxShadow:'var(--shadow-panel)' }}>
            <h2 id="delete-member-title" style={{ fontSize:17,fontWeight:700,marginBottom:8,color:'var(--text-main)' }}>ລຶບສະມາຊິກ?</h2>
            <p id="delete-member-description" style={{ fontSize:13,color:'var(--secondary-text)',marginBottom:20 }}>ຕ້ອງການລຶບ <strong>{deleteTarget.name}</strong> ອອກຈາກຫ້ອງແທ້ບໍ່?</p>
            <div style={{ display:'flex',gap:10 }}>
              <button autoFocus type="button" onClick={()=>setDeleteTarget(null)} style={{ flex:1,padding:'10px',borderRadius:10,background:'var(--surface-2)',color:'var(--secondary-text)',border:'1px solid var(--border-soft)',cursor:'pointer' }}>ຍົກເລີກ</button>
              <button type="button" onClick={deleteMember} style={{ flex:1,padding:'10px',borderRadius:10,background:'var(--accent-rose)',color:'white',border:'none',cursor:'pointer' }}>ລຶບຖິ້ມ</button>
            </div>
          </div>
        </div>
      )}

      <ImageViewer url={viewImage} onClose={()=>setViewImage(null)} />
      <ToastStack toasts={toasts} />

      <style>{`
        @keyframes popIn { from { opacity:0; transform:scale(0.95) translateY(10px); } to { opacity:1; transform:scale(1) translateY(0); } }
        @keyframes fadeIn { from { opacity:0; } to { opacity:1; } }
        @keyframes scanbar { 0% { transform: translateY(0); opacity:0; } 10% { opacity:1; } 90% { opacity:1; } 100% { transform: translateY(180px); opacity:0; } }
        scrollbar-width: none;
        ::-webkit-scrollbar { display: none; }
      `}</style>
    </div>
  )
}
