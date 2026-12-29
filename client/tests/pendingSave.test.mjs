import test from 'node:test';
import assert from 'node:assert/strict';

import { finishSignIn, pendingSave, signInToSave, takeSaveNotice } from '../src/utils/pendingSave.js';

const story = { title: 'A story', url: 'https://example.com/a', topic: 'Elden Ring' };

const visit = (t) => {
  const kept = new Map();
  globalThis.sessionStorage = { getItem: (key) => kept.get(key) ?? null, setItem: (key, value) => kept.set(key, value) };
  t.after(() => { delete globalThis.sessionStorage; });
  const done = [];
  return {
    done,
    deps: (answer = async () => {}) => ({
      save: async (article, token) => { done.push(['save', article.url, token]); return answer(); },
      login: (...to) => done.push(['login', ...to]),
    }),
  };
};

test('a story saved while signed out is saved for the reader who signs in from there, before they go back', async (t) => {
  const { done, deps } = visit(t);
  const state = signInToSave('/games?q=Elden%20Ring', story);
  assert.equal(pendingSave(state), story);
  await finishSignIn('reader', state, deps());
  assert.deepEqual(done, [['save', story.url, 'reader'], ['login', 'reader', '/games?q=Elden%20Ring']]);
  assert.equal(takeSaveNotice(), 'Saved to your reading list.');
  assert.equal(takeSaveNotice(), '', 'said once');
});

test('coming back to that sign-in page as somebody else does not save it again', async (t) => {
  const { done, deps } = visit(t);
  const state = signInToSave('/', story);
  await finishSignIn('reader', state, deps());
  assert.equal(pendingSave(state), null);
  await finishSignIn('somebody else', state, deps());
  assert.deepEqual(done.filter(([what]) => what === 'save'), [['save', story.url, 'reader']]);
});

test('signing in without tapping Save saves nothing and says nothing', async (t) => {
  const { done, deps } = visit(t);
  for (const state of [null, undefined, {}, { from: '/tech' }, { from: '/', save: {} }, { save: { article: { url: 5 }, askedAt: 1 } }]) {
    assert.equal(pendingSave(state), null);
    await finishSignIn('reader', state, deps());
  }
  assert.equal(done.some(([what]) => what === 'save'), false);
  assert.equal(takeSaveNotice(), '');
});

test('a save that fails still signs the reader in, and says which story and why', async (t) => {
  const { done, deps } = visit(t);
  await finishSignIn('reader', signInToSave('/tech', story), deps(async () => { throw new Error('Confirm your email to save stories.'); }));
  assert.deepEqual(done.at(-1), ['login', 'reader', '/tech']);
  assert.equal(takeSaveNotice(), '“A story” was not saved. Confirm your email to save stories.');
});

test('blocked storage does not stop anybody signing in', async (t) => {
  const { done, deps } = visit(t);
  Object.defineProperty(globalThis, 'sessionStorage', { configurable: true, get() { throw new Error('blocked'); } });
  await finishSignIn('reader', { from: '/tech' }, deps());
  assert.deepEqual(done, [['login', 'reader', '/tech']]);
});
