import { Link, Navigate, Route, Routes, useLocation, useNavigate } from 'react-router-dom'
import Footer from './components/Footer.jsx'
import Navbar from './components/Navbar.jsx'
import ProtectedRoute from './components/ProtectedRoute.jsx'
import Sidebar from './components/Sidebar.jsx'
import { getDashboardPath, useAuth } from './context/auth.js'
import Assignments from './pages/Assignments.jsx'
import Home from './pages/Home.jsx'
import InstructorDashboard from './pages/InstructorDashboard.jsx'
import Login from './pages/Login.jsx'
import Profile from './pages/Profile.jsx'
import Register from './pages/Register.jsx'
import Settings from './pages/Settings.jsx'
import SimilarityReport from './pages/SimilarityReport.jsx'
import StudentDashboard from './pages/StudentDashboard.jsx'
import SubmissionDetail from './pages/SubmissionDetail.jsx'
import SubmitAssignment from './pages/SubmitAssignment.jsx'

const ROLE_LINKS = {
  student: [
    { to: '/student', label: 'Dashboard', end: true },
    { to: '/assignments', label: 'Assignments' },
    { to: '/profile', label: 'Profile' },
  ],
  instructor: [
    { to: '/instructor', label: 'Dashboard', end: true },
    { to: '/assignments', label: 'Assignments' },
    { to: '/settings', label: 'Settings' },
    { to: '/profile', label: 'Profile' },
  ],
}

function NotFound() {
  const { isAuthenticated, user } = useAuth()
  const returnPath = isAuthenticated ? getDashboardPath(user.role) : '/'

  return (
    <main className="pg-page">
      <div className="pg-section-card">
        <p className="pg-eyebrow">404</p>
        <h1>Page not found</h1>
        <p className="mt-2">The page you requested does not exist.</p>
        <Link className="btn btn-primary mt-2" to={returnPath}>
          Return to PlagiGuard
        </Link>
      </div>
    </main>
  )
}

export default function App() {
  const { user, logout } = useAuth()
  const navigate = useNavigate()
  const location = useLocation()
  const homePath = user ? getDashboardPath(user.role) : '/'
  const links = user ? ROLE_LINKS[user.role] : []
  const isPublicLanding = location.pathname === '/'

  function handleLogout() {
    logout()
    navigate('/login', { replace: true })
  }

  const routeContent = (
    <Routes>
      <Route path="/" element={<Home />} />
      <Route
        path="/login"
        element={
          user ? (
            <Navigate to={getDashboardPath(user.role)} replace />
          ) : (
            <Login />
          )
        }
      />
      <Route
        path="/register"
        element={user ? <Navigate to={getDashboardPath(user.role)} replace /> : <Register />}
      />
      <Route
        path="/student"
        element={
          <ProtectedRoute allowedRoles={['student']}>
            <StudentDashboard />
          </ProtectedRoute>
        }
      />
      <Route
        path="/instructor"
        element={
          <ProtectedRoute allowedRoles={['instructor']}>
            <InstructorDashboard />
          </ProtectedRoute>
        }
      />
      <Route
        path="/assignments"
        element={
          <ProtectedRoute allowedRoles={['student', 'instructor']}>
            <Assignments />
          </ProtectedRoute>
        }
      />
      <Route
        path="/profile"
        element={
          <ProtectedRoute allowedRoles={['student', 'instructor']}>
            <Profile />
          </ProtectedRoute>
        }
      />
      <Route
        path="/settings"
        element={
          <ProtectedRoute allowedRoles={['instructor']}>
            <Settings />
          </ProtectedRoute>
        }
      />
      <Route
        path="/submit/:id"
        element={
          <ProtectedRoute allowedRoles={['student']}>
            <SubmitAssignment />
          </ProtectedRoute>
        }
      />
      <Route
        path="/report/:id"
        element={
          <ProtectedRoute allowedRoles={['instructor']}>
            <SimilarityReport />
          </ProtectedRoute>
        }
      />
      <Route
        path="/submissions/:id"
        element={
          <ProtectedRoute allowedRoles={['student', 'instructor']}>
            <SubmissionDetail />
          </ProtectedRoute>
        }
      />
      <Route path="*" element={<NotFound />} />
    </Routes>
  )

  return (
    <>
      <Navbar
        user={user}
        links={links}
        onLogout={user ? handleLogout : undefined}
        brandTo={homePath}
        signupTo={user ? null : '/register'}
      />
      {user && !isPublicLanding ? (
        <div className="pg-app-layout">
          <Sidebar role={user.role} user={user} />
          <div className="pg-app-content">{routeContent}</div>
        </div>
      ) : (
        routeContent
      )}
      <Footer user={user} />
    </>
  )
}
