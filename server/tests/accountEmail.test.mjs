// Lockdown (Bryen, 2026-12-21): forgot password, confirmed email and one-hour guests.
// Mail goes to the in-memory outbox; nothing leaves this machine.
import test, { before, after } from 'node:test';
import assert from 'node:assert/strict';
import jwt from 'jsonwebtoken';
import { installFakeMongo } from './support/fakeMongo.mjs';
import { startTestApp } from './support/testApp.mjs';

process.env.JWT_SECRET_KEY = 'only-for-tests-and-long-enough-to-be-accepted';
process.env.MONGODB_URI = 'mongodb://127.0.0.1:1';
process.env.MAIL_TRANSPORT = 'outbox';
process.env.PUBLIC_APP_URL = 'https://dailybytes.test/';
process.env.SECURITY_LOG = 'off';
const db = installFakeMongo();
const { connectMongo } = await import('../dist/config/mongo.js');
const { default: authRoutes, EMAILS_PER_HOUR } = await import('../dist/routes/auth-routes.js');
const { default: savedRoutes } = await import('../dist/routes/api/savedArticles.js');
const { outbox, mailEnabled } = await import('../dist/lib/mailer.js');

let auth;
let saved;
before(async () => {
  await connectMongo();
  auth = await startTestApp('/api/auth', authRoutes);
  saved = await startTestApp('/api/saved', savedRoutes);
});
after(async () => { await auth.close(); await saved.close(); });

let address = 0;
const ip = () => `10.7.${Math.floor(address / 250)}.${(address++ % 250) + 1}`;
const post = (path, body, headers = {}) => auth.send('POST', `/api/auth${path}`, { body, headers, ip: ip() });
const me = (token) => auth.send('GET', '/api/auth/me', { headers: { authorization: `Bearer ${token}` }, ip: ip() });
const save = (token, n = 1) => saved.send('POST', '/api/saved', {
  ip: ip(),
  headers: { authorization: `Bearer ${token}` },
  body: { title: `Story ${n}`, url: `https://news.example.org/story-${n}`, description: '', image: '', source: 'Example', publishedAt: '2026-12-01T00:00:00Z', topic: 'gaming' },
});

/** Waits for the next email to `to` (sending happens just after the reply). */
const nextMail = async (to, already = outbox.filter((m) => m.to === to).length) => {
  for (let i = 0; i < 100; i += 1) {
    const mine = outbox.filter((m) => m.to === to);
    if (mine.length > already) return mine.at(-1);
    await new Promise((resolve) => setTimeout(resolve, 10));
  }
  return null;
};
const codeFrom = (mail, page) => {
  const match = mail.text.match(new RegExp(`https://dailybytes\\.test/${page}#token=([A-Za-z0-9_-]{43})`));
  assert.ok(match, `the email links to ${page} on the real site address`);
  return match[1];
};
const register = async (name, password = `${name}-Pass-2026`) => {
  const answer = await post('/register', { username: name, email: `${name}@inbox.test`, password });
  assert.equal(answer.status, 201);
  return answer;
};

test('email is on with a transport and a site address', () => assert.equal(mailEnabled(), true));

test('sign-up asks to confirm the email, and saving waits until it is confirmed', async () => {
  const before = outbox.length;
  const { json } = await register('newbie');
  assert.equal(json.verificationRequired, true);
  assert.equal((await me(json.token)).json.emailVerified, false);

  const blocked = await save(json.token);
  assert.equal(blocked.status, 403);
  assert.equal(blocked.json.code, 'EMAIL_UNVERIFIED');

  const mail = await nextMail('newbie@inbox.test', before ? outbox.filter((m) => m.to === 'newbie@inbox.test').length : 0);
  assert.match(mail.subject, /Confirm/);
  const code = codeFrom(mail, 'verify-email');
  assert.equal((await post('/verify-email', { token: code })).status, 200);
  assert.equal((await me(json.token)).json.emailVerified, true);
  assert.equal((await save(json.token)).status, 201);
  assert.equal((await post('/verify-email', { token: code })).status, 400, 'a confirmation link works once');
});

