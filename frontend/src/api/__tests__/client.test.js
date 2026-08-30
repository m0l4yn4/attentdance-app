import { describe, expect, it, vi } from 'vitest'

const mockApi = vi.hoisted(() => ({
  interceptors: {
    request: { use: vi.fn() },
    response: { use: vi.fn() },
  },
}))

const mockAxios = vi.hoisted(() => ({
  create: vi.fn(() => mockApi),
  post: vi.fn(),
}))

vi.mock('axios', () => ({
  default: mockAxios,
}))

describe('API client session handling', () => {
  it('does not convert a failed logout request into a refresh and login redirect', async () => {
    await import('../client.js')
    const rejectResponse = mockApi.interceptors.response.use.mock.calls[0][1]
    const logoutError = {
      config: { url: '/auth/logout' },
      response: { status: 401 },
    }

    await expect(rejectResponse(logoutError)).rejects.toBe(logoutError)
    expect(mockAxios.post).not.toHaveBeenCalled()
  })
})
