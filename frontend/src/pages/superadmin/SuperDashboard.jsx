import { useEffect, useRef, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { BarChart, Bar, XAxis, YAxis, Tooltip, ResponsiveContainer, Cell } from 'recharts'
import { 
  X, Eye, EyeOff, Save, Check, LayoutDashboard, 
  School, ClipboardList, Pencil, Trash2, Sun, Moon, 
  Calendar, ShieldAlert, History, Plus, CalendarRange, QrCode, RefreshCw, XCircle, CheckCircle2, Clock, ChevronDown
} from 'lucide-react'
import { toLocalMonthString } from '../../utils/date'
import { useTheme } from '../../context/ThemeContext'
import SuperNotificationBell from '../../components/SuperNotificationBell'

const superApi = async (path, opts = {}) => {
  const token = localStorage.getItem('super_token')
  const res = await fetch(`/api/super${path}`, {
    ...opts,
    headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}`, ...opts.headers }
  })
  const data = await res.json()
  if (!res.ok) throw new Error(data.error || 'Error')
  return data
}

const reviewApi = async (path = '', opts = {}) => {
  const token = localStorage.getItem('super_token')
  const res = await fetch(`/api/reviews${path}`, {
    ...opts,
    headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}`, ...opts.headers }
  })
  const data = await res.json()
  if (!res.ok) throw new Error(data.error || 'Error')
  return data
}

const SUPER_TABS = [
  { id: 'overview', label: 'ພາບລວມ', icon: <LayoutDashboard size={16} /> },
  { id: 'rooms', label: 'ຈັດການຫ້ອງ', icon: <School size={16} /> },
  { id: 'scanner', label: 'ຕິດຕາມຕົວສະແກນ', icon: <QrCode size={16} /> },
  { id: 'records', label: 'ບັນທຶກທັງໝົດ', icon: <ClipboardList size={16} /> },
  { id: 'holidays', label: 'ວັນພັກສ່ວນກາງ', icon: <Calendar size={16} /> },
  { id: 'events', label: 'Event', icon: <CalendarRange size={16} /> },
  { id: 'risk', label: 'ແຈ້ງເຕືອນຄວາມສ່ຽງ', icon: <ShieldAlert size={16} /> },
  { id: 'reviews', label: 'Review', icon: <Pencil size={16} /> },
  { id: 'audit', label: 'ປະຫວັດການໃຊ້ງານ', icon: <History size={16} /> },
]

const PRIMARY_SUPER_TABS = SUPER_TABS.slice(0, 6)
const MORE_SUPER_TABS = SUPER_TABS.slice(6)

function RoomModal({ room, onSave, onClose }) {
  const isEdit = !!room
  const [form, setForm] = useState({ code: room?.code||'', name: room?.name||'', adminPass: '', adminName: room?.adminName||'' })
  const [error, setError] = useState('')
  const [loading, setLoading] = useState(false)
  const [show, setShow] = useState(false)
  const set = (k,v) => setForm(f=>({...f,[k]:v}))

  const handleSave = async () => {
    if (!form.name || (!isEdit && (!form.code || !form.adminPass))) { setError('ກະລຸນາໃສ່ຂໍ້ມູນໃຫ້ຄົບ'); return }
    if (form.adminPass && form.adminPass.length < 6) {
      setError('ລະຫັດຜ່ານຕ້ອງມີຢ່າງໜ້ອຍ 6 ຕົວ')
      return
    }
    setLoading(true); setError('')
    try { await onSave(form); onClose() }
    catch(e) { setError(e.message) }
    finally { setLoading(false) }
  }

  const inp = { width:'100%', padding:'10px 14px', background:'var(--surface-2)', border:'1px solid var(--border-soft)', borderRadius:8, color:'var(--text-soft)', fontSize:14, fontFamily:'inherit' }
  const lbl = { fontSize:12, fontWeight:600, color:'var(--secondary-text)', marginBottom:5, display:'block' }

  return (
    <div className="animate-fade-in" style={{ position:'fixed', inset:0, zIndex:50, display:'flex', alignItems:'center', justifyContent: 'center', padding:16, background:'rgba(6,8,13,0.5)', backdropFilter:'blur(6px)' }}
      onClick={e => e.target===e.currentTarget && onClose()}>
      <div className="animate-scale-in" style={{ width:'100%', maxWidth:420, background:'var(--surface-1)', border:'1px solid rgba(23,158,143,0.2)', borderRadius:20, padding:24, position:'relative', boxShadow:'var(--shadow-panel)' }}>
        <div style={{ position:'absolute', top:0, left:0, right:0, height:2, background:'linear-gradient(90deg,transparent,var(--primary),var(--accent-cyan),transparent)', borderRadius:'20px 20px 0 0' }}/>
        <button type="button" onClick={onClose} style={{ position:'absolute', top:14, right:14, width:30, height:30, borderRadius:'50%', background:'var(--surface-2)', border:'1px solid var(--border-soft)', color:'var(--text-muted)', cursor:'pointer', fontSize:14, display:'inline-flex', alignItems:'center', justifyContent:'center', padding:0, flexShrink:0, boxSizing:'border-box' }}><X size={16} /></button>
        <h2 style={{ fontSize:17, fontWeight:700, marginBottom:3, color:'var(--text-main)' }}>{isEdit?'ແກ້ໄຂຂໍ້ມູນຫ້ອງ':'ສ້າງຫ້ອງໃໝ່'}</h2>
        <p style={{ fontSize:13, color:'var(--secondary-text)', marginBottom:20 }}>{isEdit?room.code:'ຕັ້ງລະຫັດຫ້ອງ ແລະ ລະຫັດແອັດມິນ'}</p>
        <form onSubmit={e=>{e.preventDefault(); handleSave();}} style={{ display:'flex', flexDirection:'column', gap:12 }}>
          {!isEdit && (
            <div><label style={lbl}>ລະຫັດຫ້ອງ</label><input style={inp} value={form.code} onChange={e=>set('code',e.target.value.toUpperCase())} placeholder="ROOM002"/></div>
          )}
          <div><label style={lbl}>ຊື່ຫ້ອງ</label><input style={inp} value={form.name} onChange={e=>set('name',e.target.value)} placeholder="ຫ້ອງ 3/2"/></div>
          <div><label style={lbl}>ຊື່ຫົວໜ້າຫ້ອງ (ແອັດມິນ)</label><input style={inp} value={form.adminName} onChange={e=>set('adminName',e.target.value)} placeholder="ຊື່ແອັດມິນ"/></div>
          <div><label style={lbl}>{isEdit?'ລະຫັດແອັດມິນໃໝ່ (ວ່າງຖ້າບໍ່ປ່ຽນ)':'ລະຫັດແອັດມິນ'}</label>
            <div style={{ position:'relative' }}>
              <input style={{ ...inp, paddingRight:40 }} type={show?'text':'password'} value={form.adminPass}
                onChange={e=>set('adminPass',e.target.value)} placeholder={isEdit?'ປ່ອຍຫວ່າງເພື່ອຄົງເດີມ':'ຕັ້ງລະຫັດແອັດມິນ'}/>
              <button type="button" onClick={()=>setShow(v=>!v)} style={{ position:'absolute', right:10, top:'50%', transform:'translateY(-50%)', background:'none', border:'none', cursor:'pointer', fontSize:14, color:'var(--text-muted)', display:'flex', alignItems:'center' }}>
                {show ? <EyeOff size={16} /> : <Eye size={16} />}
              </button>
            </div>
          </div>
          {error && <div style={{ marginTop:4, fontSize:13, color:'var(--accent-rose)', padding:'9px 12px', borderRadius:9, background:'rgba(224,92,106,0.08)', border:'1px solid rgba(224,92,106,0.2)' }}>{error}</div>}
          <div style={{ display:'flex', gap:9, marginTop:10, justifyContent:'flex-end' }}>
            <button type="button" onClick={onClose} style={{ padding:'8px 16px', borderRadius:10, fontSize:13, fontWeight:600, background:'var(--surface-2)', color:'var(--secondary-text)', border:'1px solid var(--border-soft)', cursor:'pointer', fontFamily:'inherit' }}>ຍົກເລີກ</button>
            <button type="submit" disabled={loading} style={{ display:'flex', alignItems:'center', justifyContent:'center', gap:6, padding:'8px 18px', borderRadius:10, fontSize:13, fontWeight:600, background:'var(--primary)', color:'white', border:'none', cursor:'pointer', opacity:loading?0.7:1, fontFamily:'inherit', boxShadow:'var(--shadow-action)' }}>
              {loading?'ກຳລັງບັນທຶກ...':isEdit ? <><Save size={14} /> ບັນທຶກ</> : '+ ສ້າງຫ້ອງ'}
            </button>
          </div>
        </form>
      </div>
    </div>
  )
}

