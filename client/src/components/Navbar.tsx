import { FormEvent, useEffect, useRef, useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { FiArrowRight, FiLogOut, FiMoon, FiSearch, FiSun, FiUser } from 'react-icons/fi';
import { watchAccount } from '../utils/accountWatch.js';
import auth from '../utils/auth';
import { getNavigationSearchValue, getSearchTargetPath } from '../utils/navigationSearch';
import { nextHeaderHidden } from '../utils/feedLayout.js';
import { recordSearch } from '../utils/tasteStore';
import { useIsPhone } from '../utils/useIsPhone';
import './Navbar.css';

const Navbar = () => {
  const location = useLocation();
  const navigate = useNavigate();
  const [loginCheck, setLoginCheck] = useState(auth.loggedIn());
  const [search, setSearch] = useState(() => getNavigationSearchValue(location.search));
  const searchRef = useRef<HTMLInputElement>(null);
  const isPhone = useIsPhone();
  const [theme, setTheme] = useState<'light' | 'dark'>(() => {
    // Blocked storage throws: the site still opens, in the dark default.
    try { return localStorage.getItem('theme') === 'light' ? 'light' : 'dark'; } catch { return 'dark'; }
  });

  useEffect(() => {
    setLoginCheck(auth.loggedIn());
    setSearch(getNavigationSearchValue(location.search));
  }, [location.pathname, location.search]);

  // Another tab can sign in or out.
  useEffect(() => watchAccount(() => auth.getToken(), () => setLoginCheck(auth.loggedIn())), []);

  // Phones: the header slides away while reading down and comes back on any scroll up.
  const [hidden, setHidden] = useState(false);
  const lastY = useRef(0);
  useEffect(() => {
    let frame = 0;
    const onScroll = () => {
      cancelAnimationFrame(frame);
      frame = requestAnimationFrame(() => {
        const y = window.scrollY;
        setHidden((current) => nextHeaderHidden(lastY.current, y, current));
        lastY.current = y;
      });
    };
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => {
      window.removeEventListener('scroll', onScroll);
      cancelAnimationFrame(frame);
    };
  }, []);

  useEffect(() => {
    setHidden(false);
  }, [location.pathname, location.search]);

  useEffect(() => {
    document.body.classList.toggle('dark', theme === 'dark');
    document.body.classList.toggle('light', theme === 'light');
    try { localStorage.setItem('theme', theme); } catch { /* not remembered */ }
  }, [theme]);

  const handleSearch = (event: FormEvent) => {
    event.preventDefault();
    const query = search.trim();
    if (!query) return;
    recordSearch(query);
    // Puts the on-screen keyboard away, which would cover the results.
    if (isPhone) searchRef.current?.blur();
    navigate(`${getSearchTargetPath(location.pathname)}?q=${encodeURIComponent(query)}`);
  };

  return (
    <header className={`navbar${hidden ? ' navbar-hidden' : ''}`} onFocusCapture={() => setHidden(false)}>
      <div className="navbar-inner">
        <Link className="brand-lockup" to="/" aria-label="Daily Bytes home">
          <span className="brand-name">Daily <strong>Bytes</strong></span>
          <span className="brand-tagline">Games. Hardware. Tech.</span>
        </Link>

        <form className="nav-search" onSubmit={handleSearch} role="search">
          <FiSearch className="nav-search-icon" aria-hidden="true" />
          <input
            ref={searchRef}
            value={search}
            onChange={(event) => setSearch(event.target.value)}
            placeholder="Search games, GPUs, RAM, hardware..."
            aria-label="Search Daily Bytes"
          />
          <button type="submit" aria-label="Search">
            <FiArrowRight aria-hidden="true" />
          </button>
        </form>

        <div className="nav-actions">
          <button
            className="theme-icon-button"
            type="button"
            onClick={() => setTheme(theme === 'dark' ? 'light' : 'dark')}
            aria-label={`Switch to ${theme === 'dark' ? 'light' : 'dark'} mode`}
          >
            {theme === 'dark' ? <FiMoon /> : <FiSun />}
          </button>

          {loginCheck ? (
            <button
              className="account-button"
              type="button"
              aria-label="Log out"
              onClick={() => {
                // A guest pass cannot be signed in to again.
                if (auth.isGuest() && !window.confirm('Log out? Any stories you saved as a guest will be gone.')) return;
                auth.logout();
                setLoginCheck(false);
              }}
            >
              <FiLogOut />
              <span>Log out</span>
            </button>
          ) : (
            <Link className="account-button" to="/login" state={{ from: location.pathname + location.search }} aria-label="Sign in">
              <FiUser />
              <span>Sign in</span>
            </Link>
          )}
        </div>
      </div>
    </header>
  );
};

export default Navbar;
