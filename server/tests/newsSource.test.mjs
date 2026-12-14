import test from 'node:test';
import assert from 'node:assert/strict';

import { planNewsSource } from '../dist/lib/newsSource.js';

test('with a Mediastack key every request goes to the provider first', () => {
  assert.equal(planNewsSource({ hasKey: true, category: '' }), 'provider');
  assert.equal(planNewsSource({ hasKey: true, category: 'technology' }), 'provider');
});

test('without a key, gaming and tech searches are served from the RSS feeds', () => {
  assert.equal(planNewsSource({ hasKey: false, category: '' }), 'rss-only');
});

test('without a key, category feeds (no RSS behind them) report not configured', () => {
  assert.equal(planNewsSource({ hasKey: false, category: 'technology' }), 'unconfigured');
});
