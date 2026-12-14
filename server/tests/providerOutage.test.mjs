import test, { mock } from 'node:test';
import assert from 'node:assert/strict';
import axios from 'axios';

const { getRssArticles, RssOutageError } = await import('../dist/lib/rssFeeds.js');

const get = mock.method(axios, 'get', async () => {
  throw Object.assign(new Error('down'), { code: 'ECONNREFUSED' });
});
const calls = () => get.mock.callCount();

test('while every news feed is down, searches do not load them all again', async () => {
  mock.timers.enable({ apis: ['Date'] });
  await assert.rejects(getRssArticles('gaming'), RssOutageError);
  const once = calls();
  assert.ok(once > 1);
  await assert.rejects(getRssArticles('politics'), RssOutageError);
  assert.equal(calls(), once);

  mock.timers.tick(5 * 60 * 1000);
  await assert.rejects(getRssArticles('gaming'), RssOutageError);
  assert.equal(calls(), once * 2);
});
