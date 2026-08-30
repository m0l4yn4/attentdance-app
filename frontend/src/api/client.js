// frontend/src/api/client.js
import axios from 'axios'

const api = axios.create({ baseURL: '/api', withCredentials: true })

// Attach JWT to every request
api.interceptors.request.use(cfg => {
  const isSuperRoute = cfg.url?.startsWith('/super') || cfg.url?.startsWith('/api/super')
  const token = isSuperRoute
    ? localStorage.getItem('super_token')
    : localStorage.getItem('att_token')
  if (token) cfg.headers.Authorization = `Bearer ${token}`
  return cfg
})

let isRefreshing = false
let failedQueue = []

const processQueue = (error, token = null) => {
  failedQueue.forEach(prom => {
    if (error) prom.reject(error)
    else prom.resolve(token)
  })
  failedQueue = []
}

// Auto-logout or Refresh on 401
api.interceptors.response.use(
  r => r,
  async err => {
    const originalRequest = err.config
    
    const isAuthenticationRequest = originalRequest?.url?.includes('/auth/admin-login') || 
                                    originalRequest?.url?.includes('/auth/member-login') ||
                                    originalRequest?.url?.includes('/auth/logout') ||
                                    originalRequest?.url?.includes('/super/login') ||
                                    originalRequest?.url?.includes('/auth/refresh')
    
    if (err.response?.status === 401 && !isAuthenticationRequest && !originalRequest._retry) {
      if (isRefreshing) {
        return new Promise(function(resolve, reject) {
          failedQueue.push({ resolve, reject })
        }).then(token => {
          originalRequest.headers.Authorization = 'Bearer ' + token
          return api(originalRequest)
        }).catch(err => Promise.reject(err))
      }

      originalRequest._retry = true
      isRefreshing = true

      try {
        const { data } = await axios.post('/api/auth/refresh', {}, { withCredentials: true })
        if (data.token) {
          localStorage.setItem(data.role === 'super' ? 'super_token' : 'att_token', data.token)
          api.defaults.headers.common['Authorization'] = 'Bearer ' + data.token
          originalRequest.headers.Authorization = 'Bearer ' + data.token
          processQueue(null, data.token)
          return api(originalRequest)
        }
      } catch (refreshErr) {
        processQueue(refreshErr, null)
        const isSuper = window.location.pathname.startsWith('/super')
        localStorage.removeItem('att_token')
        localStorage.removeItem('att_user')
        localStorage.removeItem('super_token')
        window.location.href = isSuper ? '/super/login' : '/login'
        return Promise.reject(refreshErr)
      } finally {
        isRefreshing = false
      }
    }
    
    return Promise.reject(err)
  }
)

export default api
