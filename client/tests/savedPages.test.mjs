import test from 'node:test';
import assert from 'node:assert/strict';

import { loadSavedPages } from '../src/utils/savedPages.js';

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