export default function SuperDashboard() {
  const [overview, setOverview] = useState([])
  const [rooms, setRooms] = useState([])
  const [records, setRecords] = useState([])
  const [holidays, setHolidays] = useState([])
  const [auditLogs, setAuditLogs] = useState([])
  const [riskMembers, setRiskMembers] = useState([])
  const [allEvents, setAllEvents] = useState([])
  const [scannerSessions, setScannerSessions] = useState([])
  const [reviews, setReviews] = useState([])
  
  const [tab, setTab] = useState('overview')
  const [modal, setModal] = useState(null)
  const [deleteTarget, setDeleteTarget] = useState(null)
  const [filterRoom, setFilterRoom] = useState('all')
  const [filterMonth, setFilterMonth] = useState(toLocalMonthString())
  const [toast, setToast] = useState(null)
  const [editingReview, setEditingReview] = useState(null)
  const [moreTabsOpen, setMoreTabsOpen] = useState(false)
  const tabRefs = useRef([])
  
  // Phase 1 Global Holiday Form State
  const [holidayForm, setHolidayForm] = useState({ date: '', name: '' })
  const [submittingHoliday, setSubmittingHoliday] = useState(false)

  const navigate = useNavigate()
  const { theme, toggleTheme } = useTheme()

  useEffect(() => {
    const token = localStorage.getItem('super_token')
    if (!token) { navigate('/super/login'); return }
    loadAll()
  }, [])

  const loadSuperEvents = async () => {
    try {
      const data = await superApi('/events')
      setAllEvents(data)
    } catch (e) {}
  }

  const loadScannerSessions = async () => {
    try {
      const data = await superApi('/scanner-sessions')
      setScannerSessions(data)
    } catch (e) { console.error(e) }
  }

  useEffect(() => {
    if (tab === 'records') loadRecords()
    if (tab === 'holidays') loadHolidays()
    if (tab === 'audit') loadAuditLogs()
    if (tab === 'risk') loadRiskMembers()
    if (tab === 'reviews') loadReviews()
    if (tab === 'events') loadSuperEvents()
    if (tab === 'scanner') loadScannerSessions()
  }, [tab, filterRoom, filterMonth])

  const loadAll = async () => {
    try {
      const [ov, rm] = await Promise.all([superApi('/overview'), superApi('/rooms')])
      setOverview(ov); setRooms(rm)
    } catch { navigate('/super/login') }
  }

  const loadRecords = async () => {
    try {
      const params = new URLSearchParams()
      if (filterMonth) params.set('month', filterMonth)
      if (filterRoom !== 'all') params.set('roomId', filterRoom)
      const data = await superApi(`/records?${params}`)
      setRecords(data)
    } catch(e) { console.error(e) }
  }

  const loadHolidays = async () => {
    try {
      const data = await superApi('/holidays')
      setHolidays(data)
    } catch(e) { console.error(e) }
  }

  const loadAuditLogs = async () => {
    try {
      const data = await superApi('/audit-logs')
      setAuditLogs(data)
    } catch(e) { console.error(e) }
  }

  const loadRiskMembers = async () => {
    try {
      const data = await superApi('/risk-members')
      setRiskMembers(data)
    } catch(e) { console.error(e) }
  }

  const loadReviews = async () => {
    try {
      const data = await reviewApi()
      setReviews(data)
    } catch (e) { console.error(e) }
  }

  const saveReview = async () => {
    if (!editingReview) return
    try {
      const updated = await reviewApi(`/${editingReview.id}`, {
        method: 'PATCH',
        body: JSON.stringify({ rating: Number(editingReview.rating), message: editingReview.message })
      })
      setReviews(current => current.map(review => review.id === updated.id ? updated : review))
      setEditingReview(null)
      showToast('ແກ້ໄຂ Review ຮຽບຮ້ອຍແລ້ວ')
    } catch (e) {
      showToast(e.message, 'error')
    }
  }

  const showToast = (msg, type='success') => {
    setToast({ msg, type })
    setTimeout(() => setToast(null), 3000)
  }

  const handleLogout = () => { localStorage.removeItem('super_token'); navigate('/', { replace: true }) }

  const activateTab = index => {
    const nextIndex = (index + PRIMARY_SUPER_TABS.length) % PRIMARY_SUPER_TABS.length
    setTab(PRIMARY_SUPER_TABS[nextIndex].id)
    requestAnimationFrame(() => tabRefs.current[nextIndex]?.focus())
  }

  const handleTabKeyDown = (event, index) => {
    if (event.key === 'ArrowRight') {
      event.preventDefault()
      activateTab(index + 1)
    } else if (event.key === 'ArrowLeft') {
      event.preventDefault()
      activateTab(index - 1)
    } else if (event.key === 'Home') {
      event.preventDefault()
      activateTab(0)
    } else if (event.key === 'End') {
      event.preventDefault()
      activateTab(PRIMARY_SUPER_TABS.length - 1)
    }
  }

  const openSuperNotification = item => {
    const targetTab = new URLSearchParams(item.link || '').get('tab')
    if (SUPER_TABS.some(candidate => candidate.id === targetTab)) {
      setTab(targetTab)
      setMoreTabsOpen(false)
    }
  }

  const handleSaveRoom = async (form) => {
    if (modal === 'add') {
      await superApi('/rooms', { method:'POST', body:JSON.stringify(form) })
      showToast('ສ້າງຫ້ອງສຳເລັດ')
    } else {
      await superApi(`/rooms/${modal.id}`, { method:'PATCH', body:JSON.stringify(form) })
      showToast('ແກ້ໄຂຫ້ອງສຳເລັດ')
    }
    loadAll()
  }

  const handleDeleteRoom = async () => {
    await superApi(`/rooms/${deleteTarget.id}`, { method:'DELETE' })
    showToast('ລຶບຫ້ອງແລ້ວ')
    setDeleteTarget(null); loadAll()
  }

  const handleAddGlobalHoliday = async (e) => {
    e.preventDefault()
    if (!holidayForm.date) { showToast('ກະລຸນາເລືອກວັນທີ', 'error'); return }
    setSubmittingHoliday(true)
    try {
      await superApi('/holidays', { method: 'POST', body: JSON.stringify(holidayForm) })
      showToast('ເພີ່ມວັນພັກສ່ວນກາງຮຽບຮ້ອຍແລ້ວ')
      setHolidayForm({ date: '', name: '' })
      loadHolidays()
    } catch (e) {
      showToast(e.message, 'error')
    } finally {
      setSubmittingHoliday(false)
    }
  }

  const handleDeleteGlobalHoliday = async (id) => {
    try {
      await superApi(`/holidays/${id}`, { method: 'DELETE' })
      showToast('ລຶບວັນພັກສ່ວນກາງແລ້ວ')
      loadHolidays()
    } catch (e) {
      showToast(e.message, 'error')
    }
  }

  const totalMembers = overview.reduce((s,r) => s+r.memberCount, 0)
  const totalPresent = overview.reduce((s,r) => s+r.todayPresent, 0)
  const totalLate    = overview.reduce((s,r) => s+r.todayLate, 0)
  const totalAbsent  = overview.reduce((s,r) => s+r.todayAbsent, 0)

  const card = { background:'var(--surface-1)', border:'1px solid var(--border-soft)', borderRadius:12, boxShadow:'var(--shadow-panel)' }
  const inp = { width:'100%', padding:'9px 13px', background:'var(--surface-2)', border:'1px solid var(--border-soft)', borderRadius:8, color:'var(--text-soft)', fontSize:13, fontFamily:'inherit' }

  const statusStyle = (s) => ({
    present: { label:'ຕົງເວລາ', bg:'rgba(44,182,125,.12)', color:'#2CB67D' },
    late:    { label:'ມາຊ້າ',   bg:'rgba(232,160,69,.12)', color:'#E8A045' },
    absent:  { label:'ຂາດ',     bg:'rgba(224,92,106,.12)', color:'#E05C6A' },
  })[s] || { label:'–', bg:'var(--surface-2)', color:'var(--secondary-text)' }

  const actionBadge = (act) => {
    const map = {
      'SUPERADMIN_LOGIN_SUCCESS': { label: 'ເຂົ້າສູ່ລະບົບສຳເລັດ', bg: 'rgba(44,182,125,.12)', color: '#2CB67D' },
      'SUPERADMIN_LOGIN_FAILED':  { label: 'ເຂົ້າສູ່ລະບົບລົ້ມເຫຼວ', bg: 'rgba(224,92,106,.12)', color: '#E05C6A' },
      'CREATE_ROOM':             { label: 'ສ້າງຫ້ອງຮຽນ', bg: 'rgba(79,142,247,.12)', color: '#4F8EF7' },
      'EDIT_ROOM':               { label: 'ແກ້ໄຂຫ້ອງຮຽນ', bg: 'rgba(232,160,69,.12)', color: '#E8A045' },
      'DELETE_ROOM':             { label: 'ລຶບຫ້ອງຮຽນ', bg: 'rgba(224,92,106,.12)', color: '#E05C6A' },
      'ADD_GLOBAL_HOLIDAY':      { label: 'ເພີ່ມວັນພັກສ່ວນກາງ', bg: 'rgba(168,85,247,.12)', color: '#A855F7' },
      'DELETE_GLOBAL_HOLIDAY':   { label: 'ລຶບວັນພັກສ່ວນກາງ', bg: 'rgba(224,92,106,.12)', color: '#E05C6A' },
    }
    const res = map[act] || { label: act, bg: 'var(--surface-2)', color: 'var(--secondary-text)' }
    return <span style={{ padding: '3px 9px', borderRadius: 8, fontSize: 11, fontWeight: 700, background: res.bg, color: res.color }}>{res.label}</span>
  }

  return (
    <div className="super-shell" style={{ minHeight:'100vh', color:'var(--text-soft)', fontFamily:'inherit' }}>

      {/* Toast */}
      {toast && (
        <div style={{ position:'fixed', bottom:20, right:20, zIndex:999, display:'flex', alignItems:'center', gap:8, padding:'12px 18px', background:'var(--surface-1)', border:'1px solid var(--border-soft)', borderRadius:16, fontSize:13, fontWeight:500, color:'var(--text-main)', boxShadow:'0 8px 24px rgba(6,8,13,0.12)', animation:'toastIn 0.3s cubic-bezier(0.16, 1, 0.3, 1)' }}>
          <span style={{ width:6, height:6, borderRadius:'50%', background:toast.type==='success'?'#2CB67D':'#E05C6A', boxShadow:`0 0 6px ${toast.type==='success'?'#2CB67D':'#E05C6A'}` }}/>
          {toast.type==='success' ? <Check size={16} style={{color:'#2CB67D'}} /> : <X size={16} style={{color:'#E05C6A'}} />} {toast.msg}
        </div>
      )}

      {/* Navbar */}
      <nav aria-label="ເມນູຜູ້ດູແລລະບົບ" style={{ position:'sticky', top:0, zIndex:100, minHeight:64, background:'var(--bg-band)', borderBottom:'1px solid var(--border-soft)', boxShadow:'var(--shadow-panel)' }}>
        <div style={{ width:'min(100% - 32px, 1080px)', minHeight:64, margin:'0 auto', display:'flex', alignItems:'center', gap:8 }}>
        <img src="/icon-super-admin.png" alt="" style={{ width:36, height:36, borderRadius:10, objectFit:'cover', marginRight:2 }} />
        <div style={{ fontSize:14, fontWeight:800, color:'var(--text-main)' }}>ຜູ້ດູແລລະບົບ</div>
        <div style={{ flex:1 }}/>
        <button
          onClick={toggleTheme}
          aria-label={theme === 'dark' ? 'ປ່ຽນເປັນໂໝດສະຫວ່າງ' : 'ປ່ຽນເປັນໂໝດມືດ'}
          title={theme === 'dark' ? 'ໂໝດສະຫວ່າງ' : 'ໂໝດມືດ'}
          style={{
            width: 40,
            height: 40,
            borderRadius: 'var(--radius-md)',
            background: 'var(--surface-2)',
            color: 'var(--secondary-text)',
            border: '1px solid var(--border-soft)',
            cursor: 'pointer',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            transition: 'background-color 0.2s, color 0.2s'
          }}
        >
          {theme === 'dark' ? <Sun size={16} /> : <Moon size={16} />}
        </button>
        <SuperNotificationBell onOpenNotification={openSuperNotification} />
        <button onClick={handleLogout} style={{ minHeight:40, padding:'6px 12px', borderRadius:'var(--radius-md)', fontSize:12, fontWeight:700, background:'var(--surface-2)', color:'var(--secondary-text)', border:'1px solid var(--border-soft)', cursor:'pointer', fontFamily:'inherit' }}>ອອກລະບົບ</button>
        </div>
      </nav>

      <div style={{ maxWidth:1080, margin:'0 auto', padding:'24px 16px', position:'relative', zIndex:1 }}>
        {/* Page title */}
        <div className="animate-fade-up" style={{ marginBottom:20 }}>
          <h1 style={{ fontSize:20, fontWeight:700, color:'var(--text-main)' }}>ພາບລວມລະບົບສ່ວນກາງ</h1>
          <p style={{ fontSize:13, color:'var(--secondary-text)', marginTop:2 }}>{rooms.length} ຫ້ອງ · {totalMembers} ສະມາຊິກທັງໝົດ</p>
        </div>

        {/* Summary stats */}
        <div style={{ display:'grid', gridTemplateColumns:'repeat(auto-fit,minmax(140px,1fr))', gap:12, marginBottom:20 }}>
          {[
            { l:'ຫ້ອງທັງໝົດ', v:rooms.length,   c:'#5BAAB2' },
            { l:'ສະມາຊິກທັງໝົດ', v:totalMembers, c:'#179E8F' },
            { l:'ມາມື້ນີ້',     v:totalPresent, c:'#2CB67D' },
            { l:'ມາຊ້າ',        v:totalLate,    c:'#E8A045' },
            { l:'ຂາດ',          v:totalAbsent,  c:'#E05C6A' },
          ].map((s,i) => (
            <div key={s.l} className="animate-fade-up" style={{ ...card, padding:'14px 18px', animationDelay:`${i * 0.05}s` }}>
              <div style={{ fontSize:10, fontWeight:700, color:'var(--secondary-text)', textTransform:'uppercase', letterSpacing:'1px', marginBottom:6 }}>{s.l}</div>
              <div style={{ fontSize:30, fontWeight:700, color:s.c, fontFamily:'Space Grotesk,monospace' }}>{s.v}</div>
            </div>
          ))}
        </div>

        {/* Tabs */}
        <div className="super-tabs" role="tablist" aria-label="ເມນູຜູ້ດູແລລະບົບ" aria-orientation="horizontal">
          {PRIMARY_SUPER_TABS.map((item, index) => (
            <button
              key={item.id}
              id={`super-tab-${item.id}`}
              type="button"
              role="tab"
              ref={node => { tabRefs.current[index] = node }}
              aria-selected={tab === item.id}
              aria-controls={`super-panel-${item.id}`}
              tabIndex={tab === item.id ? 0 : -1}
              onClick={() => setTab(item.id)}
              onKeyDown={(event) => handleTabKeyDown(event, index)}
              className={`super-tab ${tab === item.id ? 'is-active' : ''}`}
            >
              {item.icon} {item.label}
            </button>
          ))}
          <div style={{ position: 'relative', flex: '0 0 auto' }}>
            <button
              type="button"
              className={`super-tab ${moreTabsOpen || MORE_SUPER_TABS.some(item => item.id === tab) ? 'is-active' : ''}`}
              onClick={() => setMoreTabsOpen(current => !current)}
              aria-expanded={moreTabsOpen}
              aria-controls="super-more-tabs"
            >
              ເພີ່ມເຕີມ <ChevronDown size={16} />
            </button>
            {false && (
              <div id="super-more-tabs" role="menu" aria-label="ເມນູເພີ່ມເຕີມ" style={{ position: 'absolute', top: 'calc(100% + 8px)', right: 0, zIndex: 120, width: 220, padding: 8, border: '1px solid var(--border-soft)', borderRadius: 'var(--radius-lg)', background: 'var(--surface-1)', boxShadow: 'var(--shadow-elevated)' }}>
                {MORE_SUPER_TABS.map(item => (
                  <button
                    key={item.id}
                    type="button"
                    role="menuitem"
                    onClick={() => { setTab(item.id); setMoreTabsOpen(false) }}
                    style={{ width: '100%', minHeight: 42, display: 'flex', alignItems: 'center', gap: 9, padding: '9px 10px', border: 0, borderRadius: 'var(--radius-sm)', background: tab === item.id ? 'var(--primary-alpha-10)' : 'transparent', color: tab === item.id ? 'var(--primary)' : 'var(--text-soft)', cursor: 'pointer', font: 'inherit', fontSize: 13, fontWeight: 700, textAlign: 'left' }}
                  >{item.icon} {item.label}</button>
                ))}
              </div>
            )}
          </div>
        </div>

        {moreTabsOpen && (
          <section role="menu" aria-label="ເມນູເພີ່ມເຕີມ" style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(180px, 1fr))', gap: 8, margin: '-8px 0 20px', padding: 10, border: '1px solid var(--border-soft)', borderRadius: 'var(--radius-lg)', background: 'var(--surface-1)' }}>
            {MORE_SUPER_TABS.map(item => (
              <button
                key={item.id}
                type="button"
                role="menuitem"
                onClick={() => { setTab(item.id); setMoreTabsOpen(false) }}
                style={{ minHeight: 44, display: 'flex', alignItems: 'center', gap: 9, padding: '9px 10px', border: 0, borderRadius: 'var(--radius-sm)', background: tab === item.id ? 'var(--primary-alpha-10)' : 'var(--surface-2)', color: tab === item.id ? 'var(--primary)' : 'var(--text-soft)', cursor: 'pointer', font: 'inherit', fontSize: 13, fontWeight: 700, textAlign: 'left' }}
              >{item.icon} {item.label}</button>
            ))}
          </section>
        )}

        <div key={tab} id={`super-panel-${tab}`} role="tabpanel" aria-labelledby={`super-tab-${tab}`} className="animate-fade-up" style={{ width: '100%' }}>
        
        {/* OVERVIEW TAB */}
        {tab==='overview' && (
          <div style={{ display:'flex', flexDirection:'column', gap:16 }}>
            {/* Bar chart */}
            <div className="animate-fade-up" style={{ ...card, padding:20, animationDelay: '0.05s' }}>
              <div style={{ fontSize:10, fontWeight:700, color:'var(--secondary-text)', textTransform:'uppercase', letterSpacing:'1px', marginBottom:16 }}>ອັດຕາການມາຮຽນມື້ນີ້ ແຍກຕາມຫ້ອງ</div>
              <ResponsiveContainer width="100%" height={180}>
                <BarChart data={overview} barSize={20} barGap={4}>
                  <XAxis dataKey="name" tick={{ fill:'var(--secondary-text)', fontSize:11 }} axisLine={false} tickLine={false}/>
                  <YAxis hide domain={[0,100]}/>
                  <Tooltip contentStyle={{ background:'var(--surface-1)', border:'1px solid var(--border-soft)', borderRadius:10, color:'var(--text-main)', fontSize:12, boxShadow:'0 4px 12px rgba(0,0,0,0.1)' }} cursor={{ fill:'rgba(23,158,143,0.05)' }} formatter={(v)=>`${v}%`}/>
                  <Bar dataKey="monthRate" name="ອັດຕາ%" radius={[6,6,0,0]}>
                    {overview.map((r,i) => <Cell key={i} fill={r.monthRate>70?'#2CB67D':r.monthRate>50?'#E8A045':'#E05C6A'}/>)}
                  </Bar>
                </BarChart>
              </ResponsiveContainer>
            </div>

            {/* Room cards */}
            <div style={{ display:'grid', gridTemplateColumns:'repeat(auto-fit,minmax(240px,1fr))', gap:12 }}>
              {overview.map((r,i) => (
                <div key={r.id} className="animate-fade-up" style={{ ...card, padding:18, animationDelay:`${0.1 + i * 0.04}s` }}>
                  <div style={{ display:'flex', alignItems:'center', justifyContent:'space-between', marginBottom:12 }}>
                    <div>
                      <div style={{ fontSize:15, fontWeight:700, color:'var(--text-main)' }}>{r.name}</div>
                      <div style={{ fontSize:11, color:'var(--secondary-text)' }}>{r.code} · {r.memberCount} ຄົນ</div>
                    </div>
                    <div style={{ fontSize:22, fontWeight:700, color: r.monthRate>70?'#2CB67D':r.monthRate>50?'#E8A045':'#E05C6A', fontFamily:'Space Grotesk' }}>{r.monthRate}%</div>
                  </div>
                  <div style={{ display:'flex', gap:12 }}>
                    {[{v:r.todayPresent,c:'#2CB67D',l:'ມາ'},{v:r.todayLate,c:'#E8A045',l:'ຊ້າ'},{v:r.todayAbsent,c:'#E05C6A',l:'ຂາດ'}].map(s=>(
                      <div key={s.l} style={{ textAlign:'center' }}>
                        <div style={{ fontSize:18, fontWeight:700, color:s.c, fontFamily:'Space Grotesk' }}>{s.v}</div>
                        <div style={{ fontSize:10, color:'var(--secondary-text)' }}>{s.l}</div>
                      </div>
                    ))}
                  </div>
                  <div style={{ height:4, background:'var(--surface-2)', borderRadius:2, marginTop:12, overflow:'hidden' }}>
                    <div style={{ height:'100%', width:'100%', transform:`scaleX(${r.monthRate / 100})`, transformOrigin:'left', background: r.monthRate>70?'#2CB67D':r.monthRate>50?'#E8A045':'#E05C6A', borderRadius:2, transition:'transform 1s cubic-bezier(0.16, 1, 0.3, 1)' }}/>
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* ROOMS TAB */}
        {tab==='rooms' && (
          <div>
            <div style={{ display:'flex', justifyContent:'flex-end', marginBottom:14 }}>
              <button onClick={()=>setModal('add')} style={{ padding:'10px 20px', borderRadius:12, fontSize:13, fontWeight:700, background:'var(--primary)', color:'white', border:'none', cursor:'pointer', fontFamily:'inherit', boxShadow:'var(--shadow-action)' }}>
                + ສ້າງຫ້ອງໃໝ່
              </button>
            </div>
            <div style={{ ...card, overflow:'hidden' }}>
              {rooms.map((r,i) => (
                <div key={r.id} className="animate-slide-right" style={{ display:'flex', alignItems:'center', padding:'14px 20px', borderBottom: i<rooms.length-1?'1px solid var(--border-soft)':'none', flexWrap:'wrap', gap:12, animationDelay:`${i * 0.04}s` }}>
                  <div style={{ width:40, height:40, borderRadius:12, background:'rgba(23,158,143,0.12)', display:'flex', alignItems:'center', justifyContent:'center', fontSize:15, fontWeight:700, color:'var(--primary)', flexShrink:0 }}>
                    {r.name[0]}
                  </div>
                  <div style={{ flex:1, minWidth:120 }}>
                    <div style={{ fontSize:14, fontWeight:600, color:'var(--text-main)' }}>{r.name}</div>
                    <div style={{ fontSize:11, color:'var(--secondary-text)' }}>{r.code} · {r.memberCount} ສະມາຊິກ {r.adminName ? `· ແອັດມິນ: ${r.adminName}` : ''}</div>
                  </div>
                  <div style={{ display:'flex', gap:14, marginLeft:'auto' }}>
                    {[{v:r.present||0,c:'#2CB67D',l:'ມາ'},{v:r.late||0,c:'#E8A045',l:'ຊ້າ'},{v:r.absent||0,c:'#E05C6A',l:'ຂາດ'}].map(s=>(
                      <div key={s.l} style={{ textAlign:'center' }}>
                        <div style={{ fontSize:15, fontWeight:700, color:s.c, fontFamily:'Space Grotesk' }}>{s.v}</div>
                        <div style={{ fontSize:10, color:'var(--secondary-text)' }}>{s.l}</div>
                      </div>
                    ))}
                  </div>
                  <div style={{ display:'flex', gap:6, flexShrink:0 }}>
                    <button onClick={()=>setModal(r)} style={{ display:'flex', alignItems:'center', gap:4, padding:'6px 12px', borderRadius:9, fontSize:12, fontWeight:600, background:'var(--surface-2)', color:'var(--secondary-text)', border:'1px solid var(--border-soft)', cursor:'pointer', fontFamily:'inherit' }}><Pencil size={14} /> ແກ້ໄຂ</button>
                    <button onClick={()=>setDeleteTarget(r)} style={{ display:'flex', alignItems:'center', padding:'6px 10px', borderRadius:9, fontSize:12, fontWeight:600, background:'rgba(224,92,106,0.1)', color:'var(--accent-rose)', border:'1px solid rgba(224,92,106,0.2)', cursor:'pointer', fontFamily:'inherit' }}><Trash2 size={14} /></button>
                  </div>
                </div>
              ))}
              {rooms.length===0 && <p style={{ padding:32, textAlign:'center', color:'var(--text-muted)', fontSize:13 }}>ຍັງບໍ່ມີຫ້ອງ</p>}
            </div>
          </div>
        )}

        {/* RECORDS TAB */}
        {tab==='records' && (
          <div>
            <div style={{ display:'flex', gap:8, marginBottom:14, flexWrap:'wrap' }}>
              <input type="month" value={filterMonth} onChange={e=>setFilterMonth(e.target.value)}
                style={{ padding:'8px 12px', background:'var(--surface-1)', border:'1px solid var(--border-soft)', borderRadius:10, color:'var(--text-soft)', fontSize:13, fontFamily:'inherit' }}/>
              <select value={filterRoom} onChange={e=>setFilterRoom(e.target.value)}
                style={{ padding:'8px 14px', background:'var(--surface-1)', border:'1px solid var(--border-soft)', borderRadius:10, color:'var(--text-soft)', fontSize:13, fontFamily:'inherit' }}>
                <option value="all">ທຸກຫ້ອງ</option>
                {rooms.map(r => <option key={r.id} value={r.id}>{r.name}</option>)}
              </select>
              <span style={{ fontSize:13, color:'var(--secondary-text)', alignSelf:'center' }}>{records.length} ລາຍການ</span>
            </div>
            <div style={{ ...card, overflow:'hidden' }}>
              <div style={{ overflowX:'auto' }}>
                <table style={{ width:'100%', borderCollapse:'collapse', fontSize:13, fontFamily:'inherit' }}>
                  <thead>
                    <tr style={{ background:'var(--surface-2)' }}>
                      {['ຫ້ອງ','ວັນທີ','ຊື່','ຕອນເຊົ້າ','ຕອນສວາຍ'].map(h=>(
                        <th key={h} style={{ padding:'10px 14px', textAlign:h==='ຕອນເຊົ້າ'||h==='ຕອນສວາຍ'?'center':'left', fontSize:10, fontWeight:700, color:'var(--secondary-text)', textTransform:'uppercase', letterSpacing:'1px', borderBottom:'1px solid var(--border-soft)', whiteSpace:'nowrap' }}>{h}</th>
                      ))}
                    </tr>
                  </thead>
                  <tbody>
                    {(() => {
                      const grouped = Object.values(records.reduce((acc, curr) => {
                        const key = `${curr.date}_${curr.member?.id}`;
                        if (!acc[key]) {
                          acc[key] = { id: key, date: curr.date, member: curr.member, morning: null, afternoon: null };
                        }
                        if (curr.session === 'morning') acc[key].morning = curr;
                        if (curr.session === 'afternoon') acc[key].afternoon = curr;
                        return acc;
                      }, {})).sort((a,b) => new Date(b.date) - new Date(a.date));

                      return grouped.slice(0, 100).map((g) => {
                        const mAbsent = g.morning?.status === 'absent';
                        const aAbsent = g.afternoon?.status === 'absent';
                        const mEmpty = !g.morning;
                        const aEmpty = !g.afternoon;
                        const isAbsentAllDay = (mAbsent || mEmpty) && (aAbsent || aEmpty) && (g.morning || g.afternoon);

                        return (
                          <tr key={g.id} style={{ borderBottom:'1px solid var(--border-soft)', transition:'background .15s' }}
                            onMouseEnter={e=>e.currentTarget.style.background='rgba(23,158,143,0.03)'}
                            onMouseLeave={e=>e.currentTarget.style.background=''}>
                            <td style={{ padding:'10px 14px', fontSize:11 }}>
                              <span style={{ padding:'2px 8px', borderRadius:6, background:'rgba(23,158,143,0.1)', color:'var(--primary)', fontWeight:600 }}>{g.member?.room?.code||'–'}</span>
                            </td>
                            <td style={{ padding:'10px 14px', fontFamily:'Space Grotesk,monospace', fontSize:12, color:'var(--secondary-text)', whiteSpace:'nowrap' }}>{g.date}</td>
                            <td style={{ padding:'10px 14px' }}>
                              <div style={{ display:'flex', alignItems:'center', gap:7 }}>
                                <div style={{ width:24, height:24, borderRadius:'50%', flexShrink:0, fontSize:10, fontWeight:700, display:'flex', alignItems:'center', justifyContent:'center', background:(g.member?.color||'#179E8F')+'18', color:g.member?.color||'#179E8F' }}>{g.member?.name?.[0]||'?'}</div>
                                <span style={{ fontWeight:500, color:'var(--text-main)' }}>{g.member?.name||'?'}</span>
                              </div>
                            </td>
                            {isAbsentAllDay ? (
                              <td colSpan={2} style={{ padding:'10px 14px', textAlign:'center' }}>
                                <span style={{ display:'inline-flex', alignItems:'center', gap:4, fontSize:11, fontWeight:700, padding:'4px 12px', borderRadius:8, background:'rgba(224,92,106,0.12)', color:'#E05C6A' }}><XCircle size={13} /> ຂາດຮຽນໝົດມື້</span>
                              </td>
                            ) : (
                              <>
                                <td style={{ padding:'10px 14px', textAlign:'center' }}>
                                  {g.morning ? (
                                    <div style={{display:'inline-flex',alignItems:'center',gap:6}}>
                                      <span style={{ fontSize:11, fontWeight:700, padding:'3px 9px', borderRadius:20, background:statusStyle(g.morning.status).bg, color:statusStyle(g.morning.status).color }}>{statusStyle(g.morning.status).label}</span>
                                      <span style={{fontFamily:'Space Grotesk,monospace',fontSize:11,color:'var(--secondary-text)'}}>{g.morning.scanTime||'–'}</span>
                                    </div>
                                  ) : <span style={{color:'var(--text-muted)'}}>–</span>}
                                </td>
                                <td style={{ padding:'10px 14px', textAlign:'center' }}>
                                  {g.afternoon ? (
                                    <div style={{display:'inline-flex',alignItems:'center',gap:6}}>
                                      <span style={{ fontSize:11, fontWeight:700, padding:'3px 9px', borderRadius:20, background:statusStyle(g.afternoon.status).bg, color:statusStyle(g.afternoon.status).color }}>{statusStyle(g.afternoon.status).label}</span>
                                      <span style={{fontFamily:'Space Grotesk,monospace',fontSize:11,color:'var(--secondary-text)'}}>{g.afternoon.scanTime||'–'}</span>
                                    </div>
                                  ) : <span style={{color:'var(--text-muted)'}}>–</span>}
                                </td>
                              </>
                            )}
                          </tr>
                        )
                      })
                    })()}
                    {records.length===0 && <tr><td colSpan={5} style={{ padding:32, textAlign:'center', color:'var(--text-muted)' }}>ບໍ່ພົບຂໍ້ມູນ</td></tr>}
                  </tbody>
                </table>
              </div>
            </div>
          </div>
        )}

        {/* PHASE 8: SCANNER SESSIONS MONITORING TAB */}
        {tab==='scanner' && (
          <div style={{ display:'flex', flexDirection:'column', gap:16 }}>
            <div style={{ ...card, padding: 18, display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
                <div style={{ width: 40, height: 40, borderRadius: 10, background: 'rgba(23,158,143,0.12)', color: 'var(--primary)', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                  <QrCode size={20} />
                </div>
                <div>
                  <h3 style={{ fontSize: 16, fontWeight: 700, color: 'var(--text-main)' }}>ຕິດຕາມສິດສະແກນຊົ່ວຄາວ (Temporary Scanner Sessions)</h3>
                  <p style={{ fontSize: 12, color: 'var(--secondary-text)' }}>ຕິດຕາມສະຖານະຕົວສະແກນຊົ່ວຄາວທຸກຫ້ອງໃນລະບົບ (ລວມທັງ ACTIVE, PENDING, ACCEPTED, EXPIRED, CANCELLED)</p>
                </div>
              </div>
              <button 
                onClick={loadScannerSessions}
                style={{ display: 'inline-flex', alignItems: 'center', gap: 6, padding: '8px 14px', borderRadius: 8, fontSize: 12, fontWeight: 600, background: 'var(--surface-2)', color: 'var(--text-soft)', border: '1px solid var(--border-soft)', cursor: 'pointer', fontFamily: 'inherit' }}
              >
                <RefreshCw size={14} /> ໂຫຼດຄືນ
              </button>
            </div>

            <div style={{ ...card, overflow: 'hidden' }}>
              <div style={{ overflowX: 'auto' }}>
                <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: 13, textAlign: 'left' }}>
                  <thead>
                    <tr style={{ background: 'var(--surface-2)', borderBottom: '1px solid var(--border-soft)', color: 'var(--secondary-text)', fontSize: 12, fontWeight: 600 }}>
                      <th style={{ padding: '12px 16px' }}>ຫ້ອງ (Room)</th>
                      <th style={{ padding: '12px 16px' }}>ຫົວໜ້າຫ້ອງ (Admin)</th>
                      <th style={{ padding: '12px 16px' }}>ຕົວສະແກນຊົ່ວຄາວ (Scanner)</th>
                      <th style={{ padding: '12px 16px' }}>ຊ່ວງເວລາ (Window)</th>
                      <th style={{ padding: '12px 16px', textAlign: 'center' }}>ສະຖານະ (Status)</th>
                      <th style={{ padding: '12px 16px' }}>ເວລາສ້າງ / ຕອບຮັບ</th>
                    </tr>
                  </thead>
                  <tbody>
                    {scannerSessions.map(s => {
                      const statusColors = {
                        ACTIVE: { bg: 'rgba(16,185,129,0.12)', color: '#10B981', label: 'ACTIVE', icon: <CheckCircle2 size={12} /> },
                        ACCEPTED: { bg: 'rgba(59,130,246,0.12)', color: '#3B82F6', label: 'ACCEPTED', icon: <CheckCircle2 size={12} /> },
                        PENDING: { bg: 'rgba(245,158,11,0.12)', color: '#F59E0B', label: 'PENDING', icon: <Clock size={12} /> },
                        EXPIRED: { bg: 'rgba(107,114,128,0.12)', color: '#6B7280', label: 'EXPIRED', icon: <Clock size={12} /> },
                        CANCELLED: { bg: 'rgba(239,68,68,0.12)', color: '#EF4444', label: 'CANCELLED', icon: <XCircle size={12} /> },
                        REJECTED: { bg: 'rgba(239,68,68,0.12)', color: '#EF4444', label: 'REJECTED', icon: <XCircle size={12} /> },
                      }
                      const st = statusColors[s.logicalStatus || s.status] || { bg: 'var(--surface-2)', color: 'var(--text-soft)', label: s.status, icon: null }
                      const startStr = new Date(s.startTime).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })
                      const endStr = new Date(s.endTime).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })
                      return (
                        <tr key={s.id} style={{ borderBottom: '1px solid var(--border-soft)' }}>
                          <td style={{ padding: '12px 16px' }}>
                            <div style={{ fontWeight: 700, color: 'var(--text-main)' }}>{s.room?.name || 'N/A'}</div>
                            <div style={{ fontSize: 11, color: 'var(--secondary-text)', fontFamily: 'Space Grotesk, monospace' }}>{s.room?.code}</div>
                          </td>
                          <td style={{ padding: '12px 16px', fontWeight: 600, color: 'var(--text-soft)' }}>
                            {s.admin?.name || s.primaryAdminName || 'Admin'}
                          </td>
                          <td style={{ padding: '12px 16px' }}>
                            <div style={{ fontWeight: 600, color: 'var(--text-main)' }}>{s.member?.name || 'N/A'}</div>
                            <div style={{ fontSize: 11, color: 'var(--secondary-text)', fontFamily: 'Space Grotesk, monospace' }}>{s.member?.studentId}</div>
                          </td>
                          <td style={{ padding: '12px 16px', fontFamily: 'Space Grotesk, monospace', fontSize: 12, fontWeight: 600, color: 'var(--text-soft)' }}>
                            {startStr} – {endStr}
                          </td>
                          <td style={{ padding: '12px 16px', textAlign: 'center' }}>
                            <span style={{ display: 'inline-flex', alignItems: 'center', gap: 4, fontSize: 11, fontWeight: 700, padding: '4px 10px', borderRadius: 20, background: st.bg, color: st.color }}>
                              {st.icon} {st.label}
                            </span>
                          </td>
                          <td style={{ padding: '12px 16px', fontSize: 11, color: 'var(--secondary-text)' }}>
                            <div>ສ້າງ: {new Date(s.createdAt).toLocaleString()}</div>
                            {s.acceptedAt && <div style={{ color: 'var(--primary)' }}>ຮັບ: {new Date(s.acceptedAt).toLocaleString()}</div>}
                          </td>
                        </tr>
                      )
                    })}
                    {scannerSessions.length === 0 && (
                      <tr>
                        <td colSpan={6} style={{ padding: 32, textAlign: 'center', color: 'var(--text-muted)' }}>
                          ບໍ່ມີປະຫວັດຫຼືຂໍ້ມູນຕົວສະແກນຊົ່ວຄາວໃນລະບົບ
                        </td>
                      </tr>
                    )}
                  </tbody>
                </table>
              </div>
            </div>
          </div>
        )}

        {/* PHASE 1: GLOBAL HOLIDAYS TAB */}
        {tab==='holidays' && (
          <div style={{ display:'flex', flexDirection:'column', gap:16 }}>
            {/* Add Holiday Form */}
            <div style={{ ...card, padding: 20 }}>
              <h3 style={{ fontSize: 15, fontWeight: 700, marginBottom: 12, color: 'var(--text-main)' }}>+ ກຳນົດວັນພັກສ່ວນກາງ (ບັງຄັບໃຊ້ທຸກຫ້ອງ)</h3>
              <form onSubmit={handleAddGlobalHoliday} style={{ display: 'flex', gap: 10, flexWrap: 'wrap', alignItems: 'center' }}>
                <input 
                  type="date" 
                  value={holidayForm.date} 
                  onChange={e => setHolidayForm(f => ({ ...f, date: e.target.value }))}
                  style={{ ...inp, width: 170 }} 
                />
                <input 
                  type="text" 
                  placeholder="ຊື່ວັນພັກ (ຕົວຢ່າງ: ວັນພັກພິເສດ)" 
                  value={holidayForm.name} 
                  onChange={e => setHolidayForm(f => ({ ...f, name: e.target.value }))}
                  style={{ ...inp, flex: 1, minWidth: 200 }} 
                />
                <button 
                  type="submit" 
                  disabled={submittingHoliday}
                  style={{ padding: '9px 20px', borderRadius: 9, fontSize: 13, fontWeight: 700, background: 'var(--primary)', color: 'white', border: 'none', cursor: 'pointer', fontFamily: 'inherit', display: 'flex', alignItems: 'center', gap: 6, boxShadow: 'var(--shadow-action)' }}
                >
                  <Plus size={16} /> {submittingHoliday ? 'ກຳລັງບັນທຶກ...' : 'ເພີ່ມວັນພັກ'}
                </button>
              </form>
            </div>

            {/* Global Holidays List */}
            <div style={{ ...card, overflow: 'hidden' }}>
              <div style={{ padding: '14px 20px', borderBottom: '1px solid var(--border-soft)', fontSize: 13, fontWeight: 700, color: 'var(--text-main)', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                <span>ລາຍການວັນພັກສ່ວນກາງ</span>
                <span style={{ fontSize: 12, color: 'var(--secondary-text)', fontWeight: 500 }}>{holidays.length} ວັນ</span>
              </div>
              <div>
                {holidays.map((h, i) => (
                  <div key={h.id} style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', padding: '14px 20px', borderBottom: i < holidays.length - 1 ? '1px solid var(--border-soft)' : 'none' }}>
                    <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
                      <span style={{ padding: '4px 10px', borderRadius: 8, background: 'rgba(168,85,247,0.12)', color: '#A855F7', fontWeight: 700, fontFamily: 'Space Grotesk, monospace', fontSize: 12 }}>{h.date}</span>
                      <span style={{ fontSize: 14, fontWeight: 600, color: 'var(--text-main)' }}>{h.name || 'ວັນພັກ'}</span>
                    </div>
                    <button 
                      onClick={() => handleDeleteGlobalHoliday(h.id)} 
                      style={{ display: 'flex', alignItems: 'center', gap: 4, padding: '6px 12px', borderRadius: 8, fontSize: 12, fontWeight: 600, background: 'rgba(224,92,106,0.1)', color: 'var(--accent-rose)', border: '1px solid rgba(224,92,106,0.2)', cursor: 'pointer', fontFamily: 'inherit' }}
                    >
                      <Trash2 size={14} /> ລຶບ
                    </button>
                  </div>
                ))}
                {holidays.length === 0 && <p style={{ padding: 32, textAlign: 'center', color: 'var(--text-muted)', fontSize: 13 }}>ຍັງບໍ່ມີວັນພັກສ່ວນກາງ</p>}
              </div>
            </div>
          </div>
        )}

        {/* PHASE 1: EARLY WARNING / RISK ALERTS TAB */}
        {tab==='risk' && (
          <div style={{ display:'flex', flexDirection:'column', gap:16 }}>
            <div style={{ ...card, padding: 18, borderLeft: '4px solid #E05C6A', display: 'flex', alignItems: 'center', gap: 14 }}>
              <div style={{ width: 42, height: 42, borderRadius: 12, background: 'rgba(224,92,106,0.12)', display: 'flex', alignItems: 'center', justifyContent: 'center', color: '#E05C6A' }}>
                <ShieldAlert size={22} />
              </div>
              <div>
                <h3 style={{ fontSize: 15, fontWeight: 700, color: 'var(--text-main)' }}>ລະບົບແຈ້ງເຕືອນຄວາມສ່ຽງຂາດຮຽນ</h3>
                <p style={{ fontSize: 12, color: 'var(--secondary-text)', marginTop: 2 }}>
                  ສະແດງລາຍຊື່ສະມາຊິກທີ່ມີອັດຕາການຂາດຮຽນ &gt; 20% ຫຼື ຂາດຕິດຕໍ່ກັນຢ່າງນ້ອຍ 2 ມື້ໃນເດືອນນີ້
                </p>
              </div>
            </div>

            <div style={{ ...card, overflow: 'hidden' }}>
              <div style={{ overflowX: 'auto' }}>
                <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: 13, fontFamily: 'inherit' }}>
                  <thead>
                    <tr style={{ background: 'var(--surface-2)' }}>
                      {['ລະດັບຄວາມສ່ຽງ', 'ຫ້ອງຮຽນ', 'ລະຫັດ / ຊື່ສະມາຊິກ', 'ຂາດຮຽນສະສົມ', 'ຂາດຕິດຕໍ່ກັນ', 'ອັດຕາການມາຮຽນ'].map(h => (
                        <th key={h} style={{ padding: '10px 14px', textAlign: h === 'ລະດັບຄວາມສ່ຽງ' || h === 'ຂາດຮຽນສະສົມ' || h === 'ຂາດຕິດຕໍ່ກັນ' || h === 'ອັດຕາການມາຮຽນ' ? 'center' : 'left', fontSize: 10, fontWeight: 700, color: 'var(--secondary-text)', textTransform: 'uppercase', letterSpacing: '1px', borderBottom: '1px solid var(--border-soft)', whiteSpace: 'nowrap' }}>{h}</th>
                      ))}
                    </tr>
                  </thead>
                  <tbody>
                    {riskMembers.map(m => (
                      <tr key={m.memberId} style={{ borderBottom: '1px solid var(--border-soft)' }}>
                        <td style={{ padding: '10px 14px', textAlign: 'center' }}>
                          <span style={{ padding: '3px 10px', borderRadius: 20, fontSize: 10, fontWeight: 800, background: m.riskLevel === 'HIGH' ? 'rgba(224,92,106,0.15)' : 'rgba(232,160,69,0.15)', color: m.riskLevel === 'HIGH' ? '#E05C6A' : '#E8A045' }}>
                            {m.riskLevel === 'HIGH' ? 'ຄວາມສ່ຽງສູງ' : 'ປານກາງ'}
                          </span>
                        </td>
                        <td style={{ padding: '10px 14px' }}>
                          <span style={{ padding: '2px 8px', borderRadius: 6, background: 'rgba(23,158,143,0.1)', color: 'var(--primary)', fontWeight: 600, fontSize: 11 }}>{m.roomCode}</span>
                          <div style={{ fontSize: 11, color: 'var(--secondary-text)', marginTop: 2 }}>{m.roomName}</div>
                        </td>
                        <td style={{ padding: '10px 14px' }}>
                          <div style={{ fontWeight: 600, color: 'var(--text-main)' }}>{m.name}</div>
                          <div style={{ fontSize: 11, color: 'var(--secondary-text)', fontFamily: 'Space Grotesk' }}>ID: {m.studentId} {m.phone ? `· ${m.phone}` : ''}</div>
                        </td>
                        <td style={{ padding: '10px 14px', textAlign: 'center', fontFamily: 'Space Grotesk', fontWeight: 700, color: '#E05C6A', fontSize: 14 }}>
                          {m.absentCount} / {m.totalSessions} ຮອບ
                        </td>
                        <td style={{ padding: '10px 14px', textAlign: 'center' }}>
                          <span style={{ fontWeight: 700, color: m.consecutiveAbsentDays >= 3 ? '#E05C6A' : 'var(--text-main)' }}>
                            {m.consecutiveAbsentDays > 0 ? `${m.consecutiveAbsentDays} ມື້` : '–'}
                          </span>
                        </td>
                        <td style={{ padding: '10px 14px', textAlign: 'center' }}>
                          <span style={{ fontFamily: 'Space Grotesk', fontWeight: 700, color: m.attendanceRate < 60 ? '#E05C6A' : '#E8A045' }}>
                            {m.attendanceRate}%
                          </span>
                        </td>
                      </tr>
                    ))}
                    {riskMembers.length === 0 && (
                      <tr><td colSpan={6} style={{ padding: 32, textAlign: 'center', color: '#2CB67D', fontSize: 13, fontWeight: 600 }}>ບໍ່ພົບສະມາຊິກທີ່ມີຄວາມສ່ຽງຂາດຮຽນສູງໃນເດືອນນີ້</td></tr>
                    )}
                  </tbody>
                </table>
              </div>
            </div>
          </div>
        )}

        {tab === 'reviews' && (
          <div style={{ ...card, overflow: 'hidden' }}>
            <div style={{ padding: '16px 20px', borderBottom: '1px solid var(--border-soft)' }}>
              <h3 style={{ margin: 0, fontSize: 15, color: 'var(--text-main)' }}>Review ທີ່ເຜີຍແຜ່</h3>
              <p style={{ margin: '4px 0 0', fontSize: 12, color: 'var(--secondary-text)' }}>Super Admin ແກ້ໄຂໄດ້ ແຕ່ບໍ່ມີຄຳສັ່ງລຶບ Review</p>
            </div>
            {reviews.map((review, index) => (
              <div key={review.id} style={{ display: 'flex', gap: 12, alignItems: 'flex-start', padding: '16px 20px', borderBottom: index < reviews.length - 1 ? '1px solid var(--border-soft)' : 'none' }}>
                {review.authorAvatar ? <img src={review.authorAvatar} alt="" style={{ width: 36, height: 36, borderRadius: '50%', objectFit: 'cover' }} /> : <span style={{ width: 36, height: 36, flexShrink: 0, display: 'grid', placeItems: 'center', borderRadius: '50%', background: 'var(--primary-alpha-12)', color: 'var(--primary)', fontSize: 14, fontWeight: 800 }}>{review.authorName?.[0] || 'U'}</span>}
                <div style={{ minWidth: 0, flex: 1 }}><strong style={{ color: 'var(--text-main)', fontSize: 14 }}>{review.authorName}</strong><div style={{ color: '#E8A045', fontSize: 14, marginTop: 3 }}>{'★'.repeat(review.rating)}{'☆'.repeat(5 - review.rating)}</div>{review.message && <p style={{ margin: '8px 0 0', color: 'var(--secondary-text)', fontSize: 13, lineHeight: 1.55, whiteSpace: 'pre-wrap' }}>{review.message}</p>}</div>
                <button type="button" onClick={() => setEditingReview({ ...review })} style={{ minHeight: 36, padding: '7px 10px', borderRadius: 8, background: 'var(--surface-2)', color: 'var(--primary)', border: '1px solid var(--border-soft)', cursor: 'pointer', fontSize: 12, fontWeight: 700 }}>ແກ້ໄຂ</button>
              </div>
            ))}
            {reviews.length === 0 && <p style={{ padding: 28, margin: 0, textAlign: 'center', color: 'var(--text-muted)', fontSize: 13 }}>ຍັງບໍ່ມີ Review</p>}
          </div>
        )}

        {/* PHASE 1: AUDIT LOGS TAB */}
        {tab==='audit' && (
          <div style={{ ...card, overflow: 'hidden' }}>
            <div style={{ padding: '14px 20px', borderBottom: '1px solid var(--border-soft)', fontSize: 13, fontWeight: 700, color: 'var(--text-main)' }}>
              ປະຫວັດການໃຊ້ງານລະບົບ
            </div>
            <div style={{ overflowX: 'auto' }}>
              <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: 12, fontFamily: 'inherit' }}>
                <thead>
                  <tr style={{ background: 'var(--surface-2)' }}>
                    {['ເວລາ', 'ການກະທໍາ', 'ຜູ້ກະທໍາ', 'ລາຍລະອຽດ', 'IP Address'].map(h => (
                      <th key={h} style={{ padding: '10px 14px', textAlign: 'left', fontSize: 10, fontWeight: 700, color: 'var(--secondary-text)', textTransform: 'uppercase', letterSpacing: '1px', borderBottom: '1px solid var(--border-soft)', whiteSpace: 'nowrap' }}>{h}</th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {auditLogs.map(log => (
                    <tr key={log.id} style={{ borderBottom: '1px solid var(--border-soft)' }}>
                      <td style={{ padding: '10px 14px', whiteSpace: 'nowrap', fontFamily: 'Space Grotesk, monospace', fontSize: 11, color: 'var(--secondary-text)' }}>
                        {new Date(log.createdAt).toLocaleString('lo-LA')}
                      </td>
                      <td style={{ padding: '10px 14px' }}>
                        {actionBadge(log.action)}
                      </td>
                      <td style={{ padding: '10px 14px', fontWeight: 600, color: 'var(--text-main)' }}>
                        {log.actorName || log.actorRole}
                      </td>
                      <td style={{ padding: '10px 14px', fontFamily: 'Space Grotesk, monospace', color: 'var(--secondary-text)', fontSize: 11, maxWidth: 300, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                        {log.details || '–'}
                      </td>
                      <td style={{ padding: '10px 14px', fontFamily: 'Space Grotesk, monospace', color: 'var(--text-muted)', fontSize: 11 }}>
                        {log.ipAddress || '–'}
                      </td>
                    </tr>
                  ))}
                  {auditLogs.length === 0 && (
                    <tr><td colSpan={5} style={{ padding: 32, textAlign: 'center', color: 'var(--text-muted)' }}>ບໍ່ພົບປະຫວັດການໃຊ້ງານ</td></tr>
                  )}
                </tbody>
              </table>
            </div>
          </div>
        )}

        {/* EVENTS TAB */}
        {tab === 'events' && (
          <div style={{ ...card, padding: 24 }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 20 }}>
              <div>
                <h3 style={{ fontSize: 16, fontWeight: 700, margin: 0, color: 'var(--text-main)' }}>Event ທັງໝົດທຸກຫ້ອງ ({allEvents.length})</h3>
                <p style={{ fontSize: 12, color: 'var(--secondary-text)', margin: '4px 0 0' }}>ລາຍການກິດຈະກໍາ ປະຊຸມ ແລະ ອົບຮົມ ທີ່ແອັດມິນສ້າງໃນແຕ່ລະຫ້ອງ</p>
              </div>
            </div>

            <div style={{ overflowX: 'auto' }}>
              <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: 13, textAlign: 'left' }}>
                <thead>
                  <tr style={{ borderBottom: '1px solid var(--border-soft)', color: 'var(--secondary-text)', fontSize: 11, fontWeight: 700, textTransform: 'uppercase' }}>
                    <th style={{ padding: '12px 14px' }}>ຫ້ອງຮຽນ</th>
                    <th style={{ padding: '12px 14px' }}>ຊື່ Event</th>
                    <th style={{ padding: '12px 14px' }}>ຜູ້ຈັດ / ສະຖານທີ່</th>
                    <th style={{ padding: '12px 14px' }}>ວັນ / ເວລາ</th>
                    <th style={{ padding: '12px 14px' }}>ຜູ້ເຂົ້າຮ່ວມ</th>
                    <th style={{ padding: '12px 14px' }}>ສະຖານະ</th>
                  </tr>
                </thead>
                <tbody>
                  {allEvents.map((ev, i) => (
                    <tr key={ev.id} style={{ borderBottom: i < allEvents.length - 1 ? '1px solid var(--border-soft)' : 'none' }}>
                      <td style={{ padding: '14px' }}>
                        <strong style={{ color: 'var(--text-main)' }}>{ev.room?.name}</strong>
                        <span style={{ fontSize: 11, color: 'var(--secondary-text)', display: 'block' }}>({ev.room?.code})</span>
                      </td>
                      <td style={{ padding: '14px', fontWeight: 700, color: 'var(--primary)' }}>
                        {ev.title}
                      </td>
                      <td style={{ padding: '14px', color: 'var(--text-soft)' }}>
                        <div>{ev.organizer || '-'}</div>
                        <div style={{ fontSize: 11, color: 'var(--secondary-text)' }}>{ev.location || '-'}</div>
                      </td>
                      <td style={{ padding: '14px', color: 'var(--text-soft)' }}>
                        <div>{ev.dates?.join(', ')}</div>
                        <div style={{ fontSize: 11, color: 'var(--secondary-text)' }}>{ev.startTime} - {ev.endTime}</div>
                      </td>
                      <td style={{ padding: '14px', fontWeight: 700, color: 'var(--text-main)' }}>
                        {ev.attendances?.length || 0} / {ev.participants?.length > 0 ? ev.participants.length : 'ທຸກຄົນ'} ຄົນ
                      </td>
                      <td style={{ padding: '14px' }}>
                        <span style={{ padding: '4px 10px', borderRadius: 20, fontSize: 11, fontWeight: 700, background: ev.status === 'active' ? 'var(--green-a10)' : 'var(--surface-2)', color: ev.status === 'active' ? 'var(--accent-green)' : 'var(--text-muted)' }}>
                          {ev.status === 'active' ? 'ກຳລັງໃຊ້ງານ' : ev.status}
                        </span>
                      </td>
                    </tr>
                  ))}
                  {allEvents.length === 0 && (
                    <tr><td colSpan={6} style={{ padding: 32, textAlign: 'center', color: 'var(--text-muted)' }}>ບໍ່ພົບ Event ໃນລະບົບ</td></tr>
                  )}
                </tbody>
              </table>
            </div>
          </div>
        )}

        </div>
      </div>

      {editingReview && (
        <div role="presentation" onClick={event => event.target === event.currentTarget && setEditingReview(null)} style={{ position: 'fixed', inset: 0, zIndex: 50, display: 'grid', placeItems: 'center', padding: 16, background: 'rgba(6,8,13,.5)' }}>
          <form onSubmit={event => { event.preventDefault(); saveReview() }} style={{ width: 'min(100%, 480px)', padding: 24, background: 'var(--surface-1)', border: '1px solid var(--border-soft)', borderRadius: 12, boxShadow: 'var(--shadow-elevated)' }}>
            <h2 style={{ margin: 0, color: 'var(--text-main)', fontSize: 17 }}>ແກ້ໄຂ Review</h2>
            <p style={{ margin: '5px 0 18px', color: 'var(--secondary-text)', fontSize: 13 }}>ຜູ້ຂຽນ: {editingReview.authorName}</p>
            <label style={{ display: 'block', color: 'var(--secondary-text)', fontSize: 12, fontWeight: 700, marginBottom: 6 }}>ຄະແນນ</label>
            <select value={editingReview.rating} onChange={event => setEditingReview(current => ({ ...current, rating: event.target.value }))} style={{ ...inp, marginBottom: 14 }}><option value="1">1 ດາວ</option><option value="2">2 ດາວ</option><option value="3">3 ດາວ</option><option value="4">4 ດາວ</option><option value="5">5 ດາວ</option></select>
            <label style={{ display: 'block', color: 'var(--secondary-text)', fontSize: 12, fontWeight: 700, marginBottom: 6 }}>ຂໍ້ຄວາມ Review</label>
            <textarea value={editingReview.message || ''} maxLength="1000" rows="5" onChange={event => setEditingReview(current => ({ ...current, message: event.target.value }))} style={{ ...inp, resize: 'vertical' }} />
            <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 8, marginTop: 18 }}><button type="button" onClick={() => setEditingReview(null)} style={{ minHeight: 38, padding: '8px 14px', borderRadius: 8, border: '1px solid var(--border-soft)', background: 'var(--surface-2)', color: 'var(--secondary-text)', cursor: 'pointer', fontWeight: 700 }}>ຍົກເລີກ</button><button type="submit" style={{ minHeight: 38, padding: '8px 14px', borderRadius: 8, border: 0, background: 'var(--primary)', color: 'white', cursor: 'pointer', fontWeight: 700 }}>ບັນທຶກການແກ້ໄຂ</button></div>
          </form>
        </div>
      )}

      {/* Room Modal */}
      {modal && <RoomModal room={modal==='add'?null:modal} onSave={handleSaveRoom} onClose={()=>setModal(null)}/>}

      {/* Delete confirm */}
      {deleteTarget && (
        <div className="animate-fade-in" onClick={event => event.target === event.currentTarget && setDeleteTarget(null)} style={{ position:'fixed', inset:0, zIndex:50, display:'flex', alignItems:'center', justifyContent:'center', padding:16, background:'rgba(6,8,13,0.5)', backdropFilter:'blur(6px)' }}>
          <div className="animate-scale-in" style={{ width:'100%', maxWidth:360, ...card, padding:24 }}>
            <h3 style={{ fontSize:16, fontWeight:700, marginBottom:6, color:'var(--text-main)' }}>ລຶບຫ້ອງ?</h3>
            <p style={{ fontSize:13, color:'var(--secondary-text)', marginBottom:4 }}>ລຶບ "{deleteTarget.name}" ({deleteTarget.code})?</p>
            <p style={{ fontSize:12, color:'var(--text-muted)', marginBottom:20 }}>ສະມາຊິກ ແລະ ຂໍ້ມູນທັງໝົດໃນຫ້ອງຈະຖືກລຶບດ້ວຍ</p>
            <div style={{ display:'flex', gap:9, justifyContent:'flex-end' }}>
              <button onClick={()=>setDeleteTarget(null)} style={{ padding:'8px 16px', borderRadius:10, fontSize:13, fontWeight:600, background:'var(--surface-2)', color:'var(--secondary-text)', border:'1px solid var(--border-soft)', cursor:'pointer', fontFamily:'inherit' }}>ຍົກເລີກ</button>
              <button onClick={handleDeleteRoom} style={{ padding:'8px 16px', borderRadius:10, fontSize:13, fontWeight:600, background:'rgba(224,92,106,0.12)', color:'var(--accent-rose)', border:'1px solid rgba(224,92,106,0.2)', cursor:'pointer', fontFamily:'inherit' }}>ລຶບອອກ</button>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}
