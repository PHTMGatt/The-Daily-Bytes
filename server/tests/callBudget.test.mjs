import test from 'node:test';
import assert from 'node:assert/strict';
import { CallBudget } from '../dist/lib/callBudget.js';

test('the site-wide budget stops at its limit and starts again in the next window', () => {
  const budget = new CallBudget(2, 1000);
  assert.deepEqual([budget.spend(0), budget.spend(10), budget.spend(20), budget.spend(999)], [true, true, false, false]);
  assert.equal(budget.spend(1000), true);
});

test('kept calls stay available after the open share is gone, and nothing passes the total', () => {
  const budget = new CallBudget(4, 1000, 2);
  assert.deepEqual([budget.spend(0), budget.spend(0), budget.spend(0)], [true, true, false]);
  assert.deepEqual([budget.spend(0, true), budget.spend(0, true), budget.spend(0, true)], [true, true, false]);
  assert.equal(budget.spend(1000), true);
});

test('a configured limit keeps an explicit 0 and ignores blank or broken values', async () => {
  const { readCallLimit } = await import('../dist/lib/callBudget.js');
  assert.deepEqual(['0', ' 0 ', '25', '10.9'].map((value) => readCallLimit(value, 300)), [0, 0, 25, 10]);
  assert.deepEqual([undefined, '', '  ', 'lots', '-1'].map((value) => readCallLimit(value, 300)), [300, 300, 300, 300, 300]);
});

test('an overflowing call limit uses the fallback', async () => {
  const { readCallLimit } = await import('../dist/lib/callBudget.js');
  assert.equal(readCallLimit('1e309', 300), 300);
});
