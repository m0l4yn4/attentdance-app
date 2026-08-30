import React, { useState, useEffect, useCallback, useRef, Suspense, lazy } from 'react'
import api from '../../api/client'
import { useAuth } from '../../context/AuthContext'
import LoadingSpinner from '../LoadingSpinner'
import {
  LuCamera,
  LuClock,
  LuLock,
  LuRefreshCw,
  LuTriangleAlert,
  LuCircleCheck,
  LuUserCheck,
  LuSchool,
  LuUser,
  LuX,
} from 'react-icons/lu'

const Cam = lazy(() => import('./Cam'))

function formatTimeHHmm(dateInput) {
  if (!dateInput) return '--:--'
  const d = new Date(dateInput)
  if (isNaN(d.getTime())) return '--:--'
  return d.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', hour12: false })
}

function formatCountdown(ms) {
  if (ms <= 0) return '00:00:00'
  const totalSeconds = Math.floor(ms / 1000)
  const hours = Math.floor(totalSeconds / 3600)
  const minutes = Math.floor((totalSeconds % 3600) / 60)
  const seconds = totalSeconds % 60
  return [hours, minutes, seconds].map(v => String(v).padStart(2, '0')).join(':')
}

export default function TempScannerSection() {
  const { user } = useAuth()
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState(null)
  const [scannerActive, setScannerActive] = useState(false)
  const [scannerSession, setScannerSession] = useState(null)
  const [remainingMs, setRemainingMs] = useState(0)
  const [scannedTodayCount, setScannedTodayCount] = useState(0)

  // Camera & Scanning UI state
  const [showCam, setShowCam] = useState(false)
  const [submitting, setSubmitting] = useState(false)
  const [lastScanResult, setLastScanResult] = useState(null)
  const [feedback, setFeedback] = useState(null) // { type: 'success'|'error', message, code }

  const countdownTimerRef = useRef(null)
  const startTimerRef = useRef(null)

  const clearTimers = useCallback(() => {
    if (countdownTimerRef.current) {
      clearInterval(countdownTimerRef.current)
      countdownTimerRef.current = null
    }
    if (startTimerRef.current) {
      clearTimeout(startTimerRef.current)
      startTimerRef.current = null
    }
  }, [])

  const fetchActiveStatus = useCallback(async () => {
    try {
      setLoading(true)
      setError(null)
      clearTimers()

      const { data } = await api.get('/scanner-sessions/active')
      const now = new Date()

      if (data && data.active === true && data.session) {
        setScannerActive(true)
        setScannerSession(data.session)
        setScannedTodayCount(data.session.scannedTodayCount || 0)

        const endTime = new Date(data.session.endTime)
        const msLeft = endTime.getTime() - now.getTime()

        if (msLeft > 0) {
          setRemainingMs(msLeft)
          countdownTimerRef.current = setInterval(() => {
            const currentMs = new Date(data.session.endTime).getTime() - Date.now()
            if (currentMs <= 0) {
              clearTimers()
              setRemainingMs(0)
              setScannerActive(false)
              setShowCam(false)
              api.get('/scanner-sessions/active').catch(() => {})
            } else {
              setRemainingMs(currentMs)
            }
          }, 1000)
        } else {
          setScannerActive(false)
          setRemainingMs(0)
          setShowCam(false)
        }
      } else {
        setScannerActive(false)
        setScannerSession(data?.session || null)
        setRemainingMs(0)
        setShowCam(false)

        if (data?.session && data.session.logicalStatus === 'ACCEPTED') {
          const startTime = new Date(data.session.startTime)
          const msUntilStart = startTime.getTime() - now.getTime()
          if (msUntilStart > 0 && msUntilStart < 24 * 60 * 60 * 1000) {
            startTimerRef.current = setTimeout(() => {
              fetchActiveStatus()
            }, msUntilStart)
          }
        }
      }
    } catch (err) {
      setScannerActive(false)
      setScannerSession(null)
      setError('Unable to verify your temporary Scanner access. Please try again.')
    } finally {
      setLoading(false)
    }
  }, [clearTimers])

  useEffect(() => {
    fetchActiveStatus()
    return () => {
      clearTimers()
    }
  }, [fetchActiveStatus, clearTimers])

  // Handle QR Scan action from <Cam />
  const handleScan = async (scannedValue) => {
    if (submitting) return
    setSubmitting(true)
    setFeedback(null)

    try {
      const res = await api.post('/attendance/scanner-scan', { qrData: scannedValue })
      const data = res.data

      // Update scanned today count
      if (typeof data.scannedTodayCount === 'number') {
        setScannedTodayCount(data.scannedTodayCount)
      } else {
        setScannedTodayCount(prev => prev + 1)
      }

      setLastScanResult(data)
      setFeedback({
        type: 'success',
        message: `✓ Attendance recorded for ${data.member?.name || 'Member'} (${data.member?.studentId || ''})`
      })
      setShowCam(false)
    } catch (err) {
      const errCode = err.response?.data?.code
      const errMsg = err.response?.data?.error

      let humanMsg = errMsg || 'Scan failed. Please try again.'

      if (errCode === 'CROSS_ROOM_REJECTED') {
        humanMsg = '⚠️ QR Code ບໍ່ແມ່ນຂອງຫ້ອງນີ້ (Cross-room scan rejected)'
      } else if (errCode === 'SELF_SCAN_REJECTED') {
        humanMsg = '⚠️ ບໍ່ສາມາດສະແກນເຊັກຊື່ໃຫ້ຕົນເອງໄດ້ (Cannot scan yourself)'
      } else if (errCode === 'DUPLICATE_ATTENDANCE') {
        humanMsg = '⚠️ ສະມາຊິກນີ້ໄດ້ເຊັກຊື່ໄປແລ້ວ (Duplicate attendance)'
      } else if (errCode === 'SCANNER_EXPIRED') {
        humanMsg = '🔒 ສິດສະແກນຂອງທ່ານໝົດອາຍຸແລ້ວ (Scanner access expired)'
        setScannerActive(false)
        setShowCam(false)
        fetchActiveStatus()
      } else if (errCode === 'SCANNER_NOT_STARTED') {
        humanMsg = '⏳ ສິດສະແກນຍັງບໍ່ທັນເລີ່ມຕົ້ນ (Scanner session not started yet)'
      } else if (errCode === 'INVALID_QR') {
        humanMsg = '❌ QR Code ບໍ່ຖືກຕ້ອງ (Invalid QR format)'
      } else if (errCode === 'MEMBER_NOT_FOUND') {
        humanMsg = '❌ ບໍ່ພົບຂໍ້ມູນສະມາຊິກໃນລະບົບ (Member not found)'
      }

      setFeedback({ type: 'error', message: humanMsg, code: errCode })
    } finally {
      setSubmitting(false)
    }
  }

  if (loading) {
    return (
      <div className="card-glass" style={{ padding: 40, textAlign: 'center', minHeight: 320, display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center' }}>
        <LoadingSpinner size={36} color="var(--accent-teal)" />
        <p style={{ marginTop: 16, color: 'var(--secondary-text)', fontSize: 14 }}>ກຳລັງໂຫຼດຂໍ້ມູນສິດສະແກນ...</p>
      </div>
    )
  }

  if (error) {
    return (
      <div className="card-glass" style={{ padding: 32, textAlign: 'center', maxWidth: 500, margin: '0 auto' }}>
        <div style={{ width: 56, height: 56, borderRadius: '50%', background: 'rgba(239, 68, 68, 0.12)', display: 'flex', alignItems: 'center', justifyContent: 'center', margin: '0 auto 16px' }}>
          <LuTriangleAlert size={28} color="#ef4444" />
        </div>
        <h2 style={{ fontSize: 18, fontWeight: 700, marginBottom: 8, color: 'var(--text-main)' }}>Scanner Access Unavailable</h2>
        <p style={{ fontSize: 14, color: 'var(--secondary-text)', marginBottom: 20 }}>{error}</p>
        <button
          type="button"
          onClick={fetchActiveStatus}
          style={{ display: 'inline-flex', alignItems: 'center', gap: 8, padding: '10px 20px', borderRadius: 12, background: 'var(--surface-2)', border: '1px solid var(--border-soft)', color: 'var(--text-main)', cursor: 'pointer', fontWeight: 600, fontSize: 14 }}
        >
          <LuRefreshCw size={16} /> Try Again
        </button>
      </div>
    )
  }

  // 1. ACTIVE State
  if (scannerActive && scannerSession) {
    const roomName = scannerSession.room?.name || 'Classroom'
    const scannerName = user?.name || scannerSession.member?.name || 'Member'
    const scannerStudentId = user?.studentId || scannerSession.member?.studentId || '-'

    return (
      <div className="animate-fade-up" style={{ maxWidth: 560, margin: '0 auto' }}>
        <div className="card-glass" style={{ padding: 28, borderTop: '4px solid var(--accent-teal)' }}>
          {/* Header */}
          <div style={{ textAlign: 'center', marginBottom: 20 }}>
            <div style={{ width: 56, height: 56, borderRadius: 18, background: 'rgba(23, 158, 143, 0.12)', display: 'inline-flex', alignItems: 'center', justifyContent: 'center', color: 'var(--accent-teal)', marginBottom: 12 }}>
              <LuCamera size={28} />
            </div>

            <div style={{ display: 'inline-flex', alignItems: 'center', gap: 6, padding: '4px 12px', borderRadius: 20, background: 'rgba(23, 158, 143, 0.12)', color: 'var(--accent-teal)', fontSize: 12, fontWeight: 700, margin: '0 auto 10px', width: 'fit-content' }}>
              <LuCircleCheck size={14} /> Status: Active
            </div>

            <h1 style={{ fontSize: 22, fontWeight: 800, color: 'var(--text-main)', margin: 0 }}>Attendance Scanner</h1>
          </div>

          {/* Server Details Grid */}
          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 12, marginBottom: 20 }}>
            <div style={{ background: 'var(--surface-2)', padding: '12px 14px', borderRadius: 14, border: '1px solid var(--border-soft)' }}>
              <div style={{ fontSize: 11, fontWeight: 700, color: 'var(--secondary-text)', textTransform: 'uppercase', letterSpacing: '0.5px', display: 'flex', alignItems: 'center', gap: 4, marginBottom: 4 }}>
                <LuSchool size={13} /> Room
              </div>
              <div style={{ fontSize: 14, fontWeight: 800, color: 'var(--text-main)', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                {roomName}
              </div>
            </div>

            <div style={{ background: 'var(--surface-2)', padding: '12px 14px', borderRadius: 14, border: '1px solid var(--border-soft)' }}>
              <div style={{ fontSize: 11, fontWeight: 700, color: 'var(--secondary-text)', textTransform: 'uppercase', letterSpacing: '0.5px', display: 'flex', alignItems: 'center', gap: 4, marginBottom: 4 }}>
                <LuUser size={13} /> Scanner
              </div>
              <div style={{ fontSize: 14, fontWeight: 800, color: 'var(--text-main)', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                {scannerName} ({scannerStudentId})
              </div>
            </div>

            <div style={{ background: 'var(--surface-2)', padding: '12px 14px', borderRadius: 14, border: '1px solid var(--border-soft)' }}>
              <div style={{ fontSize: 11, fontWeight: 700, color: 'var(--secondary-text)', textTransform: 'uppercase', letterSpacing: '0.5px', display: 'flex', alignItems: 'center', gap: 4, marginBottom: 4 }}>
                <LuClock size={13} /> Valid
              </div>
              <div style={{ fontSize: 14, fontWeight: 800, color: 'var(--text-main)' }}>
                {formatTimeHHmm(scannerSession.startTime)} - {formatTimeHHmm(scannerSession.endTime)}
              </div>
            </div>

            <div style={{ background: 'var(--surface-2)', padding: '12px 14px', borderRadius: 14, border: '1px solid var(--border-soft)' }}>
              <div style={{ fontSize: 11, fontWeight: 700, color: 'var(--secondary-text)', textTransform: 'uppercase', letterSpacing: '0.5px', display: 'flex', alignItems: 'center', gap: 4, marginBottom: 4 }}>
                <LuUserCheck size={13} /> Scanned Today
              </div>
              <div style={{ fontSize: 20, fontWeight: 800, color: 'var(--accent-teal)', lineHeight: 1 }}>
                {scannedTodayCount}
              </div>
            </div>
          </div>

          {/* Time Remaining Countdown Card */}
          <div style={{ background: 'var(--surface-2)', borderRadius: 16, padding: 16, marginBottom: 20, border: '1px solid var(--border-soft)', textAlign: 'center' }}>
            <div style={{ fontSize: 11, fontWeight: 700, color: 'var(--secondary-text)', textTransform: 'uppercase', letterSpacing: '0.05em', marginBottom: 4, display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 6 }}>
              <LuClock size={14} /> Time Remaining
            </div>
            <div style={{ fontSize: 28, fontWeight: 800, fontFamily: 'monospace', color: remainingMs < 5 * 60 * 1000 ? '#ef4444' : 'var(--text-main)', letterSpacing: '0.05em' }}>
              {formatCountdown(remainingMs)}
            </div>
          </div>

          {/* Feedback Toast / Alert */}
          {feedback && (
            <div style={{
              padding: '12px 16px',
              borderRadius: 12,
              marginBottom: 20,
              fontSize: 13,
              fontWeight: 600,
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'space-between',
              gap: 10,
              background: feedback.type === 'success' ? 'var(--green-a10)' : 'var(--rose-a10)',
              border: `1px solid ${feedback.type === 'success' ? 'var(--green-a20)' : 'var(--rose-a25)'}`,
              color: feedback.type === 'success' ? 'var(--accent-green)' : 'var(--accent-rose)'
            }}>
              <span>{feedback.message}</span>
              <button
                type="button"
                onClick={() => setFeedback(null)}
                style={{ background: 'none', border: 'none', color: 'currentColor', cursor: 'pointer', padding: 2, display: 'flex', alignItems: 'center' }}
              >
                <LuX size={16} />
              </button>
            </div>
          )}

          {/* Camera Scanner Container */}
          {showCam ? (
            <div style={{ marginBottom: 16 }}>
              <Suspense fallback={<div style={{ height: 260, display: 'flex', alignItems: 'center', justifyContent: 'center' }}><LoadingSpinner size={28} color="var(--accent-teal)" /></div>}>
                <Cam onScan={handleScan} onClose={() => setShowCam(false)} />
              </Suspense>
              {submitting && (
                <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 8, marginTop: 12, color: 'var(--accent-teal)', fontSize: 13, fontWeight: 600 }}>
                  <LoadingSpinner size={16} color="var(--accent-teal)" />
                  <span>ກຳລັງບັນທຶກການສະແກນ...</span>
                </div>
              )}
            </div>
          ) : (
            <button
              type="button"
              onClick={() => {
                setFeedback(null)
                setShowCam(true)
              }}
              style={{
                width: '100%',
                padding: '14px',
                borderRadius: 16,
                fontSize: 15,
                fontWeight: 700,
                background: 'var(--primary)',
                color: 'var(--text-on-primary)',
                border: 'none',
                cursor: 'pointer',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                gap: 10,
                boxShadow: 'var(--shadow-action)',
                transition: 'all .2s',
                fontFamily: 'inherit'
              }}
            >
              <LuCamera size={20} />
              <span>[ Camera Scanner ] ເປີດກ້ອງສະແກນ</span>
            </button>
          )}

          {/* Last Successful Scan Card */}
          {lastScanResult && lastScanResult.member && (
            <div style={{ marginTop: 20, padding: 16, borderRadius: 14, background: 'var(--surface-2)', border: '1px solid var(--border-soft)', display: 'flex', alignItems: 'center', gap: 12 }}>
              {lastScanResult.member.avatar ? (
                <img src={lastScanResult.member.avatar} style={{ width: 44, height: 44, borderRadius: '50%', objectFit: 'cover' }} alt="" />
              ) : (
                <div style={{ width: 44, height: 44, borderRadius: '50%', background: lastScanResult.member.color ? lastScanResult.member.color + '20' : 'var(--primary-a18)', color: lastScanResult.member.color || 'var(--primary)', display: 'grid', placeItems: 'center', fontWeight: 800, fontSize: 16 }}>
                  {lastScanResult.member.name?.[0] || '?'}
                </div>
              )}
              <div style={{ flex: 1, minWidth: 0, textAlign: 'left' }}>
                <div style={{ fontSize: 14, fontWeight: 800, color: 'var(--text-main)', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                  {lastScanResult.member.name}
                </div>
                <div style={{ fontSize: 11, color: 'var(--secondary-text)' }}>
                  ID: {lastScanResult.member.studentId} • {lastScanResult.scanTime || 'Just now'}
                </div>
              </div>
              <span style={{ fontSize: 11, fontWeight: 700, padding: '3px 10px', borderRadius: 20, background: lastScanResult.status === 'late' ? 'var(--amber-a12)' : 'var(--green-a10)', color: lastScanResult.status === 'late' ? 'var(--accent-amber)' : 'var(--accent-green)' }}>
                {lastScanResult.status === 'late' ? 'ມາຊ້າ' : 'ມາ'}
              </span>
            </div>
          )}
        </div>
      </div>
    )
  }

  // 2. BEFORE START State (Accepted, startTime > now)
  if (scannerSession && scannerSession.logicalStatus === 'ACCEPTED') {
    return (
      <div className="animate-fade-up" style={{ maxWidth: 520, margin: '0 auto' }}>
        <div className="card-glass" style={{ padding: 32, textAlign: 'center', borderTop: '4px solid #f59e0b' }}>
          <div style={{ width: 64, height: 64, borderRadius: 20, background: 'rgba(245, 158, 11, 0.12)', display: 'flex', alignItems: 'center', justifyContent: 'center', margin: '0 auto 20px', color: '#f59e0b' }}>
            <LuClock size={32} />
          </div>

          <h1 style={{ fontSize: 20, fontWeight: 700, color: 'var(--text-main)', marginBottom: 8 }}>Scanner Access Accepted</h1>
          <p style={{ fontSize: 16, fontWeight: 600, color: '#f59e0b', marginBottom: 12 }}>
            Starts at {formatTimeHHmm(scannerSession.startTime)}
          </p>
          <p style={{ fontSize: 14, color: 'var(--secondary-text)', maxWidth: 360, margin: '0 auto' }}>
            Your temporary Scanner permission has been accepted. The scanner interface will activate automatically at the start time.
          </p>
        </div>
      </div>
    )
  }

  // 3. EXPIRED / CANCELLED / LOCKED State
  return (
    <div className="animate-fade-up" style={{ maxWidth: 520, margin: '0 auto' }}>
      <div className="card-glass" style={{ padding: 32, textAlign: 'center', borderTop: '4px solid var(--border-soft)' }}>
        <div style={{ width: 64, height: 64, borderRadius: 20, background: 'rgba(100, 116, 139, 0.12)', display: 'flex', alignItems: 'center', justifyContent: 'center', margin: '0 auto 20px', color: 'var(--secondary-text)' }}>
          <LuLock size={32} />
        </div>

        <h1 style={{ fontSize: 20, fontWeight: 700, color: 'var(--text-main)', marginBottom: 8 }}>Scanner Session Expired</h1>
        <p style={{ fontSize: 14, color: 'var(--secondary-text)', marginBottom: 16 }}>
          Your temporary Scanner access has expired or is no longer active.
        </p>
        <div style={{ display: 'inline-block', padding: '6px 16px', borderRadius: 20, background: 'var(--surface-2)', fontSize: 13, fontWeight: 600, color: 'var(--secondary-text)' }}>
          Scanner is locked
        </div>
      </div>
    </div>
  )
}

