import { useState } from 'react'
import { useNavigate, Link } from 'react-router-dom'
import { GoogleLogin } from '@react-oauth/google'
import {
  LuArrowLeft,
  LuCircleAlert,
  LuClock3,
  LuMoon,
  LuSun,
  LuX,
  LuSparkles,
  LuShieldCheck,
  LuQrCode,
  LuZap,
  LuUserCheck,
  LuUsers,
  LuCheckCircle2
} from 'react-icons/lu'
import { useAuth } from '../context/AuthContext'
import { useTheme } from '../context/ThemeContext'
import LoadingSpinner from '../components/LoadingSpinner'
import DemoModeDialog from '../components/DemoModeDialog'

const ROLE_ASSETS = {
  admin: { src: '/icon-admin.png', label: 'ผู้ดูแลห้อง (Class Admin)', desc: 'จัดการกิจกรรม เช็คชื่อ และอนุมัติสมาชิก' },
  member: { src: '/icon-member.png', label: 'นักเรียน / สมาชิก (Member)', desc: 'สแกน QR เช็คชื่อ ดูประวัติการเข้าเรียน' }
}

const inputStyle = {
  width: '100%',
  padding: '11px 14px',
  background: 'var(--surface-2)',
  border: '1px solid var(--border-soft)',
  borderRadius: 10,
  color: 'var(--text-main)',
  fontSize: 14,
  fontFamily: 'inherit'
}

