import test from 'node:test';
import assert from 'node:assert/strict';

import { returnPath } from '../src/utils/returnPath.js';

test('signing in goes back to the feed, search or page it started from', () => {
  assert.equal(returnPath({ from: '/?q=Elden%20Ring' }), '/?q=Elden%20Ring');
  assert.equal(returnPath({ from: '/saved' }), '/saved');
});

test('without a page to go back to it opens Games', () => {
  for (const state of [null, undefined, {}, { from: 5 }, { from: '' }, { from: '/login' }, { from: '/signup?x=1' }]) {
    assert.equal(returnPath(state), '/');
  }
});

test('it never leaves this site', () => {
  for (const from of ['https://evil.test', '//evil.test', '/\\\\evil.test', '/\\evil.test', 'javascript:alert(1)', '/\t/evil.test', '/\n/evil.test']) {
    assert.equal(returnPath({ from }), '/', JSON.stringify(from));
  }
});
