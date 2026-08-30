import { beforeEach, describe, expect, it, vi } from 'vitest'
import { fireEvent, render, screen } from '@testing-library/react'
import { AuthProvider, useAuth } from '../AuthContext.jsx'

const mockApi = vi.hoisted(() => ({
  post: vi.fn(),
}))

vi.mock('../../api/client', () => ({
  default: mockApi,
}))

function AuthProbe() {
  const { user, pendingAdmin, logout } = useAuth()
  return (
    <>
      <output data-testid="user-state">{user ? 'signed-in' : 'signed-out'}</output>
      <output data-testid="pending-admin-state">{pendingAdmin ? 'pending' : 'clear'}</output>
      <button type="button" onClick={logout}>Logout</button>
    </>
  )
}

describe('AuthContext logout', () => {
  beforeEach(() => {
    localStorage.clear()
    sessionStorage.clear()
    localStorage.setItem('att_token', 'access-token')
    localStorage.setItem('att_user', JSON.stringify({ role: 'member', name: 'Test Member' }))
    sessionStorage.setItem('att_pending_admin', JSON.stringify({ credential: 'pending-credential' }))
    mockApi.post.mockReset()
    mockApi.post.mockResolvedValue({ data: {} })
  })

  it('clears both persisted and in-memory authentication state', () => {
    render(
      <AuthProvider>
        <AuthProbe />
      </AuthProvider>
    )

    fireEvent.click(screen.getByRole('button', { name: 'Logout' }))

    expect(mockApi.post).toHaveBeenCalledWith('/auth/logout')
    expect(localStorage.getItem('att_token')).toBeNull()
    expect(localStorage.getItem('att_user')).toBeNull()
    expect(sessionStorage.getItem('att_pending_admin')).toBeNull()
    expect(screen.getByTestId('user-state')).toHaveTextContent('signed-out')
    expect(screen.getByTestId('pending-admin-state')).toHaveTextContent('clear')
  })
})
