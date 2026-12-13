import test from 'node:test';
import assert from 'node:assert/strict';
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
