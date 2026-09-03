import { beforeEach, describe, it, expect, vi } from 'vitest'
import { fireEvent, render, screen, waitFor } from '@testing-library/react'
import { BrowserRouter, MemoryRouter, useLocation } from 'react-router-dom'
import Layout from '../Layout.jsx'

// Mock AuthContext
const mockAuthContext = vi.hoisted(() => ({
  user: {
    role: 'admin',
    name: 'Test Admin',
    roomId: 'test-room-id',
  },
  logout: vi.fn(),
}))

vi.mock('../../context/AuthContext.jsx', () => ({
  useAuth: () => mockAuthContext,
}))

vi.mock('../../context/ThemeContext.jsx', () => ({
  useTheme: () => ({ theme: 'light', toggleTheme: vi.fn() }),
}))

// Mock NotificationBell
vi.mock('../NotificationBell.jsx', () => ({
  default: () => <div data-testid="notification-bell">Notifications</div>,
}))

// Mock API Client
const mockApi = vi.hoisted(() => ({
  get: vi.fn(),
}))

vi.mock('../../api/client', () => ({
  default: mockApi,
}))

function LocationProbe() {
  const location = useLocation()
  return <output data-testid="location">{location.pathname}</output>
}

beforeEach(() => {
  mockAuthContext.user = {
    role: 'admin',
    name: 'Test Admin',
    roomId: 'test-room-id',
  }
  mockAuthContext.logout.mockClear()
  mockApi.get.mockReset()
  mockApi.get.mockResolvedValue({ data: { active: false, session: null } })
})

