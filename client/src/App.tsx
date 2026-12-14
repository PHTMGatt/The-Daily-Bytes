import { useEffect } from 'react';
import './App.css';
import Navbar from './components/Navbar';
import SideNav from './components/SideNav';
import { Outlet, useLocation } from 'react-router-dom';
import { pageTitle } from './utils/pageTitle.js';

function App() {
  const { pathname, search } = useLocation();

  useEffect(() => {
    document.title = pageTitle(pathname, search);
  }, [pathname, search]);

  return (
    <div className="app-shell">
      <a className="skip-link" href="#main-content">Skip to main content</a>
      <Navbar />
      <SideNav />
      <main className="app-main" id="main-content" tabIndex={-1}>
        <Outlet />
      </main>
    </div>
  );
}

export default App;
