import test from 'node:test';
import assert from 'node:assert/strict';

import { getNewsViewState } from '../src/utils/newsViewState.js';

test('loading takes precedence before a request finishes', () => {
  assert.equal(getNewsViewState({ loading: true, error: '', articleCount: 0 }), 'loading');
});

test('error displays after loading ends', () => {
  assert.equal(getNewsViewState({ loading: false, error: 'Provider failed', articleCount: 0 }), 'error');
});

test('empty only displays after a successful zero-result request', () => {
  assert.equal(getNewsViewState({ loading: false, error: '', articleCount: 0 }), 'empty');
});

test('ready displays when articles are available', () => {
  assert.equal(getNewsViewState({ loading: false, error: '', articleCount: 3 }), 'ready');
});

test('loading still wins if stale articles are present during refresh', () => {
  assert.equal(getNewsViewState({ loading: true, error: '', articleCount: 3 }), 'loading');
});

test('stale flag is only honored when the server explicitly sets it', async () => {
  const { isStaleFeed } = await import('../src/utils/newsViewState.js');
  assert.equal(isStaleFeed({ stale: true }), true);
  assert.equal(isStaleFeed({ cached: true }), false);
  assert.equal(isStaleFeed(null), false);
});

test('page resets to 1 as soon as the feed changes', async () => {
  const { feedKeyFor, resolvePage } = await import('../src/utils/newsViewState.js');
  const gaming = feedKeyFor('Technology', undefined);
  const state = { feedKey: gaming, page: 3 };
  assert.equal(resolvePage(state, gaming), 3);
  assert.equal(resolvePage(state, feedKeyFor('Sports', undefined)), 1);
  assert.equal(resolvePage(state, feedKeyFor(undefined, 'nvidia')), 1);
  assert.equal(resolvePage(null, gaming), 1);
  assert.equal(resolvePage({ feedKey: gaming, page: 0 }, gaming), 1);
});

test('an empty later page offers a way back to page 1, the first page does not', async () => {
  const { getEmptyStateCopy } = await import('../src/utils/newsViewState.js');
  const later = getEmptyStateCopy(3);
  assert.equal(later.canReset, true);
  assert.match(later.message, /page 3/);
  const first = getEmptyStateCopy(1);
  assert.equal(first.canReset, false);
  assert.equal(first.title, 'No stories found');
});

test('the older-stories notice appears when a later page is older saved stories, and then stays', async () => {
  const { showsOlderStories } = await import('../src/utils/newsViewState.js');
  assert.equal(showsOlderStories(false, { stale: true }), true);
  assert.equal(showsOlderStories(true, { cached: false }), true);
  assert.equal(showsOlderStories(false, { cached: true }), false);
});
