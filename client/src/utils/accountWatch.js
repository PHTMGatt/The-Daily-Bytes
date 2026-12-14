// Calls `onChange` when another tab signed out or signed in as somebody else. Returns a function that stops watching.
// Browsers report that with a storage event, but a sleeping tab can miss it, so coming back to the tab checks too.
export const watchAccount = (getToken, onChange, tab = window) => {
  let known = getToken();
  const check = () => {
    const token = getToken();
    if (token === known) return;
    known = token;
    onChange();
  };
  const events = ['storage', 'focus', 'pageshow'];
  events.forEach((type) => tab.addEventListener(type, check));
  return () => events.forEach((type) => tab.removeEventListener(type, check));
};
