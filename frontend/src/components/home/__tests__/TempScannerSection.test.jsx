import { beforeEach, afterEach, describe, it, expect, vi } from 'vitest'
import { render, screen, waitFor, act } from '@testing-library/react'
import TempScannerSection from '../TempScannerSection.jsx'

// Mock API Client
const mockApi = vi.hoisted(() => ({
  get: vi.fn(),
}))

vi.mock('../../../api/client', () => ({
  default: mockApi,
}))

vi.mock('../../../context/AuthContext', () => ({
  useAuth: () => ({ user: { role: 'member', name: 'Test Scanner' } }),
}))

beforeEach(() => {
  mockApi.get.mockReset()
  vi.useFakeTimers({ shouldAdvanceTime: true })
})

afterEach(() => {
  vi.useRealTimers()
})

describe('TempScannerSection Component (Phase 5.4)', () => {
  it('Test 1: should render ACTIVE state with title, timeframe, and countdown', async () => {
    const startTime = new Date(Date.now() - 10 * 60 * 1000).toISOString()
    const endTime = new Date(Date.now() + 50 * 60 * 1000).toISOString()

    mockApi.get.mockResolvedValue({
      data: {
        active: true,
        session: {
          id: 'sess-active-1',
          startTime,
          endTime,
          logicalStatus: 'ACTIVE'
        }
      }
    })

    render(<TempScannerSection />)

    await waitFor(() => {
      expect(screen.getByText('Attendance Scanner')).toBeInTheDocument()
    })

    expect(screen.getByText(/Status: Active/i)).toBeInTheDocument()
    expect(screen.getByText(/Time Remaining/i)).toBeInTheDocument()
    expect(screen.getByRole('button', { name: /Camera Scanner/i })).toBeInTheDocument()
  })

  it('Test 2: should render BEFORE START state when logicalStatus is ACCEPTED and startTime is in future', async () => {
    const startTime = new Date(Date.now() + 30 * 60 * 1000).toISOString()
    const endTime = new Date(Date.now() + 90 * 60 * 1000).toISOString()

    mockApi.get.mockResolvedValue({
      data: {
        active: false,
        session: {
          id: 'sess-before-1',
          startTime,
          endTime,
          logicalStatus: 'ACCEPTED'
        }
      }
    })

    render(<TempScannerSection />)

    await waitFor(() => {
      expect(screen.getByText('Scanner Access Accepted')).toBeInTheDocument()
    })

    expect(screen.getByText(/Starts at/i)).toBeInTheDocument()
    expect(screen.queryByText(/Time Remaining/i)).not.toBeInTheDocument()
  })

  it('Test 3: should render EXPIRED / LOCKED state when active is false and session is null', async () => {
    mockApi.get.mockResolvedValue({
      data: {
        active: false,
        session: null
      }
    })

    render(<TempScannerSection />)

    await waitFor(() => {
      expect(screen.getByText('Scanner Session Expired')).toBeInTheDocument()
    })

    expect(screen.getByText(/Your temporary Scanner access has expired/i)).toBeInTheDocument()
    expect(screen.getByText('Scanner is locked')).toBeInTheDocument()
  })

  it('Test 4: should automatically transition to EXPIRED when countdown reaches endTime', async () => {
    const startTime = new Date(Date.now() - 10 * 60 * 1000).toISOString()
    // Session ends in 2 seconds
    const endTime = new Date(Date.now() + 2000).toISOString()

    mockApi.get.mockResolvedValue({
      data: {
        active: true,
        session: {
          id: 'sess-expiring-soon',
          startTime,
          endTime,
          logicalStatus: 'ACTIVE'
        }
      }
    })

    render(<TempScannerSection />)

    await waitFor(() => {
      expect(screen.getByText('Attendance Scanner')).toBeInTheDocument()
    })

    // Advance fake timers by 3 seconds
    act(() => {
      vi.advanceTimersByTime(3000)
    })

    await waitFor(() => {
      expect(screen.getByText('Scanner Session Expired')).toBeInTheDocument()
    })
  })

  it('Test 5: should fail closed and display error UI if API request fails', async () => {
    mockApi.get.mockRejectedValue(new Error('Network error'))

    render(<TempScannerSection />)

    await waitFor(() => {
      expect(screen.getByText('Scanner Access Unavailable')).toBeInTheDocument()
    })

    expect(screen.getByText(/Unable to verify your temporary Scanner access/i)).toBeInTheDocument()
    expect(screen.queryByText('Attendance Scanner')).not.toBeInTheDocument()
  })

  it('Test 6: should clean up timers cleanly when unmounted', async () => {
    const startTime = new Date(Date.now() - 10 * 60 * 1000).toISOString()
    const endTime = new Date(Date.now() + 50 * 60 * 1000).toISOString()

    mockApi.get.mockResolvedValue({
      data: {
        active: true,
        session: {
          id: 'sess-active-1',
          startTime,
          endTime,
          logicalStatus: 'ACTIVE'
        }
      }
    })

    const { unmount } = render(<TempScannerSection />)

    await waitFor(() => {
      expect(screen.getByText('Attendance Scanner')).toBeInTheDocument()
    })

    // Unmount component
    unmount()

    // Advance timers after unmount — should not throw or cause React warnings
    act(() => {
      vi.advanceTimersByTime(5000)
    })
  })
})
