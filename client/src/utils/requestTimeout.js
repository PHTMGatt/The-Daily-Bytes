// The live API sleeps on Render's free plan and takes about 45 s to wake. Without a limit, a request
// that never answers left the page on "Loading…" forever; now it ends with an error and Try again.
export const DEFAULT_TIMEOUT_MS = 75_000;

/** After this long, the loading card explains the wait instead of only spinning. */
export const SLOW_NOTICE_MS = 6_000;

export class RequestTimeoutError extends Error {
  constructor() {
    super('The news server took too long to answer. Try again in a moment.');
    this.name = 'RequestTimeoutError';
  }
}

export const fetchWithTimeout = async (url, init = {}, { ms = DEFAULT_TIMEOUT_MS, fetchImpl = fetch } = {}) => {
  const controller = new AbortController();
  let timedOut = false;
  const timer = setTimeout(() => {
    timedOut = true;
    controller.abort();
  }, ms);

  try {
    return await fetchImpl(url, { ...init, signal: controller.signal });
  } catch (error) {
    if (timedOut) throw new RequestTimeoutError();
    throw error;
  } finally {
    clearTimeout(timer);
  }
};
