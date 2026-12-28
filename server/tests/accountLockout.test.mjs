// Red Ops (2026-12-21): guessing one account's password from many addresses is cut off per account.
import test, { before, after } from 'node:test';
import assert from 'node:assert/strict';
import { installFakeMongo } from './support/fakeMongo.mjs';
import { startTestApp } from './support/testApp.mjs';

process.env.JWT_SECRET_KEY = 'only-for-tests-and-long-enough-to-be-accepted';
process.env.MONGODB_URI = 'mongodb://127.0.0.1:1';
const db = installFakeMongo();
const { connectMongo } = await import('../dist/config/mongo.js');
const { default: authRoutes } = await import('../dist/routes/auth-routes.js');
const { ACCOUNT_FAILURES_MAX, countTry } = await import('../dist/lib/accountLock.js');

let app;
before(async () => {
  await connectMongo();
  app = await startTestApp('/api/auth', authRoutes);
});
after(() => app.close());

let address = 0;
const fromNewAddress = (path, body) => app.send('POST', path, { body, ip: `10.9.${Math.floor(address / 250)}.${(address++ % 250) + 1}` });

test('wrong passwords from many addresses lock that one account for a while', async () => {
  assert.equal((await fromNewAddress('/api/auth/register', { username: 'victim', email: 'victim@example.test', password: 'right-password-1' })).status, 201);
  for (let i = 0; i < ACCOUNT_FAILURES_MAX; i += 1) {
    assert.equal((await fromNewAddress('/api/auth/login', { username: 'victim', password: `guess-${i}` })).status, 401);
  }
  const blocked = await fromNewAddress('/api/auth/login', { username: 'Victim', password: 'right-password-1' });
  assert.equal(blocked.status, 429, 'even the right password waits, so guessing gains nothing');
  assert.ok(Number(blocked.headers.get('retry-after')) > 0);

  assert.equal((await fromNewAddress('/api/auth/register', { username: 'other', email: 'other@example.test', password: 'right-password-2' })).status, 201);
  assert.equal((await fromNewAddress('/api/auth/login', { username: 'other', password: 'right-password-2' })).status, 200, 'other accounts are not affected');
});

test('unknown names lock the same way, so the answer never reveals which names exist', async () => {
  for (let i = 0; i < ACCOUNT_FAILURES_MAX; i += 1) await fromNewAddress('/api/auth/login', { username: 'nobody-here', password: `guess-${i}` });
  const blocked = await fromNewAddress('/api/auth/login', { username: 'nobody-here', password: 'x' });
  assert.equal(blocked.status, 429);
});

test('a correct password clears earlier failures', async () => {
  await fromNewAddress('/api/auth/register', { username: 'forgetful', email: 'forgetful@example.test', password: 'right-password-3' });
  for (let i = 0; i < ACCOUNT_FAILURES_MAX - 1; i += 1) await fromNewAddress('/api/auth/login', { username: 'forgetful', password: `guess-${i}` });
  assert.equal((await fromNewAddress('/api/auth/login', { username: 'forgetful', password: 'right-password-3' })).status, 200);
  for (let i = 0; i < ACCOUNT_FAILURES_MAX - 1; i += 1) {
    assert.equal((await fromNewAddress('/api/auth/login', { username: 'forgetful', password: `again-${i}` })).status, 401);
  }
});

test('wrong passwords sent at the same moment do not slip past the limit', async () => {
  const answers = await Promise.all(Array.from({ length: 25 }, (_, i) => fromNewAddress('/api/auth/login', { username: 'burst', password: `guess-${i}` })));
  assert.equal(answers.filter(({ status }) => status === 401).length, ACCOUNT_FAILURES_MAX);
});

test('the count is kept in the database without the name, and starts again after 15 minutes', async () => {
  const { docs } = db.collection('login_failures');
  assert.ok(docs.length > 0 && !JSON.stringify(docs).includes('victim'));
  const now = Date.now();
  for (let i = 0; i < ACCOUNT_FAILURES_MAX; i += 1) assert.equal((await countTry('waiting', now)).allowed, true);
  assert.equal((await countTry('waiting', now)).allowed, false);
  assert.equal((await countTry('waiting', now + 14 * 60 * 1000)).allowed, false);
  assert.equal((await countTry('waiting', now + 15 * 60 * 1000)).allowed, true);
});

test('sign-up refuses a top common password with a clear message', async () => {
  const answer = await fromNewAddress('/api/auth/register', { username: 'weakling', email: 'weak@example.test', password: 'Password123' });
  assert.equal(answer.status, 400);
  assert.match(answer.json.message, /common/);
});
