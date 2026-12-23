import { useEffect, useState } from 'react';
import './App.css';
import Navbar from './components/Navbar';
import SideNav from './components/SideNav';
import AccountBanner from './components/AccountBanner';
import SaveToast from './components/SaveToast';
import { Outlet, ScrollRestoration, useLocation } from 'react-router-dom';
import { pageTitle } from './utils/pageTitle.js';
import { takeSaveNotice } from './utils/pendingSave.js';

function App() {
  const { pathname, search } = useLocation();
  // A story saved while signing in: say what came of it on the page the reader comes back to.
  const [saveNotice, setSaveNotice] = useState(takeSaveNotice);

  useEffect(() => {
    document.title = pageTitle(pathname, search);
  }, [pathname, search]);

  return (
    <div className="app-shell">
      <a className="skip-link" href="#main-content">Skip to main content</a>
      <Navbar />
      <SideNav />
      <main className="app-main" id="main-content" tabIndex={-1}>
        <AccountBanner />
        <SaveToast message={saveNotice} onDone={() => setSaveNotice('')} />
        <Outlet />
      </main>
      {/* A new page opens at its top, not as far down as the last one was. */}
      <ScrollRestoration />
    </div>
  );
}

export default App;
