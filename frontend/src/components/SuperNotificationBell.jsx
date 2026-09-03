import { useCallback, useEffect, useRef, useState } from 'react'
import { Bell, CheckCheck, ChevronRight } from 'lucide-react'

function timeAgo(value) {
  const diff = Date.now() - new Date(value).getTime()
  if (!Number.isFinite(diff)) return ''
  const minutes = Math.max(0, Math.floor(diff / 60000))
  if (minutes < 1) return 'ຕອນນີ້'
  if (minutes < 60) return `${minutes} ນາທີ`
  const hours = Math.floor(minutes / 60)
  if (hours < 24) return `${hours} ຊມ.`
  return `${Math.floor(hours / 24)} ມື້`
}

async function superRequest(path, options = {}) {
  const token = localStorage.getItem('super_token')
  const response = await fetch(`/api/super${path}`, {
    ...options,
    headers: { Authorization: `Bearer ${token}`, ...options.headers }
  })
  const data = await response.json()
  if (!response.ok) throw new Error(data.error || 'Request failed')
  return data
}

export default function SuperNotificationBell({ onOpenNotification }) {
  const [open, setOpen] = useState(false)
  const [items, setItems] = useState([])
  const [unread, setUnread] = useState(0)
  const [loading, setLoading] = useState(false)
  const boxRef = useRef(null)
  const buttonRef = useRef(null)

  const load = useCallback(async () => {
    try {
      const data = await superRequest('/notifications')
      setItems(data.items || [])
      setUnread(data.unreadCount || 0)
    } catch {
      setItems([])
      setUnread(0)
    }
  }, [])

  useEffect(() => {
    load()
    const timer = setInterval(load, 30000)
    return () => clearInterval(timer)
  }, [load])

  useEffect(() => {
    const onPointerDown = event => {
      if (boxRef.current && !boxRef.current.contains(event.target)) setOpen(false)
    }
    const onKeyDown = event => {
      if (event.key !== 'Escape') return
      setOpen(false)
      requestAnimationFrame(() => buttonRef.current?.focus())
    }
    document.addEventListener('mousedown', onPointerDown)
    document.addEventListener('keydown', onKeyDown)
    return () => {
      document.removeEventListener('mousedown', onPointerDown)
      document.removeEventListener('keydown', onKeyDown)
    }
  }, [])

  const openItem = async item => {
    if (!item.readAt) {
      setItems(current => current.map(notification => notification.id === item.id
        ? { ...notification, readAt: new Date().toISOString() }
        : notification
      ))
      setUnread(current => Math.max(0, current - 1))
      superRequest(`/notifications/${item.id}/read`, { method: 'PATCH' }).catch(load)
    }
    setOpen(false)
    onOpenNotification?.(item)
  }

  const readAll = async () => {
    setLoading(true)
    try {
      await superRequest('/notifications/read-all', { method: 'PATCH' })
      setItems(current => current.map(item => ({ ...item, readAt: item.readAt || new Date().toISOString() })))
      setUnread(0)
    } finally {
      setLoading(false)
    }
  }

  return (
    <div ref={boxRef} style={{ position: 'relative' }}>
      <button
        ref={buttonRef}
        type="button"
        onClick={() => { setOpen(current => !current); load() }}
        aria-label="ແຈ້ງເຕືອນ Super Admin"
        aria-expanded={open}
        aria-controls="super-notification-panel"
        title="ແຈ້ງເຕືອນ"
        style={{
          width: 40, height: 40, borderRadius: 'var(--radius-md)', border: '1px solid var(--border-soft)',
          background: open ? 'var(--primary-alpha-12)' : 'var(--surface-2)', color: open ? 'var(--primary)' : 'var(--secondary-text)',
          display: 'flex', alignItems: 'center', justifyContent: 'center', cursor: 'pointer', position: 'relative'
        }}
      >
        <Bell size={17} />
        {unread > 0 && <span style={{
          position: 'absolute', top: -5, right: -5, minWidth: 18, height: 18, padding: '0 5px', borderRadius: 999,
          background: 'var(--accent-rose)', color: '#fff', border: '2px solid var(--bg-band)', fontSize: 10, fontWeight: 800,
          lineHeight: '14px', textAlign: 'center'
        }}>{unread > 9 ? '9+' : unread}</span>}
      </button>

      {open && <section
        id="super-notification-panel"
        aria-label="ແຈ້ງເຕືອນ Super Admin"
        style={{
          position: 'absolute', top: 48, right: 0, zIndex: 220, width: 'min(360px, calc(100vw - 24px))',
          maxHeight: 'min(460px, calc(100vh - 90px))', overflow: 'hidden', background: 'var(--surface-1)',
          border: '1px solid var(--border-soft)', borderRadius: 'var(--radius-lg)', boxShadow: 'var(--shadow-elevated)'
        }}
      >
        <header style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 10, padding: '12px 14px', borderBottom: '1px solid var(--border-soft)' }}>
          <div>
            <strong style={{ display: 'block', color: 'var(--text-main)', fontSize: 13 }}>ແຈ້ງເຕືອນ</strong>
            <span style={{ color: 'var(--text-muted)', fontSize: 11 }}>ສະຫຼຸບຈາກທຸກຫ້ອງ</span>
          </div>
          <button
            type="button"
            onClick={readAll}
            disabled={loading || unread === 0}
            aria-label="ອ່ານແຈ້ງເຕືອນທັງໝົດ"
            title="ອ່ານທັງໝົດ"
            style={{ width: 30, height: 30, borderRadius: 8, border: 0, background: unread ? 'var(--primary-alpha-10)' : 'var(--surface-2)', color: unread ? 'var(--primary)' : 'var(--text-muted)', cursor: unread ? 'pointer' : 'default', display: 'grid', placeItems: 'center' }}
          ><CheckCheck size={16} /></button>
        </header>
        <div style={{ maxHeight: 390, overflowY: 'auto' }}>
          {items.length === 0 ? (
            <p style={{ margin: 0, padding: 24, color: 'var(--text-muted)', textAlign: 'center', fontSize: 13 }}>ບໍ່ມີແຈ້ງເຕືອນໃໝ່</p>
          ) : items.map(item => (
            <button
              key={item.id}
              type="button"
              onClick={() => openItem(item)}
              style={{ width: '100%', padding: '12px 14px', border: 0, borderBottom: '1px solid var(--border-soft)', background: item.readAt ? 'transparent' : 'var(--primary-alpha-8)', textAlign: 'left', color: 'var(--text-soft)', cursor: 'pointer', fontFamily: 'inherit' }}
            >
              <div style={{ display: 'flex', alignItems: 'baseline', justifyContent: 'space-between', gap: 8, marginBottom: 4 }}>
                <strong style={{ color: item.readAt ? 'var(--text-soft)' : 'var(--primary)', fontSize: 12 }}>{item.title}</strong>
                <span style={{ flexShrink: 0, color: 'var(--text-muted)', fontSize: 10 }}>{timeAgo(item.createdAt)}</span>
              </div>
              {item.room && <span style={{ display: 'block', color: 'var(--secondary-text)', fontSize: 11, fontWeight: 700, marginBottom: 3 }}>{item.room.name} ({item.room.code})</span>}
              <span style={{ display: 'block', color: 'var(--secondary-text)', fontSize: 12, lineHeight: 1.4 }}>{item.message}</span>
              {item.link && <span style={{ display: 'inline-flex', alignItems: 'center', gap: 3, marginTop: 7, color: 'var(--primary)', fontSize: 11, fontWeight: 800 }}>ເບິ່ງລາຍການ <ChevronRight size={14} /></span>}
            </button>
          ))}
        </div>
      </section>}
    </div>
  )
}
