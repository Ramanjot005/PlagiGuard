import { NavLink } from 'react-router-dom'

const LINKS_BY_ROLE = {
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

export default function Sidebar({ role }) {
  const links = LINKS_BY_ROLE[role] ?? []

  if (!links.length) return null

  return (
    <aside className="pg-sidebar" aria-label={`${role} navigation`}>
      <p className="pg-sidebar__eyebrow">{role} workspace</p>
      <nav className="pg-sidebar__nav">
        {links.map(({ to, label, end = false }) => (
          <NavLink
            className={({ isActive }) =>
              `pg-sidebar__link${isActive ? ' is-active' : ''}`
            }
            end={end}
            key={to}
            to={to}
          >
            {label}
          </NavLink>
        ))}
      </nav>
    </aside>
  )
}
