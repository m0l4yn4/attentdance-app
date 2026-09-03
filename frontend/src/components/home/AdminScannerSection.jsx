import React, { useState, useEffect, useCallback } from 'react'
import { Camera, UserCheck, Clock, AlertTriangle, X, Send, Ban, Info, Inbox } from 'lucide-react'
import { Reveal } from '../Reveal'
import LoadingSpinner from '../LoadingSpinner'
import { card, INP } from './HomeCommon'
import api from '../../api/client'

function formatDateTimeLocal(date) {
  const pad = (n) => String(n).padStart(2, '0')
  const yyyy = date.getFullYear()
  const mm = pad(date.getMonth() + 1)
  const dd = pad(date.getDate())
  const hh = pad(date.getHours())
  const min = pad(date.getMinutes())
  return `${yyyy}-${mm}-${dd}T${hh}:${min}`
}

function getDefaultTimes() {
  const now = new Date()
  // Round start time to next 5 minutes
  const start = new Date(now)
  start.setMinutes(Math.ceil(start.getMinutes() / 5) * 5, 0, 0)

  const end = new Date(start.getTime() + 60 * 60 * 1000) // +1 hour
  return {
    startStr: formatDateTimeLocal(start),
    endStr: formatDateTimeLocal(end)
  }
}

function formatDisplayDateTime(dateStr) {
  if (!dateStr) return '-'
  const date = new Date(dateStr)
  if (isNaN(date.getTime())) return dateStr
  return date.toLocaleString('lo-LA', {
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit'
  })
}

