import { describe, expect, it, vi } from 'vitest'
import { fireEvent, render, screen } from '@testing-library/react'
import { MemoryRouter, useLocation } from 'react-router-dom'
import EventsSection from '../EventsSection.jsx'

const mockApi = vi.hoisted(() => ({ get: vi.fn() }))

vi.mock('../../../api/client', () => ({ default: mockApi }))

function LocationProbe() {
  const location = useLocation()
  return <output data-testid="location">{location.pathname}</output>
}

describe('EventsSection', () => {
  it('opens event details when any non-control area of the event card is selected', async () => {
    mockApi.get.mockResolvedValue({
      data: [{
        id: 'event-1',
        title: 'ປະຊຸມຫ້ອງ',
        description: 'ສະຫຼຸບແຜນກິດຈະກຳ',
        dates: ['2026-09-02'],
        startTime: '13:00',
        endTime: '14:00',
        participants: [],
        attendances: [],
      }],
    })

    render(
      <MemoryRouter initialEntries={['/events']}>
        <EventsSection user={{ role: 'member' }} />
        <LocationProbe />
      </MemoryRouter>
    )

    const eventCard = await screen.findByTestId('event-card-event-1')
    fireEvent.click(eventCard)

    expect(screen.getByTestId('location')).toHaveTextContent('/events/event-1')
  })
})
