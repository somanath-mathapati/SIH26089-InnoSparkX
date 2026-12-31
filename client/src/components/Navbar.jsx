import { useState } from 'react';
import { Link, NavLink, useNavigate } from 'react-router-dom';
import { Menu, X, LogOut, LayoutDashboard } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import BrandMark from './BrandMark';

export default function Navbar() {
  const { user, isAuthenticated, homePath, logout } = useAuth();
  const [mobileOpen, setMobileOpen] = useState(false);
  const navigate = useNavigate();

  const handleLogout = () => {
    logout();
    setMobileOpen(false);
    navigate('/');
  };

  const initials = (user?.name || 'G')
    .split(' ')
    .filter(Boolean)
    .slice(0, 2)
    .map((p) => p[0].toUpperCase())
    .join('');

  return (
    <header className="navbar">
      <div className="container navbar-inner">
        <Link to="/" className="brand-link" onClick={() => setMobileOpen(false)}>
          <span className="brand-mark">
            <BrandMark size={20} />
          </span>
          <span className="brand-meta">
            <span>Gig Services</span>
            <span className="brand-sub">Cooperative Platform</span>
          </span>
        </Link>

        <nav className="nav-links" aria-label="Primary navigation">
          <NavLink to="/" end className={({ isActive }) => `nav-link${isActive ? ' active' : ''}`}>
            Home
          </NavLink>
          <a href="/#services" className="nav-link">
            Services
          </a>
          <a href="/#ledger-model" className="nav-link">
            90 / 6 / 4 Model
          </a>
          {isAuthenticated && (
            <NavLink
              to={homePath}
              className={({ isActive }) => `nav-link${isActive ? ' active' : ''}`}
            >
              {user.role === 'admin'
                ? 'Admin Console'
                : user.role === 'worker'
                  ? 'Worker Portal'
                  : 'My Bookings'}
            </NavLink>
          )}
        </nav>

        <div className="nav-actions">
          {isAuthenticated ? (
            <>
              <Link to={homePath} className="nav-user-pill" title={`Open ${user.role} dashboard`}>
                <span className="nav-avatar">{initials}</span>
                <span>{user.name.split(' ')[0]}</span>
                <span className="badge badge-teal" style={{ textTransform: 'capitalize' }}>
                  {user.role}
                </span>
              </Link>
              <button
                type="button"
                className="btn btn-secondary btn-sm"
                onClick={handleLogout}
                id="nav-logout-btn"
              >
                <LogOut size={15} /> Sign Out
              </button>
            </>
          ) : (
            <>
              <Link to="/login" className="btn btn-ghost btn-sm" id="nav-login-link">
                Sign In
              </Link>
              <Link to="/register" className="btn btn-primary btn-sm" id="nav-register-link">
                Join Gig Services
              </Link>
            </>
          )}
        </div>

        <button
          type="button"
          className="nav-mobile-toggle"
          onClick={() => setMobileOpen((prev) => !prev)}
          aria-label="Toggle navigation menu"
          aria-expanded={mobileOpen}
        >
          {mobileOpen ? <X size={20} /> : <Menu size={20} />}
        </button>
      </div>

      <div className={`nav-mobile-drawer${mobileOpen ? ' open' : ''}`}>
        <Link to="/" className="nav-link" onClick={() => setMobileOpen(false)}>
          Home
        </Link>
        <a href="/#services" className="nav-link" onClick={() => setMobileOpen(false)}>
          Services
        </a>
        <a href="/#ledger-model" className="nav-link" onClick={() => setMobileOpen(false)}>
          90 / 6 / 4 Model
        </a>
        {isAuthenticated ? (
          <>
            <Link to={homePath} className="btn btn-primary btn-sm" onClick={() => setMobileOpen(false)}>
              <LayoutDashboard size={15} /> Open {user.role} Portal
            </Link>
            <button type="button" className="btn btn-secondary btn-sm" onClick={handleLogout}>
              <LogOut size={15} /> Sign Out ({user.name.split(' ')[0]})
            </button>
          </>
        ) : (
          <>
            <Link to="/login" className="btn btn-secondary btn-sm" onClick={() => setMobileOpen(false)}>
              Sign In
            </Link>
            <Link to="/register" className="btn btn-primary btn-sm" onClick={() => setMobileOpen(false)}>
              Join Gig Services
            </Link>
          </>
        )}
      </div>
    </header>
  );
}