export default function AdminScannerSection({ user, members = [], toast }) {
  const [currentSession, setCurrentSession] = useState(null)
  const [loadingCurrent, setLoadingCurrent] = useState(true)
  const [selectedMemberId, setSelectedMemberId] = useState('')
  
  const defaults = getDefaultTimes()
  const [startTime, setStartTime] = useState(defaults.startStr)
  const [endTime, setEndTime] = useState(defaults.endStr)

  const [creating, setCreating] = useState(false)
  const [cancelling, setCancelling] = useState(false)
  const [showCancelModal, setShowCancelModal] = useState(false)

  // Filter eligible non-admin approved members in the same room
  const eligibleMembers = members.filter(m => !m.isAdmin && m.id !== user?.memberId)

  const loadCurrentSession = useCallback(async () => {
    try {
      setLoadingCurrent(true)
      const res = await api.get('/scanner-sessions/current')
      setCurrentSession(res.data?.session || null)
    } catch (err) {
      console.error('Failed to fetch current scanner session:', err)
    } finally {
      setLoadingCurrent(false)
    }
  }, [])

  useEffect(() => {
    if (user?.role === 'admin') {
      loadCurrentSession()
    }
  }, [user?.role, loadCurrentSession])

  const handleGrantAccess = async (e) => {
    e.preventDefault()

    if (!selectedMemberId) {
      toast?.('ກະລຸນາເລືອກສະມາຊິກທີ່ຈະມອບສິດສະແກນ', 'error')
      return
    }

    const start = new Date(startTime)
    const end = new Date(endTime)
    const now = new Date()

    if (isNaN(start.getTime()) || isNaN(end.getTime())) {
      toast?.('ວັນທີ ແລະ ເວລາ ບໍ່ຖືກຕ້ອງ', 'error')
      return
    }

    if (end <= start) {
      toast?.('ເວລາສິ້ນສຸດຕ້ອງຫຼັງເວລາເລີ່ມຕົ້ນ', 'error')
      return
    }

    if (end <= now) {
      toast?.('ເວລາສິ້ນສຸດຕ້ອງຢູ່ອະນາຄົດ', 'error')
      return
    }

    try {
      setCreating(true)
      await api.post('/scanner-sessions', {
        roomId: user?.roomId,
        memberId: selectedMemberId,
        startTime: start.toISOString(),
        endTime: end.toISOString()
      })

      const targetMem = eligibleMembers.find(m => m.id === selectedMemberId)
      toast?.(`ມອບສິດສະແກນໃຫ້ ${targetMem?.name || 'ສະມາຊິກ'} ສຳເລັດ! (PENDING)`)
      
      setSelectedMemberId('')
      const newDef = getDefaultTimes()
      setStartTime(newDef.startStr)
      setEndTime(newDef.endStr)
      
      await loadCurrentSession()
    } catch (err) {
      const msg = err.response?.data?.error || 'ບໍ່ສາມາດມອບສິດສະແກນໄດ້'
      toast?.(msg, 'error')
      if (err.response?.status === 409) {
        await loadCurrentSession()
      }
    } finally {
      setCreating(false)
    }
  }

  const handleConfirmCancel = async () => {
    if (!currentSession) return

    try {
      setCancelling(true)
      await api.post(`/scanner-sessions/${currentSession.id}/cancel`)
      toast?.('ຍົກເລີກສິດສະແກນສຳເລັດແລ້ວ')
      setShowCancelModal(false)
      await loadCurrentSession()
    } catch (err) {
      const msg = err.response?.data?.error || 'ບໍ່ສາມາດຍົກເລີກສິດສະແກນໄດ້'
      toast?.(msg, 'error')
      if (err.response?.status === 409) {
        setShowCancelModal(false)
        await loadCurrentSession()
      }
    } finally {
      setCancelling(false)
    }
  }

  if (user?.role !== 'admin') {
    return null
  }

  return (
    <div style={{ marginTop: 28 }}>
      <Reveal d={0.15}>
        <div style={{ ...card, padding: 24 }}>
          {/* Section Header */}
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 20, flexWrap: 'wrap', gap: 12 }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
              <div style={{
                width: 36,
                height: 36,
                borderRadius: 10,
                background: 'var(--primary-a10)',
                border: '1px solid var(--primary-a22)',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                color: 'var(--primary)',
                fontSize: 18
              }}>
                <Camera size={20} />
              </div>
              <div>
                <h3 style={{ fontSize: 16, fontWeight: 800, color: 'var(--text-main)', margin: 0 }}>ຈັດການສິດສະແກນ QR ໃຫ້ສະມາຊິກ</h3>
                <p style={{ fontSize: 12, color: 'var(--secondary-text)', margin: 0 }}>ມອບສິດໃຫ້ສະມາຊິກ 1 ຄົນ ສະແກນເຊັກຊື່ແທນ Admin ຊົ່ວຄາວ</p>
              </div>
            </div>
          </div>

          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(min(100%, 300px), 1fr))', gap: 20 }}>
            {/* Current Scanner Session Status Card */}
            <div style={{
              background: 'var(--surface-2)',
              border: '1px solid var(--border-soft)',
              borderRadius: 12,
              padding: 18,
              display: 'flex',
              flexDirection: 'column',
              justify: 'space-between'
            }}>
              <div>
                <div style={{ fontSize: 11, fontWeight: 700, color: 'var(--secondary-text)', textTransform: 'uppercase', letterSpacing: '0.5px', marginBottom: 12 }}>
                  ສະຖານະສິດສະແກນປັດຈຸບັນ
                </div>

                {loadingCurrent ? (
                  <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', padding: '24px 0' }}>
                    <LoadingSpinner size={24} color="var(--primary)" />
                  </div>
                ) : currentSession ? (
                  <div>
                    {/* Status Badge */}
                    <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 14 }}>
                      <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                        {currentSession.member?.avatar ? (
                          <img src={currentSession.member.avatar} style={{ width: 36, height: 36, borderRadius: '50%', objectFit: 'cover' }} alt="" />
                        ) : (
                          <div style={{
                            width: 36,
                            height: 36,
                            borderRadius: '50%',
                            background: currentSession.member?.color ? currentSession.member.color + '20' : 'var(--primary-a18)',
                            color: currentSession.member?.color || 'var(--primary)',
                            display: 'flex',
                            alignItems: 'center',
                            justifyContent: 'center',
                            fontWeight: 700,
                            fontSize: 14
                          }}>
                            {currentSession.member?.name?.[0] || '?'}
                          </div>
                        )}
                        <div>
                          <div style={{ fontSize: 14, fontWeight: 700, color: 'var(--text-main)' }}>{currentSession.member?.name}</div>
                          <div style={{ fontSize: 11, color: 'var(--secondary-text)' }}>{currentSession.member?.studentId}</div>
                        </div>
                      </div>

                      {/* Status pill */}
                      {(() => {
                        const status = currentSession.logicalStatus || currentSession.status
                        let bg = 'var(--amber-a12)'
                        let border = 'var(--amber-a20)'
                        let color = 'var(--accent-amber)'
                        let label = 'ລໍຖ້າຕອບຮັບ (PENDING)'

                        if (status === 'ACCEPTED') {
                          bg = 'var(--cyan-a10)'
                          border = 'var(--cyan-a20)'
                          color = 'var(--accent-cyan)'
                          label = 'ຮັບສິດແລ້ວ (ACCEPTED)'
                        } else if (status === 'ACTIVE') {
                          bg = 'var(--green-a10)'
                          border = 'var(--green-a20)'
                          color = 'var(--accent-green)'
                          label = 'ກຳລັງສະແກນ (ACTIVE)'
                        }

                        return (
                          <span style={{
                            fontSize: 11,
                            fontWeight: 700,
                            padding: '4px 10px',
                            borderRadius: 20,
                            background: bg,
                            border: `1px solid ${border}`,
                            color,
                            whiteSpace: 'nowrap'
                          }}>
                            {label}
                          </span>
                        )
                      })()}
                    </div>

                    {/* Details */}
                    <div style={{ fontSize: 12, display: 'flex', flexDirection: 'column', gap: 6, background: 'var(--surface-1)', padding: 12, borderRadius: 8, border: '1px solid var(--border-soft)', marginBottom: 14 }}>
                      <div style={{ display: 'flex', justifyContent: 'space-between', color: 'var(--secondary-text)' }}>
                        <span>ເວລາເລີ່ມ:</span>
                        <strong style={{ color: 'var(--text-main)' }}>{formatDisplayDateTime(currentSession.startTime)}</strong>
                      </div>
                      <div style={{ display: 'flex', justifyContent: 'space-between', color: 'var(--secondary-text)' }}>
                        <span>ເວລາສິ້ນສຸດ:</span>
                        <strong style={{ color: 'var(--text-main)' }}>{formatDisplayDateTime(currentSession.endTime)}</strong>
                      </div>
                      <div style={{ display: 'flex', justifyContent: 'space-between', color: 'var(--secondary-text)' }}>
                        <span>ສ້າງເມື່ອ:</span>
                        <span style={{ color: 'var(--text-soft)' }}>{formatDisplayDateTime(currentSession.createdAt)}</span>
                      </div>
                    </div>
                  </div>
                ) : (
                  <div style={{ padding: '20px 0', textAlign: 'center', color: 'var(--secondary-text)', fontSize: 13 }}>
                    <Inbox size={28} style={{ margin: '0 auto 6px', color: 'var(--text-muted)' }} />
                    <span>ຍັງບໍ່ມີການມອບສິດສະແກນທີ່ເປີດໃຊ້ຢູ່</span>
                  </div>
                )}
              </div>

              {currentSession && ['PENDING', 'ACCEPTED', 'ACTIVE'].includes(currentSession.logicalStatus || currentSession.status) && (
                <button
                  type="button"
                  onClick={() => setShowCancelModal(true)}
                  disabled={cancelling}
                  style={{
                    width: '100%',
                    padding: '9px 14px',
                    borderRadius: 8,
                    fontSize: 12,
                    fontWeight: 700,
                    background: 'var(--rose-a10)',
                    color: 'var(--accent-rose)',
                    border: '1px solid var(--rose-a20)',
                    cursor: cancelling ? 'default' : 'pointer',
                    fontFamily: 'inherit',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    gap: 6,
                    transition: 'all .15s'
                  }}
                  onMouseEnter={e => { if (!cancelling) e.currentTarget.style.background = 'var(--rose-a20)' }}
                  onMouseLeave={e => { if (!cancelling) e.currentTarget.style.background = 'var(--rose-a10)' }}
                >
                  <Ban size={14} /> ຍົກເລີກສິດສະແກນນີ້
                </button>
              )}
            </div>

            {/* Grant Scanner Access Form */}
            <form onSubmit={handleGrantAccess} style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
              <div>
                <label htmlFor="scanner-member-select" style={{ display: 'block', fontSize: 12, fontWeight: 700, color: 'var(--secondary-text)', marginBottom: 6 }}>
                  1. ເລືອກສະມາຊິກຮັບສິດສະແກນ
                </label>
                {eligibleMembers.length > 0 ? (
                  <select
                    id="scanner-member-select"
                    value={selectedMemberId}
                    onChange={e => setSelectedMemberId(e.target.value)}
                    style={{ ...INP, cursor: 'pointer' }}
                  >
                    <option value="">-- ເລືອກສະມາຊິກ --</option>
                    {eligibleMembers.map(m => (
                      <option key={m.id} value={m.id}>
                        {m.name} ({m.studentId})
                      </option>
                    ))}
                  </select>
                ) : (
                  <div style={{ ...INP, color: 'var(--text-muted)', background: 'var(--surface-2)' }}>
                    ບໍ່ມີສະມາຊິກທີ່ສາມາດຮັບສິດໄດ້
                  </div>
                )}
              </div>

              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 10 }}>
                <div>
                  <label htmlFor="scanner-start-time" style={{ display: 'block', fontSize: 12, fontWeight: 700, color: 'var(--secondary-text)', marginBottom: 6 }}>
                    2. ເວລາເລີ່ມຕົ້ນ
                  </label>
                  <input
                    id="scanner-start-time"
                    type="datetime-local"
                    value={startTime}
                    onChange={e => setStartTime(e.target.value)}
                    style={INP}
                  />
                </div>

                <div>
                  <label htmlFor="scanner-end-time" style={{ display: 'block', fontSize: 12, fontWeight: 700, color: 'var(--secondary-text)', marginBottom: 6 }}>
                    3. ເວລາສິ້ນສຸດ
                  </label>
                  <input
                    id="scanner-end-time"
                    type="datetime-local"
                    value={endTime}
                    onChange={e => setEndTime(e.target.value)}
                    style={INP}
                  />
                </div>
              </div>

              <button
                type="submit"
                disabled={creating || eligibleMembers.length === 0}
                style={{
                  marginTop: 6,
                  padding: '11px 18px',
                  borderRadius: 10,
                  fontSize: 13,
                  fontWeight: 700,
                  background: 'var(--primary)',
                  color: 'var(--text-on-primary)',
                  border: 'none',
                  cursor: creating || eligibleMembers.length === 0 ? 'default' : 'pointer',
                  opacity: creating || eligibleMembers.length === 0 ? 0.6 : 1,
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  gap: 8,
                  boxShadow: 'var(--shadow-action)',
                  transition: 'all .2s',
                  fontFamily: 'inherit'
                }}
              >
                {creating ? (
                  <>
                    <LoadingSpinner size={16} color="var(--text-on-primary)" />
                    <span>ກຳລັງມອບສິດ...</span>
                  </>
                ) : (
                  <>
                    <Send size={15} />
                    <span>ມອບສິດສະແກນ (Grant Scanner Access)</span>
                  </>
                )}
              </button>
            </form>
          </div>
        </div>
      </Reveal>

      {/* Confirmation Modal for Revoking Access */}
      {showCancelModal && (
        <div
          onClick={e => e.target === e.currentTarget && setShowCancelModal(false)}
          role="dialog"
          aria-modal="true"
          aria-labelledby="cancel-scanner-title"
          aria-describedby="cancel-scanner-desc"
          style={{
            position: 'fixed',
            inset: 0,
            zIndex: 9999,
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            padding: 16,
            background: 'var(--overlay)',
            backdropFilter: 'blur(8px)'
          }}
        >
          <div style={{
            width: '100%',
            maxWidth: 380,
            background: 'var(--surface-1)',
            border: '1px solid var(--rose-a20)',
            borderRadius: 20,
            padding: 24,
            textAlign: 'center',
            boxShadow: 'var(--shadow-panel)',
            animation: 'popIn .25s ease-out'
          }}>
            <div style={{
              width: 56,
              height: 56,
              borderRadius: '50%',
              background: 'var(--rose-a10)',
              color: 'var(--accent-rose)',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              margin: '0 auto 16px'
            }}>
              <AlertTriangle size={28} />
            </div>

            <h3 id="cancel-scanner-title" style={{ fontSize: 17, fontWeight: 800, color: 'var(--text-main)', marginBottom: 8 }}>
              ຍົກເລີກສິດສະແກນ?
            </h3>
            <p id="cancel-scanner-desc" style={{ fontSize: 13, color: 'var(--secondary-text)', marginBottom: 20, lineHeight: 1.5 }}>
              ທ່ານຕ້ອງການຍົກເລີກສິດສະແກນຂອງ <strong>{currentSession?.member?.name}</strong> ແທ້ບໍ?
            </p>

            <div style={{ display: 'flex', gap: 10 }}>
              <button
                type="button"
                onClick={() => setShowCancelModal(false)}
                disabled={cancelling}
                style={{
                  flex: 1,
                  padding: '10px',
                  borderRadius: 10,
                  background: 'var(--surface-2)',
                  color: 'var(--secondary-text)',
                  border: '1px solid var(--border-soft)',
                  cursor: 'pointer',
                  fontWeight: 600,
                  fontSize: 13,
                  fontFamily: 'inherit'
                }}
              >
                ຍົກເລີກ
              </button>
              <button
                type="button"
                onClick={handleConfirmCancel}
                disabled={cancelling}
                style={{
                  flex: 1,
                  padding: '10px',
                  borderRadius: 10,
                  background: 'var(--accent-rose)',
                  color: 'white',
                  border: 'none',
                  cursor: cancelling ? 'default' : 'pointer',
                  fontWeight: 700,
                  fontSize: 13,
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  gap: 6,
                  fontFamily: 'inherit'
                }}
              >
                {cancelling ? <LoadingSpinner size={16} color="white" /> : 'ຢືນຢັນຍົກເລີກ'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}
