import React, { useState, useEffect, useRef } from 'react'
import QRCode from 'qrcode'
import { 
  LuCalendarRange, LuPlus, LuPencil, LuTrash2, LuQrCode, 
  LuUsers, LuClock, LuMapPin, LuUserCheck, 
  LuX, LuCamera, LuCheck, LuRefreshCw, LuCalendar, LuBell
} from 'react-icons/lu'
import { Reveal } from '../Reveal'
import LoadingSpinner from '../LoadingSpinner'
import { SH, SEC, W, card, INP } from './HomeCommon'
import api from '../../api/client'

export default function EventsSection({ members, user }) {
  const [events, setEvents] = useState([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')

  // Modal States
  const [showModal, setShowModal] = useState(false)
  const [editingEvent, setEditingEvent] = useState(null)
  const [submitting, setSubmitting] = useState(false)

  // Form State
  const [form, setForm] = useState({
    title: '',
    description: '',
    organizer: '',
    location: '',
    coverImage: null,
    dates: [new Date().toISOString().split('T')[0]],
    startTime: '09:00',
    endTime: '11:00',
    lateMinutes: 15,
    participantIds: []
  })
  const [newDateInput, setNewDateInput] = useState('')

  // QR Modal State
  const [qrModalEvent, setQrModalEvent] = useState(null)
  const qrCanvasRef = useRef(null)

  // Attendance Modal State
  const [attModalEvent, setAttModalEvent] = useState(null)
  const [attDate, setAttDate] = useState('')
  const [attMembers, setAttMembers] = useState([])
  const [checkedMemberIds, setCheckedMemberIds] = useState(new Set())
  const [savingAtt, setSavingAtt] = useState(false)

  const loadEvents = async () => {
    try {
      setLoading(true)
      const { data } = await api.get('/events')
      setEvents(data)
    } catch (err) {
      console.error(err)
      setError('ไม่สามารถโหลดข้อมูลกิจกรรมได้')
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    loadEvents()
  }, [])

  const openCreateModal = () => {
    setEditingEvent(null)
    setForm({
      title: '',
      description: '',
      organizer: user?.adminName || '',
      location: '',
      coverImage: null,
      dates: [new Date().toISOString().split('T')[0]],
      startTime: '09:00',
      endTime: '11:00',
      lateMinutes: 15,
      participantIds: members.map(m => m.id) // Default check all
    })
    setShowModal(true)
  }

  const openEditModal = (event) => {
    setEditingEvent(event)
    setForm({
      title: event.title || '',
      description: event.description || '',
      organizer: event.organizer || '',
      location: event.location || '',
      coverImage: event.coverImage || null,
      dates: event.dates?.length > 0 ? event.dates : [new Date().toISOString().split('T')[0]],
      startTime: event.startTime || '09:00',
      endTime: event.endTime || '11:00',
      lateMinutes: event.lateMinutes || 15,
      participantIds: event.participants?.map(p => p.memberId) || []
    })
    setShowModal(true)
  }

  const handleImageUpload = (e) => {
    const file = e.target.files[0]
    if (!file) return
    if (file.size > 3 * 1024 * 1024) {
      alert('รูปภาพต้องมีขนาดไม่เกิน 3MB')
      return
    }
    const reader = new FileReader()
    reader.onload = (evt) => {
      setForm(prev => ({ ...prev, coverImage: evt.target.result }))
    }
    reader.readAsDataURL(file)
  }

  const handleAddDate = () => {
    if (!newDateInput) return
    if (!form.dates.includes(newDateInput)) {
      setForm(prev => ({ ...prev, dates: [...prev.dates, newDateInput].sort() }))
    }
    setNewDateInput('')
  }

  const handleRemoveDate = (d) => {
    if (form.dates.length <= 1) {
      alert('ต้องกำหนดอย่างน้อย 1 วัน')
      return
    }
    setForm(prev => ({ ...prev, dates: prev.dates.filter(item => item !== d) }))
  }

  const handleSaveEvent = async (e) => {
    e.preventDefault()
    if (!form.title.trim() || !form.startTime || !form.endTime) {
      alert('กรุณากรอกชื่อกิจกรรม เวลาเริ่มต้น และเวลาสิ้นสุด')
      return
    }

    setSubmitting(true)
    try {
      if (editingEvent) {
        await api.patch(`/events/${editingEvent.id}`, form)
      } else {
        await api.post('/events', form)
      }
      setShowModal(false)
      loadEvents()
    } catch (err) {
      alert(err.response?.data?.error || 'เกิดข้อผิดพลาดในการบันทึกกิจกรรม')
    } finally {
      setSubmitting(false)
    }
  }

  const handleDeleteEvent = async (id, title) => {
    if (!window.confirm(`คุณต้องการลบกิจกรรม "${title}" ใช่หรือไม่?`)) return
    try {
      await api.delete(`/events/${id}`)
      loadEvents()
    } catch (err) {
      alert(err.response?.data?.error || 'ไม่สามารถลบกิจกรรมได้')
    }
  }

  const handleSendNotify = async (eventId, title) => {
    try {
      await api.post(`/events/${eventId}/notify`)
      alert(`ส่งการแจ้งเตือนกิจกรรม "${title}" ไปยังสมาชิกเรียบร้อยแล้ว! 🔔`)
    } catch (err) {
      alert(err.response?.data?.error || 'เกิดข้อผิดพลาดในการส่งการแจ้งเตือน')
    }
  }

  // QR Modal logic
  const openQrModal = (event) => {
    setQrModalEvent(event)
  }

  useEffect(() => {
    if (qrModalEvent && qrCanvasRef.current) {
      // Generate QR payload representing this event
      const payload = JSON.stringify({
        type: 'event_qr',
        eventId: qrModalEvent.id,
        roomId: user?.roomId
      })
      QRCode.toCanvas(qrCanvasRef.current, payload, {
        width: 240,
        margin: 2,
        color: { dark: '#0f172a', light: '#ffffff' }
      })
    }
  }, [qrModalEvent, user])

  // Attendance Modal logic
  const openAttModal = async (event) => {
    setAttModalEvent(event)
    const initialDate = event.dates?.[0] || new Date().toISOString().split('T')[0]
    setAttDate(initialDate)
    await loadAttData(event.id, initialDate, event)
  }

  const loadAttData = async (eventId, dateStr, eventObj) => {
    try {
      const { data } = await api.get(`/events/${eventId}/attendance?date=${dateStr}`)
      
      // Invited members or all room members if no restricted list
      let targetMemberList = members
      if (eventObj.participants && eventObj.participants.length > 0) {
        const invitedIds = new Set(eventObj.participants.map(p => p.memberId))
        targetMemberList = members.filter(m => invitedIds.has(m.id))
      }
      setAttMembers(targetMemberList)

      const presentSet = new Set(data.attendances?.map(a => a.memberId) || [])
      setCheckedMemberIds(presentSet)
    } catch (err) {
      console.error(err)
    }
  }

  const handleAttDateChange = (newDate) => {
    setAttDate(newDate)
    if (attModalEvent) {
      loadAttData(attModalEvent.id, newDate, attModalEvent)
    }
  }

  const toggleMemberCheck = (memberId) => {
    setCheckedMemberIds(prev => {
      const next = new Set(prev)
      if (next.has(memberId)) next.delete(memberId)
      else next.add(memberId)
      return next
    })
  }

  const handleSelectAll = () => {
    const allIds = new Set(attMembers.map(m => m.id))
    setCheckedMemberIds(allIds)
  }

  const handleClearAll = () => {
    setCheckedMemberIds(new Set())
  }

  const handleSaveAttendance = async () => {
    if (!attModalEvent) return
    setSavingAtt(true)
    try {
      await api.post(`/events/${attModalEvent.id}/attendance/manual`, {
        memberIds: Array.from(checkedMemberIds),
        date: attDate
      })
      alert('บันทึกข้อมูลการเข้าร่วมเรียบร้อยแล้ว')
      setAttModalEvent(null)
      loadEvents()
    } catch (err) {
      alert(err.response?.data?.error || 'เกิดข้อผิดพลาดในการบันทึก')
    } finally {
      setSavingAtt(false)
    }
  }

  return (
    <section id="events" style={SEC()}>
      <div style={W}>
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 24, flexWrap: 'wrap', gap: 16 }}>
          <Reveal><SH icon={<LuCalendarRange />} title="จัดการกิจกรรม (Events)" /></Reveal>
          <button
            onClick={openCreateModal}
            style={{
              display: 'flex', alignItems: 'center', gap: 8, padding: '10px 18px',
              borderRadius: 12, background: 'var(--primary)', color: 'var(--text-on-primary)',
              border: 'none', fontWeight: 700, fontSize: 13, cursor: 'pointer',
              boxShadow: 'var(--shadow-action)'
            }}
          >
            <LuPlus size={18} /> สร้างกิจกรรมใหม่
          </button>
        </div>

        {loading ? (
          <div style={{ textAlign: 'center', padding: 60 }}><LoadingSpinner /></div>
        ) : events.length === 0 ? (
          <div style={{ ...card, padding: 48, textAlign: 'center' }}>
            <div style={{ fontSize: 40, marginBottom: 12 }}>📅</div>
            <div style={{ fontSize: 16, fontWeight: 700, color: 'var(--text-main)', marginBottom: 6 }}>ยังไม่มีกิจกรรม</div>
            <div style={{ fontSize: 13, color: 'var(--secondary-text)', marginBottom: 20 }}>สร้างกิจกรรมใหม่ เช่น ประชุม ประชุมผู้ปกครอง หรืออบรมวิชาการ</div>
            <button onClick={openCreateModal} style={{ padding: '9px 18px', borderRadius: 10, background: 'var(--primary-alpha-12)', color: 'var(--primary)', border: '1px solid var(--primary-alpha-22)', fontWeight: 700, fontSize: 13, cursor: 'pointer' }}>
              + สร้างกิจกรรมแรก
            </button>
          </div>
        ) : (
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(min(100%, 340px), 1fr))', gap: 20 }}>
            {events.map(ev => {
              const invitedCount = ev.participants?.length > 0 ? ev.participants.length : members.length
              const attendedCount = ev.attendances?.length || 0
              return (
                <div key={ev.id} style={{ ...card, padding: 0, overflow: 'hidden', display: 'flex', flexDirection: 'column' }}>
                  {/* Cover Image */}
                  {ev.coverImage ? (
                    <div style={{ width: '100%', height: 140, overflow: 'hidden', position: 'relative' }}>
                      <img src={ev.coverImage} alt={ev.title} style={{ width: '100%', height: '100%', objectFit: 'cover' }} />
                      <div style={{ position: 'absolute', top: 10, right: 10, padding: '4px 10px', borderRadius: 20, background: 'rgba(0,0,0,0.65)', color: '#fff', fontSize: 11, fontWeight: 700, backdropFilter: 'blur(4px)' }}>
                        {ev.startTime} - {ev.endTime}
                      </div>
                    </div>
                  ) : (
                    <div style={{ width: '100%', height: 80, background: 'linear-gradient(135deg, var(--primary-a18), var(--accent-cyan-a15))', display: 'flex', alignItems: 'center', justifyContent: 'space-between', padding: '0 20px' }}>
                      <span style={{ fontSize: 24 }}>📌</span>
                      <span style={{ fontSize: 12, fontWeight: 800, padding: '4px 10px', borderRadius: 20, background: 'var(--surface-1)', color: 'var(--primary)', border: '1px solid var(--border-soft)' }}>
                        {ev.startTime} - {ev.endTime}
                      </span>
                    </div>
                  )}

                  <div style={{ padding: 20, flex: 1, display: 'flex', flexDirection: 'column' }}>
                    <div style={{ fontSize: 17, fontWeight: 800, color: 'var(--text-main)', marginBottom: 8, lineHeight: 1.3 }}>
                      {ev.title}
                    </div>

                    {ev.description && (
                      <div style={{ fontSize: 12, color: 'var(--secondary-text)', marginBottom: 12, display: '-webkit-box', WebkitLineClamp: 2, WebkitBoxOrient: 'vertical', overflow: 'hidden' }}>
                        {ev.description}
                      </div>
                    )}

                    <div style={{ display: 'flex', flexDirection: 'column', gap: 6, fontSize: 12, color: 'var(--secondary-text)', marginBottom: 16 }}>
                      <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                        <LuCalendar size={14} style={{ color: 'var(--primary)' }} />
                        <span>วันที่: {ev.dates?.join(', ')}</span>
                      </div>
                      {ev.location && (
                        <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                          <LuMapPin size={14} style={{ color: 'var(--accent-amber)' }} />
                          <span>สถานที่: {ev.location}</span>
                        </div>
                      )}
                      {ev.organizer && (
                        <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                          <LuUserCheck size={14} style={{ color: 'var(--accent-green)' }} />
                          <span>ผู้จัด: {ev.organizer}</span>
                        </div>
                      )}
                    </div>

                    {/* Stats */}
                    <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', padding: '10px 14px', background: 'var(--surface-2)', borderRadius: 10, marginBottom: 16 }}>
                      <div style={{ fontSize: 12, fontWeight: 700, color: 'var(--text-soft)' }}>ผู้เข้าร่วม:</div>
                      <div style={{ fontSize: 13, fontWeight: 800, color: 'var(--primary)' }}>
                        {attendedCount} / {invitedCount} คน
                      </div>
                    </div>

                    {/* Action Buttons */}
                    <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 8, marginTop: 'auto' }}>
                      <button
                        onClick={() => openAttModal(ev)}
                        style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 6, padding: '8px', borderRadius: 8, background: 'var(--surface-2)', border: '1px solid var(--border-soft)', fontSize: 12, fontWeight: 700, color: 'var(--text-main)', cursor: 'pointer' }}
                      >
                        <LuUsers size={14} /> เช็คชื่อ
                      </button>
                      <button
                        onClick={() => openQrModal(ev)}
                        style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 6, padding: '8px', borderRadius: 8, background: 'var(--primary-alpha-12)', border: '1px solid var(--primary-alpha-22)', fontSize: 12, fontWeight: 700, color: 'var(--primary)', cursor: 'pointer' }}
                      >
                        <LuQrCode size={14} /> QR Code
                      </button>
                      <button
                        onClick={() => handleSendNotify(ev.id, ev.title)}
                        style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 6, padding: '8px', borderRadius: 8, background: 'var(--amber-alpha-12)', border: '1px solid var(--amber-alpha-22)', fontSize: 12, fontWeight: 700, color: 'var(--accent-amber)', cursor: 'pointer' }}
                      >
                        <LuBell size={14} /> แจ้งเตือน
                      </button>
                      <button
                        onClick={() => openEditModal(ev)}
                        style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 6, padding: '8px', borderRadius: 8, background: 'var(--surface-2)', border: '1px solid var(--border-soft)', fontSize: 12, fontWeight: 700, color: 'var(--secondary-text)', cursor: 'pointer' }}
                      >
                        <LuPencil size={14} /> แก้ไข
                      </button>
                      <button
                        onClick={() => handleDeleteEvent(ev.id, ev.title)}
                        style={{ gridColumn: 'span 2', display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 6, padding: '8px', borderRadius: 8, background: 'var(--rose-alpha-10)', border: '1px solid var(--rose-alpha-20)', fontSize: 12, fontWeight: 700, color: 'var(--accent-rose)', cursor: 'pointer' }}
                      >
                        <LuTrash2 size={14} /> ลบกิจกรรม
                      </button>
                    </div>
                  </div>
                </div>
              )
            })}
          </div>
        )}
      </div>

      {/* CREATE / EDIT EVENT MODAL */}
      {showModal && (
        <div style={{ position: 'fixed', inset: 0, zIndex: 1000, background: 'rgba(0,0,0,0.6)', backdropFilter: 'blur(4px)', display: 'flex', alignItems: 'center', justifyContent: 'center', padding: 16 }}>
          <div style={{ width: '100%', maxWidth: 560, maxHeight: '90vh', background: 'var(--surface-1)', borderRadius: 16, border: '1px solid var(--border-soft)', boxShadow: 'var(--shadow-panel)', overflow: 'hidden', display: 'flex', flexDirection: 'column' }}>
            <div style={{ padding: '16px 20px', borderBottom: '1px solid var(--border-soft)', display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
              <div style={{ fontSize: 16, fontWeight: 800, color: 'var(--text-main)' }}>
                {editingEvent ? '✏️ แก้ไขกิจกรรม' : '✨ สร้างกิจกรรมใหม่'}
              </div>
              <button onClick={() => setShowModal(false)} style={{ border: 0, background: 'transparent', color: 'var(--text-muted)', cursor: 'pointer', display: 'flex' }}>
                <LuX size={20} />
              </button>
            </div>

            <form onSubmit={handleSaveEvent} style={{ padding: 20, overflowY: 'auto', display: 'flex', flexDirection: 'column', gap: 16 }}>
              {/* Cover Image */}
              <div>
                <label style={{ display: 'block', fontSize: 12, fontWeight: 800, color: 'var(--secondary-text)', marginBottom: 6 }}>รูป Cover (ไม่บังคับ)</label>
                {form.coverImage ? (
                  <div style={{ position: 'relative', width: '100%', height: 120, borderRadius: 10, overflow: 'hidden' }}>
                    <img src={form.coverImage} alt="Cover" style={{ width: '100%', height: '100%', objectFit: 'cover' }} />
                    <button type="button" onClick={() => setForm(prev => ({ ...prev, coverImage: null }))} style={{ position: 'absolute', top: 8, right: 8, padding: 4, borderRadius: '50%', background: 'rgba(0,0,0,0.7)', color: '#fff', border: 0, cursor: 'pointer' }}>
                      <LuX size={14} />
                    </button>
                  </div>
                ) : (
                  <label style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', padding: '20px', borderRadius: 10, border: '2px dashed var(--border-strong)', background: 'var(--surface-2)', cursor: 'pointer' }}>
                    <LuCamera size={24} style={{ color: 'var(--primary)', marginBottom: 6 }} />
                    <span style={{ fontSize: 12, color: 'var(--secondary-text)', fontWeight: 600 }}>อัปโหลดรูปภาพกิจกรรม</span>
                    <input type="file" accept="image/*" onChange={handleImageUpload} style={{ display: 'none' }} />
                  </label>
                )}
              </div>

              <div>
                <label style={{ display: 'block', fontSize: 12, fontWeight: 800, color: 'var(--secondary-text)', marginBottom: 6 }}>ชื่อกิจกรรม *</label>
                <input style={INP} value={form.title} onChange={e => setForm({ ...form, title: e.target.value })} placeholder="เช่น ประชุมกลุ่มวิชาการ" required />
              </div>

              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 12 }}>
                <div>
                  <label style={{ display: 'block', fontSize: 12, fontWeight: 800, color: 'var(--secondary-text)', marginBottom: 6 }}>ผู้จัด (Organizer)</label>
                  <input style={INP} value={form.organizer} onChange={e => setForm({ ...form, organizer: e.target.value })} placeholder="เช่น ครูสมชาย" />
                </div>
                <div>
                  <label style={{ display: 'block', fontSize: 12, fontWeight: 800, color: 'var(--secondary-text)', marginBottom: 6 }}>สถานที่ (Location)</label>
                  <input style={INP} value={form.location} onChange={e => setForm({ ...form, location: e.target.value })} placeholder="เช่น ห้องประชุมใหญ่" />
                </div>
              </div>

              {/* Time Window */}
              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr 1fr', gap: 12 }}>
                <div>
                  <label style={{ display: 'block', fontSize: 12, fontWeight: 800, color: 'var(--secondary-text)', marginBottom: 6 }}>เวลาเริ่ม *</label>
                  <input type="time" style={INP} value={form.startTime} onChange={e => setForm({ ...form, startTime: e.target.value })} required />
                </div>
                <div>
                  <label style={{ display: 'block', fontSize: 12, fontWeight: 800, color: 'var(--secondary-text)', marginBottom: 6 }}>เวลาสิ้นสุด *</label>
                  <input type="time" style={INP} value={form.endTime} onChange={e => setForm({ ...form, endTime: e.target.value })} required />
                </div>
                <div>
                  <label style={{ display: 'block', fontSize: 12, fontWeight: 800, color: 'var(--secondary-text)', marginBottom: 6 }}>สายได้ (นาที)</label>
                  <input type="number" style={INP} value={form.lateMinutes} onChange={e => setForm({ ...form, lateMinutes: e.target.value })} min="0" max="120" />
                </div>
              </div>

              {/* Dates */}
              <div>
                <label style={{ display: 'block', fontSize: 12, fontWeight: 800, color: 'var(--secondary-text)', marginBottom: 6 }}>วันที่จัดกิจกรรม</label>
                <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8, marginBottom: 8 }}>
                  {form.dates.map(d => (
                    <span key={d} style={{ display: 'inline-flex', alignItems: 'center', gap: 6, padding: '4px 10px', borderRadius: 8, background: 'var(--primary-alpha-12)', color: 'var(--primary)', fontSize: 12, fontWeight: 700, border: '1px solid var(--primary-alpha-22)' }}>
                      {d}
                      {form.dates.length > 1 && (
                        <LuX size={14} style={{ cursor: 'pointer' }} onClick={() => handleRemoveDate(d)} />
                      )}
                    </span>
                  ))}
                </div>
                <div style={{ display: 'flex', gap: 8 }}>
                  <input type="date" style={{ ...INP, flex: 1 }} value={newDateInput} onChange={e => setNewDateInput(e.target.value)} />
                  <button type="button" onClick={handleAddDate} style={{ padding: '8px 14px', borderRadius: 8, background: 'var(--surface-2)', border: '1px solid var(--border-soft)', fontWeight: 700, fontSize: 12, cursor: 'pointer' }}>+ เพิ่มวัน</button>
                </div>
              </div>

              <div>
                <label style={{ display: 'block', fontSize: 12, fontWeight: 800, color: 'var(--secondary-text)', marginBottom: 6 }}>รายละเอียดเพิ่มเติม</label>
                <textarea style={{ ...INP, minHeight: 70, resize: 'vertical' }} value={form.description} onChange={e => setForm({ ...form, description: e.target.value })} placeholder="คำอธิบายเพิ่มเติมเกี่ยวกับกิจกรรม..." />
              </div>

              {/* Member Selection */}
              <div>
                <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 8 }}>
                  <label style={{ fontSize: 12, fontWeight: 800, color: 'var(--secondary-text)' }}>
                    ผู้เข้าร่วม ({form.participantIds.length} / {members.length} คน)
                  </label>
                  <button
                    type="button"
                    onClick={() => {
                      if (form.participantIds.length === members.length) {
                        setForm(prev => ({ ...prev, participantIds: [] }))
                      } else {
                        setForm(prev => ({ ...prev, participantIds: members.map(m => m.id) }))
                      }
                    }}
                    style={{ fontSize: 11, color: 'var(--primary)', background: 'none', border: 0, fontWeight: 700, cursor: 'pointer' }}
                  >
                    {form.participantIds.length === members.length ? 'ยกเลิกทั้งหมด' : 'เลือกทั้งหมด'}
                  </button>
                </div>
                <div style={{ maxHeight: 150, overflowY: 'auto', padding: 10, background: 'var(--surface-2)', borderRadius: 10, border: '1px solid var(--border-soft)', display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 8 }}>
                  {members.map(m => {
                    const checked = form.participantIds.includes(m.id)
                    return (
                      <label key={m.id} style={{ display: 'flex', alignItems: 'center', gap: 8, fontSize: 12, cursor: 'pointer', color: 'var(--text-soft)' }}>
                        <input
                          type="checkbox"
                          checked={checked}
                          onChange={() => {
                            if (checked) {
                              setForm(prev => ({ ...prev, participantIds: prev.participantIds.filter(id => id !== m.id) }))
                            } else {
                              setForm(prev => ({ ...prev, participantIds: [...prev.participantIds, m.id] }))
                            }
                          }}
                        />
                        <span style={{ textOverflow: 'ellipsis', overflow: 'hidden', whiteSpace: 'nowrap' }}>{m.name}</span>
                      </label>
                    )
                  })}
                </div>
              </div>

              <div style={{ display: 'flex', gap: 10, marginTop: 10 }}>
                <button type="button" onClick={() => setShowModal(false)} style={{ flex: 1, padding: 11, borderRadius: 10, background: 'var(--surface-2)', border: '1px solid var(--border-soft)', fontWeight: 700, fontSize: 13, cursor: 'pointer', color: 'var(--secondary-text)' }}>ยกเลิก</button>
                <button type="submit" disabled={submitting} style={{ flex: 1, padding: 11, borderRadius: 10, background: 'var(--primary)', border: 0, fontWeight: 700, fontSize: 13, cursor: 'pointer', color: 'var(--text-on-primary)', boxShadow: 'var(--shadow-action)' }}>
                  {submitting ? <LoadingSpinner size={16} color="var(--text-on-primary)" /> : editingEvent ? 'บันทึกการแก้ไข' : 'สร้างกิจกรรม'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* QR MODAL */}
      {qrModalEvent && (
        <div style={{ position: 'fixed', inset: 0, zIndex: 1000, background: 'rgba(0,0,0,0.6)', backdropFilter: 'blur(4px)', display: 'flex', alignItems: 'center', justifyContent: 'center', padding: 16 }}>
          <div style={{ width: '100%', maxWidth: 400, background: 'var(--surface-1)', borderRadius: 16, border: '1px solid var(--border-soft)', padding: 24, textAlign: 'center', boxShadow: 'var(--shadow-panel)' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 16 }}>
              <div style={{ fontSize: 15, fontWeight: 800, color: 'var(--text-main)' }}>🔲 QR Code กิจกรรม</div>
              <button onClick={() => setQrModalEvent(null)} style={{ border: 0, background: 'transparent', cursor: 'pointer', color: 'var(--text-muted)' }}><LuX size={20} /></button>
            </div>
            
            <div style={{ fontSize: 16, fontWeight: 800, color: 'var(--primary)', marginBottom: 4 }}>{qrModalEvent.title}</div>
            <div style={{ fontSize: 12, color: 'var(--secondary-text)', marginBottom: 16 }}>
              ⏰ {qrModalEvent.startTime} - {qrModalEvent.endTime} | {qrModalEvent.location || 'ในห้อง'}
            </div>

            <div style={{ background: '#fff', padding: 16, borderRadius: 14, display: 'inline-block', boxShadow: '0 2px 10px rgba(0,0,0,0.1)', marginBottom: 16 }}>
              <canvas ref={qrCanvasRef} />
            </div>

            <div style={{ fontSize: 12, color: 'var(--text-muted)', marginBottom: 16 }}>
              สแกน QR Code เพื่อบันทึกการเข้าร่วมกิจกรรมนี้
            </div>

            <button onClick={() => setQrModalEvent(null)} style={{ width: '100%', padding: '10px', borderRadius: 10, background: 'var(--surface-2)', border: '1px solid var(--border-soft)', fontWeight: 700, fontSize: 13, cursor: 'pointer', color: 'var(--text-main)' }}>ปิดหน้าต่าง</button>
          </div>
        </div>
      )}

      {/* ATTENDANCE MODAL */}
      {attModalEvent && (
        <div style={{ position: 'fixed', inset: 0, zIndex: 1000, background: 'rgba(0,0,0,0.6)', backdropFilter: 'blur(4px)', display: 'flex', alignItems: 'center', justifyContent: 'center', padding: 16 }}>
          <div style={{ width: '100%', maxWidth: 500, maxHeight: '85vh', background: 'var(--surface-1)', borderRadius: 16, border: '1px solid var(--border-soft)', boxShadow: 'var(--shadow-panel)', display: 'flex', flexDirection: 'column', overflow: 'hidden' }}>
            <div style={{ padding: '16px 20px', borderBottom: '1px solid var(--border-soft)', display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
              <div>
                <div style={{ fontSize: 15, fontWeight: 800, color: 'var(--text-main)' }}>📋 เช็คชื่อกิจกรรม: {attModalEvent.title}</div>
                <div style={{ fontSize: 11, color: 'var(--secondary-text)' }}>ติ๊กเลือกรายชื่อคนที่มาเข้าร่วม</div>
              </div>
              <button onClick={() => setAttModalEvent(null)} style={{ border: 0, background: 'transparent', color: 'var(--text-muted)', cursor: 'pointer' }}><LuX size={20} /></button>
            </div>

            <div style={{ padding: 16, borderBottom: '1px solid var(--border-soft)', display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 12, flexWrap: 'wrap' }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                <span style={{ fontSize: 12, fontWeight: 700, color: 'var(--secondary-text)' }}>วันที่:</span>
                <select style={{ ...INP, padding: '6px 10px', fontSize: 12 }} value={attDate} onChange={e => handleAttDateChange(e.target.value)}>
                  {attModalEvent.dates?.map(d => (
                    <option key={d} value={d}>{d}</option>
                  ))}
                </select>
              </div>

              <div style={{ display: 'flex', gap: 8 }}>
                <button type="button" onClick={handleSelectAll} style={{ padding: '6px 12px', borderRadius: 8, background: 'var(--primary-alpha-12)', color: 'var(--primary)', border: '1px solid var(--primary-alpha-22)', fontSize: 11, fontWeight: 700, cursor: 'pointer' }}>✓ ติ๊กทั้งหมด</button>
                <button type="button" onClick={handleClearAll} style={{ padding: '6px 12px', borderRadius: 8, background: 'var(--surface-2)', color: 'var(--secondary-text)', border: '1px solid var(--border-soft)', fontSize: 11, fontWeight: 700, cursor: 'pointer' }}>ยกเลิกทั้งหมด</button>
              </div>
            </div>

            <div style={{ padding: 16, overflowY: 'auto', flex: 1, display: 'flex', flexDirection: 'column', gap: 8 }}>
              {attMembers.map(m => {
                const checked = checkedMemberIds.has(m.id)
                return (
                  <div
                    key={m.id}
                    onClick={() => toggleMemberCheck(m.id)}
                    style={{
                      display: 'flex', alignItems: 'center', justifyContent: 'space-between',
                      padding: '10px 14px', borderRadius: 10,
                      background: checked ? 'var(--green-a10)' : 'var(--surface-2)',
                      border: `1px solid ${checked ? 'var(--green-a20)' : 'var(--border-soft)'}`,
                      cursor: 'pointer', transition: 'all 0.15s'
                    }}
                  >
                    <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                      <div style={{ width: 18, height: 18, borderRadius: 5, border: `2px solid ${checked ? 'var(--accent-green)' : 'var(--border-strong)'}`, background: checked ? 'var(--accent-green)' : 'transparent', display: 'flex', alignItems: 'center', justifyContent: 'center', color: '#fff' }}>
                        {checked && <LuCheck size={12} />}
                      </div>
                      <span style={{ fontSize: 13, fontWeight: 700, color: 'var(--text-main)' }}>{m.name}</span>
                      <span style={{ fontSize: 11, color: 'var(--secondary-text)' }}>({m.studentId})</span>
                    </div>
                    <span style={{ fontSize: 11, fontWeight: 700, color: checked ? 'var(--accent-green)' : 'var(--text-muted)' }}>
                      {checked ? 'เข้าร่วม' : 'ไม่ได้เข้าร่วม'}
                    </span>
                  </div>
                )
              })}
            </div>

            <div style={{ padding: 16, borderTop: '1px solid var(--border-soft)', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
              <div style={{ fontSize: 12, fontWeight: 700, color: 'var(--secondary-text)' }}>
                มาแล้ว: <strong style={{ color: 'var(--accent-green)' }}>{checkedMemberIds.size}</strong> / {attMembers.length} คน
              </div>
              <button
                onClick={handleSaveAttendance}
                disabled={savingAtt}
                style={{ padding: '10px 20px', borderRadius: 10, background: 'var(--primary)', color: 'var(--text-on-primary)', border: 0, fontWeight: 700, fontSize: 13, cursor: 'pointer', boxShadow: 'var(--shadow-action)' }}
              >
                {savingAtt ? <LoadingSpinner size={16} color="var(--text-on-primary)" /> : 'บันทึกการเช็คชื่อ'}
              </button>
            </div>
          </div>
        </div>
      )}
    </section>
  )
}
