// Red Ops (2026-12-21): one reader can never see, change or remove another reader's saved stories,
// whatever they edit in the request or in their own token.
import test from 'node:test';
import assert from 'node:assert/strict';
import crypto from 'node:crypto';
import { call, oldSave, owned, saves } from './support/savedHarness.mjs';

const b64 = (value) => Buffer.from(JSON.stringify(value)).toString('base64url');
const payload = (token) => JSON.parse(Buffer.from(token.split('.')[1], 'base64url').toString());
const hs256 = (body, key) => {
  const unsigned = `${b64({ alg: 'HS256', typ: 'JWT' })}.${b64(body)}`;
  return `${unsigned}.${crypto.createHmac('sha256', key).update(unsigned).digest('base64url')}`;
};

const aliceStory = () => saves.add(oldSave(1, { usernameNormalized: 'alice', title: 'Alice only' }));

test("changing ids or query values never shows another reader's stories", async () => {
  aliceStory();
  const id = (await call('GET', '/api/saved', { user: 'alice' })).json.articles[0].id;
  for (const query of ['', '?username=alice', '?usernameNormalized=alice', `?after=${id}&before=${Date.now() + 1e9}`, '?offset=-1', '?after[$gt]=0&before[$ne]=1']) {
    const answer = await call('GET', `/api/saved${query}`, { user: 'bob' });
    assert.equal(answer.status, 200, query);
    assert.ok(!answer.text.includes('Alice only'), `bob saw alice's story with "${query}"`);
  }
  assert.ok(!(await call('GET', '/api/saved/urls', { user: 'bob' })).text.includes('example.com/old/1'));
});

test("another reader can't remove a story by its id or its address", async () => {
  aliceStory();
  const [story] = (await call('GET', '/api/saved', { user: 'alice' })).json.articles;
  assert.equal((await call('DELETE', `/api/saved?id=${story.id}`, { user: 'bob' })).status, 204);
  assert.equal((await call('DELETE', `/api/saved?url=${encodeURIComponent(story.url)}`, { user: 'bob' })).status, 204);
  assert.equal(owned('alice'), 1);
});

test('a save always belongs to the signed-in reader, whatever the body claims', async () => {
  const answer = await call('POST', '/api/saved', { user: 'alice', body: { title: 'Mine', url: 'https://example.com/mine', usernameNormalized: 'bob', username: 'bob' } });
  assert.equal(answer.status, 201);
  assert.equal(owned('alice'), 1);
  assert.equal(owned('bob'), 0);
  assert.ok(!('usernameNormalized' in answer.json.article), 'the owner field is never sent back');
});

test('edited, unsigned or wrongly signed tokens are refused', async () => {
  aliceStory();
  const real = (await import('../dist/lib/authSession.js')).createSessionToken('bob', process.env.JWT_SECRET_KEY);
  const [head, , signature] = real.split('.');
  const exp = Math.floor(Date.now() / 1000) + 3600;
  const forged = [
    `${head}.${b64({ ...payload(real), username: 'alice' })}.${signature}`,
    `${b64({ alg: 'none', typ: 'JWT' })}.${b64({ username: 'alice', exp })}.`,
    hs256({ username: 'alice', exp }, 'guessed-secret'),
    hs256({ username: 'alice', exp: Math.floor(Date.now() / 1000) - 60 }, process.env.JWT_SECRET_KEY),
    'abc.def.ghi',
  ];
  for (const token of forged) {
    const answer = await call('GET', '/api/saved', { token });
    assert.equal(answer.status, 401, token.slice(0, 30));
    assert.ok(!answer.text.includes('Alice only'));
  }
  assert.equal((await call('GET', '/api/saved', { user: null })).status, 401);
});
