import test, { after, before, mock } from 'node:test';
import assert from 'node:assert/strict';
import axios from 'axios';
import { startTestApp } from './support/testApp.mjs';

process.env.MEDIASTACK_API_KEY = 'test-only';
const { default: newsRoutes } = await import('../dist/routes/api/mainNews.js');

const DOWN = () => { throw Object.assign(new Error('down'), { code: 'ECONNREFUSED' }); };
const story = (title) => ({ title, url: 'https://example.com/' + encodeURIComponent(title), description: title, published_at: '2026-12-12T12:00:00Z' });
const feedWith = (title) => () => ({
  data: `<rss><channel><item><title>${title}</title><link>https://example.com/feed-story</link><pubDate>Sat, 12 Dec 2026 12:00:00 GMT</pubDate></item></channel></rss>`,
});

let app;
// What the paid news service and each free feed answer. A feed without its own entry uses `feeds`.
let world;
const allDown = () => { world = { paid: DOWN, feeds: DOWN, feed: {} }; };
allDown();
mock.method(axios, 'get', async (url) => {
  if (url.includes('mediastack')) return world.paid();
  const own = Object.keys(world.feed).find((part) => url.includes(part));
  return (own ? world.feed[own] : world.feeds)();
});
const search = (keywords) => app.send('GET', `/api/news?page=1&pageSize=12&keywords=${encodeURIComponent(keywords)}`);
// Long enough for every "do not ask again yet" pause and the saved feed pool to run out.
const later = () => mock.timers.tick(30 * 60 * 1000);

before(async () => {
  mock.timers.enable({ apis: ['Date'] });
  app = await startTestApp('/api/news', newsRoutes);
});
after(() => app.close());

test('when the news provider and every free feed are down, the feed says so instead of showing no stories', async () => {
  const first = await search('gaming');
  assert.equal(first.status, 502);
  assert.equal(first.json.message, "We can't load the news right now. Try again in a few minutes.");

  // Still down a moment later, for a different search: an error again, not an empty feed.
  assert.equal((await search('NVIDIA GPU')).status, 502);
});

test('the free feeds bring the news back by themselves while the paid service stays down', async () => {
  later();
  world.feed = { pcgamer: feedWith('A story from the one feed that came back') };
  const back = await search('gaming');
  assert.equal(back.status, 200);
  assert.deepEqual(back.json.articles.map((article) => article.title), ['A story from the one feed that came back']);
});

test('a search that found nothing earlier still reports an outage later', async () => {
  later();
  world = { paid: () => ({ data: { data: [], pagination: { total: 0 } } }), feeds: feedWith('Unrelated story'), feed: {} };
  const empty = await search('zzqx nothing');
  assert.equal(empty.status, 200);
  assert.equal(empty.json.articles.length, 0);

  later();
  allDown();
  assert.equal((await search('zzqx nothing')).status, 502);
});

test('a feed that answers with a web page instead of a feed does not hide the outage', async () => {
  later();
  allDown();
  world.feed = { pcgamer: () => ({ data: '<!doctype html><html><body><h1>Down for maintenance</h1></body></html>' }) };
  assert.equal((await search('maintenance page')).status, 502);
});

test('an error inside a normal-looking reply from the paid service does not hide the outage', async () => {
  later();
  allDown();
  world.paid = () => ({ data: { error: { code: 'usage_limit_reached', message: 'Monthly limit reached.' } } });
  assert.equal((await search('limit reached')).status, 502);
});
