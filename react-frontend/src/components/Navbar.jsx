import { useState } from 'react'
import { Link, NavLink } from 'react-router-dom'
import PgIcon from './PgIcon.jsx'
import './Navbar.css'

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

export default function Navbar({
  user = null,
  links = [],
  onLogout,
  brandTo = '/',
  loginTo = '/login',
  signupTo = null,
}) {
  const [menuOpen, setMenuOpen] = useState(false)
  const [openDropdown, setOpenDropdown] = useState(null)

  function closeMenu() {
    setMenuOpen(false)
    setOpenDropdown(null)
  }

  function handleLogout() {
    closeMenu()
    onLogout?.()
  }

  function toggleDropdown(name) {
    setOpenDropdown((current) => (current === name ? null : name))
  }

  const hasNavItems = user ? links.length > 0 : true

  return (
    <header className="pg-navbar">
      <div className="pg-navbar__inner">
        <Link
          className="pg-navbar__brand"
          to={brandTo}
          aria-label="PlagiGuard home"
          onClick={closeMenu}
        >
          <span className="pg-navbar__brand-mark" aria-hidden="true">
            <PgIcon name="shield" size={18} />
          </span>
          <span>PlagiGuard</span>
        </Link>

        <nav
          className={`pg-navbar__links${menuOpen ? ' is-open' : ''}`}
          id="pg-primary-navigation"
          aria-label="Primary navigation"
        >
          {user ? (
            links.map(({ to, label, end = false }) => (
              <NavLink
                className={({ isActive }) =>
                  `pg-navbar__link${isActive ? ' is-active' : ''}`
                }
                end={end}
                key={to}
                onClick={closeMenu}
                to={to}
              >
                {label}
              </NavLink>
            ))
          ) : (
            <>
              <NavLink
                className={({ isActive }) =>
                  `pg-navbar__link${isActive ? ' is-active' : ''}`
                }
                end
                onClick={closeMenu}
                to="/"
              >
                Home
              </NavLink>

              <div className={`pg-nav-drop${openDropdown === 'features' ? ' is-open' : ''}`}>
                <button
                  className="pg-nav-drop-trigger"
                  type="button"
                  aria-expanded={openDropdown === 'features'}
                  onClick={() => toggleDropdown('features')}
                >
                  Features <span aria-hidden="true">▾</span>
                </button>
                <div className="pg-nav-drop-menu">
                  <a href="/#quick-check" onClick={closeMenu}>
                    Quick similarity check
                    <small>Compare two texts in the browser</small>
                  </a>
                  <a href="/#features" onClick={closeMenu}>
                    Similarity engine
                    <small>Tokenization, n-grams and Jaccard</small>
                  </a>
                  <a href="/#analytics-preview" onClick={closeMenu}>
                    Analytics preview
                    <small>See review trends and status</small>
                  </a>
                </div>
              </div>

              <div className={`pg-nav-drop${openDropdown === 'solutions' ? ' is-open' : ''}`}>
                <button
                  className="pg-nav-drop-trigger"
                  type="button"
                  aria-expanded={openDropdown === 'solutions'}
                  onClick={() => toggleDropdown('solutions')}
                >
                  Solutions <span aria-hidden="true">▾</span>
                </button>
                <div className="pg-nav-drop-menu">
                  <a href="/#solutions" onClick={closeMenu}>
                    For students
                    <small>Submit and review your own work</small>
                  </a>
                  <a href="/#solutions" onClick={closeMenu}>
                    For instructors
                    <small>Publish, review and mark</small>
                  </a>
                  <a href="/#solutions" onClick={closeMenu}>
                    For researchers
                    <small>Compare drafts transparently</small>
                  </a>
                </div>
              </div>

              <a className="pg-navbar__link" href="/#how-it-works" onClick={closeMenu}>
                How It Works
              </a>
              <a className="pg-navbar__link" href="/#faq" onClick={closeMenu}>
                FAQ
              </a>
              <a className="pg-navbar__link" href="/#pricing" onClick={closeMenu}>
                Plans
              </a>
            </>
          )}
        </nav>

        <div className="pg-navbar__actions">
          {user ? (
            <>
              <Link className="pg-navbar__user" to="/profile" title="Open profile" onClick={closeMenu}>
                {user.profileImageUrl ? (
                  <img
                    className="pg-navbar__avatar"
                    src={user.profileImageUrl}
                    alt={`${user.name || 'User'} avatar`}
                  />
                ) : (
                  <span className="pg-navbar__avatar" aria-hidden="true">
                    {getInitials(user.name || user.email)}
                  </span>
                )}
                <span className="pg-navbar__user-name">
                  {user.name || user.email || 'Account'}
                </span>
              </Link>
              {onLogout && (
                <button
                  className="pg-navbar__button pg-navbar__button--secondary"
                  type="button"
                  onClick={handleLogout}
                >
                  Logout
                </button>
              )}
            </>
          ) : (
            <>
              <Link
                className="pg-navbar__button pg-navbar__button--secondary"
                to={loginTo}
                onClick={closeMenu}
              >
                Login
              </Link>
              {signupTo && (
                <Link
                  className="pg-navbar__button pg-navbar__button--primary"
                  to={signupTo}
                  onClick={closeMenu}
                >
                  Get Started
                </Link>
              )}
            </>
          )}

          {hasNavItems && (
            <button
              className="pg-navbar__menu-toggle"
              type="button"
              aria-label={menuOpen ? 'Close navigation' : 'Open navigation'}
              aria-controls="pg-primary-navigation"
              aria-expanded={menuOpen}
              onClick={() => setMenuOpen((isOpen) => !isOpen)}
            >
              <PgIcon name={menuOpen ? 'close' : 'menu'} size={18} />
            </button>
          )}
        </div>
      </div>
    </header>
  )
}