describe('Layout Component', () => {
  it('should render navigation for admin user', () => {
    render(
      <BrowserRouter>
        <Layout />
      </BrowserRouter>
    )

    expect(document.querySelector('a[href="/qr"]')).toBeInTheDocument()
    expect(document.querySelector('a[href="/dashboard"]')).toBeInTheDocument()
    expect(document.querySelector('a[href="/members"]')).toBeInTheDocument()
    expect(document.querySelector('a[href="/records"]')).toBeInTheDocument()
    expect(document.querySelector('a[href="/events"]')).toHaveClass('app-nav-link')
    expect(document.querySelector('a[href="/events"]')).not.toHaveClass('app-nav-link-secondary')
  })

  it('should render navigation for member user', () => {
    mockAuthContext.user.role = 'member'
    mockAuthContext.user.name = 'Test Member'

    render(
      <BrowserRouter>
        <Layout />
      </BrowserRouter>
    )

    expect(document.querySelector('a[href="/scan"]')).toBeInTheDocument()
    expect(document.querySelector('a[href="/classmates"]')).toBeInTheDocument()
    expect(document.querySelector('a[href="/absence"]')).toBeInTheDocument()
    expect(document.querySelector('a[href="/events"]')).toHaveClass('app-nav-link')
  })

  it('should render user name in header', () => {
    render(
      <BrowserRouter>
        <Layout />
      </BrowserRouter>
    )

    fireEvent.click(screen.getByRole('button', { name: 'ເມນູບັນຊີ' }))
    expect(screen.getByText('Test Admin')).toBeInTheDocument()
  })

  it('should render notification bell', () => {
    render(
      <BrowserRouter>
        <Layout />
      </BrowserRouter>
    )

    expect(screen.getByTestId('notification-bell')).toBeInTheDocument()
  })

  describe('Phase 5.3 — HeaderBar Scanner Access Integration', () => {
    it('Test 1: should display 📷 QR Scanner in HeaderBar when scannerActive is true', async () => {
      mockAuthContext.user.role = 'member'
      mockAuthContext.user.name = 'Test Member'
      mockApi.get.mockImplementation(url => {
        if (url === '/scanner-sessions/active') {
          return Promise.resolve({
            data: {
              active: true,
              session: { id: 'sess-1', logicalStatus: 'ACTIVE' }
            }
          })
        }
        return Promise.resolve({ data: {} })
      })

      render(
        <BrowserRouter>
          <Layout />
        </BrowserRouter>
      )

      // Wait for scanner link to appear in HeaderBar
      await waitFor(() => {
        expect(document.querySelector('a[href="/temp-scanner"]')).toBeInTheDocument()
      })
    })

    it('Test 2: should hide 📷 QR Scanner when scannerActive is false (session is null)', async () => {
      mockAuthContext.user.role = 'member'
      mockApi.get.mockResolvedValue({ data: { active: false, session: null } })

      render(
        <BrowserRouter>
          <Layout />
        </BrowserRouter>
      )

      await waitFor(() => {
        expect(mockApi.get).toHaveBeenCalledWith('/scanner-sessions/active')
      })
      expect(screen.queryByText('📷 QR Scanner')).not.toBeInTheDocument()
      expect(document.querySelector('a[href="/temp-scanner"]')).not.toBeInTheDocument()
    })

    it('Test 3: should hide 📷 QR Scanner when session logicalStatus is ACCEPTED before start (active: false)', async () => {
      mockAuthContext.user.role = 'member'
      mockApi.get.mockImplementation(url => {
        if (url === '/scanner-sessions/active') {
          return Promise.resolve({
            data: {
              active: false,
              session: { id: 'sess-1', logicalStatus: 'ACCEPTED' }
            }
          })
        }
        return Promise.resolve({ data: {} })
      })

      render(
        <BrowserRouter>
          <Layout />
        </BrowserRouter>
      )

      await waitFor(() => {
        expect(mockApi.get).toHaveBeenCalledWith('/scanner-sessions/active')
      })
      expect(screen.queryByText('📷 QR Scanner')).not.toBeInTheDocument()
      expect(document.querySelector('a[href="/temp-scanner"]')).not.toBeInTheDocument()
    })

    it('Test 4: should fail closed and hide 📷 QR Scanner if GET /api/scanner-sessions/active throws error', async () => {
      mockAuthContext.user.role = 'member'
      mockApi.get.mockRejectedValue(new Error('Network error'))

      render(
        <BrowserRouter>
          <Layout />
        </BrowserRouter>
      )

      expect(screen.queryByText('📷 QR Scanner')).not.toBeInTheDocument()
      expect(document.querySelector('a[href="/temp-scanner"]')).not.toBeInTheDocument()
    })

    it('Test 5: should refresh scanner active status on window focus and visibilitychange', async () => {
      mockAuthContext.user.role = 'member'
      mockApi.get.mockResolvedValue({ data: { active: false, session: null } })

      render(
        <BrowserRouter>
          <Layout />
        </BrowserRouter>
      )

      // Trigger focus event
      fireEvent(window, new Event('focus'))
      expect(mockApi.get).toHaveBeenCalledWith('/scanner-sessions/active')

      // Trigger visibilitychange event
      Object.defineProperty(document, 'visibilityState', {
        configurable: true,
        get: () => 'visible'
      })
      fireEvent(document, new Event('visibilitychange'))
      expect(mockApi.get).toHaveBeenCalledWith('/scanner-sessions/active')
    })
  })

  it('logs out and returns an authenticated user to the landing page', () => {
    render(
      <MemoryRouter initialEntries={['/dashboard']}>
        <Layout />
        <LocationProbe />
      </MemoryRouter>
    )

    fireEvent.click(document.querySelector('.app-profile-trigger'))
    fireEvent.click(document.querySelector('.app-logout-button'))

    expect(mockAuthContext.logout).toHaveBeenCalledTimes(1)
    expect(screen.getByTestId('location')).toHaveTextContent('/')
  })

  it('navigates to landing page when home button in profile menu is clicked', () => {
    render(
      <MemoryRouter initialEntries={['/dashboard']}>
        <Layout />
        <LocationProbe />
      </MemoryRouter>
    )

    fireEvent.click(document.querySelector('.app-profile-trigger'))
    fireEvent.click(document.querySelector('.app-home-button'))

    expect(screen.getByTestId('location')).toHaveTextContent('/landing')
  })
})
