import test, { after, before, mock } from 'node:test';
import assert from 'node:assert/strict';
import axios from 'axios';
import { startTestApp } from './support/testApp.mjs';

process.env.MEDIASTACK_API_KEY = '';
const { default: newsRoutes } = await import('../dist/routes/api/mainNews.js');

const asked = [];
let feedsUp = true;
mock.method(axios, 'get', async (url) => {
  asked.push(url);
  if (!feedsUp) throw Object.assign(new Error('down'), { code: 'ECONNREFUSED' });
  return { data: '<rss><channel><item><title>New Witcher game trailer</title><link>https://example.com/witcher</link><pubDate>Sat, 12 Dec 2026 12:00:00 GMT</pubDate></item></channel></rss>' };
});

let app;
before(async () => {
  mock.timers.enable({ apis: ['Date'], now: Date.parse('2026-12-12T13:00:00Z') });
  app = await startTestApp('/api/news', newsRoutes);
});
after(() => app.close());

test('without a paid news key, gaming and tech come from the free feeds', async () => {
  const reply = await app.send('GET', '/api/news?keywords=gaming');
  assert.equal(reply.status, 200);
  assert.equal(reply.json.articles[0].title, 'New Witcher game trailer');
  assert.ok(asked.length > 0 && asked.every((url) => !url.includes('mediastack')));
});

test('without a paid news key, general categories say news is not set up', async () => {
  const reply = await app.send('GET', '/api/news/business');
  assert.equal(reply.status, 503);
  assert.equal(reply.json.message, 'News service is not configured.');
});

test('a news request with no topic is a gaming one, not general news', async () => {
  const reply = await app.send('GET', '/api/news');
  assert.equal(reply.status, 200);
  assert.equal(reply.json.query, 'gaming');
});

test('without a key and with the feeds down, it is an outage and not an empty feed', async () => {
  feedsUp = false;
  mock.timers.tick(7 * 60 * 60 * 1000);
  assert.equal((await app.send('GET', '/api/news?keywords=elden ring')).status, 502);
});
