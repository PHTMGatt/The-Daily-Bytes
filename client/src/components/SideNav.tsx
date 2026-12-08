import { Link, useLocation } from 'react-router-dom';
import { FaGamepad } from 'react-icons/fa';
import { FiBookmark, FiCpu, FiTrendingUp } from 'react-icons/fi';
import './SideNav.css';

// Games is the home page. Each hub opens on its combined "mine" feed; single games / parts are
// chips inside the hub, so the hub's tab stays lit for every chip.
const navItems = [
  { label: 'Games', to: '/', hub: '/', icon: FaGamepad },
  { label: 'Tech', to: '/tech', hub: '/tech', icon: FiCpu },
  { label: 'Trending', to: '/trending', icon: FiTrendingUp },
  { label: 'Saved', to: '/saved', icon: FiBookmark },
];

const SideNav = () => {
  const location = useLocation();

  // A hub stays highlighted for its combined feed and for every chip opened inside it.
  const isActive = (to: string, hub?: string) => {
    if (hub) return location.pathname === hub;
    return location.pathname === to;
  };

  return (
    <aside className="sidenav">
      <nav className="sidenav-links" aria-label="Primary navigation">
        {navItems.map((item) => {
          const Icon = item.icon;
          return (
            <Link
              to={item.to}
              aria-current={isActive(item.to, item.hub) ? 'page' : undefined}
              key={item.label}
              className={`sidenav-link ${isActive(item.to, item.hub) ? 'active' : ''}`}
            >
              <Icon className="sidenav-icon" aria-hidden="true" />
              <span>{item.label}</span>
            </Link>
          );
        })}
      <span className="edition-date">{new Intl.DateTimeFormat(undefined, {weekday: 'short', month: 'short', day: 'numeric', year: 'numeric'}).format(new Date())}</span>
      </nav>

    </aside>
  );
};

export default SideNav;