test('throwaway inboxes are refused at sign-up', async () => {
  for (const email of ['a@mailinator.com', 'b@sub.yopmail.com', 'c@10minutemail.com']) {
    const answer = await post('/register', { username: `throw${address}`, email, password: 'Sturdy-Pass-2026' });
    assert.equal(answer.status, 400, email);
    assert.match(answer.json.message, /throwaway/);
  }
});

test('forgot password: same answer for known and unknown emails, mail only to the real owner', async () => {
  await register('owner1');
  const known = await post('/forgot-password', { email: 'OWNER1@inbox.test' });
  const unknown = await post('/forgot-password', { email: 'nobody@inbox.test' });
  assert.equal(known.status, 200);
  assert.deepEqual(known.json, unknown.json, 'nothing reveals whether an account exists');
  assert.ok(await nextMail('owner1@inbox.test', 1), 'the owner gets the reset link (after the confirmation email)');
  assert.equal(await nextMail('nobody@inbox.test'), null);
});

test('a reset link works once, ends every old sign-in, and only a scrambled copy is stored', async () => {
  const { json } = await register('owner2', 'Old-Pass-2026');
  const oldPass = json.token;
  await post('/forgot-password', { email: 'owner2@inbox.test' });
  const code = codeFrom(await nextMail('owner2@inbox.test', 1), 'reset-password');

  const stored = db.collection('auth_tokens').docs.filter((doc) => doc.kind === 'reset');
  assert.ok(stored.length > 0 && stored.every((doc) => doc.tokenHash !== code && !JSON.stringify(doc).includes(code)), 'the database never holds the code itself');

  assert.equal((await post('/reset-password', { token: code, password: 'password123' })).status, 400, 'common passwords refused');
  const done = await post('/reset-password', { token: code, password: 'New-Pass-2026' });
  assert.equal(done.status, 200, 'the weak try did not use up the link');
  assert.equal((await post('/reset-password', { token: code, password: 'Another-Pass-2026' })).status, 400, 'used once only');

  assert.equal((await me(oldPass)).status, 401, 'the pass from before the reset is dead');
  assert.equal((await post('/login', { username: 'owner2', password: 'Old-Pass-2026' })).status, 401);
  const fresh = await post('/login', { username: 'owner2', password: 'New-Pass-2026' });
  assert.equal(fresh.status, 200);
  assert.equal((await me(fresh.json.token)).json.emailVerified, true, 'opening the emailed link also confirms the email');
});

test('expired, made-up and malformed reset codes are refused', async () => {
  await register('owner3');
  await post('/forgot-password', { email: 'owner3@inbox.test' });
  const code = codeFrom(await nextMail('owner3@inbox.test', 1), 'reset-password');
  for (const doc of db.collection('auth_tokens').docs) if (doc.kind === 'reset') doc.expiresAt = new Date(Date.now() - 1000);
  assert.equal((await post('/reset-password', { token: code, password: 'New-Pass-2026' })).status, 400, 'expired');

  for (const token of ['A'.repeat(43), 'short', { $ne: null }, ['x'], '../../etc/passwd'.padEnd(43, 'a')]) {
    assert.equal((await post('/reset-password', { token, password: 'New-Pass-2026' })).status, 400, JSON.stringify(token));
    assert.equal((await post('/verify-email', { token })).status, 400, JSON.stringify(token));
  }
});

test('a forged Host header cannot change where the link points', async () => {
  await register('owner4');
  await post('/forgot-password', { email: 'owner4@inbox.test' }, { host: 'evil.example', 'x-forwarded-host': 'evil.example' });
  const mail = await nextMail('owner4@inbox.test', 1);
  assert.ok(!mail.text.includes('evil.example') && !mail.html.includes('evil.example'));
  codeFrom(mail, 'reset-password');
});

test('nobody can flood an inbox with reset emails', async () => {
  await register('owner5');
  await nextMail('owner5@inbox.test', 0); // the confirmation email from sign-up
  const already = outbox.filter((m) => m.to === 'owner5@inbox.test').length;
  for (let i = 0; i < EMAILS_PER_HOUR + 3; i += 1) assert.equal((await post('/forgot-password', { email: 'owner5@inbox.test' })).status, 200);
  await new Promise((resolve) => setTimeout(resolve, 300));
  assert.equal(outbox.filter((m) => m.to === 'owner5@inbox.test').length - already, EMAILS_PER_HOUR);
});

