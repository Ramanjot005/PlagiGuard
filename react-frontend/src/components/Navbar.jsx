import { useState } from 'react'
import { Link, NavLink } from 'react-router-dom'
import './Navbar.css'

export default function Navbar({
  user = null,
  links = [],
  onLogout,
  brandTo = '/',
  loginTo = '/login',
  signupTo = null,
}) {
  const [menuOpen, setMenuOpen] = useState(false)

  function closeMenu() {
    setMenuOpen(false)
  }

  function handleLogout() {
    closeMenu()
    onLogout?.()
  }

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
            PG
          </span>
          <span>PlagiGuard</span>
        </Link>

        {links.length > 0 && (
          <button
            className="pg-navbar__menu-toggle"
            type="button"
            aria-label={menuOpen ? 'Close navigation' : 'Open navigation'}
            aria-controls="pg-primary-navigation"
            aria-expanded={menuOpen}
            onClick={() => setMenuOpen((isOpen) => !isOpen)}
          >
            <span />
            <span />
            <span />
          </button>
        )}

        <nav
          className={`pg-navbar__links${menuOpen ? ' is-open' : ''}`}
          id="pg-primary-navigation"
          aria-label="Primary navigation"
        >
          {links.map(({ to, label, end = false }) => (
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
          ))}
        </nav>

        <div className="pg-navbar__actions">
          {user ? (
            <>
              <span className="pg-navbar__user-name">
                {user.name || user.email || 'Account'}
              </span>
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
              >
                Login
              </Link>
              {signupTo && (
                <Link
                  className="pg-navbar__button pg-navbar__button--primary"
                  to={signupTo}
                >
                  Get started
                </Link>
              )}
            </>
          )}
        </div>
      </div>
    </header>
  )
}
