import { useEffect, useLayoutEffect, useState } from 'react';
import './App.css';
import Navbar from './components/Navbar';
import SideNav from './components/SideNav';
import AccountBanner from './components/AccountBanner';
import SaveToast from './components/SaveToast';
import { Outlet, useLocation, useNavigationType } from 'react-router-dom';
import { pageTitle } from './utils/pageTitle.js';
import { takeSaveNotice } from './utils/pendingSave.js';

function App() {
  const { pathname, search } = useLocation();
  const navigationType = useNavigationType();
  // A story saved while signing in: say what came of it on the page the reader comes back to.
  const [saveNotice, setSaveNotice] = useState(takeSaveNotice);

  useEffect(() => {
    document.title = pageTitle(pathname, search);
  }, [pathname, search]);

  // A new page opens at its top, not as far down as the last one was. Back, Forward and reloads ("POP") are left to the
  // browser, which waits for the stories before it goes back to the reader's place.
  useLayoutEffect(() => {
    if (navigationType !== 'POP') window.scrollTo(0, 0);
    // Only for another page: a new topic or search on the same one is not a move.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [pathname]);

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
    </div>
  );
}

export default App;
