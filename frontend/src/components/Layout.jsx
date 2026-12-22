import { useState } from 'react';
import { NavLink, Outlet, useNavigate } from 'react-router-dom';
import {
  Activity,
  AlertTriangle,
  ExternalLink,
  LayoutDashboard,
  LogOut,
  Menu,
  Server,
  X,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext.jsx';
import { initials } from '../utils/format.js';

export function Layout() {
  const { user, logout } = useAuth();
  const navigate = useNavigate();
  const [drawerOpen, setDrawerOpen] = useState(false);

  const handleLogout = () => {
    logout();
    navigate('/login');
  };

  const closeDrawer = () => setDrawerOpen(false);

  return (
    <div className="app-shell">
      <header className="mobile-topbar">
        <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
          <span className="brand-mark">
            <Activity size={16} />
          </span>
          <span className="brand-name">OpsPulse</span>
        </div>
        <button
          type="button"
          className="btn btn-ghost btn-icon"
          aria-label="Toggle navigation"
          onClick={() => setDrawerOpen((prev) => !prev)}
        >
          {drawerOpen ? <X size={20} /> : <Menu size={20} />}
        </button>
      </header>

      <div
        className={`sidebar-backdrop ${drawerOpen ? 'open' : ''}`}
        onClick={closeDrawer}
        aria-hidden="true"
      />

      <aside className={`sidebar ${drawerOpen ? 'open' : ''}`}>
        <div className="sidebar-brand">
          <div className="brand-mark" aria-hidden="true">
            <Activity size={17} />
          </div>
          <div>
            <span className="brand-name">OpsPulse</span>
            <span className="brand-sub">Cloud Incident Tracker</span>
          </div>
        </div>

        <nav className="sidebar-nav" aria-label="Primary navigation">
          <div className="nav-section-label">Workspace</div>
          <NavLink
            to="/"
            end
            onClick={closeDrawer}
            className={({ isActive }) => `nav-link ${isActive ? 'active' : ''}`}
          >
            <LayoutDashboard size={17} />
            Dashboard
          </NavLink>
          <NavLink
            to="/incidents"
            onClick={closeDrawer}
            className={({ isActive }) => `nav-link ${isActive ? 'active' : ''}`}
          >
            <AlertTriangle size={17} />
            Incidents
          </NavLink>
          <NavLink
            to="/services"
            onClick={closeDrawer}
            className={({ isActive }) => `nav-link ${isActive ? 'active' : ''}`}
          >
            <Server size={17} />
            Services
          </NavLink>

          <div className="nav-section-label" style={{ marginTop: 12 }}>
            External
          </div>
          <NavLink to="/status" onClick={closeDrawer} className="nav-link">
            <ExternalLink size={17} />
            Public Status Board
          </NavLink>
        </nav>

        <div className="sidebar-footer">
          <div className="user-chip">
            <div className="user-avatar" aria-hidden="true">
              {initials(user?.name)}
            </div>
            <div className="user-meta">
              <div className="user-name">{user?.name || 'Engineer'}</div>
              <div className="user-email">{user?.email || ''}</div>
            </div>
          </div>
          <button
            type="button"
            className="btn btn-ghost btn-icon"
            onClick={handleLogout}
            title="Sign out"
            aria-label="Sign out"
          >
            <LogOut size={16} />
          </button>
        </div>
      </aside>

      <main className="app-main">
        <div className="page-container">
          <Outlet />
        </div>
      </main>
    </div>
  );
}
