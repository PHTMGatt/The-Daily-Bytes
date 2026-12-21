import test from 'node:test';
import assert from 'node:assert/strict';

import {
  HALF_LIFE_MS, TASTE_KEY, addUse, chipKey, chipsForSearch, createTasteStore, currentScore,
  hasHistory, rankChips, visibleChips,
} from '../src/utils/taste.js';

const chips = [
  ['Witcher 3', 'The Witcher 3'],
  ['AC Black Flag', 'Assassins Creed Black Flag'],
  ['Crimson Desert', 'Crimson Desert'],
  ['GTA 6', 'GTA 6'],
  ['Elden Ring', 'Elden Ring'],
  ['Hitman', 'Hitman'],
  ['DOOM', 'DOOM'],
  ['CS2', 'Counter Strike 2'],
];
const labels = (list) => list.map(([label]) => label);
const NOW = 1_800_000_000_000;

const memoryStorage = () => {
  const data = new Map();
  return {
    getItem: (k) => (data.has(k) ? data.get(k) : null),
    setItem: (k, v) => data.set(k, String(v)),
    removeItem: (k) => data.delete(k),
    data,
  };
};

test('a new visitor sees the saved order', () => {
  assert.deepEqual(rankChips(chips, {}, NOW), chips);
  assert.equal(hasHistory(chips, {}, NOW), false);
});

test('used chips move up, most used first, the rest keep their saved order', () => {
  let taste = {};
  taste = addUse(taste, chipKey(chips[6]), 'click', NOW); // DOOM once
  taste = addUse(taste, chipKey(chips[3]), 'click', NOW); // GTA 6 twice
  taste = addUse(taste, chipKey(chips[3]), 'search', NOW);
  assert.deepEqual(labels(rankChips(chips, taste, NOW)), [
    'GTA 6', 'DOOM', 'Witcher 3', 'AC Black Flag', 'Crimson Desert', 'Elden Ring', 'Hitman', 'CS2',
  ]);
});

test('recent use beats an old habit: scores halve every two weeks', () => {
  const entry = { score: 4, at: NOW - 2 * HALF_LIFE_MS };
  assert.equal(currentScore(entry, NOW), 1);
  let taste = { [chipKey(chips[4])]: { score: 3, at: NOW - 3 * HALF_LIFE_MS } }; // Elden Ring, months ago
  taste = addUse(taste, chipKey(chips[2]), 'click', NOW); // Crimson Desert today
  assert.deepEqual(labels(rankChips(chips, taste, NOW)).slice(0, 2), ['Crimson Desert', 'Elden Ring']);
});

test('opening a story counts, but less than choosing the game', () => {
  let taste = addUse({}, chipKey(chips[5]), 'open', NOW);
  taste = addUse(taste, chipKey(chips[7]), 'click', NOW);
  assert.deepEqual(labels(rankChips(chips, taste, NOW)).slice(0, 2), ['CS2', 'Hitman']);
});

test('unknown kinds and empty keys change nothing', () => {
  const taste = { a: { score: 1, at: NOW } };
  assert.equal(addUse(taste, 'a', 'stare', NOW), taste);
  assert.equal(addUse(taste, '', 'click', NOW), taste);
});

test('searches find the games they are about', () => {
  assert.deepEqual(labels(chipsForSearch('witcher', chips)), ['Witcher 3']);
  assert.deepEqual(labels(chipsForSearch('GTA 6 trailer', chips)), ['GTA 6']);
  assert.deepEqual(labels(chipsForSearch('counter strike 2 skins', chips)), ['CS2']);
  assert.deepEqual(chipsForSearch('rtx', chips), []);
  assert.deepEqual(chipsForSearch('go', chips), [], 'too short to mean anything');
});

test('six chips show first, plus the active one if it ranks lower', () => {
  assert.deepEqual(labels(visibleChips(chips, chipKey(chips[0]))), labels(chips.slice(0, 6)));
  assert.deepEqual(labels(visibleChips(chips, chipKey(chips[7]))), [...labels(chips.slice(0, 6)), 'CS2']);
});

test('the store keeps taste in this browser, and Reset clears it', () => {
  const storage = memoryStorage();
  const store = createTasteStore(storage, () => NOW);
  store.record([chipKey(chips[3])], 'click');
  store.record(chipKey(chips[3]), 'open');
  assert.equal(store.read()[chipKey(chips[3])].score, 1.5);
  store.reset([chipKey(chips[3])]);
  assert.deepEqual(store.read(), {});
  store.record(chipKey(chips[1]), 'click');
  store.reset();
  assert.equal(storage.getItem(TASTE_KEY), null);
});

test('broken or blocked storage never breaks the page', () => {
  const broken = memoryStorage();
  broken.setItem(TASTE_KEY, '{not json');
  assert.deepEqual(createTasteStore(broken).read(), {});
  broken.setItem(TASTE_KEY, '[1,2]');
  assert.deepEqual(createTasteStore(broken).read(), {});
  const blocked = { getItem() { throw new Error('denied'); }, setItem() { throw new Error('denied'); }, removeItem() { throw new Error('denied'); } };
  const store = createTasteStore(blocked);
  assert.doesNotThrow(() => store.record('x', 'click'));
  assert.doesNotThrow(() => store.reset());
  assert.deepEqual(store.read(), {});
});

test('a very long history keeps only the strongest entries', () => {
  let taste = {};
  for (let i = 0; i < 205; i += 1) taste = addUse(taste, `k${i}`, i === 0 ? 'click' : 'open', NOW);
  assert.equal(Object.keys(taste).length, 200);
  assert.ok(taste.k0, 'the strongest entry stays');
});
