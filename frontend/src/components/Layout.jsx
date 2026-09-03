import { useEffect, useRef, useState, useCallback } from 'react'
import { Outlet, NavLink, useNavigate, useLocation } from 'react-router-dom'
import api from '../api/client'
import { useAuth } from '../context/AuthContext'
import { useTheme } from '../context/ThemeContext'
import {
  CalendarRange,
  ClipboardList,
  Download,
  FileText,
  Home,
  LayoutDashboard,
  LogOut,
  Menu,
  Moon,
  QrCode,
  Sun,
  UserCheck,
  Users,
  Camera,
} from 'lucide-react'
import NotificationBell from './NotificationBell'
import ScannerInvitationModal from './home/ScannerInvitationModal'

const adminLinks = [
  { to: '/dashboard', label: 'ພາບລວມ', icon: <LayoutDashboard size={18} />, primary: true },
  { to: '/qr', label: 'ສ້າງ QR', icon: <QrCode size={18} />, primary: true },
  { to: '/approvals', label: 'ອະນຸມັດ', icon: <UserCheck size={18} />, primary: true },
  { to: '/records', label: 'ບັນທຶກ', icon: <ClipboardList size={18} />, primary: true },
  // Activities are a daily workflow, so keep them visible instead of hiding
  // them in the overflow menu with the administrative tools.
  { to: '/events', label: 'ກິດຈະກຳ', icon: <CalendarRange size={18} />, primary: true },
  { to: '/members', label: 'ສະມາຊິກ', icon: <Users size={18} /> },
  { to: '/export', label: 'ສົ່ງອອກ', icon: <Download size={18} /> },
]

const memberLinks = [
  { to: '/scan', label: 'ສະແກນ QR', icon: <Camera size={18} />, primary: true },
  { to: '/events', label: 'ກິດຈະກຳ', icon: <CalendarRange size={18} />, primary: true },
  { to: '/classmates', label: 'ເພື່ອນຮ່ວມຫ້ອງ', icon: <Users size={18} />, primary: true },
  { to: '/absence', label: 'ແຈ້ງການຂາດ', icon: <FileText size={18} />, primary: true },
]

function AppLogo({ theme }) {
  const src = theme === 'dark' ? '/scan-check-logo-dark.svg' : '/scan-check-logo-light.svg'
  return <img src={src} alt="ໂລໂກ້ Attendance" className="app-shell-logo" />
}

function NavItem({ link, className = '', onNavigate, style }) {
  return (
    <NavLink
      to={link.to}
      style={style}
      className={({ isActive }) => `${className} ${isActive ? 'is-active' : ''}`.trim()}
      onClick={onNavigate}
    >
      <span className="nav-item-icon" aria-hidden="true">{link.icon}</span>
      <span>{link.label}</span>
    </NavLink>
  )
}

function useMenuPresence(isOpen, duration = 280) {
  const [mounted, setMounted] = useState(isOpen)
  const [visible, setVisible] = useState(isOpen)

  if (isOpen && !mounted) {
    setMounted(true)
  }

  useEffect(() => {
    if (isOpen) {
      const frame = requestAnimationFrame(() => {
        requestAnimationFrame(() => setVisible(true))
      })
      return () => cancelAnimationFrame(frame)
    }
    setVisible(false)
    const timeout = window.setTimeout(() => setMounted(false), duration)
    return () => window.clearTimeout(timeout)
  }, [isOpen, duration])

  return [mounted, visible]
}

