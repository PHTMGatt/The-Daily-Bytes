import { Link, useLocation } from 'react-router-dom';
import { FaGamepad } from 'react-icons/fa';
import { FiBookmark, FiClock, FiCpu, FiStar } from 'react-icons/fi';
import './SideNav.css';

// Featured is the landing page. Order frozen (Bryen 2026-12-21): Featured, Games, Tech, Latest, Saved. Each hub opens on its
// combined "mine" feed; single games / parts are chips inside the hub, so the hub's tab stays lit for every chip.
const navItems = [
  { label: 'Featured', to: '/', icon: FiStar },
  { label: 'Games', to: '/games', hub: '/games', icon: FaGamepad },
  { label: 'Tech', to: '/tech', hub: '/tech', icon: FiCpu },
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
