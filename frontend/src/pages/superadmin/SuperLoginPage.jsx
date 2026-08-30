import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import api from '../../api/client'
import { useTheme } from '../../context/ThemeContext'
import { LuEye, LuEyeOff, LuArrowRight, LuArrowLeft, LuSun, LuMoon } from 'react-icons/lu'

export default function SuperLoginPage() {
  const [password, setPassword] = useState('')
  const [error, setError] = useState('')
  const [loading, setLoading] = useState(false)
  const [show, setShow] = useState(false)
  const { theme, toggleTheme } = useTheme()
  const navigate = useNavigate()

  const handleLogin = async () => {
    setError(''); setLoading(true)
    try {
      const { data } = await api.post('/super/login', { password })
      localStorage.setItem('super_token', data.token)
      navigate('/super/dashboard')
    } catch(e) {
      setError(e.response?.data?.error || 'ເກີດຂໍ້ຜິດພາດ')
    } finally { setLoading(false) }
  }

  const inp = { width:'100%', padding:'11px 14px', background:'var(--surface-2)', border:'1px solid var(--border-soft)', borderRadius:8, color:'var(--text-soft)', fontSize:14, fontFamily:'inherit' }

  return (
    <div className="super-login" style={{ minHeight:'100vh', display:'flex', alignItems:'center', justifyContent:'center', padding:20, fontFamily:'inherit', color:'var(--text-soft)', position:'relative', overflow:'hidden' }}>
      {/* Floating Theme Toggle */}
      <button
        type="button"
        className="btn-ghost"
        onClick={() => navigate('/', { replace: true })}
        aria-label="กลับหน้าแรก"
        style={{ position: 'fixed', top: 20, left: 20, zIndex: 100, background: 'var(--surface-1)', border: '1px solid var(--border-soft)' }}
      >
        <LuArrowLeft size={17} aria-hidden="true" />
        กลับหน้าแรก
      </button>
      <button
        onClick={toggleTheme}
        aria-label="Toggle Theme"
        title={theme === 'dark' ? 'เปลี่ยนเป็น Light Mode' : 'เปลี่ยนเป็น Dark Mode'}
        style={{
          position: 'fixed',
          top: 20,
          right: 20,
          zIndex: 100,
          width: 42,
          height: 42,
          borderRadius: '50%',
          background: 'var(--surface-1)',
          color: 'var(--primary)',
          border: '1px solid var(--border-strong)',
          boxShadow: 'var(--shadow-elevated)',
          cursor: 'pointer',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          backdropFilter: 'blur(8px)',
          transition: 'transform 0.25s var(--ease-out-expo), background-color 0.2s, color 0.2s'
        }}
      >
        {theme === 'dark' ? <LuSun size={18} /> : <LuMoon size={18} />}
      </button>

      {/* Background Orbs */}
      <div style={{ position:'absolute', inset:0, pointerEvents:'none', overflow:'hidden', zIndex:0 }}>
        <div style={{ position:'absolute', width:500, height:500, borderRadius:'50%', top:-200, right:-150, background:'var(--accent-amber)', filter:'blur(130px)', opacity:0.08 }}/>
        <div style={{ position:'absolute', width:400, height:400, borderRadius:'50%', bottom:-150, left:-100, background:'var(--primary)', filter:'blur(110px)', opacity:0.06 }}/>
      </div>
      <div className="animate-fade-up" style={{ width:'100%', maxWidth:400, position:'relative', zIndex:1 }}>
        <div style={{ textAlign:'center', marginBottom:28 }}>
          <img src="/icon-super-admin.png" alt="Super Admin icon" style={{ width:72, height:72, borderRadius:20, objectFit:'cover', display:'block', margin:'0 auto 14px', boxShadow:'0 8px 32px var(--amber-alpha-12)', animation:'float 4s ease-in-out infinite' }} />
          <h1 style={{ fontSize:22, fontWeight:700, color:'var(--text-main)' }}>Super Admin</h1>
          <p style={{ fontSize:13, color:'var(--secondary-text)', marginTop:4 }}>ຈັດການທຸກຫ້ອງຮຽນ</p>
        </div>
        <form onSubmit={e => { e.preventDefault(); handleLogin(); }} className="surface-panel animate-scale-in d1" style={{ borderRadius:16, padding:28, position:'relative' }}>
          {/* Teal accent line */}
          <div style={{ position:'absolute', top:0, left:0, right:0, height:2, background:'linear-gradient(90deg,transparent,var(--primary),var(--accent-cyan),transparent)', borderRadius:'16px 16px 0 0' }}/>
          <div style={{ marginBottom:16 }}>
            <label style={{ fontSize:12, fontWeight:600, color:'var(--secondary-text)', marginBottom:5, display:'block' }}>ລະຫັດຜ່ານ Super Admin</label>
            <div style={{ position:'relative' }}>
              <input style={{ ...inp, paddingRight:42 }} type={show?'text':'password'} value={password}
                onChange={e => setPassword(e.target.value)}
                placeholder="ລະຫັດຜ່ານ"/>
              <button type="button" onClick={() => setShow(v=>!v)} style={{ position:'absolute', right:11, top:'50%', transform:'translateY(-50%)', background:'none', border:'none', cursor:'pointer', fontSize:15, color:'var(--text-muted)', display:'flex', alignItems:'center' }}>
                {show ? <LuEyeOff /> : <LuEye />}
              </button>
            </div>
          </div>
          {error && <div style={{ fontSize:13, color:'var(--accent-rose)', padding:'9px 12px', borderRadius:9, background:'var(--rose-alpha-10)', border:'1px solid var(--rose-alpha-20)', marginBottom:12 }}>{error}</div>}
          <button type="submit" disabled={loading} style={{ width:'100%', display:'flex', alignItems:'center', justifyContent:'center', gap:8, padding:'12px 0', borderRadius:8, fontSize:14, fontWeight:700, cursor:'pointer', border:'none', background:'var(--primary)', color:'var(--text-on-primary)', opacity:loading?0.7:1, fontFamily:'inherit', boxShadow:'var(--shadow-action)', transition:'all .18s ease-out' }}>
            {loading ? 'ກຳລັງເຂົ້າ...' : <>{' ເຂົ້າສູ່ລະບົບ'} <LuArrowRight /></>}
          </button>
          <div style={{ textAlign:'center', marginTop:16 }}>
            <a href="/login" style={{ fontSize:12, color:'var(--secondary-text)', textDecoration:'none', display:'flex', alignItems:'center', justifyContent:'center', gap:5 }}>
              <LuArrowLeft /> ກັບໄປໜ້າ Login ທຳມະດາ
            </a>
          </div>
        </form>
      </div>
    </div>
  )
}