test('resend confirmation needs a sign-in and is limited', async () => {
  const { json } = await register('owner6');
  assert.equal((await auth.send('POST', '/api/auth/resend-verification', { ip: ip() })).status, 401);
  let last;
  for (let i = 0; i < EMAILS_PER_HOUR + 1; i += 1) {
    last = await auth.send('POST', '/api/auth/resend-verification', { headers: { authorization: `Bearer ${json.token}` }, ip: ip() });
  }
  assert.equal(last.status, 429);
});

test('a guest lasts one hour with a random ID, and their saves go when the hour ends', async () => {
  const a = (await post('/demo')).json.token;
  const b = (await post('/demo')).json.token;
  const pa = jwt.decode(a);
  const pb = jwt.decode(b);
  assert.notEqual(pa.username, pb.username);
  assert.match(pa.username, /^guest-[0-9a-f]{32}$/, '128 random bits: unguessable');
  assert.ok(pa.exp - pa.iat <= 3600 && pa.exp - pa.iat >= 3590, 'one hour');

  const info = (await me(a)).json;
  assert.equal(info.guest, true);
  assert.ok(Math.abs(info.expiresAt - pa.exp * 1000) < 1000);

  assert.equal((await save(a, 7)).status, 201);
  const doc = db.collection('saved_articles').docs.find((d) => d.usernameNormalized === pa.username);
  assert.ok(doc.expiresAt.getTime() <= pa.exp * 1000, 'the database deletes it no later than the end of the hour');

  const expired = jwt.sign({ username: pa.username, guest: true, exp: Math.floor(Date.now() / 1000) - 5 }, process.env.JWT_SECRET_KEY);
  assert.equal((await me(expired)).status, 401, 'after the hour the guest is out');
  assert.equal((await save(expired, 8)).status, 401);
  const notAGuest = jwt.sign({ username: pa.username }, process.env.JWT_SECRET_KEY, { expiresIn: '12h' });
  assert.equal((await me(notAGuest)).status, 401, 'a guest name without the guest mark gets nothing');
});

test('with email switched off the site works as before', async () => {
  const saved = process.env.MAIL_TRANSPORT;
  process.env.MAIL_TRANSPORT = '';
  try {
    const forgot = await post('/forgot-password', { email: 'owner1@inbox.test' });
    assert.equal(forgot.status, 503);
    assert.match(forgot.json.message, /guest|new account/, 'and says what the reader can still do');
    const { json } = await register('quiet1');
    assert.equal(json.verificationRequired, false);
    assert.equal((await save(json.token, 9)).status, 201);
  } finally {
    process.env.MAIL_TRANSPORT = saved;
  }
});

test('the local mail catcher can never run in production, and links need https there', async () => {
  const env = { ...process.env };
  try {
    process.env.NODE_ENV = 'production';
    assert.equal(mailEnabled(), false, 'outbox refused in production');
    process.env.MAIL_TRANSPORT = 'brevo';
    process.env.BREVO_API_KEY = 'not-a-real-key';
    process.env.MAIL_FROM = 'news@inbox.test';
    process.env.PUBLIC_APP_URL = 'http://dailybytes.test';
    assert.equal(mailEnabled(), false, 'plain http links refused in production');
    process.env.PUBLIC_APP_URL = 'https://dailybytes.test';
    assert.equal(mailEnabled(), true);
  } finally {
    for (const key of ['NODE_ENV', 'MAIL_TRANSPORT', 'BREVO_API_KEY', 'MAIL_FROM', 'PUBLIC_APP_URL']) {
      if (env[key] === undefined) delete process.env[key]; else process.env[key] = env[key];
    }
  }
});

test('reset links last 15 minutes', async () => {
  const { TOKEN_LIFETIME_SECONDS } = await import('../dist/lib/authTokens.js');
  assert.equal(TOKEN_LIFETIME_SECONDS.reset, 15 * 60);
});

