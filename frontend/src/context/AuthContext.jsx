import { createContext, useContext, useState, useCallback, useEffect } from 'react'
import api from '../api/client'

const AuthContext = createContext(null)

export function AuthProvider({ children }) {
  const [user, setUser] = useState(() => {
    try { return JSON.parse(localStorage.getItem('att_user')) } catch { return null }
  })
  const [pendingAdmin, setPendingAdminState] = useState(() => {
    try { return JSON.parse(sessionStorage.getItem('att_pending_admin')) } catch { return null }
  })

  useEffect(() => {
    const storedUser = localStorage.getItem('att_user')
    if (storedUser) {
      api.post('/auth/refresh').then(({ data }) => {
        if (data?.token) {
          localStorage.setItem('att_token', data.token)
        }
      }).catch(() => {
        // Session cookie expired or invalid: clear tampered/stale local state
        localStorage.removeItem('att_token')
        localStorage.removeItem('att_user')
        setUser(null)
      })
    }
  }, [])

  const setPendingAdmin = useCallback((account) => {
    sessionStorage.setItem('att_pending_admin', JSON.stringify(account))
    setPendingAdminState(account)
  }, [])

  const clearPendingAdmin = useCallback(() => {
    sessionStorage.removeItem('att_pending_admin')
    setPendingAdminState(null)
  }, [])

  const loginAdmin = useCallback(async (roomCode, password) => {
    const { data } = await api.post('/auth/admin-login', { roomCode, password })
    localStorage.setItem('att_token', data.token)
    const u = { role:'admin', roomName:data.roomName, adminName:data.adminName }
    localStorage.setItem('att_user', JSON.stringify(u))
    setUser(u); return u
  }, [])

  const registerAdmin = useCallback(async ({ roomCode, roomName, adminName, password }) => {
    const { data } = await api.post('/auth/admin-register', { roomCode, roomName, adminName, password })
    localStorage.setItem('att_token', data.token)
    const u = { role: 'admin', roomName: data.roomName, adminName: data.adminName, roomCode: data.roomCode }
    localStorage.setItem('att_user', JSON.stringify(u))
    setUser(u)
    return u
  }, [])

  const loginMember = useCallback(async (roomCode, studentId, password) => {
    const { data } = await api.post('/auth/member-login', { roomCode, studentId, password })
    localStorage.setItem('att_token', data.token)
    const u = { role:'member', name:data.name, color:data.color, avatar:data.avatar, studentId:data.studentId }
    localStorage.setItem('att_user', JSON.stringify(u))
    setUser(u); return u
  }, [])

  const loginGoogle = useCallback(async ({ credential, role = 'member', roomCode, adminPass }) => {
    const { data } = await api.post('/auth/google', { credential, role, roomCode, adminPass })
    if (data.code === 'NEEDS_ROOM_BINDING' || data.code === 'NEEDS_ADMIN_LINK') {
      return data
    }
    if (data.token) {
      localStorage.setItem('att_token', data.token)
      const u = {
        role: data.role,
        name: data.name || data.adminName,
        adminName: data.adminName,
        color: data.color,
        avatar: data.avatar || data.adminAvatar,
        studentId: data.studentId,
        roomName: data.roomName,
        email: data.email
      }
      localStorage.setItem('att_user', JSON.stringify(u))
      setUser(u)
      if (data.role === 'admin') clearPendingAdmin()
      return u
    }
    return data
  }, [clearPendingAdmin])

  const loginFacebook = useCallback(async ({ accessToken, credential, role = 'member', roomCode, adminPass }) => {
    const { data } = await api.post('/auth/facebook', { accessToken, credential, role, roomCode, adminPass })
    if (data.code === 'NEEDS_ROOM_BINDING' || data.code === 'NEEDS_ADMIN_LINK') {
      return data
    }
    if (data.token) {
      localStorage.setItem('att_token', data.token)
      const u = {
        role: data.role,
        name: data.name || data.adminName,
        adminName: data.adminName,
        color: data.color,
        avatar: data.avatar || data.adminAvatar,
        studentId: data.studentId,
        roomName: data.roomName,
        email: data.email
      }
      localStorage.setItem('att_user', JSON.stringify(u))
      setUser(u)
      if (data.role === 'admin') clearPendingAdmin()
      return u
    }
    return data
  }, [clearPendingAdmin])

  const loginDemo = useCallback(async (role) => {
    const { data } = await api.post('/auth/demo', { role })
    if (data.code === 'MEMBER_PENDING' || data.accountStatus === 'pending' || data.code === 'MEMBER_REJECTED' || data.accountStatus === 'rejected') {
      return data
    }
    if (data.token) {
      localStorage.setItem('att_token', data.token)
      const u = {
        role: data.role,
        name: data.name || data.adminName,
        adminName: data.adminName,
        color: data.color,
        avatar: data.avatar || data.adminAvatar,
        studentId: data.studentId,
        roomName: data.roomName,
        email: data.email,
        roomCode: data.roomCode
      }
      localStorage.setItem('att_user', JSON.stringify(u))
      setUser(u)
      if (data.role === 'admin') clearPendingAdmin()
      return u
    }
    return data
  }, [clearPendingAdmin])

  const resetDemo = useCallback(async () => {
    const { data } = await api.post('/auth/demo/reset')
    return data
  }, [])

  const logout = useCallback(() => {
    api.post('/auth/logout').catch(() => {})
    localStorage.removeItem('att_token')
    localStorage.removeItem('att_user')
    clearPendingAdmin()
    setUser(null)
  }, [clearPendingAdmin])

  return (
    <AuthContext.Provider value={{ user, pendingAdmin, setPendingAdmin, clearPendingAdmin, loginAdmin, registerAdmin, loginMember, loginGoogle, loginFacebook, loginDemo, resetDemo, logout }}>
      {children}
    </AuthContext.Provider>
  )
}


export const useAuth = () => useContext(AuthContext)
