import ReactDOM from 'react-dom/client';
import type { ComponentType } from 'react';
import { createBrowserRouter, Navigate, RouterProvider } from 'react-router-dom';
import './index.css';

import App from './App';
import ErrorPage from './pages/ErrorPage';
import DailyByte from './pages/DailyByte';
import KeepSearchRedirect from './components/KeepSearchRedirect';
// Creative-Design-Reviewer looks: every rule hangs off an html[data-cdr-db-*] switch the reviewer sets.
// Nothing sets them in the app, so the page renders exactly as today.
import './remix/remix.css';

// Home (the gaming and tech hubs) ships in the first bundle; other pages load with their route.
const lazyPage = (load: () => Promise<{ default: ComponentType }>) => async () => ({
  Component: (await load()).default,
});

const router = createBrowserRouter([
  {
    path: '/',
    element: <App />,
    errorElement: <ErrorPage />,
    // Opening a lazy page directly: stay blank for the moment its chunk takes to arrive.
    hydrateFallbackElement: <></>,
    children: [
      { index: true, element: <DailyByte /> },
      { path: 'login', lazy: lazyPage(() => import('./pages/Login')) },
      { path: 'signup', lazy: lazyPage(() => import('./pages/SignUp')) },
      // Gaming used to live at /dailybyte; it is the home page now. Old links keep their search.
      { path: 'dailybyte', element: <KeepSearchRedirect to="/" /> },
      { path: 'saved', lazy: lazyPage(() => import('./pages/Saved')) },
      // Old general-news pages from the original class project: Daily Bytes is gaming + tech now.
      { path: 'entertainment', element: <Navigate to="/" replace /> },
      { path: 'sports', element: <Navigate to="/" replace /> },
      { path: 'health', element: <Navigate to="/" replace /> },
      { path: 'trending', lazy: lazyPage(() => import('./pages/Trending')) },
      // Daily Horoscope was removed (Bryen, 2026-12-02); old links land on the gaming hub.
      { path: 'horoscope', element: <Navigate to="/" replace /> },
      { path: 'tech', element: <DailyByte key="tech" hub="tech" /> },
      { path: 'technology', element: <Navigate to="/tech" replace /> },
    ],
  },
]);

const rootElement = document.getElementById('root');
if (rootElement) {
  ReactDOM.createRoot(rootElement).render(<RouterProvider router={router} />);
}
