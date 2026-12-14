import test from 'node:test';
import assert from 'node:assert/strict';
import { addOldSaves, call, db, oldSave, owned, saves, startRound } from './support/savedHarness.mjs';

const CAP = 500;
const save = (url, user) => call('POST', '/api/saved', { body: { title: 'Story', url }, user });
const statuses = (answers) => answers.map((answer) => answer.status).sort();

test('two saves for the last free place: exactly one wins', async () => {
  addOldSaves(CAP - 1);
  const answers = await Promise.all([save('https://example.com/a'), save('https://example.com/b')]);
  assert.deepEqual(statuses(answers), [201, 400]);
  assert.match(answers.find((answer) => answer.status === 400).json.message, /up to 500/);
  assert.equal(owned(), CAP);
});

test('ten saves for three free places: exactly three win', async () => {
  addOldSaves(CAP - 5);
  await save('https://example.com/new/1');
  await save('https://example.com/new/2');
  const answers = await Promise.all(Array.from({ length: 10 }, (_, i) => save(`https://example.com/rush/${i}`)));
  assert.equal(answers.filter((answer) => answer.status === 201).length, 3);
  assert.equal(answers.filter((answer) => answer.status === 400).length, 7);
  assert.equal(owned(), CAP);
});

test('stories saved by the old version after a rollback still count toward the limit', async () => {
  for (let round = 0; round < 12; round += 1) {
    startRound();
    addOldSaves(CAP - 2);
    saves.add(oldSave(CAP, { slot: CAP - 1 }));
    const answers = await Promise.all([save('https://example.com/a'), save('https://example.com/b')]);
    assert.deepEqual(statuses(answers), [201, 400]);
    assert.equal(owned(), CAP);
  }
});

test('a lost connection at any moment never leaves an account over its limit', async () => {
  for (const when of ['before', 'after']) {
    for (let countdown = 0; countdown < 14; countdown += 1) {
      startRound();
      addOldSaves(CAP - 1);
      db.fault = { when, countdown };
      const answers = await Promise.all([save('https://example.com/a'), save('https://example.com/b')]);
      db.fault = null;
      assert.ok(owned() <= CAP, `${when} operation ${countdown} left ${owned()}`);
      for (const answer of answers) assert.doesNotMatch(answer.text, /saved_articles|fake mongo/);

      // Nothing is stuck either: one removal always frees one place.
      if (owned() < CAP) assert.equal((await save('https://example.com/c')).status, 201);
      assert.equal(owned(), CAP);
      assert.equal((await save('https://example.com/d')).status, 400);
      await call('DELETE', `/api/saved?url=${encodeURIComponent('https://example.com/old/3')}`);
      assert.equal((await save('https://example.com/d')).status, 201);
      assert.equal(owned(), CAP);
    }
  }
});

test('saving the same story twice at once keeps one copy and tells both it is saved', async () => {
  const answers = await Promise.all([save('https://example.com/same'), save('https://example.com/same')]);
  assert.deepEqual(statuses(answers), [200, 201]);
  for (const answer of answers) assert.equal(answer.json.article.url, 'https://example.com/same');
  assert.equal(owned(), 1);
});

test('the same story saved twice at once in the last free place: both are told it is saved', async () => {
  addOldSaves(CAP - 1);
  // The first save looks for the story, then waits while the second one takes the last place.
  let second;
  saves.countDocuments = async (...args) => {
    delete saves.countDocuments;
    const found = await saves.countDocuments(...args);
    second = await save('https://example.com/same');
    return found;
  };
  const first = await save('https://example.com/same');
  assert.deepEqual([first.status, second.status], [200, 201]);
  assert.equal(first.json.article.id, second.json.article.id);
  assert.equal(owned(), CAP);
});

test('a full account can still save again what it already has, and others are not affected', async () => {
  addOldSaves(CAP);
  assert.equal((await save('https://example.com/old/7')).status, 200);
  assert.equal((await save('https://example.com/new')).status, 400);
  assert.equal((await save('https://example.com/new', 'somebody')).status, 201);
});
