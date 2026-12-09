import { NavLink } from 'react-router-dom'
import PgIcon from './PgIcon.jsx'

const LINKS_BY_ROLE = {
  student: [
    { to: '/student', label: 'Overview', icon: 'home', end: true },
    { to: '/assignments', label: 'Assignments', icon: 'assignments' },
    { to: '/profile', label: 'Profile', icon: 'user' },
  ],
  instructor: [
    { to: '/instructor', label: 'Overview', icon: 'home', end: true },
    { to: '/assignments', label: 'Assignments', icon: 'assignments' },
    { to: '/settings', label: 'Analysis Settings', icon: 'settings' },
    { to: '/profile', label: 'Profile', icon: 'user' },
  ],
}

function getInitials(name = '') {
  return (
    name
      .trim()
      .split(/\s+/)
      .map((part) => part[0])
      .join('')
      .slice(0, 2)
      .toUpperCase() || 'PG'
  )
}

export default function Sidebar({ role, user = null }) {
  const links = LINKS_BY_ROLE[role] ?? []

  if (!links.length) return null

  return (
    <aside className="pg-sidebar" aria-label={`${role} navigation`}>
      {user && (
        <div className="pg-sidebar__profile">
          <div className="pg-sidebar__avatar" aria-hidden="true">
            {user.profileImageUrl ? (
              <img src={user.profileImageUrl} alt={`${user.name} avatar`} />
            ) : (
              getInitials(user.name || user.email)
            )}
          </div>
          <div className="pg-sidebar__profile-info">
            <strong>{user.name || user.email}</strong>
            <span>{role === 'student' ? 'Student' : 'Instructor'}</span>
          </div>
        </div>
      )}

      <p className="pg-sidebar__eyebrow">{role} workspace</p>

      <nav className="pg-sidebar__nav">
        {links.map(({ to, label, icon, end = false }) => (
          <NavLink
            className={({ isActive }) =>
              `pg-sidebar__link${isActive ? ' is-active' : ''}`
            }
            end={end}
            key={to}
            to={to}
          >
            <span className="pg-sidebar__icon">
              <PgIcon name={icon} size={16} />
            </span>
            <span>{label}</span>
          </NavLink>
        ))}
      </nav>

      <div className="pg-sidebar__card">
        <div className="pg-sidebar__card-icon">
          <PgIcon name="info" size={15} />
        </div>
        <strong>{role === 'student' ? 'Stay on track' : 'Review smarter'}</strong>
        <p>
          {role === 'student'
            ? 'Check due dates, submit work and review your similarity result.'
            : 'Create assignments, inspect matches and keep marking in one place.'}
        </p>
      </div>
    </aside>
  )
}
