import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { useAuth } from '../context/AuthContext'
import { useTheme } from '../context/ThemeContext'
import { LuArrowLeft, LuCircleCheck, LuEye, LuEyeOff, LuLockKeyhole, LuMoon, LuShieldCheck, LuSun } from 'react-icons/lu'
import LoadingSpinner from '../components/LoadingSpinner'

export default function AdminRegisterPage() {
  const { pendingAdmin, loginGoogle, clearPendingAdmin } = useAuth()
  const { theme, toggleTheme } = useTheme()
  const navigate = useNavigate()
  const [roomCode, setRoomCode] = useState(localStorage.getItem('att_last_room') || '')
  const [adminPass, setAdminPass] = useState('')
  const [showPass, setShowPass] = useState(false)
  const [error, setError] = useState('')
  const [loading, setLoading] = useState(false)

  const inputStyle = {
    width: '100%', padding: '11px 14px', background: 'var(--surface-2)', border: '1px solid var(--border-soft)',
    borderRadius: 8, color: 'var(--text-main)', fontSize: 14, fontFamily: 'inherit'
  }
  const labelStyle = { fontSize: 12, fontWeight: 800, color: 'var(--secondary-text)', marginBottom: 6, display: 'block' }

  const handleSubmit = async (event) => {
    event.preventDefault()
    if (!roomCode.trim() || !adminPass) {
      setError('ກະລຸນາກອກລະຫັດຫ້ອງ ແລະ ລະຫັດທີ່ໄດ້ຮັບຈາກ Super Admin')
      return
    }

    setError('')
    setLoading(true)
    try {
      const result = await loginGoogle({
        credential: pendingAdmin.credential,
        role: 'admin',
        roomCode: roomCode.trim().toUpperCase(),
        adminPass
      })
      if (!result?.role) {
        setError(result?.error || 'ບໍ່ສາມາດຢືນຢັນສິດ Admin ໄດ້')
        return
      }
      localStorage.setItem('att_last_room', roomCode.trim().toUpperCase())
      navigate('/dashboard', { replace: true })
    } catch (err) {
      setError(err.response?.data?.error || 'ລະຫັດຫ້ອງ ຫຼື ລະຫັດຢືນຢັນບໍ່ຖືກຕ້ອງ')
    } finally {
      setLoading(false)
    }
  }

  const returnToLogin = () => {
    clearPendingAdmin()
    navigate('/admin/login')
  }

  return (
    <div className="auth-bg" style={{ minHeight: '100vh', display: 'flex', alignItems: 'center', justifyContent: 'center', padding: 20, color: 'var(--text-soft)' }}>
      <button
        type="button"
        onClick={toggleTheme}
        aria-label="ປ່ຽນຮູບແບບ"
        className="fixed right-5 top-5 z-10 flex h-[42px] w-[42px] items-center justify-center rounded-[10px] border border-[var(--border-strong)] bg-[var(--surface-1)] text-[var(--primary)] shadow-sm"
      >
        {theme === 'dark' ? <LuSun size={18} /> : <LuMoon size={18} />}
      </button>

      <main className="animate-fade-up" style={{ width: '100%', maxWidth: 440 }}>
        <div style={{ textAlign: 'center', marginBottom: 28 }}>
          <div style={{ width: 64, height: 64, borderRadius: 14, background: 'var(--primary-alpha-12)', color: 'var(--primary)', display: 'grid', placeItems: 'center', margin: '0 auto 14px' }}>
            <LuShieldCheck size={32} />
          </div>
          <h1 style={{ fontSize: 24, fontWeight: 800, color: 'var(--text-main)' }}>ຢືນຢັນສິດ Admin</h1>
          <p style={{ fontSize: 13, color: 'var(--secondary-text)', marginTop: 5 }}>ຂັ້ນຕອນສຸດທ້າຍກ່ອນເຂົ້າຫ້ອງ</p>
        </div>

        {!pendingAdmin ? (
          <section className="surface-panel animate-scale-in" style={{ borderRadius: 14, padding: 28, textAlign: 'center' }}>
            <LuLockKeyhole size={30} style={{ color: 'var(--accent-amber)', margin: '0 auto 12px' }} />
            <h2 style={{ fontSize: 17, fontWeight: 800, color: 'var(--text-main)' }}>ບໍ່ພົບບັນຊີ Admin ທີ່ລໍຖ້າການຢືນຢັນ</h2>
            <p style={{ fontSize: 13, color: 'var(--secondary-text)', lineHeight: 1.6, marginTop: 8 }}>ກະລຸນາເຂົ້າລະບົບດ້ວຍ Google ໃນຖານະ Admin ກ່ອນ</p>
            <button type="button" onClick={() => navigate('/admin/login')} style={{ marginTop: 20, width: '100%', padding: '11px', border: 'none', borderRadius: 10, cursor: 'pointer', fontWeight: 800, color: 'var(--text-on-primary)', background: 'var(--primary)' }}>ໄປໜ້າ Admin Login</button>
          </section>
        ) : (
          <form onSubmit={handleSubmit} className="surface-panel animate-scale-in" style={{ borderRadius: 14, padding: 28 }}>
            <div style={{ padding: '12px 14px', borderRadius: 10, background: 'var(--primary-alpha-8)', display: 'flex', alignItems: 'center', gap: 10, marginBottom: 22 }}>
              {pendingAdmin.googleUser?.picture ? <img src={pendingAdmin.googleUser.picture} alt="" style={{ width: 34, height: 34, borderRadius: '50%', objectFit: 'cover' }} /> : <LuCircleCheck size={24} style={{ color: 'var(--primary)' }} />}
              <div style={{ minWidth: 0 }}><strong style={{ display: 'block', fontSize: 13, color: 'var(--text-main)', overflow: 'hidden', textOverflow: 'ellipsis' }}>{pendingAdmin.googleUser?.name}</strong><span style={{ fontSize: 11, color: 'var(--secondary-text)' }}>{pendingAdmin.googleUser?.email}</span></div>
            </div>

            <div style={{ marginBottom: 15 }}>
              <label htmlFor="admin-room-code" style={labelStyle}>ລະຫັດຫ້ອງ</label>
              <input id="admin-room-code" autoFocus autoComplete="organization" style={inputStyle} value={roomCode} onChange={(event) => setRoomCode(event.target.value.toUpperCase())} placeholder="ROOM001" />
            </div>
            <div>
              <label htmlFor="admin-verification-code" style={labelStyle}>ລະຫັດຢືນຢັນຈາກ Super Admin</label>
              <div style={{ position: 'relative' }}>
                <input id="admin-verification-code" autoComplete="current-password" style={{ ...inputStyle, paddingRight: 42 }} type={showPass ? 'text' : 'password'} value={adminPass} onChange={(event) => setAdminPass(event.target.value)} placeholder="ກອກລະຫັດທີ່ໄດ້ຮັບ" />
                <button type="button" onClick={() => setShowPass((current) => !current)} aria-label={showPass ? 'ເຊື່ອງລະຫັດຜ່ານ' : 'ສະແດງລະຫັດຜ່ານ'} style={{ position: 'absolute', right: 11, top: '50%', transform: 'translateY(-50%)', border: 0, background: 'transparent', color: 'var(--text-muted)', cursor: 'pointer', display: 'flex' }}>{showPass ? <LuEyeOff /> : <LuEye />}</button>
              </div>
              <p style={{ fontSize: 11, lineHeight: 1.5, color: 'var(--text-muted)', marginTop: 7 }}>ລະຫັດນີ້ກໍານົດໂດຍ Super Admin ສໍາລັບຫ້ອງຂອງທ່ານ</p>
            </div>

            {error && <p role="alert" style={{ marginTop: 14, padding: '10px 12px', borderRadius: 10, color: 'var(--accent-rose)', background: 'var(--rose-alpha-10)', border: '1px solid var(--rose-alpha-20)', fontSize: 13 }}>{error}</p>}
            <button type="submit" disabled={loading} style={{ width: '100%', minHeight: 44, marginTop: 20, border: 0, borderRadius: 10, cursor: loading ? 'wait' : 'pointer', fontWeight: 800, background: 'var(--primary)', color: 'var(--text-on-primary)', opacity: loading ? 0.7 : 1, boxShadow: 'var(--shadow-action)' }}>{loading ? <LoadingSpinner size={16} color="currentColor" /> : 'ຢືນຢັນ ແລະ ເຂົ້າຫ້ອງ'}</button>
            <button type="button" onClick={returnToLogin} style={{ width: '100%', marginTop: 14, border: 0, background: 'transparent', color: 'var(--secondary-text)', cursor: 'pointer', fontSize: 12, display: 'inline-flex', alignItems: 'center', justifyContent: 'center', gap: 5 }}><LuArrowLeft /> ໃຊ້ບັນຊີ Google ອື່ນ</button>
          </form>
        )}
      </main>
    </div>
  )
}
