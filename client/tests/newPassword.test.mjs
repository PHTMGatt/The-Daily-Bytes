import test from 'node:test';
import assert from 'node:assert/strict';

import { isPasswordTooLong } from '../src/utils/newPassword.js';

test('a new password may fill 72 bytes, the same limit as the server', () => {
  assert.equal(isPasswordTooLong('a'.repeat(72)), false);
  assert.equal(isPasswordTooLong('a'.repeat(73)), true);
  assert.equal(isPasswordTooLong('é'.repeat(36)), false);
  assert.equal(isPasswordTooLong('é'.repeat(37)), true);
  assert.equal(isPasswordTooLong('🗞'.repeat(19)), true);
});
