import test from 'node:test';
import assert from 'node:assert/strict';

import { watchAccount } from '../src/utils/accountWatch.js';

test('an open tab notices a sign-out or another reader, once each', () => {
  const tab = new EventTarget();
  let token = 'reader A';
  const seen = [];
  const stop = watchAccount(() => token, () => seen.push(token), tab);
  const happens = (type) => tab.dispatchEvent(new Event(type));

  happens('storage'); // something else was stored, such as the theme
  happens('focus');
  assert.deepEqual(seen, []);

  token = '';
  happens('storage');
  happens('focus');
  assert.deepEqual(seen, ['']);

  // A sleeping tab can miss the storage event, so coming back to it checks too.
  token = 'reader B';
  happens('focus');
  token = 'reader C';
  happens('pageshow');
  assert.deepEqual(seen, ['', 'reader B', 'reader C']);

  // This page itself: a guest hour that ended, a deleted account.
  token = '';
  happens('daily-bytes-account');
  assert.deepEqual(seen, ['', 'reader B', 'reader C', '']);

  stop();
  token = 'reader D';
  ['storage', 'focus', 'pageshow', 'daily-bytes-account'].forEach(happens);
  assert.equal(seen.length, 4);
});
