import { useState } from 'react'
import { useSelector } from 'react-redux'
import { Link, useLocation } from 'react-router-dom'
import { LogOut, Menu, Plus, X } from 'lucide-react'
import Button from '../common/Button.jsx'
import NotificationBell from './NotificationBell.jsx'
import { useLogoutMutation } from '../../services/api/authApi.js'
import { apiErrorMessage } from '../../utils/apiErrors.js'
import { getAccountTypeLabel, getNavigationLinks } from '../../utils/navigation.js'

function isActiveLink(link, location) {
  const [pathname, search = ''] = link.to.split('?')
  if (location.pathname !== pathname) return false
  if (!search) return true
  const wanted = new URLSearchParams(search)
  const current = new URLSearchParams(location.search)
  return [...wanted].every(([key, value]) => current.get(key) === value)
}

export default function Navbar() {
  const [menuOpen, setMenuOpen] = useState(false)
  const user = useSelector((state) => state.auth.user)
  const location = useLocation()
  const navigationLinks = getNavigationLinks(user)
  const [logout, { isLoading: isLoggingOut }] = useLogoutMutation()
  const [logoutError, setLogoutError] = useState('')
  const isActiveSeller = user?.role === 'seller' && user.accountStatus === 'active'

  function closeMenu() {
    setMenuOpen(false)
  }

  return (
    <header className="site-header">
      <nav className="navbar page-container" aria-label="Main navigation">
        <Link className="brand" to="/" onClick={closeMenu} aria-label="PropertyHub home">
          <span className="brand__mark" aria-hidden="true">
            <svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round">
              <path d="M3 10.5 12 3l9 7.5" />
              <path d="M5.5 9v11.5h13V9" />
            </svg>
          </span>
          <span>Property<span className="brand__hub">Hub</span></span>
        </Link>
        <button
          className="navbar__toggle"
          type="button"
          aria-label={menuOpen ? 'Close navigation menu' : 'Open navigation menu'}
          aria-expanded={menuOpen}
          aria-controls="primary-navigation"
          onClick={() => setMenuOpen((open) => !open)}
        >
          {menuOpen ? <X size={21} /> : <Menu size={21} />}
        </button>
        <div
          className={`navbar__content${menuOpen ? ' navbar__content--open' : ''}`}
          id="primary-navigation"
        >
          <div className="navbar__links">
            {navigationLinks.map((link) => (
              <Link
                key={link.to}
                to={link.to}
                onClick={closeMenu}
                className={`navbar__link${isActiveLink(link, location) ? ' navbar__link--active' : ''}`}
                aria-current={isActiveLink(link, location) ? 'page' : undefined}
              >
                {link.label}
              </Link>
            ))}
          </div>
          <div className="navbar__actions">
            {user ? (
              <>
                <NotificationBell onNavigate={closeMenu} />
                <Link
                  className="navbar__account"
                  to={user.role === 'admin'
                    ? '/admin'
                    : isActiveSeller
                      ? '/seller'
                      : '/profile'}
                  onClick={closeMenu}
                >
                  <span className="navbar__avatar" aria-hidden="true">
                    {user.name.charAt(0).toUpperCase()}
                  </span>
                  <span className="navbar__account-text">
                    <span className="navbar__account-name">{user.name.split(' ')[0]}</span>
                    <span className="navbar__account-type">{getAccountTypeLabel(user)}</span>
                  </span>
                </Link>
                <button
                  type="button"
                  className="navbar__logout"
                  disabled={isLoggingOut}
                  aria-label="Log out"
                  title="Log out"
                  onClick={async () => {
                    setLogoutError('')
                    try {
                      await logout().unwrap()
                    } catch (error) {
                      setLogoutError(`${apiErrorMessage(error)} You have been signed out locally.`)
                    }
                    closeMenu()
                  }}
                >
                  <LogOut size={17} aria-hidden="true" />
                  <span className="navbar__logout-label">{isLoggingOut ? 'Logging out…' : 'Log out'}</span>
                </button>
                {isActiveSeller && (
                  <Button as="link" to="/seller/properties/new" size="small" onClick={closeMenu}>
                    <Plus size={16} aria-hidden="true" /> Add property
                  </Button>
                )}
              </>
            ) : (
              <>
                <Button as="link" to="/login" variant="text" size="small" onClick={closeMenu}>
                  Log in
                </Button>
                <Button as="link" to="/register" size="small" onClick={closeMenu}>
                  Sign up
                </Button>
              </>
            )}
          </div>
        </div>
        {logoutError && <p className="form-alert" role="alert">{logoutError}</p>}
      </nav>
    </header>
  )
}
