import test from 'node:test';
import assert from 'node:assert/strict';
import { loadSavedPages } from '../../client/src/utils/savedPages.js';
import { addOldSaves, call, db, oldSave, owned, saves } from './support/savedHarness.mjs';

test('a huge old reading list loads in small pages and nothing in it is changed', async () => {
  const huge = 'x'.repeat(90_000);
  addOldSaves(120, { title: huge, description: huge, source: huge, topic: huge, publishedAt: huge, image: `https://example.com/${huge}` });

  db.charactersSent = 0;
  const seen = [];
  let answer;
  do {
    answer = await call('GET', `/api/saved?offset=${seen.length}`);
    assert.equal(answer.status, 200);
    assert.ok(answer.text.length < 500_000, `one page is ${answer.text.length} characters`);
    seen.push(...answer.json.articles);
  } while (answer.json.hasMore);

  assert.ok(db.charactersSent < 1_500_000, `the database sent ${db.charactersSent} characters`);
  assert.deepEqual(seen.map((article) => article.url), Array.from({ length: 120 }, (_, i) => `https://example.com/old/${119 - i}`));
  assert.ok(seen.every((article) => article.title.length === 500 && article.description.length === 2000));
  assert.ok(seen.every((article) => article.image === ''), 'a cut-off picture address is left out');
  assert.ok(saves.docs.every((doc) => doc.title === huge && doc.description === huge), 'stored stories keep their full text');
});

test('normal stories come back whole, newest first, without internal fields', async () => {
  addOldSaves(2);
  const { json } = await call('GET', '/api/saved');
  assert.equal(json.hasMore, false);
  assert.deepEqual(json.articles.map(({ id, ...article }) => article), [1, 0].map((i) => {
    const { usernameNormalized, ...shown } = oldSave(i);
    return { ...shown, savedAt: shown.savedAt.toISOString() };
  }));
});

test('an old story whose address is too long to send is still listed and can be removed', async () => {
  saves.add(oldSave(1, { url: `https://example.com/${'y'.repeat(50_000)}` }));
  saves.add(oldSave(2, { usernameNormalized: 'somebody' }));
  const { json } = await call('GET', '/api/saved');
  assert.equal(json.articles.length, 1);
  assert.equal(json.articles[0].url, '');

  const id = json.articles[0].id;
  assert.equal((await call('DELETE', `/api/saved?id=${id}`, { user: 'somebody' })).status, 204);
  assert.equal(owned(), 1, 'another reader cannot remove it');
  assert.equal((await call('DELETE', '/api/saved?id=not-an-id')).status, 400);
  assert.equal((await call('DELETE', `/api/saved?id=${id}`)).status, 204);
  assert.equal(owned(), 0);
});

test('bookmark marks need only the addresses', async () => {
  const huge = 'x'.repeat(90_000);
  addOldSaves(100, { title: huge, description: huge });
  saves.add(oldSave(200, { url: `https://example.com/${huge}` }));
  saves.add(oldSave(201, { usernameNormalized: 'somebody' }));

  db.charactersSent = 0;
  const { status, json } = await call('GET', '/api/saved/urls');
  assert.equal(status, 200);
  assert.deepEqual(json, { urls: Array.from({ length: 100 }, (_, i) => `https://example.com/old/${99 - i}`) });
  assert.ok(db.charactersSent < 20_000, `the database sent ${db.charactersSent} characters`);
  assert.equal((await call('GET', '/api/saved/urls', { user: null })).status, 401);
});

test('a story removed or saved in another tab between pages hides none of the others', async () => {
  for (const sameTime of [false, true]) {
    saves.docs.length = 0;
    addOldSaves(130, sameTime ? { savedAt: new Date(1_700_000_000_000) } : {});
    const everything = (await Promise.all([0, 50, 100].map((offset) => call('GET', `/api/saved?offset=${offset}`))))
      .flatMap(({ json }) => json.articles.map(({ id }) => id));
    assert.equal(new Set(everything).size, 130, 'an older open tab still gets every page');

    let pages = 0;
    const loaded = await loadSavedPages(async (offset, before, after) => {
      const { status, json } = await call('GET', `/api/saved?offset=${offset}${before ? `&before=${before}` : ''}${after ? `&after=${after}` : ''}`);
      assert.equal(status, 200);
      pages += 1;
      // The second page is removed from as well: that is where a place counted among equal times goes wrong.
      if (json.hasMore) {
        for (const { id } of [json.articles[0], json.articles.at(-1)]) {
          assert.equal((await call('DELETE', `/api/saved?id=${id}`)).status, 204);
        }
        saves.add(oldSave(999 + pages));
      }
      return json;
    });
    assert.deepEqual(loaded.map(({ id }) => id), everything);
    assert.equal(pages, 3);
  }
});

test('a tab from before this version still gets every page of stories saved at the same moment', async () => {
  addOldSaves(130, { savedAt: new Date(1_700_000_000_000) });
  const seen = [];
  let before;
  let offset = 0;
  let answer;
  do {
    answer = (await call('GET', `/api/saved?offset=${offset}${before ? `&before=${before}` : ''}`)).json;
    seen.push(...answer.articles.map(({ id }) => id));
    if (answer.nextBefore === before) offset += answer.articles.length;
    else { before = answer.nextBefore; offset = 0; }
  } while (answer.hasMore);
  assert.equal(new Set(seen).size, 130);
});

test('a page mark that is not an id is ignored', async () => {
  addOldSaves(3);
  const { status, json } = await call('GET', '/api/saved?before=1700000000001&after=nonsense');
  assert.equal(status, 200);
  assert.deepEqual(json.articles.map(({ title }) => title), ['Old 1', 'Old 0']);
});
