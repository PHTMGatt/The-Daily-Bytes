import test from 'node:test';
import assert from 'node:assert/strict';
import axios from 'axios';
import { startTestApp } from './support/testApp.mjs';

process.env.MEDIASTACK_API_KEY = 'test-only';

// The route reads its settings while it loads, so each test loads its own copy.
const loadNews = async (dailyCalls) => {
  process.env.NEWS_DAILY_CALLS = dailyCalls;
  const { default: routes } = await import(`../dist/routes/api/mainNews.js?calls=${dailyCalls}`);
  return startTestApp('/api/news', routes);
};

// The paid provider answers every call; the free RSS feeds have nothing to add.
const mockProvider = (t) => {
  const paid = [];
  t.mock.method(axios, 'get', async (url, options) => {
    if (!url.includes('mediastack')) return { data: '<rss></rss>' };
    paid.push(options.params.keywords ?? options.params.categories);
    const title = `Story ${paid.length} about gaming news`;
    return {
      data: {
        data: [{ title, url: `https://example.com/${paid.length}`, description: title, published_at: '2026-12-12T12:00:00Z' }],
        pagination: { total: 1 },
      },
    };
  });
  return paid;
};

const search = (app, keywords) =>
  app.send('GET', `/api/news?page=1&pageSize=12&keywords=${encodeURIComponent(keywords)}`);

test('searches cannot use the calls kept for the opening feeds', async (t) => {
  const paid = mockProvider(t);
  const app = await loadNews('6');
  t.after(app.close);

  for (let i = 0; i < 10; i += 1) await search(app, `made up search ${i}`);
  assert.equal(paid.length, 3, 'searches stop at their half');

  for (const feed of ['my games', 'my gear', 'gaming']) {
    const answer = await search(app, feed);
    assert.equal(answer.status, 200);
    assert.equal(answer.json.cached, false, `${feed} still gets a fresh load`);
  }
  assert.equal(paid.length, 6);
});

test('dressing a search up as an opening feed does not reach the kept calls', async (t) => {
  const paid = mockProvider(t);
  const app = await loadNews('8');
  t.after(app.close);

  for (let i = 0; i < 4; i += 1) await search(app, `filler ${i}`);
  assert.equal(paid.length, 4);

  for (const path of [
    '/api/news?keywords=gaming&pageSize=7',
    '/api/news?keywords=gaming&pageSize=12&page=40',
    '/api/news/sports?keywords=gaming&pageSize=12',
    '/api/news/sports',
    '/api/news',
  ]) await app.send('GET', path);
  assert.equal(paid.length, 4);
});

test('a flood of searches cannot push the opening feeds out of memory', async (t) => {
  const paid = mockProvider(t);
  const app = await loadNews('400');
  t.after(app.close);

  await search(app, 'my games');
  for (let i = 0; i < 101; i += 1) await search(app, `flood ${i}`);
  const before = paid.length;
  assert.equal((await search(app, 'my games')).json.cached, true);
  assert.equal(paid.length, before);
});

test('NEWS_DAILY_CALLS=0 turns the paid provider off', async (t) => {
  const paid = mockProvider(t);
  const app = await loadNews('0');
  t.after(app.close);

  assert.equal((await search(app, 'my games')).status, 200);
  assert.equal((await search(app, 'anything')).status, 200);
  assert.equal((await app.send('GET', '/api/news/sports')).status, 502);
  assert.equal(paid.length, 0);
});
