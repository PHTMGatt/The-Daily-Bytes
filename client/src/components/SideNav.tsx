import { Link, useLocation } from 'react-router-dom';
import { FaGamepad } from 'react-icons/fa';
import { FiBookmark, FiClock, FiCpu } from 'react-icons/fi';
import './SideNav.css';

const navItems = [
  // The two hubs open on their combined feed; single games and parts are chips inside them.
  { label: 'Games', to: '/', icon: FaGamepad },
  { label: 'Tech', to: '/tech', icon: FiCpu },
  { label: 'Latest', to: '/trending', icon: FiClock },
  { label: 'Saved', to: '/saved', icon: FiBookmark },
];

const SideNav = () => {
  const { pathname } = useLocation();

  return (
    <aside className="sidenav" aria-label="Primary navigation">
      <nav className="sidenav-links">
        {navItems.map((item) => {
          const Icon = item.icon;
          return (
            <Link
              to={item.to}
              aria-label={item.label}
              aria-current={pathname === item.to ? 'page' : undefined}
              key={item.label}
              className={`sidenav-link ${pathname === item.to ? 'active' : ''}`}
            >
              <Icon className="sidenav-icon" aria-hidden="true" />
              <span>{item.label}</span>
            </Link>
          );
        })}
      </nav>

      <div className="sidenav-note">
        <span />
        <p>Games. Gear.<br />Zero filler.</p>
      </div>
    </aside>
  );
};

export default SideNav;