export default function LoginPage({ fixedRole = 'member' }) {
  const [error, setError] = useState('')
  const [accountNotice, setAccountNotice] = useState(null)
  const [loading, setLoading] = useState(false)
  const [googleBindModal, setGoogleBindModal] = useState(null)
  const [showDemoDialog, setShowDemoDialog] = useState(false)
  const [bindRoomCode, setBindRoomCode] = useState(localStorage.getItem('att_last_room') || '')
  const [bindError, setBindError] = useState('')
  const [bindLoading, setBindLoading] = useState(false)
  const { loginGoogle, setPendingAdmin } = useAuth()
  const { theme, toggleTheme } = useTheme()
  const navigate = useNavigate()

  const role = fixedRole

  const showAccountStatus = (result) => {
    if (result?.code === 'MEMBER_PENDING' || result?.accountStatus === 'pending') {
      setAccountNotice({
        type: 'pending',
        title: 'ส่งคำขอเข้าห้องแล้ว',
        message: 'รอผู้ดูแลห้องอนุมัติการสมัครของคุณก่อนใช้งาน'
      })
      return true
    }

    if (result?.code === 'MEMBER_REJECTED' || result?.accountStatus === 'rejected') {
      setAccountNotice({
        type: 'rejected',
        title: 'คำขอเข้าห้องไม่ผ่านการอนุมัติ',
        message: result.reason || 'กรุณาติดต่อผู้ดูแลห้องเพื่อสมัครใหม่'
      })
      return true
    }

    return false
  }

  const handleGoogleSuccess = async (response) => {
    if (!response?.credential) return
    setError('')
    setAccountNotice(null)
    setLoading(true)

    try {
      const result = await loginGoogle({ credential: response.credential, role })

      if (result?.code === 'NEEDS_ROOM_BINDING') {
        setGoogleBindModal({ credential: response.credential, googleUser: result.googleUser })
        setBindRoomCode(localStorage.getItem('att_last_room') || '')
        return
      }

      if (result?.code === 'NEEDS_ADMIN_LINK') {
        setPendingAdmin({ credential: response.credential, googleUser: result.googleUser })
        navigate('/landing', { state: { scrollTo: 'reviews' } })
        return
      }

      if (showAccountStatus(result)) return
      if (result?.role) navigate('/landing', { state: { scrollTo: 'reviews' } })
    } catch (requestError) {
      const data = requestError.response?.data || {}
      if (!showAccountStatus(data)) setError(data.error || 'เข้าสู่ระบบด้วย Google ไม่สำเร็จ')
    } finally {
      setLoading(false)
    }
  }

  const handleGoogleBindSubmit = async (event) => {
    event.preventDefault()
    const roomCode = bindRoomCode.trim().toUpperCase()
    if (!roomCode) {
      setBindError('กรุณากรอกรหัสห้อง')
      return
    }

    setBindLoading(true)
    setBindError('')
    try {
      const result = await loginGoogle({
        credential: googleBindModal.credential,
        role: 'member',
        roomCode
      })

      if (showAccountStatus(result)) {
        setGoogleBindModal(null)
        return
      }

      if (result?.role) {
        localStorage.setItem('att_last_room', roomCode)
        setGoogleBindModal(null)
        navigate('/landing', { state: { scrollTo: 'reviews' } })
      } else {
        setBindError(result?.error || 'ไม่สามารถเข้าร่วมห้องได้')
      }
    } catch (requestError) {
      setBindError(requestError.response?.data?.error || 'เกิดข้อผิดพลาดในการเข้าร่วมห้อง')
    } finally {
      setBindLoading(false)
    }
  }

  return (
    <div className="auth-bg" style={{ minHeight: '100vh', display: 'flex', flexDirection: 'column', color: 'var(--text-soft)', position: 'relative', overflow: 'hidden' }}>
      {/* Background Ambient Glows & Grid Pattern */}
      <div style={{ position: 'absolute', inset: 0, pointerEvents: 'none', overflow: 'hidden', zIndex: 0 }}>
        <div style={{ position: 'absolute', top: '-10%', left: '20%', width: '600px', height: '600px', borderRadius: '50%', background: 'radial-gradient(circle, var(--primary-alpha-18) 0%, transparent 70%)', filter: 'blur(80px)' }} />
        <div style={{ position: 'absolute', bottom: '-15%', right: '10%', width: '500px', height: '500px', borderRadius: '50%', background: 'radial-gradient(circle, rgba(91, 170, 178, 0.15) 0%, transparent 70%)', filter: 'blur(90px)' }} />
        <div style={{ position: 'absolute', inset: 0, backgroundImage: 'radial-gradient(rgba(168,183,202,0.12) 1px, transparent 1px)', backgroundSize: '32px 32px', opacity: 0.5 }} />
      </div>

      {/* Top Header Navigation */}
      <header style={{ position: 'relative', zIndex: 10, display: 'flex', alignItems: 'center', justifyContent: 'space-between', padding: '20px 28px', width: '100%', maxWidth: 1280, margin: '0 auto' }}>
        <button
          type="button"
          className="btn-ghost"
          onClick={() => navigate('/', { replace: true })}
          aria-label="กลับหน้าแรก"
          style={{ background: 'var(--surface-1)', border: '1px solid var(--border-soft)', boxShadow: 'var(--shadow-panel)' }}
        >
          <LuArrowLeft size={17} aria-hidden="true" />
          กลับหน้าหลัก
        </button>

        <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
          <button
            type="button"
            onClick={toggleTheme}
            aria-label="สลับธีม"
            title={theme === 'dark' ? 'ใช้ธีมสว่าง' : 'ใช้ธีมมืด'}
            style={{ width: 42, height: 42, borderRadius: 12, background: 'var(--surface-1)', color: 'var(--primary)', border: '1px solid var(--border-strong)', cursor: 'pointer', display: 'flex', alignItems: 'center', justifyContent: 'center', boxShadow: 'var(--shadow-panel)', transition: 'transform 0.2s ease' }}
          >
            {theme === 'dark' ? <LuSun size={18} /> : <LuMoon size={18} />}
          </button>
        </div>
      </header>

      {/* Main Split Layout Container */}
      <main style={{ flex: 1, display: 'flex', alignItems: 'center', justifyContent: 'center', padding: '20px 24px 40px', position: 'relative', zIndex: 1 }}>
        <div style={{ width: '100%', maxWidth: 1100, display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(320px, 1fr))', gap: 40, alignItems: 'center' }}>
          
          {/* Left Hero & Feature Showcase (Desktop & Tablet) */}
          <div className="animate-fade-up hidden lg:block" style={{ paddingRight: 20 }}>
            <div style={{ display: 'inline-flex', alignItems: 'center', gap: 8, padding: '6px 14px', borderRadius: 999, background: 'var(--primary-alpha-12)', border: '1px solid var(--primary-alpha-22)', color: 'var(--primary)', fontSize: 12, fontWeight: 700, marginBottom: 20 }}>
              <LuSparkles size={15} />
              <span>Next-Gen Smart Attendance</span>
            </div>

            <h1 style={{ fontSize: 40, fontWeight: 800, lineHeight: 1.15, color: 'var(--text-main)', letterSpacing: '-0.02em', marginBottom: 16 }}>
              ระบบเช็คชื่อผ่าน QR <br />
              <span style={{ color: 'var(--primary)', background: 'linear-gradient(135deg, var(--primary) 0%, var(--accent-cyan) 100%)', WebkitBackgroundClip: 'text', WebkitTextFillColor: 'transparent' }}>
                รวดเร็ว ปลอดภัย แม่นยำ
              </span>
            </h1>

            <p style={{ fontSize: 15, lineHeight: 1.6, color: 'var(--secondary-text)', marginBottom: 32, maxWidth: 460 }}>
              ลงชื่อเข้าใช้งานเพื่อเริ่มต้นเช็คชื่อ สร้าง QR Code ประจำห้องเรียน หรือตรวจสอบรายงานย้อนหลังได้ในระบบเดียว
            </p>

            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))', gap: 14, marginBottom: 32 }}>
              <div className="surface-card" style={{ padding: 16, borderRadius: 14 }}>
                <div style={{ width: 36, height: 36, borderRadius: 10, background: 'var(--primary-alpha-10)', color: 'var(--primary)', display: 'flex', alignItems: 'center', justifyContent: 'center', marginBottom: 10 }}>
                  <LuQrCode size={20} />
                </div>
                <div style={{ fontSize: 14, fontWeight: 700, color: 'var(--text-main)', marginBottom: 2 }}>Instant QR Scan</div>
                <div style={{ fontSize: 12, color: 'var(--secondary-text)' }}>สแกนเช็คชื่อได้ใน 1 วินาที</div>
              </div>

              <div className="surface-card" style={{ padding: 16, borderRadius: 14 }}>
                <div style={{ width: 36, height: 36, borderRadius: 10, background: 'var(--green-alpha-10)', color: 'var(--accent-green)', display: 'flex', alignItems: 'center', justifyContent: 'center', marginBottom: 10 }}>
                  <LuShieldCheck size={20} />
                </div>
                <div style={{ fontSize: 14, fontWeight: 700, color: 'var(--text-main)', marginBottom: 2 }}>Server Validated</div>
                <div style={{ fontSize: 12, color: 'var(--secondary-text)' }}>ป้องกันการปลอมแปลงรหัส</div>
              </div>
            </div>

            <div style={{ display: 'flex', alignItems: 'center', gap: 12, fontSize: 12, fontWeight: 700, color: 'var(--secondary-text)' }}>
              <LuCheckCircle2 size={16} style={{ color: 'var(--accent-green)' }} />
              <span>รองรับทั้งนักเรียน ผู้ดูแลห้อง และ Super Admin</span>
            </div>
          </div>

          {/* Right Auth Card Form */}
          <div className="animate-scale-in" style={{ width: '100%', maxWidth: 440, margin: '0 auto' }}>
            <section className="surface-panel" aria-label="เข้าสู่ระบบ" style={{ borderRadius: 20, padding: 32, boxShadow: 'var(--shadow-elevated)', border: '1px solid var(--border-soft)', position: 'relative' }}>
              
              {/* Role Switcher Tabs */}
              <div style={{ display: 'flex', gap: 6, padding: 4, background: 'var(--surface-2)', borderRadius: 12, border: '1px solid var(--border-soft)', marginBottom: 24 }}>
                <Link
                  to="/member/login"
                  style={{
                    flex: 1,
                    textAlign: 'center',
                    padding: '9px 12px',
                    borderRadius: 9,
                    fontSize: 13,
                    fontWeight: 700,
                    textDecoration: 'none',
                    transition: 'all 0.2s ease',
                    background: role === 'member' ? 'var(--surface-1)' : 'transparent',
                    color: role === 'member' ? 'var(--primary)' : 'var(--secondary-text)',
                    boxShadow: role === 'member' ? 'var(--shadow-panel)' : 'none'
                  }}
                >
                  🎓 นักเรียน (User)
                </Link>
                <Link
                  to="/admin/login"
                  style={{
                    flex: 1,
                    textAlign: 'center',
                    padding: '9px 12px',
                    borderRadius: 9,
                    fontSize: 13,
                    fontWeight: 700,
                    textDecoration: 'none',
                    transition: 'all 0.2s ease',
                    background: role === 'admin' ? 'var(--surface-1)' : 'transparent',
                    color: role === 'admin' ? 'var(--primary)' : 'var(--secondary-text)',
                    boxShadow: role === 'admin' ? 'var(--shadow-panel)' : 'none'
                  }}
                >
                  🔑 ผู้ดูแล (Admin)
                </Link>
              </div>

              {/* Role Header Info */}
              <div style={{ textAlign: 'center', marginBottom: 24 }}>
                <div style={{ position: 'relative', width: 68, height: 68, margin: '0 auto 12px' }}>
                  <img src={ROLE_ASSETS[role].src} alt="" style={{ width: '100%', height: '100%', borderRadius: 16, objectFit: 'cover', boxShadow: 'var(--shadow-panel)' }} />
                  <div style={{ position: 'absolute', bottom: -2, right: -2, width: 22, height: 22, borderRadius: '50%', background: 'var(--primary)', color: 'white', display: 'flex', alignItems: 'center', justifyContent: 'center', border: '2px solid var(--surface-1)', fontSize: 11 }}>
                    ✓
                  </div>
                </div>
                <h2 style={{ fontSize: 22, fontWeight: 800, color: 'var(--text-main)', margin: 0, letterSpacing: '-0.01em' }}>
                  {ROLE_ASSETS[role].label}
                </h2>
                <p style={{ fontSize: 13, color: 'var(--secondary-text)', margin: '6px 0 0', lineHeight: 1.4 }}>
                  {ROLE_ASSETS[role].desc}
                </p>
              </div>

              {/* Google Login Action Container */}
              <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', minHeight: 60, padding: 12, borderRadius: 14, background: 'var(--surface-2)', border: '1px solid var(--border-soft)', marginBottom: 20 }}>
                <GoogleLogin
                  onSuccess={handleGoogleSuccess}
                  onError={() => setError('Google Sign In Failed')}
                  theme={theme === 'dark' ? 'filled_black' : 'outline'}
                  shape="pill"
                  size="large"
                  text="signin_with"
                  width="280"
                />
              </div>

              {loading && (
                <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 10, fontSize: 13, color: 'var(--primary)', padding: '10px', marginBottom: 16 }}>
                  <LoadingSpinner size={18} color="var(--primary)" />
                  <span>กำลังลงชื่อเข้าใช้ด้วย Google...</span>
                </div>
              )}

              {error && (
                <div role="alert" style={{ fontSize: 13, color: 'var(--accent-rose)', padding: '12px 14px', borderRadius: 12, background: 'var(--rose-alpha-10)', border: '1px solid var(--rose-alpha-20)', marginBottom: 20, display: 'flex', alignItems: 'center', gap: 8 }}>
                  <LuCircleAlert size={18} />
                  <span>{error}</span>
                </div>
              )}

              {accountNotice && (
                <div role="status" style={{ display: 'flex', alignItems: 'flex-start', gap: 10, fontSize: 13, color: accountNotice.type === 'rejected' ? 'var(--accent-rose)' : 'var(--accent-amber)', padding: '12px 14px', borderRadius: 12, background: accountNotice.type === 'rejected' ? 'var(--rose-alpha-10)' : 'var(--amber-alpha-12)', border: accountNotice.type === 'rejected' ? '1px solid var(--rose-alpha-20)' : '1px solid rgba(232,160,69,0.25)', marginBottom: 20, lineHeight: 1.5 }}>
                  {accountNotice.type === 'rejected' ? <LuCircleAlert size={18} /> : <LuClock3 size={18} />}
                  <div>
                    <strong style={{ display: 'block', color: 'var(--text-main)', marginBottom: 2 }}>{accountNotice.title}</strong>
                    {accountNotice.message}
                  </div>
                </div>
              )}

              {/* Demo Mode Button (DEV or VITE_DEMO_MODE) */}
              {import.meta.env.DEV && import.meta.env.VITE_DEMO_MODE === 'true' && (
                <div style={{ paddingTop: 16, borderTop: '1px dashed var(--border-soft)', textAlign: 'center' }}>
                  <button
                    type="button"
                    onClick={() => setShowDemoDialog(true)}
                    style={{
                      width: '100%',
                      padding: '11px 16px',
                      borderRadius: 12,
                      background: 'rgba(99, 102, 241, 0.08)',
                      border: '1px solid rgba(99, 102, 241, 0.25)',
                      color: 'var(--text-main)',
                      fontWeight: 700,
                      fontSize: 13,
                      cursor: 'pointer',
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'center',
                      gap: 8,
                      transition: 'all 0.18s ease'
                    }}
                  >
                    <LuSparkles size={16} style={{ color: '#818cf8' }} />
                    Try Demo Mode (No Google Account Required)
                  </button>
                </div>
              )}

              {/* Super Admin Switcher Link Footer */}
              <div style={{ marginTop: 24, textAlign: 'center', fontSize: 12, color: 'var(--secondary-text)' }}>
                <span>เป็นผู้ดูแลระบบส่วนกลาง? </span>
                <Link to="/super/login" style={{ color: 'var(--primary)', fontWeight: 700, textDecoration: 'none' }}>
                  Super Admin Login →
                </Link>
              </div>

            </section>
          </div>

        </div>
      </main>

      {/* Demo Mode Dialog Modal */}
      {showDemoDialog && <DemoModeDialog onClose={() => setShowDemoDialog(false)} />}

      {/* Room Binding Modal for Google Users */}
      {googleBindModal && (
        <div style={{ position: 'fixed', inset: 0, zIndex: 50, display: 'flex', alignItems: 'center', justifyContent: 'center', padding: 16, background: 'rgba(6,8,13,0.65)', backdropFilter: 'blur(6px)' }}>
          <section role="dialog" aria-modal="true" aria-labelledby="bind-room-title" className="surface-panel animate-scale-in" style={{ width: '100%', maxWidth: 400, borderRadius: 20, padding: 28, position: 'relative', boxShadow: 'var(--shadow-elevated)' }}>
            <button type="button" onClick={() => setGoogleBindModal(null)} aria-label="ปิด" style={{ position: 'absolute', top: 16, right: 16, background: 'var(--surface-2)', border: '1px solid var(--border-soft)', borderRadius: '50%', width: 32, height: 32, cursor: 'pointer', color: 'var(--text-muted)', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
              <LuX size={18} />
            </button>

            <div style={{ textAlign: 'center', marginBottom: 20 }}>
              {googleBindModal.googleUser?.picture && (
                <img src={googleBindModal.googleUser.picture} alt="" style={{ width: 56, height: 56, borderRadius: '50%', objectFit: 'cover', margin: '0 auto 12px', border: '2px solid var(--primary)' }} />
              )}
              <h2 id="bind-room-title" style={{ fontSize: 18, fontWeight: 800, color: 'var(--text-main)', margin: 0 }}>เข้าร่วมห้องเรียน</h2>
              <p style={{ fontSize: 13, color: 'var(--secondary-text)', margin: '6px 0 0' }}>กรอกรหัสห้อง (Room Code) เพื่อส่งคำขอเข้าร่วม</p>
            </div>

            <form onSubmit={handleGoogleBindSubmit}>
              <label htmlFor="room-code" style={{ display: 'block', fontSize: 12, fontWeight: 800, color: 'var(--secondary-text)', marginBottom: 6 }}>รหัสห้อง (Room Code)</label>
              <input
                id="room-code"
                autoFocus
                autoComplete="organization"
                style={inputStyle}
                value={bindRoomCode}
                onChange={(event) => setBindRoomCode(event.target.value.toUpperCase())}
                placeholder="ROOM001"
              />

              {bindError && (
                <div role="alert" style={{ fontSize: 13, color: 'var(--accent-rose)', marginTop: 12, padding: '8px 12px', borderRadius: 8, background: 'var(--rose-alpha-10)' }}>
                  {bindError}
                </div>
              )}

              <button
                type="submit"
                disabled={bindLoading}
                className="btn-primary"
                style={{ width: '100%', minHeight: 44, marginTop: 20, opacity: bindLoading ? 0.7 : 1 }}
              >
                {bindLoading ? <LoadingSpinner size={16} color="currentColor" /> : 'ส่งคำขอเข้าห้อง'}
              </button>
            </form>
          </section>
        </div>
      )}
    </div>
  )
}
