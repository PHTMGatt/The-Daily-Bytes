import test from 'node:test';
import assert from 'node:assert/strict';
import { CallBudget } from '../dist/lib/callBudget.js';

test('the site-wide budget stops at its limit and starts again in the next window', () => {
  const budget = new CallBudget(2, 1000);
  assert.deepEqual([budget.spend(0), budget.spend(10), budget.spend(20), budget.spend(999)], [true, true, false, false]);
  assert.equal(budget.spend(1000), true);
});
