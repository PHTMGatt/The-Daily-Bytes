import test from 'node:test';
import assert from 'node:assert/strict';

import { pageTitle } from '../src/utils/pageTitle.js';

test('each page names its tab, and a search names what was searched', () => {
  assert.equal(pageTitle('/', ''), 'Daily Bytes: gaming and tech news');
  assert.equal(pageTitle('/', '?q=Elden%20Ring'), 'Elden Ring · Daily Bytes');
  assert.equal(pageTitle('/tech', ''), 'Tech · Daily Bytes');
  assert.equal(pageTitle('/tech/', '?q=RAM%20prices'), 'RAM prices · Daily Bytes');
  assert.equal(pageTitle('/saved', ''), 'Saved stories · Daily Bytes');
  assert.equal(pageTitle('/nope', ''), 'Page not found · Daily Bytes');
});
