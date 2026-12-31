import { useEffect, useState } from 'react';
import { Link, NavLink, Outlet, useLocation, useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';

export default function Layout() {
  const { user, logout } = useAuth();
  const [mobileOpen, setMobileOpen] = useState(false);
  const location = useLocation();
  const navigate = useNavigate();

  useEffect(() => {
    setMobileOpen(false);
  }, [location.pathname]);

  async function handleLogout() {
    await logout();
    navigate('/login', { replace: true });
  }

  return (
    <div className="app-shell">
      <a className="skip-link" href="#main-content">
        Skip to content
      </a>

      <header className="topbar">
        <div className="topbar-inner">
          <Link to="/" className="brand" aria-label="Libra home">
            <span className="brand-mark" aria-hidden="true">
              ◈
            </span>
            <span className="brand-text">
              Libra
              <small>Digital Library</small>
            </span>
          </Link>

          <button
            type="button"
            className={`menu-toggle ${mobileOpen ? 'is-open' : ''}`}
            onClick={() => setMobileOpen((open) => !open)}
            aria-expanded={mobileOpen}
            aria-controls="primary-nav"
          >
            <span className="menu-toggle-lines" aria-hidden="true">
              <i />
              <i />
              <i />
            </span>
            <span className="menu-toggle-label">{mobileOpen ? 'Close' : 'Menu'}</span>
          </button>

          <nav id="primary-nav" className={`main-nav ${mobileOpen ? 'open' : ''}`}>
            <NavLink to="/" end>
              Home
            </NavLink>
            <NavLink to="/search">Search</NavLink>

            {user ? (
              <>
                <NavLink to="/bookings">My bookings</NavLink>
                <NavLink to="/orders">My orders</NavLink>
                <NavLink to="/cart">Cart</NavLink>
                <NavLink to="/account">Account</NavLink>
                <button type="button" className="nav-logout" onClick={handleLogout}>
                  Log out
                </button>
              </>
            ) : (
              <>
                <NavLink to="/login">Log in</NavLink>
                <NavLink to="/register" className="nav-cta">
                  Create account
                </NavLink>
              </>
            )}
          </nav>
        </div>
      </header>

      {user && (
        <div className="membership-strip">
          <div className="membership-inner">
            <span>
              Signed in as <strong>{user.email}</strong>
            </span>
            <Link to="/account">Manage account</Link>
          </div>
        </div>
      )}

      <main id="main-content">
        <Outlet />
      </main>

      <footer className="site-footer">
        <div className="footer-inner">
          <div className="footer-brand-block">
            <p className="footer-brand">◈ Libra</p>
            <p>A digital library for borrowing, browsing and keeping up with your reading.</p>
          </div>
          <div className="footer-links">
            <Link to="/search">Search the catalog</Link>
            <Link to="/bookings">My bookings</Link>
            <Link to="/orders">My orders</Link>
            <Link to="/account">Account</Link>
          </div>
          <p className="footer-note">
            Book metadata via the Google Books API when available. Built with React, Node.js and
            MongoDB.
          </p>
        </div>
      </footer>
    </div>
  );
}