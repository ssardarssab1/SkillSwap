import { NavLink } from 'react-router-dom';
import './ClientSidebar.css';

const navLinks = [
  { label: 'Dashboard', to: '/client-dashboard', icon: 'fa-solid fa-grid-2' },
  { label: 'Projects', to: '/client-dashboard/projects', icon: 'fa-solid fa-briefcase' },
  { label: 'Messages', to: '/client-dashboard/messages', icon: 'fa-regular fa-comments' },
  { label: 'Payments', to: '/client-dashboard/payments', icon: 'fa-solid fa-credit-card' },
  { label: 'Profile', to: '/client-dashboard/profile', icon: 'fa-regular fa-user' },
];

const ClientSidebar = () => {
  return (
    <aside className="client-sidebar">
      <div className="sidebar-brand">
        <div className="brand-mark">CS</div>
        <div>
          <div className="sidebar-title">Client Workspace</div>
          <div className="sidebar-subtitle">Manage your projects</div>
        </div>
      </div>
      <nav>
        <ul>
          {navLinks.map((link) => (
            <li key={link.to}>
              <NavLink
                to={link.to}
                end={link.to === '/client-dashboard'}
                className={({ isActive }) => (isActive ? 'active' : '')}
              >
                <span className="sidebar-icon">
                  <i className={link.icon}></i>
                </span>
                <span className="sidebar-label">{link.label}</span>
              </NavLink>
            </li>
          ))}
        </ul>
      </nav>
    </aside>
  );
};

export default ClientSidebar;

