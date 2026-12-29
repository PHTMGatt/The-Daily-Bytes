// Calls `onChange` when the reader signed out or somebody else signed in, in another tab or by this page itself
// (`daily-bytes-account`: a guest hour that ended, a deleted account). Returns a function that stops watching.
// Browsers report that with a storage event, but a sleeping tab can miss it, so coming back to the tab checks too.
export const watchAccount = (getToken, onChange, tab = window) => {
  let known = getToken();
  const check = () => {
    const token = getToken();
    if (token === known) return;
    known = token;
    onChange();
  };
  const events = ['storage', 'focus', 'pageshow', 'daily-bytes-account'];
  events.forEach((type) => tab.addEventListener(type, check));
  return () => events.forEach((type) => tab.removeEventListener(type, check));
};