export default function Layout() {
  const { user, logout } = useAuth()
  const { theme, toggleTheme } = useTheme()
  const navigate = useNavigate()
  const [openMenu, setOpenMenu] = useState(null)
  const profileButtonRef = useRef(null)
  const desktopMoreButtonRef = useRef(null)
  const mobileMoreButtonRef = useRef(null)
  
  const location = useLocation()

  // Scanner session state
  const [scannerActive, setScannerActive] = useState(false)
  const [scannerSession, setScannerSession] = useState(null)

  const effectiveMemberLinks = user?.role === 'member' ? [
    ...memberLinks,
    ...(scannerActive ? [{ to: '/temp-scanner', label: 'QR Scanner', icon: <Camera size={18} />, primary: true, isTempScanner: true }] : [])
  ] : memberLinks

  const links = user?.role === 'admin' ? adminLinks : effectiveMemberLinks
  const primaryLinks = links.filter(link => link.primary)
  const secondaryLinks = links.filter(link => !link.primary)
  const userName = user?.name || user?.adminName || (user?.role === 'admin' ? 'ຜູ້ດູແລ' : 'ສະມາຊິກ')
  const userRole = user?.role === 'admin' ? 'ຜູ້ດູແລຫ້ອງ' : 'ນັກຮຽນ'

  const closeMenu = () => setOpenMenu(null)
  const handleLogout = () => {
    closeMenu()
    logout()
    navigate('/', { replace: true })
  }

  useEffect(() => {
    const onKeyDown = event => {
      if (event.key !== 'Escape' || !openMenu) return
      event.preventDefault()
      const isMobile = window.matchMedia('(max-width: 768px)').matches
      const restoreFocusTo = openMenu === 'profile'
        ? profileButtonRef
        : isMobile ? mobileMoreButtonRef : desktopMoreButtonRef
      closeMenu()
      requestAnimationFrame(() => restoreFocusTo.current?.focus())
    }

    document.addEventListener('keydown', onKeyDown)
    return () => document.removeEventListener('keydown', onKeyDown)
  }, [openMenu])

  // Member Scanner invitation state & polling (Phase 4.4)
  const [myInvitation, setMyInvitation] = useState(null)

  const fetchMyInvitation = useCallback(async () => {
    if (user?.role !== 'member') return
    try {
      const { data } = await api.get('/scanner-sessions/my-invitation')
      setMyInvitation(data?.invitation || null)
    } catch (err) {
      if ([401, 403, 409, 410].includes(err.response?.status)) {
        setMyInvitation(null)
      }
    }
  }, [user?.role])

  useEffect(() => {
    if (user?.role !== 'member') {
      setMyInvitation(null)
      return
    }

    // Immediate check upon mount / authentication
    fetchMyInvitation()

    // 10-second polling interval
    const timer = setInterval(fetchMyInvitation, 10000)
    return () => clearInterval(timer)
  }, [user?.role, user?.memberId, fetchMyInvitation])

  const handleInvitationAction = useCallback(async () => {
    await fetchMyInvitation()
  }, [fetchMyInvitation])

  // Centralized Scanner permission refresh (Phase 5.3)
  const refreshScannerSession = useCallback(async () => {
    if (user?.role !== 'member') {
      setScannerActive(false)
      setScannerSession(null)
      return
    }
    try {
      const { data } = await api.get('/scanner-sessions/active')
      if (data && data.active === true) {
        setScannerActive(true)
        setScannerSession(data.session || null)
      } else {
        setScannerActive(false)
        setScannerSession(data?.session || null)
      }
    } catch (err) {
      // Fail closed: assume inactive on API error
      setScannerActive(false)
      setScannerSession(null)
    }
  }, [user?.role])

  useEffect(() => {
    if (user?.role !== 'member') {
      setScannerActive(false)
      setScannerSession(null)
      return
    }

    // 1. Initial mount & Route change check
    refreshScannerSession()

    // 2. Periodic 5-second polling interval
    const timer = setInterval(refreshScannerSession, 5000)

    // 3. Window focus listener
    const handleFocus = () => {
      refreshScannerSession()
    }
    window.addEventListener('focus', handleFocus)

    // 4. visibilitychange listener
    const handleVisibilityChange = () => {
      if (document.visibilityState === 'visible') {
        refreshScannerSession()
      }
    }
    document.addEventListener('visibilitychange', handleVisibilityChange)

    // Cleanup all timers and listeners
    return () => {
      clearInterval(timer)
      window.removeEventListener('focus', handleFocus)
      document.removeEventListener('visibilitychange', handleVisibilityChange)
    }
  }, [user?.role, user?.memberId, location.pathname, refreshScannerSession])

  const toggleMenu = name => setOpenMenu(current => current === name ? null : name)
  const moreOpen = openMenu === 'more' && secondaryLinks.length > 0
  const profileOpen = openMenu === 'profile'
  const [moreMounted, moreVisible] = useMenuPresence(moreOpen)
  const [profileMounted, profileVisible] = useMenuPresence(profileOpen)

  return (
    <div className="app-bg app-shell">
      <header className="app-header">
        <div className="app-header-inner">
          <button
            type="button"
            onClick={() => navigate('/landing')}
            aria-label="ກັບໄປໜ້າຫຼັກ"
            className="app-brand"
          >
            <AppLogo theme={theme} />
            <span className="app-brand-copy">
              <strong>ATTENDANCE</strong>
              <span>{user?.roomName || userRole}</span>
            </span>
          </button>

          <nav className="app-nav-desktop" aria-label="ເມນູຫຼັກ">
            {links.map(link => (
              <NavItem
                key={link.to}
                link={link}
                className={`app-nav-link ${link.primary ? '' : 'app-nav-link-secondary'}`}
              />
            ))}
            {secondaryLinks.length > 0 && (
              <button
                ref={desktopMoreButtonRef}
                type="button"
                className={`app-nav-more ${openMenu === 'more' ? 'is-active' : ''}`}
                onClick={() => toggleMenu('more')}
                aria-expanded={openMenu === 'more'}
                aria-controls="app-more-menu"
              >
                <Menu size={17} aria-hidden="true" />
                ເພີ່ມເຕີມ
              </button>
            )}
          </nav>

          <div className="app-header-actions">
            <button
              type="button"
              onClick={toggleTheme}
              className="app-icon-button"
              aria-label={theme === 'dark' ? 'ປ່ຽນເປັນໂໝດສະຫວ່າງ' : 'ປ່ຽນເປັນໂໝດມືດ'}
              title={theme === 'dark' ? 'ໂໝດສະຫວ່າງ' : 'ໂໝດມືດ'}
            >
              {theme === 'dark' ? <Sun size={18} /> : <Moon size={18} />}
            </button>
            <NotificationBell />
            <button
              ref={profileButtonRef}
              type="button"
              onClick={() => toggleMenu('profile')}
              aria-expanded={openMenu === 'profile'}
              aria-controls="app-profile-menu"
              aria-label="ເມນູບັນຊີ"
              className={`app-profile-trigger ${openMenu === 'profile' ? 'is-active' : ''}`}
            >
              {user?.avatar ? (
                <img src={user.avatar} alt="" />
              ) : (
                <span style={{ background: user?.color || 'var(--primary)' }}>{userName?.[0] || 'U'}</span>
              )}
            </button>
          </div>
        </div>
      </header>

      {(moreMounted || profileMounted) && <button type="button" className="app-menu-scrim" aria-label="ປິດເມນູ" onClick={closeMenu} />}

      {moreMounted && (
        <nav id="app-more-menu" className={`app-popover app-more-popover menu-notebook ${moreVisible ? 'is-open' : ''}`} aria-label="ເມນູເພີ່ມເຕີມ">
          <p className="app-popover-label menu-choice" style={{ '--i': 0 }}>ເມນູເພີ່ມເຕີມ</p>
          {secondaryLinks.map((link, index) => (
            <NavItem key={link.to} link={link} className="app-popover-link menu-choice" style={{ '--i': index + 1 }} onNavigate={closeMenu} />
          ))}
        </nav>
      )}

      {profileMounted && (
        <section id="app-profile-menu" className={`app-popover app-profile-popover menu-notebook ${profileVisible ? 'is-open' : ''}`} aria-label="ເມນູບັນຊີ">
          <div className="app-profile-summary menu-choice" style={{ '--i': 0 }}>
            {user?.avatar ? (
              <img src={user.avatar} alt="" className="app-profile-avatar" />
            ) : (
              <span className="app-profile-avatar" style={{ background: user?.color || 'var(--primary)' }}>{userName?.[0] || 'U'}</span>
            )}
            <div>
              <strong>{userName}</strong>
              {user?.email && <span>{user.email}</span>}
              <em>{userRole}</em>
            </div>
          </div>
          {user?.roomName && <p className="app-room-context menu-choice" style={{ '--i': 1 }}>ຫ້ອງ: {user.roomName}</p>}
          <div className="app-profile-actions">
            <button
              type="button"
              className="app-home-button menu-choice"
              style={{ '--i': 2 }}
              onClick={() => {
                closeMenu()
                navigate('/landing')
              }}
            >
              <Home size={17} aria-hidden="true" />
              ກັບໄປໜ້າຫຼັກ (Home)
            </button>
            <button
              type="button"
              className="app-logout-button menu-choice"
              style={{ '--i': 3 }}
              onClick={handleLogout}
            >
              <LogOut size={17} aria-hidden="true" />
              ອອກຈາກລະບົບ
            </button>
          </div>
        </section>
      )}

      <main className="main-content">
        <Outlet />
      </main>

      {/* Member Scanner Invitation Modal (Phase 4.4) */}
      {user?.role === 'member' && myInvitation?.logicalStatus === 'PENDING' && (
        <ScannerInvitationModal
          invitation={myInvitation}
          onActionComplete={handleInvitationAction}
        />
      )}

      <nav className="app-nav-mobile" aria-label="ເມນູຫຼັກ">
        {primaryLinks.map(link => <NavItem key={link.to} link={link} className="app-mobile-link" />)}
        {secondaryLinks.length > 0 && (
          <button
            ref={mobileMoreButtonRef}
            type="button"
            className={`app-mobile-more ${openMenu === 'more' ? 'is-active' : ''}`}
            onClick={() => toggleMenu('more')}
            aria-expanded={openMenu === 'more'}
            aria-controls="app-more-menu"
          >
            <Menu size={21} aria-hidden="true" />
            <span>ເພີ່ມເຕີມ</span>
          </button>
        )}
      </nav>

      {moreMounted && (
        <section className={`app-mobile-more-sheet menu-notebook-sheet ${moreVisible ? 'is-open' : ''}`} aria-label="ເມນູເພີ່ມເຕີມ">
          <div className="app-sheet-handle" aria-hidden="true" />
          <div className="app-sheet-heading menu-choice" style={{ '--i': 0 }}>
            <strong>ເພີ່ມເຕີມ</strong>
            <span>ເລືອກວຽກທີ່ຕ້ອງການ</span>
          </div>
          <nav aria-label="ເມນູເພີ່ມເຕີມ">
            {secondaryLinks.map((link, index) => (
              <NavItem key={link.to} link={link} className="app-sheet-link menu-choice" style={{ '--i': index + 1 }} onNavigate={closeMenu} />
            ))}
          </nav>
        </section>
      )}

      <style>{`
        .app-shell { min-height: 100dvh; display: flex; flex-direction: column; color: var(--text-soft); font-family: 'Noto Sans Lao', sans-serif; }
        .app-header { position: fixed; inset: 0 0 auto; z-index: 100; min-height: 64px; background: var(--bg-band); border-bottom: 1px solid var(--border-soft); box-shadow: var(--shadow-panel); }
        .app-header-inner { width: min(100% - 32px, 1080px); min-height: 64px; margin: 0 auto; display: flex; align-items: center; gap: 18px; }
        .app-brand { min-width: 0; display: flex; align-items: center; gap: 10px; padding: 0; border: 0; background: transparent; color: var(--text-main); cursor: pointer; text-align: left; font: inherit; }
        .app-shell-logo { width: 36px; height: 36px; flex: 0 0 auto; }
        .app-brand-copy { min-width: 0; display: grid; gap: 0; line-height: 1.2; }
        .app-brand-copy strong { font-size: 14px; font-weight: 800; letter-spacing: 0; }
        .app-brand-copy span { overflow: hidden; color: var(--text-muted); font-size: 10px; font-weight: 700; text-overflow: ellipsis; white-space: nowrap; }
        .app-nav-desktop { min-width: 0; display: flex; flex: 1; align-items: center; justify-content: center; gap: 4px; }
        .app-nav-link, .app-nav-more { min-height: 40px; display: inline-flex; align-items: center; gap: 6px; padding: 8px 10px; border: 1px solid transparent; border-radius: var(--radius-md); background: transparent; color: var(--secondary-text); font: inherit; font-size: 13px; font-weight: 700; text-decoration: none; white-space: nowrap; cursor: pointer; transition: background-color .18s ease, border-color .18s ease, color .18s ease; }
        .app-nav-link:hover, .app-nav-more:hover { background: var(--primary-alpha-8); color: var(--primary); }
        .app-nav-link.is-active, .app-nav-more.is-active { border-color: var(--primary-alpha-22); background: var(--primary-alpha-12); color: var(--primary); }
        .nav-item-icon { display: inline-flex; flex: 0 0 auto; font-size: 16px; }
        .app-header-actions { display: flex; flex: 0 0 auto; align-items: center; gap: 8px; }
        .app-icon-button, .app-profile-trigger { width: 40px; height: 40px; display: inline-flex; align-items: center; justify-content: center; border: 1px solid var(--border-soft); border-radius: var(--radius-md); background: var(--surface-2); color: var(--secondary-text); cursor: pointer; transition: background-color .18s ease, border-color .18s ease, color .18s ease; }
        .app-icon-button:hover, .app-profile-trigger:hover, .app-profile-trigger.is-active { border-color: var(--primary-alpha-22); background: var(--primary-alpha-12); color: var(--primary); }
        .app-profile-trigger { padding: 0; overflow: hidden; }
        .app-profile-trigger img, .app-profile-trigger span { width: 100%; height: 100%; display: grid; place-items: center; color: var(--text-on-primary); font-size: 15px; font-weight: 800; object-fit: cover; }
        .app-menu-scrim { position: fixed; inset: 0; z-index: 190; border: 0; background: transparent; cursor: default; }
        .app-popover { position: fixed; z-index: 200; width: min(280px, calc(100vw - 24px)); padding: 10px; border: 1px solid var(--border-soft); border-radius: var(--radius-lg); background: var(--surface-1); box-shadow: var(--shadow-elevated); }
        .app-more-popover { top: 56px; left: max(12px, calc(50% - 190px)); }
        .app-profile-popover { top: 56px; right: max(12px, calc((100vw - 1080px) / 2)); padding: 14px; }
        .app-popover-label { margin: 2px 6px 8px; color: var(--text-muted); font-size: 11px; font-weight: 800; }
        .app-popover-link, .app-sheet-link { min-height: 44px; display: flex; align-items: center; gap: 10px; padding: 10px; border-radius: var(--radius-sm); color: var(--text-soft); font-size: 13px; font-weight: 700; text-decoration: none; }
        .app-popover-link:hover, .app-popover-link.is-active, .app-sheet-link:hover, .app-sheet-link.is-active { background: var(--primary-alpha-8); color: var(--primary); }
        .app-profile-summary { display: flex; align-items: center; gap: 10px; min-width: 0; }
        .app-profile-avatar { width: 42px; height: 42px; flex: 0 0 auto; display: grid; place-items: center; overflow: hidden; border-radius: 50%; color: var(--text-on-primary); font-size: 16px; font-weight: 800; object-fit: cover; }
        .app-profile-summary div { min-width: 0; display: grid; gap: 2px; }
        .app-profile-summary strong, .app-profile-summary span { overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
        .app-profile-summary strong { color: var(--text-main); font-size: 14px; }
        .app-profile-summary span { color: var(--text-muted); font-size: 11px; }
        .app-profile-summary em { width: fit-content; margin-top: 3px; padding: 2px 7px; border-radius: 999px; background: var(--primary-alpha-12); color: var(--primary); font-size: 10px; font-style: normal; font-weight: 800; }
        .app-room-context { margin: 12px 0 8px; padding: 8px 10px; border-radius: var(--radius-sm); background: var(--surface-2); color: var(--secondary-text); font-size: 11px; font-weight: 700; }
        .app-profile-actions { display: flex; flex-direction: column; gap: 8px; margin-top: 10px; }
        .app-home-button { width: 100%; min-height: 42px; display: flex; align-items: center; gap: 8px; padding: 9px 10px; border: 1px solid var(--border-soft); border-radius: var(--radius-sm); background: var(--surface-2); color: var(--text-main); cursor: pointer; font: inherit; font-size: 13px; font-weight: 700; transition: background-color .18s ease, border-color .18s ease; }
        .app-home-button:hover { background: var(--primary-alpha-12); color: var(--primary); border-color: var(--primary-alpha-22); }
        .app-logout-button { width: 100%; min-height: 42px; display: flex; align-items: center; gap: 8px; padding: 9px 10px; border: 1px solid var(--rose-alpha-20); border-radius: var(--radius-sm); background: var(--rose-alpha-10); color: var(--accent-rose); cursor: pointer; font: inherit; font-size: 13px; font-weight: 800; }
        .main-content { flex: 1; padding-top: 64px; position: relative; z-index: 1; }
        .app-nav-mobile { display: none; }
        .app-mobile-more-sheet { display: none; }
        @media (min-width: 769px) and (max-width: 1120px) {
          .app-nav-link-secondary { display: none; }
        }
        @media (min-width: 1121px) {
          .app-nav-more { display: none; }
        }
        @media (max-width: 768px) {
          .app-header-inner { width: min(100% - 24px, 720px); gap: 10px; }
          .app-brand-copy { display: none; }
          .app-nav-desktop { display: none; }
          .app-header-actions { margin-left: auto; gap: 6px; }
          .app-header-actions .app-icon-button, .app-header-actions .app-profile-trigger { width: 38px; height: 38px; }
          .main-content { padding-bottom: calc(72px + env(safe-area-inset-bottom)); }
          .app-nav-mobile { position: fixed; right: 0; bottom: 0; left: 0; z-index: 100; min-height: calc(72px + env(safe-area-inset-bottom)); display: flex; align-items: stretch; padding: 0 8px env(safe-area-inset-bottom); border-top: 1px solid var(--border-soft); background: var(--bg-band); box-shadow: 0 -2px 12px rgba(6, 8, 13, .06); }
          .app-mobile-link, .app-mobile-more { min-width: 0; flex: 1; min-height: 64px; display: flex; flex-direction: column; align-items: center; justify-content: center; gap: 3px; padding: 6px 2px; border: 0; background: transparent; color: var(--secondary-text); font: inherit; font-size: 10px; font-weight: 700; line-height: 1.1; text-align: center; text-decoration: none; }
          .app-mobile-link .nav-item-icon, .app-mobile-more > svg { font-size: 21px; }
          .app-mobile-link span:last-child, .app-mobile-more span { overflow: hidden; max-width: 100%; text-overflow: ellipsis; white-space: nowrap; }
          .app-mobile-link.is-active, .app-mobile-more.is-active { color: var(--primary); }
          .app-mobile-link.is-active .nav-item-icon, .app-mobile-more.is-active > svg { transform: translateY(-1px); }
          .app-more-popover { display: none; }
          .app-profile-popover { top: 58px; right: 12px; z-index: 200; }
          .app-mobile-more-sheet { position: fixed; right: 12px; bottom: calc(80px + env(safe-area-inset-bottom)); left: 12px; z-index: 200; display: block; max-height: min(420px, calc(100dvh - 176px)); padding: 10px; overflow-y: auto; border: 1px solid var(--border-soft); border-radius: var(--radius-lg); background: var(--surface-1); box-shadow: var(--shadow-elevated); }
          .app-sheet-handle { width: 34px; height: 4px; margin: 0 auto 10px; border-radius: 999px; background: var(--border-strong); }
          .app-sheet-heading { display: grid; gap: 2px; padding: 2px 6px 10px; }
          .app-sheet-heading strong { color: var(--text-main); font-size: 15px; }
          .app-sheet-heading span { color: var(--text-muted); font-size: 11px; }
          .app-sheet-link { min-height: 48px; font-size: 14px; }
        }
      `}</style>
    </div>
  )
}