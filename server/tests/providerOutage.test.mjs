import test, { after, before, mock } from 'node:test';
import assert from 'node:assert/strict';
import axios from 'axios';
import { startTestApp } from './support/testApp.mjs';

process.env.API_NINJAS_KEY = 'test-only';
const { default: horoscopeRoutes } = await import('../dist/routes/api/horoscope.js');
const { getRssArticles, RssOutageError } = await import('../dist/lib/rssFeeds.js');

let app;
let down = true;
let refusal;
const get = mock.method(axios, 'get', async () => {
  if (refusal) throw Object.assign(new Error('refused'), { response: { status: refusal } });
  if (down) throw Object.assign(new Error('down'), { code: 'ECONNREFUSED' });
  return { data: { horoscope: 'A good day' } };
});
const calls = () => get.mock.callCount();
const ask = (sign) => app.send('GET', `/api/horoscope?zodiacSign=${sign}`);

before(async () => {
  mock.timers.enable({ apis: ['Date'] });
  app = await startTestApp('/api/horoscope', horoscopeRoutes);
});
after(() => app.close());

test('while the horoscope provider is down, visits do not keep calling it, and it comes back by itself', async () => {
  const start = calls();
  assert.equal((await ask('aries')).status, 502);
  assert.equal((await ask('aries')).status, 502);
  assert.equal((await ask('leo')).status, 502);
  assert.equal(calls() - start, 1);

  down = false;
  mock.timers.tick(5 * 60 * 1000);
  assert.equal((await ask('aries')).status, 200);
  assert.equal((await ask('leo')).status, 200);
});

test('a sign the provider refuses does not switch the others off', async () => {
  refusal = 400;
  assert.equal((await ask('virgo')).status, 502);
  refusal = undefined;
  assert.equal((await ask('libra')).status, 200);
});

test('while every news feed is down, searches do not load them all again', async () => {
  down = true;
  const start = calls();
  await assert.rejects(getRssArticles('gaming'), RssOutageError);
  const once = calls() - start;
  assert.ok(once > 1);
  await assert.rejects(getRssArticles('politics'), RssOutageError);
  assert.equal(calls() - start, once);

  mock.timers.tick(5 * 60 * 1000);
  await assert.rejects(getRssArticles('gaming'), RssOutageError);
  assert.equal(calls() - start, once * 2);
});
