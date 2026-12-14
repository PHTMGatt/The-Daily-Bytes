import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const saved = readFileSync(new URL('../src/pages/Saved.tsx', import.meta.url), 'utf8');
const css = readFileSync(new URL('../src/pages/Saved.css', import.meta.url), 'utf8');

test('the empty reading list has one way back to the feed, and a second, different place to go', () => {
  // Only the header links to the feed; two red buttons to "/" read as a mistake.
  assert.equal(saved.match(/to="\/"/g)?.length, 1);
  assert.match(saved, /<Link to="\/trending" className="saved-secondary">See the latest stories<\/Link>/);
});

test('the empty-state link is styled as a secondary button, not a second red one', () => {
  assert.match(css, /\.saved-empty-state > a\.saved-secondary \{[^}]*background: transparent;/);
});
