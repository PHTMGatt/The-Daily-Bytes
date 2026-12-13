import test, { before, after } from 'node:test';
import assert from 'node:assert/strict';
import express from 'express';

process.env.JWT_SECRET_KEY = 'only-for-tests-and-long-enough-to-be-accepted';
process.env.API_NINJAS_KEY = 'test-only';

const { default: axios } = await import('axios');
const { default: apiRoutes } = await import('../dist/routes/api/index.js');
const { errorHandler } = await import('../dist/lib/asyncRoute.js');
const { createGuestSessionToken } = await import('../dist/lib/authSession.js');

let base;
let server;
let nextVisitor = 1;

before(async () => {
  const app = express();
  app.set('trust proxy', 1);
  app.use(express.json({ limit: '100kb' }));
  app.use('/api', apiRoutes);
  app.use(errorHandler);
  server = app.listen(0, '127.0.0.1');
  await new Promise((resolve) => server.once('listening', resolve));
  base = `http://127.0.0.1:${server.address().port}`;
});

after(() => server.close());

const send = (method, path, body, headers = {}) =>
  fetch(`${base}${path}`, {
    method,
    headers: { 'content-type': 'application/json', 'x-forwarded-for': `10.0.0.${(nextVisitor += 1)}`, ...headers },
    body: body === undefined ? undefined : typeof body === 'string' ? body : JSON.stringify(body),
    signal: AbortSignal.timeout(10_000),
  });

// Turning this into text throws. It used to end the server for everyone.
const trap = { toString: null, valueOf: null };

test('sign-in and sign-up refuse anything that is not text, and the server survives', async () => {
  for (const bad of [trap, [], ['a'], {}, 5, true, null]) {
    for (const field of ['username', 'password']) {
      const body = { username: 'reader', password: 'long-enough-1', [field]: bad };
      assert.equal((await send('POST', '/api/auth/login', body)).status, 400, `login ${field} ${JSON.stringify(bad)}`);
    }
    for (const field of ['username', 'email', 'password']) {
      const body = { username: 'reader', email: 'reader@example.com', password: 'long-enough-1', [field]: bad };
      assert.equal((await send('POST', '/api/auth/register', body)).status, 400, `register ${field} ${JSON.stringify(bad)}`);
    }
  }
  assert.equal((await send('GET', '/api/health')).status, 200);
});

test('a huge email is refused at once instead of freezing the server', async () => {
  const started = performance.now();
  const response = await send('POST', '/api/auth/register', {
    username: 'reader',
    email: `a@${'.'.repeat(90_000)}@`,
    password: 'long-enough-1',
  });
  assert.equal(response.status, 400);
  assert.ok(performance.now() - started < 1000, 'answered in under a second');
});

test('a damaged body gets a short answer with no server detail', async () => {
  const response = await send('POST', '/api/auth/login', '{"username":');
  const text = await response.text();
  assert.equal(response.status, 400);
  assert.deepEqual(JSON.parse(text), { message: 'That request could not be read.' });
});

test('saving a story with traps for fields is refused and the server survives', async () => {
  const headers = { authorization: `Bearer ${createGuestSessionToken(process.env.JWT_SECRET_KEY)}` };
  for (const body of [{ title: trap, url: 'https://example.com' }, { title: 'A', url: trap }, [], {}]) {
    assert.equal((await send('POST', '/api/saved', body, headers)).status, 400, JSON.stringify(body));
  }
  assert.equal((await send('GET', '/api/health')).status, 200);
});

test('many visitors asking for one sign cost one provider call', async (t) => {
  let calls = 0;
  t.mock.method(axios, 'get', async () => {
    calls += 1;
    await new Promise((resolve) => setTimeout(resolve, 20));
    return { data: { sign: 'leo', horoscope: 'A good day.' } };
  });
  const answers = await Promise.all(Array.from({ length: 10 }, () => send('GET', '/api/horoscope?zodiacSign=leo')));
  answers.push(await send('GET', '/api/horoscope?zodiacSign=leo'));
  for (const answer of answers) assert.equal((await answer.json()).horoscope, 'A good day.');
  assert.equal(calls, 1);
});

test('an empty horoscope can be retried immediately and a usable reading is cached', async (t) => {
  const usable = { horoscope: 'A good day.' };
  for (const [sign, empty] of [['aries', {}], ['virgo', { horoscope: '  ' }], ['libra', { horoscope: 17 }]]) {
    const get = t.mock.method(axios, 'get', async () => ({ data: usable }));
    get.mock.mockImplementationOnce(async () => ({ data: empty }));
    const ask = () => send('GET', '/api/horoscope?zodiacSign=' + sign);
    await ask();
    assert.deepEqual(await (await ask()).json(), usable);
    assert.deepEqual(await (await ask()).json(), usable);
    assert.equal(get.mock.callCount(), 2);
    get.mock.restore();
  }
});
