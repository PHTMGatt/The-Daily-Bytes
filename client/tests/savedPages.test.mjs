import test from 'node:test';
import assert from 'node:assert/strict';

import { loadSavedPages, savedStoryKey, savedStoryQuery } from '../src/utils/savedPages.js';

const server = (count, size = 50) => {
  const asked = [];
  const stories = Array.from({ length: count }, (_, i) => ({ id: `story ${i}` }));
  return {
    asked,
    stories,
    load: async (offset) => {
      asked.push(offset);
      return { articles: stories.slice(offset, offset + size), hasMore: stories.length > offset + size };
    },
  };
};

test('every saved story is loaded, in order, with no request too many', async () => {
  const { asked, stories, load } = server(120);
  assert.deepEqual(await loadSavedPages(load), stories);
  assert.deepEqual(asked, [0, 50, 100]);
  const empty = server(0);
  assert.deepEqual(await loadSavedPages(empty.load), []);
  assert.deepEqual(empty.asked, [0]);
});

test('a story saved in another tab while loading does not show a story twice', async () => {
  const { stories, load } = server(80);
  const loaded = await loadSavedPages(async (offset) => {
    const page = await load(offset);
    if (offset === 0) stories.unshift({ id: 'new' });
    return page;
  });
  assert.equal(loaded.length, 80);
  assert.equal(new Set(loaded.map(({ id }) => id)).size, 80);
});

test('a list that never ends stops by itself, and a failed page is reported', async () => {
  let calls = 0;
  await loadSavedPages(async () => { calls += 1; return { articles: [{ id: calls }], hasMore: true }; });
  assert.equal(calls, 40);
  await assert.rejects(loadSavedPages(async () => { throw new Error('offline'); }), /offline/);
});

test('after a rollback the older server sends no ids: every story still shows and can be removed', async () => {
  const stories = [1, 2, 3].map((n) => ({ url: `https://example.com/${n}?a=1&b=2`, title: `Story ${n}` }));
  const loaded = await loadSavedPages(async () => ({ articles: stories, hasMore: false }));
  assert.deepEqual(loaded, stories);
  assert.equal(new Set(loaded.map(savedStoryKey)).size, 3);
  assert.equal(savedStoryQuery(stories[0]), 'url=https%3A%2F%2Fexample.com%2F1%3Fa%3D1%26b%3D2');
});

test('a story with an id is named by it, even when its address is too long to send', () => {
  assert.equal(savedStoryKey({ id: 'abc', url: '' }), 'abc');
  assert.equal(savedStoryQuery({ id: 'abc', url: 'https://example.com/1' }), 'id=abc');
});

test('stories without ids are merged by address across pages, and removing one leaves the others', async () => {
  const stories = Array.from({ length: 5 }, (_, n) => ({ url: `https://example.com/${n}` }));
  const pages = [stories.slice(0, 3), stories.slice(2)];
  const loaded = await loadSavedPages(async () => ({ articles: pages.shift(), hasMore: pages.length > 0 }));
  assert.deepEqual(loaded, stories);
  assert.deepEqual(loaded.filter((story) => savedStoryKey(story) !== savedStoryKey(stories[1])), [stories[0], ...stories.slice(2)]);
});