test('look-alike and invisible characters are refused in new usernames', async () => {
  for (const username of ['аlice', 'ali\u200bce', 'ＡＬＩＣＥ', 'al ice', 'alice!', '-alice', 'a']) {
    const answer = await post('/register', { username, email: `look${address}@inbox.test`, password: 'Sturdy-Pass-2026' });
    assert.equal(answer.status, 400, JSON.stringify(username));
  }
  assert.equal((await post('/register', { username: 'plain.name_1-ok', email: 'plain@inbox.test', password: 'Sturdy-Pass-2026' })).status, 201);
});

test('a reader can delete their account and everything saved with it', async () => {
  const { json } = await register('leaver', 'Sturdy-Pass-2026');
  for (const doc of db.collection('users').docs) if (doc.usernameNormalized === 'leaver') doc.emailVerified = true;
  assert.equal((await save(json.token, 31)).status, 201);
  const del = (body, token = json.token) => auth.send('POST', '/api/auth/delete-account', { body, headers: { authorization: `Bearer ${token}` }, ip: ip() });

  assert.equal((await auth.send('POST', '/api/auth/delete-account', { body: { password: 'Sturdy-Pass-2026' }, ip: ip() })).status, 401, 'needs a sign-in');
  assert.equal((await del({ password: 'wrong-password-1' })).status, 401, 'needs the right password');
  const guest = (await post('/demo')).json.token;
  assert.equal((await del({ password: 'x' }, guest)).status, 400);

  assert.equal((await del({ password: 'Sturdy-Pass-2026' })).status, 200);
  assert.equal(db.collection('users').docs.some((d) => d.usernameNormalized === 'leaver'), false);
  assert.equal(db.collection('saved_articles').docs.some((d) => d.usernameNormalized === 'leaver'), false);
  assert.equal(db.collection('auth_tokens').docs.some((d) => d.usernameNormalized === 'leaver'), false);
  assert.equal((await me(json.token)).status, 401, 'the old pass dies with the account');
});

test("a guest's stories move into the account that guest makes, and stay after the hour", async () => {
  const stories = db.collection('saved_articles');
  const guest = (await post('/demo')).json.token;
  const other = (await post('/demo')).json.token;
  for (const n of [1, 2]) assert.equal((await save(guest, n)).status, 201);
  assert.equal((await save(other, 3)).status, 201);

  const answer = await post('/register', { username: 'mover', email: 'mover@inbox.test', password: 'mover-Pass-2026' }, { authorization: `Bearer ${guest}` });
  assert.equal(answer.status, 201);
  const mine = stories.docs.filter((doc) => doc.usernameNormalized === 'mover');
  assert.deepEqual(mine.map(({ title }) => title).sort(), ['Story 1', 'Story 2']);
  assert.ok(mine.every((doc) => !('expiresAt' in doc)), 'they no longer end with the guest hour');
  assert.equal(stories.docs.filter((doc) => doc.title === 'Story 3' && doc.expiresAt).length, 1, "another guest's stories stay where they are");
});

test('sign-up never takes stories from an account, and a bad or missing pass does not stop it', async () => {
  const stories = db.collection('saved_articles');
  const owner = (await register('keeper')).json.token;
  stories.add({ usernameNormalized: 'keeper', title: 'Mine', url: 'https://news.example.org/mine', savedAt: new Date(), slot: 0 });
  for (const [name, pass] of [['taker1', owner], ['taker2', 'not-a-pass'], ['taker3', '']]) {
    const answer = await post('/register', { username: name, email: `${name}@inbox.test`, password: `${name}-Pass-2026` }, pass ? { authorization: `Bearer ${pass}` } : {});
    assert.equal(answer.status, 201, name);
    assert.equal(stories.docs.some((doc) => doc.usernameNormalized === name), false, name);
  }
  assert.equal(stories.docs.filter((doc) => doc.usernameNormalized === 'keeper').length, 1);
});

test('stories that cannot be moved do not turn a finished sign-up into an error', async (t) => {
  const guest = (await post('/demo')).json.token;
  assert.equal((await save(guest, 4)).status, 201);
  t.mock.method(db.collection('saved_articles'), 'updateMany', async () => { throw new Error('connection lost'); });
  const answer = await post('/register', { username: 'unlucky', email: 'unlucky@inbox.test', password: 'unlucky-Pass-2026' }, { authorization: `Bearer ${guest}` });
  assert.equal(answer.status, 201);
  assert.ok(answer.json.token);
});
