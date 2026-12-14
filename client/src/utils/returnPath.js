/** The page to open after signing in: where the reader came from on this site, or Games. */
export const returnPath = (state) => {
  const from = state?.from;
  if (typeof from !== 'string' || !from.startsWith('/')) return '/';
  const here = 'http://daily.bytes';
  const url = new URL(from, here);
  if (url.origin !== here || /^\/(login|signup)\b/.test(url.pathname)) return '/';
  return url.pathname + url.search;
};
