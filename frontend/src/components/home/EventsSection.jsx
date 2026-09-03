import React, { useState, useEffect, useRef } from 'react'
import { useNavigate } from 'react-router-dom'
import QRCode from 'qrcode'
import { 
  CalendarRange, Plus, Pencil, Trash2, QrCode, 
  Users, Clock, MapPin, UserCheck, 
  X, Camera, Check, RefreshCw, Calendar, Bell, Pin, Target, Sparkles
} from 'lucide-react'
import { Reveal } from '../Reveal'
import LoadingSpinner from '../LoadingSpinner'
import { SH, SEC, W, card, INP } from './HomeCommon'
import api from '../../api/client'

export default function EventsSection({ members = [], user, selectedEventId }) {
  const navigate = useNavigate()
  const isAdmin = user?.role === 'admin'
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
      setError('ບໍ່ສາມາດໂຫຼດຂໍ້ມູນ Event ໄດ້')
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
      alert('ຮູບພາບຕ້ອງມີຂະໜາດບໍ່ເກີນ 3MB')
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
      alert('ຕ້ອງກຳນົດຢ່າງໜ້ອຍ 1 ວັນ')
      return
    }
    setForm(prev => ({ ...prev, dates: prev.dates.filter(item => item !== d) }))
  }

  const handleSaveEvent = async (e) => {
    e.preventDefault()
    if (!form.title.trim() || !form.startTime || !form.endTime) {
      alert('ກະລຸນາໃສ່ຊື່ Event, ເວລາເລີ່ມ ແລະ ເວລາສິ້ນສຸດ')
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
      alert(err.response?.data?.error || 'ເກີດຂໍ້ຜິດພາດໃນການບັນທຶກ Event')
    } finally {
      setSubmitting(false)
    }
  }

  const handleDeleteEvent = async (id, title) => {
    if (!window.confirm(`ທ່ານຕ້ອງການລຶບ Event "${title}" ຫຼື ບໍ່?`)) return
    try {
      await api.delete(`/events/${id}`)
      loadEvents()
    } catch (err) {
      alert(err.response?.data?.error || 'ບໍ່ສາມາດລຶບ Event ໄດ້')
    }
  }

  const handleSendNotify = async (eventId, title) => {
    try {
      await api.post(`/events/${eventId}/notify`)
      alert(`ສົ່ງການແຈ້ງເຕືອນ Event "${title}" ຫາສະມາຊິກ ສຳເລັດແລ້ວ!`)
    } catch (err) {
      alert(err.response?.data?.error || 'ເກີດຂໍ້ຜິດພາດໃນການສົ່ງການແຈ້ງເຕືອນ')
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
      alert('ບັນທຶກຂໍ້ມູນການເຂົ້າຮ່ວມ ສຳເລັດແລ້ວ')
      setAttModalEvent(null)
      loadEvents()
    } catch (err) {
      alert(err.response?.data?.error || 'ເກີດຂໍ້ຜິດພາດໃນການບັນທຶກ')
    } finally {
      setSavingAtt(false)
    }
  }

  const openEventDetail = (event, eventId) => {
    // Admin controls live inside the card. Their own action must win over the
    // card's detail link when they are selected.
    if (event.target.closest('button, a, input, select, textarea, label')) return
    navigate(`/events/${eventId}`)
  }

  const openEventDetailWithKeyboard = (event, eventId) => {
    if (event.target !== event.currentTarget || !['Enter', ' '].includes(event.key)) return
    event.preventDefault()
    navigate(`/events/${eventId}`)
  }

  const selectedEvent = selectedEventId ? events.find(event => event.id === selectedEventId) : null

  if (selectedEventId && !loading) {
    if (!selectedEvent) {
      return (
        <section id="events" style={SEC()}>
          <div style={W}>
            <button type="button" className="btn-ghost" onClick={() => navigate('/events')}>
              ← ກັບໄປລາຍການກິດຈະກຳ
            </button>
            <div style={{ ...card, marginTop: 20, padding: 32, textAlign: 'center' }}>
              <CalendarRange size={30} style={{ color: 'var(--text-muted)', marginBottom: 10 }} />
              <p style={{ color: 'var(--text-main)', fontWeight: 800 }}>ບໍ່ພົບກິດຈະກຳນີ້</p>
              <p style={{ color: 'var(--secondary-text)', fontSize: 13, marginTop: 4 }}>ກິດຈະກຳອາດຖືກລຶບ ຫຼື ທ່ານບໍ່ໄດ້ຮັບເຊີນ</p>
            </div>
          </div>
        </section>
      )
    }

    const invitedCount = selectedEvent.participants?.length || members.length
    const attendedCount = selectedEvent.attendances?.length || 0
    return (
      <section id="event-detail" style={SEC()}>
        <div style={W}>
          <button type="button" className="btn-ghost" onClick={() => navigate('/events')}>
            ← ກັບໄປລາຍການກິດຈະກຳ
          </button>

          <article style={{ ...card, marginTop: 16, overflow: 'hidden' }}>
            {selectedEvent.coverImage && (
              <img src={selectedEvent.coverImage} alt="" style={{ display: 'block', width: '100%', maxHeight: 280, objectFit: 'cover' }} />
            )}
            <div style={{ padding: 'clamp(20px, 4vw, 36px)' }}>
              <div style={{ display: 'flex', alignItems: 'flex-start', justifyContent: 'space-between', gap: 16, flexWrap: 'wrap', marginBottom: 24 }}>
                <div>
                  <div style={{ display: 'inline-flex', alignItems: 'center', gap: 7, color: 'var(--primary)', fontSize: 12, fontWeight: 800, marginBottom: 8 }}>
                    <CalendarRange size={16} /> ກິດຈະກຳ
                  </div>
                  <h1 style={{ margin: 0, color: 'var(--text-main)', fontSize: 26, lineHeight: 1.25, fontWeight: 800 }}>{selectedEvent.title}</h1>
                </div>
                <span className="badge-status" style={{ color: 'var(--primary)', background: 'var(--primary-alpha-10)' }}>
                  {selectedEvent.startTime} – {selectedEvent.endTime}
                </span>
              </div>

              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(190px, 1fr))', gap: 10, marginBottom: 24 }}>
                <div style={{ padding: 14, background: 'var(--surface-2)', borderRadius: 10 }}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: 7, color: 'var(--primary)', fontSize: 12, fontWeight: 800 }}><Calendar size={15} /> ວັນທີ</div>
                  <div style={{ color: 'var(--text-main)', fontSize: 13, fontWeight: 700, marginTop: 5 }}>{selectedEvent.dates?.join(', ') || '—'}</div>
                </div>
                <div style={{ padding: 14, background: 'var(--surface-2)', borderRadius: 10 }}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: 7, color: 'var(--accent-amber)', fontSize: 12, fontWeight: 800 }}><MapPin size={15} /> ສະຖານທີ່</div>
                  <div style={{ color: 'var(--text-main)', fontSize: 13, fontWeight: 700, marginTop: 5 }}>{selectedEvent.location || 'ບໍ່ໄດ້ລະບຸ'}</div>
                </div>
                <div style={{ padding: 14, background: 'var(--surface-2)', borderRadius: 10 }}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: 7, color: 'var(--accent-green)', fontSize: 12, fontWeight: 800 }}><UserCheck size={15} /> ຜູ້ຈັດ</div>
                  <div style={{ color: 'var(--text-main)', fontSize: 13, fontWeight: 700, marginTop: 5 }}>{selectedEvent.organizer || 'ບໍ່ໄດ້ລະບຸ'}</div>
                </div>
              </div>

              <div style={{ borderTop: '1px solid var(--border-soft)', paddingTop: 20 }}>
                <h2 style={{ fontSize: 14, color: 'var(--text-main)', margin: '0 0 8px', fontWeight: 800 }}>ລາຍລະອຽດ</h2>
                <p style={{ margin: 0, maxWidth: 720, whiteSpace: 'pre-wrap', color: 'var(--text-soft)', fontSize: 14, lineHeight: 1.7 }}>{selectedEvent.description || 'ບໍ່ມີລາຍລະອຽດເພີ່ມເຕີມ'}</p>
              </div>

              {isAdmin && (
                <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 12, marginTop: 24, padding: '14px 16px', background: 'var(--surface-2)', borderRadius: 10, flexWrap: 'wrap' }}>
                  <span style={{ color: 'var(--text-soft)', fontSize: 13, fontWeight: 700 }}><Users size={15} style={{ verticalAlign: '-3px', marginRight: 5 }} />ເຂົ້າຮ່ວມ {attendedCount} / {invitedCount} ຄົນ</span>
                  <div style={{ display: 'flex', gap: 8 }}>
                    <button type="button" className="btn-secondary" onClick={() => openAttModal(selectedEvent)}><Users size={15} /> ເຊັກຊື່</button>
                    <button type="button" className="btn-primary" onClick={() => openQrModal(selectedEvent)}><QrCode size={15} /> QR Code</button>
                  </div>
                </div>
              )}
            </div>
          </article>
        </div>
      </section>
    )
  }

  return (
    <section id="events" style={SEC()}>
      <div style={W}>
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 24, flexWrap: 'wrap', gap: 16 }}>
          <Reveal><SH icon={<CalendarRange size={20} />} title="ຈັດການ Event" /></Reveal>
          {isAdmin && <button
            onClick={openCreateModal}
            style={{
              display: 'flex', alignItems: 'center', gap: 8, padding: '10px 18px',
              borderRadius: 12, background: 'var(--primary)', color: 'var(--text-on-primary)',
              border: 'none', fontWeight: 700, fontSize: 13, cursor: 'pointer',
              boxShadow: 'var(--shadow-action)'
            }}
          >
            <Plus size={18} /> ສ້າງ Event ໃໝ່
          </button>}
        </div>

        {loading ? (
          <div style={{ textAlign: 'center', padding: 60 }}><LoadingSpinner /></div>
        ) : events.length === 0 ? (
          <div style={{ ...card, padding: 48, textAlign: 'center' }}>
            <div style={{ display: 'inline-flex', padding: 16, borderRadius: '50%', background: 'var(--primary-a10)', color: 'var(--primary)', marginBottom: 16 }}>
              <Calendar size={32} />
            </div>
            <div style={{ fontSize: 16, fontWeight: 700, color: 'var(--text-main)', marginBottom: 6 }}>ຍັງບໍ່ມີ Event</div>
            <div style={{ fontSize: 13, color: 'var(--secondary-text)', marginBottom: 20 }}>ສ້າງ Event ໃໝ່ ເຊັ່ນ: ກອງປະຊຸມ, ປະຊຸມຜູ້ປົກຄອງ ຫຼື ອົບຮົມ</div>
            {isAdmin && <button onClick={openCreateModal} style={{ padding: '9px 18px', borderRadius: 10, background: 'var(--primary-alpha-12)', color: 'var(--primary)', border: '1px solid var(--primary-alpha-22)', fontWeight: 700, fontSize: 13, cursor: 'pointer' }}>
              + ສ້າງ Event ທຳອິດ
            </button>}
          </div>
        ) : (
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(min(100%, 340px), 1fr))', gap: 20 }}>
            {events.map(ev => {
              const invitedCount = ev.participants?.length > 0 ? ev.participants.length : members.length
              const attendedCount = ev.attendances?.length || 0
              return (
                <article
                  key={ev.id}
                  data-testid={`event-card-${ev.id}`}
                  role="link"
                  tabIndex={0}
                  aria-label={`ເປີດລາຍລະອຽດກິດຈະກຳ: ${ev.title}`}
                  onClick={event => openEventDetail(event, ev.id)}
                  onKeyDown={event => openEventDetailWithKeyboard(event, ev.id)}
                  style={{ ...card, padding: 0, overflow: 'hidden', display: 'flex', flexDirection: 'column', cursor: 'pointer' }}
                >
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
                      <Pin size={20} style={{ color: 'var(--primary)' }} />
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
                        <Calendar size={14} style={{ color: 'var(--primary)' }} />
                        <span>ວັນທີ: {ev.dates?.join(', ')}</span>
                      </div>
                      {ev.location && (
                        <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                          <MapPin size={14} style={{ color: 'var(--accent-amber)' }} />
                          <span>ສະຖານທີ່: {ev.location}</span>
                        </div>
                      )}
                      {ev.organizer && (
                        <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                          <UserCheck size={14} style={{ color: 'var(--accent-green)' }} />
                          <span>ຜູ້ຈັດ: {ev.organizer}</span>
                        </div>
                      )}
                    </div>

                    {/* Stats */}
                    <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', padding: '10px 14px', background: 'var(--surface-2)', borderRadius: 10, marginBottom: 16 }}>
                      <div style={{ fontSize: 12, fontWeight: 700, color: 'var(--text-soft)' }}>ຜູ້ເຂົ້າຮ່ວມ:</div>
                      <div style={{ fontSize: 13, fontWeight: 800, color: 'var(--primary)' }}>
                        {attendedCount} / {invitedCount} ຄົນ
                      </div>
                    </div>

                    {/* Action Buttons */}
                    <button
                      type="button"
                      onClick={() => navigate(`/events/${ev.id}`)}
                      className="btn-secondary"
                      style={{ width: '100%', marginBottom: isAdmin ? 8 : 0 }}
                    >
                      ເບິ່ງລາຍລະອຽດ
                    </button>
                    {isAdmin && (
                    <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 8, marginTop: 'auto' }}>
                      <button
                        onClick={() => openAttModal(ev)}
                        style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 6, padding: '8px', borderRadius: 8, background: 'var(--surface-2)', border: '1px solid var(--border-soft)', fontSize: 12, fontWeight: 700, color: 'var(--text-main)', cursor: 'pointer' }}
                      >
                        <Users size={14} /> ເຊັກຊື່
                      </button>
                      <button
                        onClick={() => openQrModal(ev)}
                        style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 6, padding: '8px', borderRadius: 8, background: 'var(--primary-alpha-12)', border: '1px solid var(--primary-alpha-22)', fontSize: 12, fontWeight: 700, color: 'var(--primary)', cursor: 'pointer' }}
                      >
                        <QrCode size={14} /> QR Code
                      </button>
                      <button
                        onClick={() => handleSendNotify(ev.id, ev.title)}
                        style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 6, padding: '8px', borderRadius: 8, background: 'var(--amber-alpha-12)', border: '1px solid var(--amber-alpha-22)', fontSize: 12, fontWeight: 700, color: 'var(--accent-amber)', cursor: 'pointer' }}
                      >
                        <Bell size={14} /> ແຈ້ງເຕືອນ
                      </button>
                      <button
                        onClick={() => openEditModal(ev)}
                        style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 6, padding: '8px', borderRadius: 8, background: 'var(--surface-2)', border: '1px solid var(--border-soft)', fontSize: 12, fontWeight: 700, color: 'var(--secondary-text)', cursor: 'pointer' }}
                      >
                        <Pencil size={14} /> ແກ້ໄຂ
                      </button>
                      <button
                        onClick={() => handleDeleteEvent(ev.id, ev.title)}
                        style={{ gridColumn: 'span 2', display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 6, padding: '8px', borderRadius: 8, background: 'var(--rose-alpha-10)', border: '1px solid var(--rose-alpha-20)', fontSize: 12, fontWeight: 700, color: 'var(--accent-rose)', cursor: 'pointer' }}
                      >
                        <Trash2 size={14} /> ລຶບ Event
                      </button>
                    </div>
                    )}
                  </div>
                </article>
              )
            })}
          </div>
        )}
      </div>

      {/* CREATE / EDIT EVENT MODAL */}
      {showModal && (
        <div onClick={event => event.target === event.currentTarget && setShowModal(false)} style={{ position: 'fixed', inset: 0, zIndex: 1000, background: 'rgba(0,0,0,0.6)', backdropFilter: 'blur(4px)', display: 'flex', alignItems: 'center', justifyContent: 'center', padding: 16 }}>
          <div style={{ width: '100%', maxWidth: 560, maxHeight: '90vh', background: 'var(--surface-1)', borderRadius: 16, border: '1px solid var(--border-soft)', boxShadow: 'var(--shadow-panel)', overflow: 'hidden', display: 'flex', flexDirection: 'column' }}>
            <div style={{ padding: '16px 20px', borderBottom: '1px solid var(--border-soft)', display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
              <div style={{ fontSize: 16, fontWeight: 800, color: 'var(--text-main)', display: 'flex', alignItems: 'center', gap: 6 }}>
                {editingEvent ? <><Pencil size={18} /> ແກ້ໄຂ Event</> : <><Sparkles size={18} /> ສ້າງ Event ໃໝ່</>}
              </div>
              <button onClick={() => setShowModal(false)} style={{ border: 0, background: 'transparent', color: 'var(--text-muted)', cursor: 'pointer', display: 'flex' }}>
                <X size={20} />
              </button>
            </div>

            <form onSubmit={handleSaveEvent} style={{ padding: 20, overflowY: 'auto', display: 'flex', flexDirection: 'column', gap: 16 }}>
              {/* Cover Image */}
              <div>
                <label style={{ display: 'block', fontSize: 12, fontWeight: 800, color: 'var(--secondary-text)', marginBottom: 6 }}>ຮູບ Cover (ບໍ່ບັງຄັບ)</label>
                {form.coverImage ? (
                  <div style={{ position: 'relative', width: '100%', height: 120, borderRadius: 10, overflow: 'hidden' }}>
                    <img src={form.coverImage} alt="Cover" style={{ width: '100%', height: '100%', objectFit: 'cover' }} />
                    <button type="button" onClick={() => setForm(prev => ({ ...prev, coverImage: null }))} style={{ position: 'absolute', top: 8, right: 8, padding: 4, borderRadius: '50%', background: 'rgba(0,0,0,0.7)', color: '#fff', border: 0, cursor: 'pointer' }}>
                      <X size={14} />
                    </button>
                  </div>
                ) : (
                  <label style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', padding: '20px', borderRadius: 10, border: '2px dashed var(--border-strong)', background: 'var(--surface-2)', cursor: 'pointer' }}>
                    <Camera size={24} style={{ color: 'var(--primary)', marginBottom: 6 }} />
                    <span style={{ fontSize: 12, color: 'var(--secondary-text)', fontWeight: 600 }}>ອັບໂຫຼດຮູບພາບ Event</span>
                    <input type="file" accept="image/*" onChange={handleImageUpload} style={{ display: 'none' }} />
                  </label>
                )}
              </div>

              <div>
                <label style={{ display: 'block', fontSize: 12, fontWeight: 800, color: 'var(--secondary-text)', marginBottom: 6 }}>ຊື່ Event *</label>
                <input style={INP} value={form.title} onChange={e => setForm({ ...form, title: e.target.value })} placeholder="ເຊັ່ນ: ກອງປະຊຸມວິຊາການ" required />
              </div>

              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 12 }}>
                <div>
                  <label style={{ display: 'block', fontSize: 12, fontWeight: 800, color: 'var(--secondary-text)', marginBottom: 6 }}>ຜູ້ຈັດ (Organizer)</label>
                  <input style={INP} value={form.organizer} onChange={e => setForm({ ...form, organizer: e.target.value })} placeholder="ເຊັ່ນ: ອາຈານ" />
                </div>
                <div>
                  <label style={{ display: 'block', fontSize: 12, fontWeight: 800, color: 'var(--secondary-text)', marginBottom: 6 }}>ສະຖານທີ່ (Location)</label>
                  <input style={INP} value={form.location} onChange={e => setForm({ ...form, location: e.target.value })} placeholder="ເຊັ່ນ: ຫ້ອງປະຊຸມ" />
                </div>
              </div>

              {/* Time Window */}
              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr 1fr', gap: 12 }}>
                <div>
                  <label style={{ display: 'block', fontSize: 12, fontWeight: 800, color: 'var(--secondary-text)', marginBottom: 6 }}>ເວລາເລີ່ມ *</label>
                  <input type="time" style={INP} value={form.startTime} onChange={e => setForm({ ...form, startTime: e.target.value })} required />
                </div>
                <div>
                  <label style={{ display: 'block', fontSize: 12, fontWeight: 800, color: 'var(--secondary-text)', marginBottom: 6 }}>ເວລາສິ້ນສຸດ *</label>
                  <input type="time" style={INP} value={form.endTime} onChange={e => setForm({ ...form, endTime: e.target.value })} required />
                </div>
                <div>
                  <label style={{ display: 'block', fontSize: 12, fontWeight: 800, color: 'var(--secondary-text)', marginBottom: 6 }}>ຊ້າໄດ້ (ນາທີ)</label>
                  <input type="number" style={INP} value={form.lateMinutes} onChange={e => setForm({ ...form, lateMinutes: e.target.value })} min="0" max="120" />
                </div>
              </div>

              {/* Dates */}
              <div>
                <label style={{ display: 'block', fontSize: 12, fontWeight: 800, color: 'var(--secondary-text)', marginBottom: 6 }}>ວັນທີຈັດ Event</label>
                <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8, marginBottom: 8 }}>
                  {form.dates.map(d => (
                    <span key={d} style={{ display: 'inline-flex', alignItems: 'center', gap: 6, padding: '4px 10px', borderRadius: 8, background: 'var(--primary-alpha-12)', color: 'var(--primary)', fontSize: 12, fontWeight: 700, border: '1px solid var(--primary-alpha-22)' }}>
                      {d}
                      {form.dates.length > 1 && (
                        <X size={14} style={{ cursor: 'pointer' }} onClick={() => handleRemoveDate(d)} />
                      )}
                    </span>
                  ))}
                </div>
                <div style={{ display: 'flex', gap: 8 }}>
                  <input type="date" style={{ ...INP, flex: 1 }} value={newDateInput} onChange={e => setNewDateInput(e.target.value)} />
                  <button type="button" onClick={handleAddDate} style={{ padding: '8px 14px', borderRadius: 8, background: 'var(--surface-2)', border: '1px solid var(--border-soft)', fontWeight: 700, fontSize: 12, cursor: 'pointer' }}>+ ເພີ່ມວັນ</button>
                </div>
              </div>

              <div>
                <label style={{ display: 'block', fontSize: 12, fontWeight: 800, color: 'var(--secondary-text)', marginBottom: 6 }}>ລາຍລະອຽດເພີ່ມເຕີມ</label>
                <textarea style={{ ...INP, minHeight: 70, resize: 'vertical' }} value={form.description} onChange={e => setForm({ ...form, description: e.target.value })} placeholder="ລາຍລະອຽດເພີ່ມເຕີມ..." />
              </div>

              {/* Member Selection */}
              <div>
                <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 8 }}>
                  <label style={{ fontSize: 12, fontWeight: 800, color: 'var(--secondary-text)' }}>
                    ຜູ້ເຂົ້າຮ່ວມ ({form.participantIds.length} / {members.length} ຄົນ)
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
                    {form.participantIds.length === members.length ? 'ຍົກເລີກທັງໝົດ' : 'ເລືອກທັງໝົດ'}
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
                <button type="button" onClick={() => setShowModal(false)} style={{ flex: 1, padding: 11, borderRadius: 10, background: 'var(--surface-2)', border: '1px solid var(--border-soft)', fontWeight: 700, fontSize: 13, cursor: 'pointer', color: 'var(--secondary-text)' }}>ຍົກເລີກ</button>
                <button type="submit" disabled={submitting} style={{ flex: 1, padding: 11, borderRadius: 10, background: 'var(--primary)', border: 0, fontWeight: 700, fontSize: 13, cursor: 'pointer', color: 'var(--text-on-primary)', boxShadow: 'var(--shadow-action)' }}>
                  {submitting ? <LoadingSpinner size={16} color="var(--text-on-primary)" /> : editingEvent ? 'ບັນທຶກການແກ້ໄຂ' : 'ສ້າງ Event'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* QR MODAL */}
      {qrModalEvent && (
        <div onClick={event => event.target === event.currentTarget && setQrModalEvent(null)} style={{ position: 'fixed', inset: 0, zIndex: 1000, background: 'rgba(0,0,0,0.6)', backdropFilter: 'blur(4px)', display: 'flex', alignItems: 'center', justifyContent: 'center', padding: 16 }}>
          <div style={{ width: '100%', maxWidth: 400, background: 'var(--surface-1)', borderRadius: 16, border: '1px solid var(--border-soft)', padding: 24, textAlign: 'center', boxShadow: 'var(--shadow-panel)' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 16 }}>
              <div style={{ fontSize: 15, fontWeight: 800, color: 'var(--text-main)', display: 'flex', alignItems: 'center', gap: 6 }}><QrCode size={18} /> QR Code ຂອງ Event</div>
              <button onClick={() => setQrModalEvent(null)} style={{ border: 0, background: 'transparent', cursor: 'pointer', color: 'var(--text-muted)' }}><X size={20} /></button>
            </div>
            
            <div style={{ fontSize: 16, fontWeight: 800, color: 'var(--primary)', marginBottom: 4 }}>{qrModalEvent.title}</div>
            <div style={{ fontSize: 12, color: 'var(--secondary-text)', marginBottom: 16 }}>
              <Clock size={12} style={{ display: 'inline', marginRight: 4 }} /> {qrModalEvent.startTime} - {qrModalEvent.endTime} | {qrModalEvent.location || 'ໃນຫ້ອງ'}
            </div>

            <div style={{ background: '#fff', padding: 16, borderRadius: 14, display: 'inline-block', boxShadow: '0 2px 10px rgba(0,0,0,0.1)', marginBottom: 16 }}>
              <canvas ref={qrCanvasRef} />
            </div>

            <div style={{ fontSize: 12, color: 'var(--text-muted)', marginBottom: 16 }}>
              ສະແກນ QR Code ເພື່ອບັນທຶກການເຂົ້າຮ່ວມ Event ນີ້
            </div>

            <button onClick={() => setQrModalEvent(null)} style={{ width: '100%', padding: '10px', borderRadius: 10, background: 'var(--surface-2)', border: '1px solid var(--border-soft)', fontWeight: 700, fontSize: 13, cursor: 'pointer', color: 'var(--text-main)' }}>ປິດໜ້າຕ່າງ</button>
          </div>
        </div>
      )}

      {/* ATTENDANCE MODAL */}
      {attModalEvent && (
        <div onClick={event => event.target === event.currentTarget && setAttModalEvent(null)} style={{ position: 'fixed', inset: 0, zIndex: 1000, background: 'rgba(0,0,0,0.6)', backdropFilter: 'blur(4px)', display: 'flex', alignItems: 'center', justifyContent: 'center', padding: 16 }}>
          <div style={{ width: '100%', maxWidth: 500, maxHeight: '85vh', background: 'var(--surface-1)', borderRadius: 16, border: '1px solid var(--border-soft)', boxShadow: 'var(--shadow-panel)', display: 'flex', flexDirection: 'column', overflow: 'hidden' }}>
            <div style={{ padding: '16px 20px', borderBottom: '1px solid var(--border-soft)', display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
              <div>
                <div style={{ fontSize: 15, fontWeight: 800, color: 'var(--text-main)' }}>ເຊັກຊື່ Event: {attModalEvent.title}</div>
                <div style={{ fontSize: 11, color: 'var(--secondary-text)' }}>ເລືອກລາຍຊື່ຄົນທີ່ມາເຂົ້າຮ່ວມ</div>
              </div>
              <button onClick={() => setAttModalEvent(null)} style={{ border: 0, background: 'transparent', color: 'var(--text-muted)', cursor: 'pointer' }}><X size={20} /></button>
            </div>

            <div style={{ padding: 16, borderBottom: '1px solid var(--border-soft)', display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 12, flexWrap: 'wrap' }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                <span style={{ fontSize: 12, fontWeight: 700, color: 'var(--secondary-text)' }}>ວັນທີ:</span>
                <select style={{ ...INP, padding: '6px 10px', fontSize: 12 }} value={attDate} onChange={e => handleAttDateChange(e.target.value)}>
                  {attModalEvent.dates?.map(d => (
                    <option key={d} value={d}>{d}</option>
                  ))}
                </select>
              </div>

              <div style={{ display: 'flex', gap: 8 }}>
                <button type="button" onClick={handleSelectAll} style={{ padding: '6px 12px', borderRadius: 8, background: 'var(--primary-alpha-12)', color: 'var(--primary)', border: '1px solid var(--primary-alpha-22)', fontSize: 11, fontWeight: 700, cursor: 'pointer' }}>✓ ເລືອກທັງໝົດ</button>
                <button type="button" onClick={handleClearAll} style={{ padding: '6px 12px', borderRadius: 8, background: 'var(--surface-2)', color: 'var(--secondary-text)', border: '1px solid var(--border-soft)', fontSize: 11, fontWeight: 700, cursor: 'pointer' }}>ຍົກເລີກທັງໝົດ</button>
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
                        {checked && <Check size={12} />}
                      </div>
                      <span style={{ fontSize: 13, fontWeight: 700, color: 'var(--text-main)' }}>{m.name}</span>
                      <span style={{ fontSize: 11, color: 'var(--secondary-text)' }}>({m.studentId})</span>
                    </div>
                    <span style={{ fontSize: 11, fontWeight: 700, color: checked ? 'var(--accent-green)' : 'var(--text-muted)' }}>
                      {checked ? 'ເຂົ້າຮ່ວມ' : 'ບໍ່ໄດ້ເຂົ້າຮ່ວມ'}
                    </span>
                  </div>
                )
              })}
            </div>

            <div style={{ padding: 16, borderTop: '1px solid var(--border-soft)', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
              <div style={{ fontSize: 12, fontWeight: 700, color: 'var(--secondary-text)' }}>
                ມາແລ້ວ: <strong style={{ color: 'var(--accent-green)' }}>{checkedMemberIds.size}</strong> / {attMembers.length} ຄົນ
              </div>
              <button
                onClick={handleSaveAttendance}
                disabled={savingAtt}
                style={{ padding: '10px 20px', borderRadius: 10, background: 'var(--primary)', color: 'var(--text-on-primary)', border: 0, fontWeight: 700, fontSize: 13, cursor: 'pointer', boxShadow: 'var(--shadow-action)' }}
              >
                {savingAtt ? <LoadingSpinner size={16} color="var(--text-on-primary)" /> : 'ບັນທຶກການເຊັກຊື່'}
              </button>
            </div>
          </div>
        </div>
      )}
    </section>
  )
}
