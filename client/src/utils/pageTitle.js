import { getNavigationSearchValue } from './navigationSearch.js';

const SITE = 'Daily Bytes';
const NAMES = {
  '/': '',
  '/games': 'Gaming',
  '/tech': 'Tech',
  '/trending': 'Trending',
  '/saved': 'Saved stories',
  '/login': 'Sign in',
  '/forgot-password': 'Forgot password',
  '/reset-password': 'New password',
  '/verify-email': 'Confirm email',
  '/privacy': 'Privacy',
  '/delete-account': 'Delete account',
  '/signup': 'Create account',
};

/** Names the browser tab, so tabs and history can be told apart. */
export const pageTitle = (pathname, search) => {
  const path = pathname.replace(/\/+$/, '').toLowerCase() || '/';
  const name = getNavigationSearchValue(search) || (NAMES[path] ?? 'Page not found');
  return name ? `${name} · ${SITE}` : `${SITE}: gaming and tech news`;
};
