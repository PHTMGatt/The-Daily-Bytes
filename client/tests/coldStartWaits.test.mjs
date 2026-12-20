import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const src = (path) => readFileSync(new URL(`../src/${path}`, import.meta.url), 'utf8');

// While the free-plan server wakes up, sign-in and the saved list used to wait with no limit.
test('sign-in and saved-story requests end with a timeout instead of waiting forever', () => {
  for (const file of ['api/authAPI.ts', 'api/savedArticlesAPI.ts']) {
    const code = src(file);
    assert.match(code, /fetchWithTimeout\(/, `${file} uses the timeout`);
    assert.doesNotMatch(code, /[^.\w]fetch\(/, `${file} has no bare fetch left`);
  }
});

test('sign-in, sign-up and Saved explain a slow wake-up instead of only spinning', () => {
  for (const file of ['pages/Login.tsx', 'pages/SignUp.tsx', 'pages/Saved.tsx']) {
    const code = src(file);
    assert.match(code, /useSlowNotice\(/, `${file} watches for a slow wait`);
    assert.match(code, /SLOW_WAIT_TEXT/, `${file} shows the waking note`);
  }
});

test('the timeout message fits every request, not only the news', async () => {
  const { RequestTimeoutError } = await import('../src/utils/requestTimeout.js');
  assert.doesNotMatch(new RequestTimeoutError().message, /news/i);
});
