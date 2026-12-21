import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

import { choosePicks, findTrending, groupStories, isAbout } from '../src/utils/forYou.js';

const NOW = Date.parse('2026-12-21T12:00:00Z');
const H = 60 * 60 * 1000;
const DEFAULTS = [
  { label: 'GTA 6', query: 'GTA 6', kind: 'game' },
  { label: 'RTX 5090', query: 'RTX 5090', kind: 'tech' },
  { label: 'RTX 5080', query: 'RTX 5080', kind: 'tech' },
  { label: 'Crimson Desert', query: 'Crimson Desert', kind: 'game' },
  { label: 'The Witcher', query: 'The Witcher', kind: 'game' },
];
const CHIPS = [
  { label: 'Witcher 3', query: 'The Witcher 3', kind: 'game' },
  { label: 'DOOM', query: 'DOOM', kind: 'game' },
  { label: 'Elden Ring', query: 'Elden Ring', kind: 'game' },
  { label: 'RTX 5090', query: 'RTX 5090', kind: 'tech' },
];
const story = (title, source, hoursAgo, url = `${title}-${source}`) => ({
  title, url, source: { name: source }, publishedAt: new Date(NOW - hoursAgo * H).toISOString(),
});
const base = { tasteChips: CHIPS, defaults: DEFAULTS, now: NOW, count: 5 };

test('a new visitor gets the five editable defaults, in order', () => {
  const picks = choosePicks({ ...base, taste: {} });
  assert.deepEqual(picks.map((p) => p.label), ['GTA 6', 'RTX 5090', 'RTX 5080', 'Crimson Desert', 'The Witcher']);
  assert.ok(picks.every((p) => p.reason === 'default'));
});

test('with history, taste fills the page first and defaults only pad the gaps', () => {
  const taste = { doom: { score: 4, at: NOW }, 'elden ring': { score: 2, at: NOW } };
  const picks = choosePicks({ ...base, taste });
  assert.deepEqual(picks.map((p) => p.label), ['DOOM', 'Elden Ring', 'GTA 6', 'RTX 5090', 'RTX 5080']);
  assert.deepEqual(picks.map((p) => p.reason), ['taste', 'taste', 'default', 'default', 'default']);
});

test('a used chip that is also a default is not listed twice', () => {
  const picks = choosePicks({ ...base, taste: { 'rtx 5090': { score: 3, at: NOW } } });
  assert.deepEqual(picks.map((p) => p.label), ['RTX 5090', 'GTA 6', 'RTX 5080', 'Crimson Desert', 'The Witcher']);
});

test('Trending replaces the weakest default and is marked, never a taste pick', () => {
  const trending = { label: 'Elden Ring', query: 'Elden Ring', kind: 'game' };
  const fresh = choosePicks({ ...base, taste: {}, trending });
  assert.equal(fresh[4].label, 'Elden Ring');
  assert.equal(fresh[4].reason, 'trending');
  assert.ok(!fresh.some((p) => p.label === 'The Witcher'));

  const taste = Object.fromEntries(['the witcher 3', 'doom', 'elden ring', 'rtx 5090'].map((k) => [k, { score: 1, at: NOW }]));
  const full = choosePicks({ ...base, count: 4, taste, trending: { label: 'GTA 6', query: 'GTA 6', kind: 'game' } });
  assert.ok(full.every((p) => p.reason === 'taste'), 'nothing to replace when every pick is the reader’s');
});

test('Trending is the topic most different sources covered in the window; old and single-source news do not count', () => {
  const cands = [{ label: 'Elden Ring', query: 'Elden Ring', kind: 'game' }, { label: 'DOOM', query: 'DOOM', kind: 'game' }];
  const opts = { windowMs: 48 * H, minSources: 3 };
  const articles = [
    story('Elden Ring DLC dated', 'IGN', 2), story('Elden Ring DLC dated', 'PC Gamer', 5, 'u2'), story('Elden Ring boss guide', 'GameSpot', 30),
    story('DOOM sale', 'IGN', 3), story('DOOM sale again', 'IGN', 4), story('DOOM patch', 'IGN', 6),
    story('DOOM retrospective', 'Eurogamer', 80), story('DOOM retrospective', 'Polygon', 90, 'u3'),
  ];
  assert.equal(findTrending(articles, cands, NOW, opts)?.label, 'Elden Ring');
  assert.equal(findTrending(articles.slice(3), cands, NOW, opts), null, 'one source, or too old, is not trending');
  assert.equal(findTrending(articles, cands, NOW, opts)?.label, findTrending([...articles].reverse(), cands, NOW, opts)?.label, 'order of the feed does not matter');
});

test('each story sits under one pick, newest first; the rest are kept for "More for you"', () => {
  const picks = DEFAULTS.slice(0, 2);
  const articles = [
    story('GTA 6 trailer three', 'IGN', 5), story('RTX 5090 price drop', 'PC Gamer', 1),
    story('GTA 6 on an RTX 5090', 'Eurogamer', 2), story('Steam winter sale', 'IGN', 3),
    story('GTA 6 trailer three', 'IGN', 5),
  ];
  const { byPick, rest } = groupStories(articles, picks);
  assert.deepEqual(byPick(picks[0]).map((a) => a.title), ['GTA 6 on an RTX 5090', 'GTA 6 trailer three']);
  assert.deepEqual(byPick(picks[1]).map((a) => a.title), ['RTX 5090 price drop']);
  assert.deepEqual(rest.map((a) => a.title), ['Steam winter sale']);
  assert.ok(isAbout(articles[0], picks[0]));
});

test('the defaults live in one editable file: GTA 6, RTX 5090, RTX 5080, Crimson Desert, The Witcher', () => {
  const src = readFileSync(new URL('../src/config/featured.ts', import.meta.url), 'utf8');
  const labels = [...src.matchAll(/label: '([^']+)'/g)].map((m) => m[1]);
  assert.deepEqual(labels, ['GTA 6', 'RTX 5090', 'RTX 5080', 'Crimson Desert', 'The Witcher']);
});
