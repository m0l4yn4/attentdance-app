import { afterEach, describe, expect, it, vi } from 'vitest'
import { fireEvent, render, screen } from '@testing-library/react'
import SuperNotificationBell from '../SuperNotificationBell.jsx'

afterEach(() => {
  vi.unstubAllGlobals()
})

describe('SuperNotificationBell', () => {
  it('loads, marks read, and opens a Super Admin notification', async () => {
    const onOpenNotification = vi.fn()
    const notificationData = {
      unreadCount: 1,
      items: [{
        id: 'notice-1', title: 'New event: Classroom meeting', message: 'Time: 13:00 - 14:00',
        type: 'event', link: '?tab=events', readAt: null, createdAt: new Date().toISOString(),
        room: { name: 'Room 2/1', code: 'ROOM001' }
      }]
    }
    const fetchMock = vi.fn((path) => Promise.resolve({
      ok: true,
      json: async () => path === '/api/super/notifications' ? notificationData : {}
    }))
    vi.stubGlobal('fetch', fetchMock)

    render(<SuperNotificationBell onOpenNotification={onOpenNotification} />)

    fireEvent.click(screen.getByRole('button', { name: 'ແຈ້ງເຕືອນ Super Admin' }))
    const notification = await screen.findByRole('button', { name: /New event: Classroom meeting/ })
    expect(screen.getByText('Room 2/1 (ROOM001)')).toBeInTheDocument()

    fireEvent.click(notification)

    expect(onOpenNotification).toHaveBeenCalledWith(expect.objectContaining({ id: 'notice-1' }))
    expect(fetchMock).toHaveBeenCalledWith('/api/super/notifications/notice-1/read', expect.objectContaining({ method: 'PATCH' }))
  })
})
