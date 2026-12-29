/** The page to open after signing in: where the reader came from on this site, or the front page. */
export const returnPath = (state) => {
  const from = state?.from;
  if (typeof from !== 'string' || !from.startsWith('/')) return '/';
  const here = 'http://daily.bytes';
  let url;
  try {
    url = new URL(from, here);
  } catch {
    return '/';
  }
  if (url.origin !== here || /^\/(login|signup|forgot-password|reset-password|verify-email)\b/.test(url.pathname)) return '/';
  // Tidying an address can leave two slashes at the front, and a browser reads `//name` as another site.
  return url.pathname.startsWith('//') ? '/' : url.pathname + url.search;
};
