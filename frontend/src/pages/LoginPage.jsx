import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { GoogleLogin } from '@react-oauth/google'
import { ArrowLeft, AlertCircle, Clock3, Moon, Sun, X, Sparkles } from 'lucide-react'
import { useAuth } from '../context/AuthContext'
import { useTheme } from '../context/ThemeContext'
import LoadingSpinner from '../components/LoadingSpinner'
import DemoModeDialog from '../components/DemoModeDialog'
import FacebookLoginButton from '../components/FacebookLoginButton'

const ROLE_ASSETS = {
  admin: { src: '/icon-admin.png', label: 'Admin' },
  member: { src: '/icon-member.png', label: 'User' }
}

const inputStyle = {
  width: '100%',
  padding: '11px 14px',
  background: 'var(--surface-2)',
  border: '1px solid var(--border-soft)',
  borderRadius: 8,
  color: 'var(--text-main)',
  fontSize: 14,
  fontFamily: 'inherit'
}

export default function LoginPage({ fixedRole = 'member' }) {
  const [error, setError] = useState('')
  const [accountNotice, setAccountNotice] = useState(null)
  const [loading, setLoading] = useState(false)
  const [socialBindModal, setSocialBindModal] = useState(null)
  const [showDemoDialog, setShowDemoDialog] = useState(false)
  const [bindRoomCode, setBindRoomCode] = useState(localStorage.getItem('att_last_room') || '')
  const [bindError, setBindError] = useState('')
  const [bindLoading, setBindLoading] = useState(false)
  const { loginGoogle, loginFacebook, setPendingAdmin } = useAuth()
  const { theme, toggleTheme } = useTheme()
  const navigate = useNavigate()

  const role = fixedRole

  const showAccountStatus = (result) => {
    if (result?.code === 'MEMBER_PENDING' || result?.accountStatus === 'pending') {
      setAccountNotice({
        type: 'pending',
        title: 'ສົ່ງຄຳຂໍເຂົ້າຫ້ອງແລ້ວ',
        message: 'ລໍຖ້າຜູ້ດູແລຫ້ອງອະນຸມັດການສະໝັກຂອງທ່ານກ່ອນໃຊ້ງານ'
      })
      return true
    }

    if (result?.code === 'MEMBER_REJECTED' || result?.accountStatus === 'rejected') {
      setAccountNotice({
        type: 'rejected',
        title: 'ຄຳຂໍເຂົ້າຫ້ອງບໍ່ຜ່ານການອະນຸມັດ',
        message: result.reason || 'ກະລຸນາຕິດຕໍ່ຜູ້ດູແລຫ້ອງເພື່ອສະໝັກໃໝ່'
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
        setSocialBindModal({ provider: 'google', credential: response.credential, user: result.googleUser })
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
      if (!showAccountStatus(data)) setError(data.error || 'ເຂົ້າສູ່ລະບົບດ້ວຍ Google ບໍ່ສຳເລັດ')
    } finally {
      setLoading(false)
    }
  }

  const handleFacebookSuccess = async (response) => {
    if (!response?.accessToken) return
    setError('')
    setAccountNotice(null)
    setLoading(true)

    try {
      const result = await loginFacebook({ accessToken: response.accessToken, role })

      if (result?.code === 'NEEDS_ROOM_BINDING') {
        setSocialBindModal({ provider: 'facebook', accessToken: response.accessToken, user: result.facebookUser || result.googleUser })
        setBindRoomCode(localStorage.getItem('att_last_room') || '')
        return
      }

      if (result?.code === 'NEEDS_ADMIN_LINK') {
        setPendingAdmin({ accessToken: response.accessToken, facebookUser: result.facebookUser, googleUser: result.googleUser })
        navigate('/landing', { state: { scrollTo: 'reviews' } })
        return
      }

      if (showAccountStatus(result)) return
      if (result?.role) navigate('/landing', { state: { scrollTo: 'reviews' } })
    } catch (requestError) {
      const data = requestError.response?.data || {}
      if (!showAccountStatus(data)) setError(data.error || 'ເຂົ້າສູ່ລະບົບດ້ວຍ Facebook ບໍ່ສຳເລັດ')
    } finally {
      setLoading(false)
    }
  }

  const handleSocialBindSubmit = async (event) => {
    event.preventDefault()
    const roomCode = bindRoomCode.trim().toUpperCase()
    if (!roomCode) {
      setBindError('ກະລຸນາໃສ່ລະຫັດຫ້ອງ')
      return
    }

    setBindLoading(true)
    setBindError('')
    try {
      const isFb = socialBindModal?.provider === 'facebook'
      const loginFn = isFb ? loginFacebook : loginGoogle
      const payload = isFb
        ? { accessToken: socialBindModal.accessToken, role: 'member', roomCode }
        : { credential: socialBindModal.credential, role: 'member', roomCode }

      const result = await loginFn(payload)

      if (showAccountStatus(result)) {
        setSocialBindModal(null)
        return
      }

      if (result?.role) {
        localStorage.setItem('att_last_room', roomCode)
        setSocialBindModal(null)
        navigate('/landing', { state: { scrollTo: 'reviews' } })
      } else {
        setBindError(result?.error || 'ບໍ່ສາມາດເຂົ້າຮ່ວມຫ້ອງໄດ້')
      }
    } catch (requestError) {
      setBindError(requestError.response?.data?.error || 'ເກີດຂໍ້ຜິດພາດໃນການເຂົ້າຮ່ວມຫ້ອງ')
    } finally {
      setBindLoading(false)
    }
  }

  return (
    <div className="auth-bg" style={{ minHeight: '100vh', display: 'flex', alignItems: 'center', justifyContent: 'center', padding: 20, color: 'var(--text-soft)', position: 'relative', overflow: 'hidden' }}>
      <button
        type="button"
        className="btn-ghost"
        onClick={() => navigate('/landing')}
        aria-label="ກັບໜ້າຫຼັກ"
        style={{ position: 'fixed', top: 20, left: 20, zIndex: 10, background: 'var(--surface-1)', border: '1px solid var(--border-soft)' }}
      >
        <ArrowLeft size={17} aria-hidden="true" />
        ກັບໜ້າຫຼັກ
      </button>

      <button
        type="button"
        onClick={toggleTheme}
        aria-label="ສັບປ່ຽນ Theme"
        title={theme === 'dark' ? 'ໃຊ້ Theme ງາມ' : 'ໃຊ້ Theme ມືດ'}
        style={{ position: 'fixed', top: 20, right: 20, zIndex: 10, width: 42, height: 42, borderRadius: 10, background: 'var(--surface-1)', color: 'var(--primary)', border: '1px solid var(--border-strong)', cursor: 'pointer', display: 'flex', alignItems: 'center', justifyContent: 'center' }}
      >
        {theme === 'dark' ? <Sun size={18} /> : <Moon size={18} />}
      </button>

      <main className="animate-fade-up" style={{ width: '100%', maxWidth: 580, position: 'relative', zIndex: 1 }}>
        <div style={{ textAlign: 'center', marginBottom: 28 }}>
          <img src={ROLE_ASSETS[role].src} alt="" style={{ width: 64, height: 64, borderRadius: 12, objectFit: 'cover', display: 'block', margin: '0 auto 14px' }} />
          <h1 style={{ fontSize: 24, fontWeight: 800, letterSpacing: 0, color: 'var(--text-main)', margin: 0 }}>Login / ເຂົ້າສູ່ລະບົບ</h1>
          <p style={{ fontSize: 13, color: 'var(--secondary-text)', margin: '6px 0 0' }}>ເຂົ້າສູ່ລະບົບໃນຖານະ {ROLE_ASSETS[role].label}</p>
        </div>

        <section className="surface-panel animate-scale-in d1" aria-label="ເຂົ້າສູ່ລະບົບ" style={{ borderRadius: 14, padding: 28 }}>
          <div style={{ display: 'flex', flexWrap: 'wrap', justifyContent: 'center', alignItems: 'center', gap: 14 }}>
            <GoogleLogin
              onSuccess={handleGoogleSuccess}
              onError={() => setError('Google Sign In Failed')}
              theme={theme === 'dark' ? 'filled_black' : 'outline'}
              shape="pill"
              size="large"
              text="signin_with"
              width="240"
            />

            <FacebookLoginButton
              onSuccess={handleFacebookSuccess}
              onError={(msg) => setError(msg)}
              loading={loading}
            />
          </div>

          {loading && <div style={{ display: 'flex', justifyContent: 'center', marginTop: 16 }}><LoadingSpinner size={20} color="var(--primary)" /></div>}

          {error && <div role="alert" style={{ fontSize: 13, color: 'var(--accent-rose)', padding: '10px 14px', borderRadius: 10, background: 'var(--rose-alpha-10)', border: '1px solid var(--rose-alpha-20)', marginTop: 16 }}>{error}</div>}

          {accountNotice && (
            <div role="status" style={{ display: 'flex', alignItems: 'flex-start', gap: 10, fontSize: 13, color: accountNotice.type === 'rejected' ? 'var(--accent-rose)' : 'var(--accent-amber)', padding: '12px 14px', borderRadius: 12, background: accountNotice.type === 'rejected' ? 'var(--rose-alpha-10)' : 'var(--amber-alpha-12)', border: accountNotice.type === 'rejected' ? '1px solid var(--rose-alpha-20)' : '1px solid rgba(232,160,69,0.25)', marginTop: 16, lineHeight: 1.5 }}>
              {accountNotice.type === 'rejected' ? <AlertCircle size={18} /> : <Clock3 size={18} />}
              <div><strong style={{ display: 'block', color: 'var(--text-main)' }}>{accountNotice.title}</strong>{accountNotice.message}</div>
            </div>
          )}

          {import.meta.env.DEV && import.meta.env.VITE_DEMO_MODE === 'true' && (
            <div style={{ marginTop: 20, paddingTop: 16, borderTop: '1px dashed var(--border-soft)', textAlign: 'center' }}>
              <button
                type="button"
                onClick={() => setShowDemoDialog(true)}
                style={{
                  width: '100%',
                  padding: '10px 14px',
                  borderRadius: 10,
                  background: 'rgba(99, 102, 241, 0.1)',
                  border: '1px solid rgba(99, 102, 241, 0.3)',
                  color: 'var(--text-main)',
                  fontWeight: 600,
                  fontSize: 13,
                  cursor: 'pointer',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  gap: 8
                }}
              >
                <Sparkles size={16} style={{ color: '#818cf8' }} />
                Try Demo Mode (No Social Login Required)
              </button>
            </div>
          )}
        </section>
      </main>

      {showDemoDialog && <DemoModeDialog onClose={() => setShowDemoDialog(false)} />}

      {socialBindModal && (
        <div onClick={event => event.target === event.currentTarget && setSocialBindModal(null)} style={{ position: 'fixed', inset: 0, zIndex: 20, display: 'flex', alignItems: 'center', justifyContent: 'center', padding: 16, background: 'rgba(6,8,13,0.6)' }}>
          <section role="dialog" aria-modal="true" aria-labelledby="bind-room-title" className="surface-panel animate-scale-in" style={{ width: '100%', maxWidth: 400, borderRadius: 16, padding: 28, position: 'relative' }}>
            <button type="button" onClick={() => setSocialBindModal(null)} aria-label="ປິດ" style={{ position: 'absolute', top: 14, right: 14, background: 'none', border: 'none', cursor: 'pointer', color: 'var(--text-muted)', display: 'flex' }}><X size={20} /></button>
            <div style={{ textAlign: 'center', marginBottom: 20 }}>
              {socialBindModal.user?.picture && <img src={socialBindModal.user.picture} alt="" style={{ width: 56, height: 56, borderRadius: '50%', objectFit: 'cover', margin: '0 auto 10px' }} />}
              <h2 id="bind-room-title" style={{ fontSize: 18, fontWeight: 800, color: 'var(--text-main)', margin: 0 }}>ເຂົ້າຮ່ວມຫ້ອງ</h2>
              <p style={{ fontSize: 13, color: 'var(--secondary-text)', margin: '6px 0 0' }}>ໃສ່ລະຫັດຫ້ອງເພື່ອສົ່ງຄຳຂໍເຂົ້າຮ່ວມ</p>
            </div>
            <form onSubmit={handleSocialBindSubmit}>
              <label htmlFor="room-code" style={{ display: 'block', fontSize: 12, fontWeight: 800, color: 'var(--secondary-text)', marginBottom: 6 }}>ລະຫັດຫ້ອງ</label>
              <input id="room-code" autoFocus autoComplete="organization" style={inputStyle} value={bindRoomCode} onChange={(event) => setBindRoomCode(event.target.value.toUpperCase())} placeholder="ROOM001" />
              {bindError && <div role="alert" style={{ fontSize: 13, color: 'var(--accent-rose)', marginTop: 12 }}>{bindError}</div>}
              <button type="submit" disabled={bindLoading} style={{ width: '100%', minHeight: 44, marginTop: 20, borderRadius: 10, background: 'var(--primary)', color: 'var(--text-on-primary)', border: 'none', cursor: bindLoading ? 'default' : 'pointer', fontFamily: 'inherit', fontWeight: 800, opacity: bindLoading ? 0.7 : 1 }}>
                {bindLoading ? <LoadingSpinner size={16} color="currentColor" /> : 'ສົ່ງຄຳຂໍເຂົ້າຮ່ວມ'}
              </button>
            </form>
          </section>
        </div>
      )}
    </div>
  )
}
