import test from 'node:test';
import assert from 'node:assert/strict';

import { fetchWithTimeout, RequestTimeoutError, SLOW_NOTICE_MS } from '../src/utils/requestTimeout.js';

// A fetch that never answers until its signal aborts, like a server that is still waking up.
const hangingFetch = (_url, init) => new Promise((_resolve, reject) => {
  init.signal.addEventListener('abort', () => reject(Object.assign(new Error('aborted'), { name: 'AbortError' })));
});

test('a request that never answers ends with a clear timeout error instead of loading forever', async () => {
  await assert.rejects(
    fetchWithTimeout('/api/news', {}, { ms: 20, fetchImpl: hangingFetch }),
    (error) => error instanceof RequestTimeoutError && /took too long/i.test(error.message),
  );
});

test('a quick answer comes back untouched', async () => {
  const reply = { ok: true };
  const result = await fetchWithTimeout('/api/news', { headers: { a: 'b' } }, {
    ms: 1000,
    fetchImpl: async (url, init) => {
      assert.equal(url, '/api/news');
      assert.deepEqual(init.headers, { a: 'b' });
      assert.ok(init.signal, 'passes a signal so the request can be stopped');
      return reply;
    },
  });
  assert.equal(result, reply);
});

test('a network failure is told in plain words, not called a timeout', async () => {
  const offline = new TypeError('Failed to fetch');
  await assert.rejects(
    fetchWithTimeout('/api/news', {}, { ms: 1000, fetchImpl: async () => { throw offline; } }),
    (error) => !(error instanceof RequestTimeoutError) && error.cause === offline && /check your connection/i.test(error.message) && !/fetch/i.test(error.message),
  );
});

test('the timer is cleared after an answer, so nothing fires later', async () => {
  let aborted = false;
  await fetchWithTimeout('/api/news', {}, {
    ms: 15,
    fetchImpl: async (_url, init) => {
      init.signal.addEventListener('abort', () => { aborted = true; });
      return { ok: true };
    },
  });
  await new Promise((resolve) => setTimeout(resolve, 40));
  assert.equal(aborted, false);
});

test('the default wait covers a free-plan cold start, and the slow notice shows well before it', async () => {
  const { DEFAULT_TIMEOUT_MS } = await import('../src/utils/requestTimeout.js');
  assert.ok(DEFAULT_TIMEOUT_MS >= 60_000, 'a cold Render start takes about 45 s');
  assert.ok(SLOW_NOTICE_MS > 0 && SLOW_NOTICE_MS < 10_000);
});
