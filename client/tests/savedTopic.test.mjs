import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const read = (path) => readFileSync(new URL(`../src/${path}`, import.meta.url), 'utf8');

// A story saved from the home feed was labelled "MY GAMES" (the feed's own query) on the
// reading list, while its card said "INDUSTRY" or "GTA 6". The saved label is now the card's badge.
test('a story saved from a hub keeps the badge its card showed', () => {
  const page = read('pages/DailyByte.tsx');
  assert.match(page, /topic: tagFor\(article\),/);
  assert.doesNotMatch(page, /topic: activeTopic,/);
});

test('a story saved from Latest or a category page keeps the badge its card showed', () => {
  const page = read('components/NewsComponent.tsx');
  assert.match(page, /buildSavedPayload\(article, matchStoryTag\(article, ALL_CHIPS, fallbackTag\)\)/);
});
