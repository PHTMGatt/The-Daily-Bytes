import { watchAccount } from './accountWatch.js';

// The server writes addresses the standard way, so `café` in a feed comes back as `caf%C3%A9`.
export const savedUrlKey = (url) => {
  try {
    return new URL(url).href;
  } catch {
    return url;
  }
};

// Keeps the "Saved" marks in a feed those of the reader who is signed in now: loads them, and when another tab signs
// out or signs in as somebody else, clears them at once and loads the new reader's. Returns a function that stops.
export const followSavedMarks = ({ account, load, show, onAccountChange, tab = window }) => {
  let latest = 0;
  const refresh = () => {
    latest += 1;
    const current = latest;
    // An answer for the last reader can still arrive after the switch.
    const showCurrent = (urls) => { if (current === latest) show(new Set(urls.map(savedUrlKey))); };
    show(new Set());
    if (account.loggedIn()) load().then(showCurrent).catch(() => showCurrent([]));
  };
  refresh();
  const stopWatching = watchAccount(() => account.getToken(), () => {
    onAccountChange();
    refresh();
  }, tab);
  return () => {
    latest += 1;
    stopWatching();
  };
};
