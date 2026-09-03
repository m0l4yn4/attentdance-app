import { Suspense, lazy } from 'react'
import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom'
import { AuthProvider, useAuth } from './context/AuthContext'
import { ThemeProvider } from './context/ThemeContext'
import GlobalLoading from './components/GlobalLoading'

const Layout = lazy(() => import('./components/Layout'))
const MainLandingPage = lazy(() => import('./pages/MainLandingPage'))
const AdminLoginPage = lazy(() => import('./pages/AdminLoginPage'))
const MemberLoginPage = lazy(() => import('./pages/MemberLoginPage'))
const AdminRegisterPage = lazy(() => import('./pages/AdminRegisterPage'))
const HomePage = lazy(() => import('./pages/HomePage'))
const SuperLoginPage = lazy(() => import('./pages/superadmin/SuperLoginPage'))
const SuperDashboard = lazy(() => import('./pages/superadmin/SuperDashboard'))

function ProtectedRoute({ children }) {
  const { user } = useAuth()
  if (!user) return <Navigate to="/login" replace />
  return children
}

function SuperAdminRoute({ children }) {
  const superToken = localStorage.getItem('super_token')
  if (!superToken) return <Navigate to="/super/login" replace />
  return children
}

function HomeRedirect() {
  const { user } = useAuth()
  if (!user) return <Navigate to="/login" replace />
  if (user.role === 'admin') return <Navigate to="/dashboard" replace />
  return <Navigate to="/scan" replace />
}

function RootPublicOrUser() {
  const { user } = useAuth()
  if (!user) return <MainLandingPage />
  return <Navigate to={user.role === 'admin' ? '/dashboard' : '/scan'} replace />
}

export default function App() {
  return (
    <ThemeProvider>
      <AuthProvider>
        <BrowserRouter future={{ v7_startTransition: true, v7_relativeSplatPath: true }}>
          <Suspense fallback={<GlobalLoading />}>
            <Routes>
              <Route path="/" element={<RootPublicOrUser />} />
              <Route path="/landing" element={<MainLandingPage />} />
              <Route path="/login"    element={<Navigate to="/member/login" replace />} />
              <Route path="/admin/login" element={<AdminLoginPage />} />
              <Route path="/member/login" element={<MemberLoginPage />} />
              <Route path="/register" element={<Navigate to="/member/login" replace />} />
              <Route path="/admin/register" element={<AdminRegisterPage />} />
              <Route path="/super/login"     element={<SuperLoginPage />} />
              <Route path="/super/dashboard" element={<SuperAdminRoute><SuperDashboard /></SuperAdminRoute>} />

              <Route element={<ProtectedRoute><Layout /></ProtectedRoute>}>
                <Route path="/dashboard" element={<HomePage />} />
                <Route path="/qr" element={<HomePage />} />
                <Route path="/events" element={<HomePage />} />
                <Route path="/events/:eventId" element={<HomePage />} />
                <Route path="/approvals" element={<HomePage />} />
                <Route path="/members" element={<HomePage />} />
                <Route path="/records" element={<HomePage />} />
                <Route path="/export" element={<HomePage />} />
                <Route path="/scan" element={<HomePage />} />
                <Route path="/classmates" element={<HomePage />} />
                <Route path="/absence" element={<HomePage />} />
                <Route path="/temp-scanner" element={<HomePage />} />
              </Route>

              <Route path="*" element={<HomeRedirect />} />
            </Routes>
          </Suspense>
        </BrowserRouter>
      </AuthProvider>
    </ThemeProvider>
  )
}
