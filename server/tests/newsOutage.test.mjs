import test, { after, before, mock } from 'node:test';
import assert from 'node:assert/strict';
import axios from 'axios';
import { startTestApp } from './support/testApp.mjs';

process.env.MEDIASTACK_API_KEY = 'test-only';
const { default: newsRoutes } = await import('../dist/routes/api/mainNews.js');

let app;
let down = true;
mock.method(axios, 'get', async (url) => {
  if (down) throw Object.assign(new Error('down'), { code: 'ECONNREFUSED' });
  if (!url.includes('mediastack')) return { data: '<rss></rss>' };
  const title = 'A story about gaming news';
  return {
    data: {
      data: [{ title, url: 'https://example.com/1', description: title, published_at: '2026-12-12T12:00:00Z' }],
      pagination: { total: 1 },
    },
  };
});
const search = (keywords) => app.send('GET', `/api/news?page=1&pageSize=12&keywords=${encodeURIComponent(keywords)}`);

before(async () => {
  mock.timers.enable({ apis: ['Date'] });
  app = await startTestApp('/api/news', newsRoutes);
});
after(() => app.close());

test('when the news provider and every free feed are down, the feed says so instead of showing no stories', async () => {
  const first = await search('gaming');
  assert.equal(first.status, 502);
  assert.equal(first.json.message, 'News provider is temporarily unavailable.');

  // Still down a moment later, for a different search: an error again, not an empty feed.
  assert.equal((await search('NVIDIA GPU')).status, 502);

  down = false;
  mock.timers.tick(10 * 60 * 1000);
  const back = await search('gaming');
  assert.equal(back.status, 200);
  assert.equal(back.json.articles.length, 1);
});
