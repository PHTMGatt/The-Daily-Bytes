import ReactDOM from 'react-dom/client';
import type { ComponentType } from 'react';
import { createBrowserRouter, Navigate, RouterProvider } from 'react-router-dom';
import './index.css';

import App from './App';
import KeepSearchRedirect from './components/KeepSearchRedirect';
import ErrorPage from './pages/ErrorPage';
import DailyByte from './pages/DailyByte';
import Home from './pages/Home';

// Featured (the landing page) and the gaming and tech hubs ship in the first bundle; other pages load with their route.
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
      // Featured is the landing page; an old /?q=... search link opens it in Games.
      { index: true, element: <Home /> },
      { path: 'games', element: <DailyByte key="gaming" /> },
      { path: 'login', lazy: lazyPage(() => import('./pages/Login')) },
      { path: 'signup', lazy: lazyPage(() => import('./pages/SignUp')) },
      { path: 'forgot-password', lazy: lazyPage(() => import('./pages/ForgotPassword')) },
      { path: 'reset-password', lazy: lazyPage(() => import('./pages/ResetPassword')) },
      { path: 'verify-email', lazy: lazyPage(() => import('./pages/VerifyEmail')) },
      { path: 'privacy', lazy: lazyPage(() => import('./pages/Privacy')) },
      { path: 'delete-account', lazy: lazyPage(() => import('./pages/DeleteAccount')) },
      // Gaming used to live at /dailybyte; it is /games now. Old links keep their search.
      { path: 'dailybyte', element: <KeepSearchRedirect to="/games" /> },
      { path: 'saved', lazy: lazyPage(() => import('./pages/Saved')) },
      // Old general-news pages from the original class project: Daily Bytes is gaming + tech now.
      { path: 'entertainment', element: <Navigate to="/" replace /> },
      { path: 'sports', element: <Navigate to="/" replace /> },
      { path: 'health', element: <Navigate to="/" replace /> },
      { path: 'trending', lazy: lazyPage(() => import('./pages/Trending')) },
      // Daily Horoscope was removed (Bryen, 2026-12-02); old links land on Featured.
      { path: 'horoscope', element: <Navigate to="/" replace /> },
      { path: 'tech', element: <DailyByte key="tech" hub="tech" /> },
      { path: 'technology', element: <Navigate to="/tech" replace /> },
      { path: '*', element: <ErrorPage /> },
    ],
  },
]);

const rootElement = document.getElementById('root');
if (rootElement) {
  ReactDOM.createRoot(rootElement).render(<RouterProvider router={router} />);
}
