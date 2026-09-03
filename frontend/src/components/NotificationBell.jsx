import { useCallback, useEffect, useRef, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { Bell, CalendarRange, CheckCheck, ChevronRight } from 'lucide-react'
import api from '../api/client'

function timeAgo(value) {
  const diff = Date.now() - new Date(value).getTime()
  if (!Number.isFinite(diff)) return ''
  const min = Math.max(0, Math.floor(diff / 60000))
  if (min < 1) return 'ຕອນນີ້'
  if (min < 60) return `${min} ນາທີ`
  const hr = Math.floor(min / 60)
  if (hr < 24) return `${hr} ຊມ.`
  return `${Math.floor(hr / 24)} ມື້`
}

export default function NotificationBell() {
  const [open, setOpen] = useState(false)
  const [items, setItems] = useState([])
  const [unread, setUnread] = useState(0)
  const [loading, setLoading] = useState(false)
  const boxRef = useRef(null)
  const buttonRef = useRef(null)
  const navigate = useNavigate()
  const panelId = 'notification-panel'

  const load = useCallback(async () => {
    try {
      const { data } = await api.get('/notifications')
      setItems(data.items || [])
      setUnread(data.unreadCount || 0)
    } catch {
      setItems([])
      setUnread(0)
    }
  }, [])

  useEffect(() => {
    load()
    const id = setInterval(load, 30000)
    return () => clearInterval(id)
  }, [load])

  useEffect(() => {
    const onDown = e => {
      if (boxRef.current && !boxRef.current.contains(e.target)) setOpen(false)
    }
    document.addEventListener('mousedown', onDown)
    return () => document.removeEventListener('mousedown', onDown)
  }, [])

  useEffect(() => {
    const onKeyDown = event => {
      if (event.key !== 'Escape') return
      setOpen(false)
      requestAnimationFrame(() => buttonRef.current?.focus())
    }
    document.addEventListener('keydown', onKeyDown)
    return () => document.removeEventListener('keydown', onKeyDown)
  }, [])

  const openNotification = async item => {
    if (!item.readAt) {
      setItems(p => p.map(n => n.id === item.id ? { ...n, readAt: new Date().toISOString() } : n))
      setUnread(p => Math.max(0, p - 1))
      api.patch(`/notifications/${item.id}/read`).catch(load)
    }
    setOpen(false)
    if (item.link) navigate(item.link)
  }

  const readAll = async () => {
    setLoading(true)
    try {
      await api.patch('/notifications/read-all')
      setItems(p => p.map(n => ({ ...n, readAt: n.readAt || new Date().toISOString() })))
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
        onClick={() => { setOpen(v => !v); load() }}
        aria-label="ແຈ້ງເຕືອນ"
        aria-expanded={open}
        aria-controls={panelId}
        title="ແຈ້ງເຕືອນ"
        style={{
          width: 40,
          height: 40,
          borderRadius: 'var(--radius-md)',
          border: '1px solid var(--border-soft)',
          background: open ? 'var(--primary-alpha-12)' : 'var(--surface-2)',
          color: open ? 'var(--primary)' : 'var(--secondary-text)',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          cursor: 'pointer',
          position: 'relative',
          transition: 'all .2s'
        }}
      >
        <Bell size={17} />
        {unread > 0 && (
          <span style={{
            position: 'absolute',
            top: -5,
            right: -5,
            minWidth: 18,
            height: 18,
            padding: '0 5px',
            borderRadius: 999,
            background: 'var(--accent-rose)',
            color: 'var(--text-on-primary)',
            border: '2px solid var(--bg-band)',
            fontSize: 10,
            fontWeight: 800,
            lineHeight: '14px',
            textAlign: 'center'
          }}>{unread > 9 ? '9+' : unread}</span>
        )}
      </button>

      {open && (
        <div
          id={panelId}
          role="region"
          aria-label="ແຈ້ງເຕືອນ"
          style={{
          position: 'absolute',
          top: 48,
          right: 0,
          width: 'min(340px, calc(100vw - 24px))',
          maxHeight: 'min(460px, calc(100vh - 90px))',
          overflow: 'hidden',
          background: 'var(--surface-1)',
          border: '1px solid var(--border-soft)',
          borderRadius: 12,
          boxShadow: 'var(--shadow-elevated)',
          zIndex: 200
        }}
        >
          <div style={{
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            gap: 10,
            padding: '12px 14px',
            borderBottom: '1px solid var(--border-soft)'
          }}>
            <div style={{ fontSize: 13, fontWeight: 800, color: 'var(--text-main)' }}>ແຈ້ງເຕືອນ</div>
            <button
              type="button"
              onClick={readAll}
              disabled={loading || unread === 0}
              aria-label="ໝາຍອ່ານແລ້ວທັງໝົດ"
              title="ໝາຍອ່ານແລ້ວທັງໝົດ"
              style={{
                width: 30,
                height: 30,
                borderRadius: 8,
                border: 'none',
                background: unread ? 'var(--primary-alpha-10)' : 'var(--surface-2)',
                color: unread ? 'var(--primary)' : 'var(--text-muted)',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                cursor: unread ? 'pointer' : 'default'
              }}
            >
              <CheckCheck size={16} />
            </button>
          </div>

          <div style={{ maxHeight: 396, overflowY: 'auto' }}>
            {items.length === 0 ? (
              <div style={{ padding: 24, color: 'var(--text-muted)', fontSize: 13, textAlign: 'center' }}>ບໍ່ມີແຈ້ງເຕືອນ</div>
            ) : items.map(item => {
              const isEventNotification = item.type === 'event' || item.link?.startsWith('/events/')

              return (
              <button
                key={item.id}
                type="button"
                onClick={() => openNotification(item)}
                aria-label={isEventNotification ? `${item.title}: ເບິ່ງລາຍລະອຽດກິດຈະກຳ` : item.title}
                style={{
                  width: '100%',
                  display: 'block',
                  textAlign: 'left',
                  border: 'none',
                  borderBottom: '1px solid var(--border-soft)',
                  background: item.readAt ? 'transparent' : 'var(--primary-alpha-8)',
                  color: 'var(--text-soft)',
                  padding: '12px 14px',
                  cursor: 'pointer',
                  fontFamily: 'inherit',
                  transition: 'background .15s'
                }}
              >
                <div style={{ display: 'flex', justifyContent: 'space-between', gap: 10, marginBottom: 5 }}>
                  <span style={{ fontSize: 12, fontWeight: 800, color: item.readAt ? 'var(--text-soft)' : 'var(--primary)' }}>{item.title}</span>
                  <span style={{ fontSize: 10, color: 'var(--text-muted)', flexShrink: 0 }}>{timeAgo(item.createdAt)}</span>
                </div>
                <div style={{ fontSize: 12, lineHeight: 1.4, color: 'var(--secondary-text)' }}>{item.message}</div>
                {isEventNotification && (
                  <span style={{
                    display: 'inline-flex',
                    alignItems: 'center',
                    gap: 4,
                    marginTop: 8,
                    color: 'var(--primary)',
                    fontSize: 11,
                    fontWeight: 800
                  }}>
                    <CalendarRange size={13} aria-hidden="true" />
                    ເບິ່ງລາຍລະອຽດກິດຈະກຳ
                    <ChevronRight size={14} aria-hidden="true" />
                  </span>
                )}
              </button>
              )
            })}
          </div>
        </div>
      )}
    </div>
  )
}
