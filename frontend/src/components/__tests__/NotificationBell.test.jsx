import { describe, expect, it, vi } from 'vitest'
import { fireEvent, render, screen, waitFor } from '@testing-library/react'
import { MemoryRouter, useLocation } from 'react-router-dom'
import NotificationBell from '../NotificationBell.jsx'

const mockApi = vi.hoisted(() => ({
  get: vi.fn(),
  patch: vi.fn(),
}))

vi.mock('../../api/client', () => ({ default: mockApi }))

function LocationProbe() {
  const location = useLocation()
  return <output data-testid="location">{location.pathname}</output>
}

describe('NotificationBell', () => {
  it('opens the linked event details when an event notification is selected', async () => {
    mockApi.get.mockResolvedValue({
      data: {
        unreadCount: 1,
        items: [{
          id: 'notice-1',
          type: 'event',
          title: 'ກິດຈະກຳໃໝ່: ປະຊຸມຫ້ອງ',
          message: 'ເວລາ 13:00 - 14:00',
          createdAt: new Date().toISOString(),
          readAt: null,
          link: '/events/event-1',
        }],
      },
    })
    mockApi.patch.mockResolvedValue({ data: {} })

    render(
      <MemoryRouter initialEntries={['/scan']}>
        <NotificationBell />
        <LocationProbe />
      </MemoryRouter>
    )

    fireEvent.click(screen.getByRole('button', { name: 'ແຈ້ງເຕືອນ' }))
    const eventNotice = await screen.findByRole('button', { name: /ກິດຈະກຳໃໝ່/ })
    expect(screen.getByText('ເບິ່ງລາຍລະອຽດກິດຈະກຳ')).toBeInTheDocument()

    fireEvent.click(eventNotice)

    await waitFor(() => expect(screen.getByTestId('location')).toHaveTextContent('/events/event-1'))
    expect(mockApi.patch).toHaveBeenCalledWith('/notifications/notice-1/read')
  })
})
