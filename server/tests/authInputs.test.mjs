import test from 'node:test';
import assert from 'node:assert/strict';
import * as authInputs from '../dist/lib/authInputs.js';
const { normalizeAccountText, normalizeAccountKey, readPassword, isValidEmail, isValidNewPassword } = authInputs;

test('account text trims display values and normalizes lookup keys', () => {
  assert.equal(normalizeAccountText('  Geralt  '), 'Geralt');
  assert.equal(normalizeAccountKey('  Geralt  '), 'geralt');
});

test('password input preserves leading and trailing spaces', () => {
  assert.equal(readPassword('  silver sword  '), '  silver sword  ');
});

test('email validation rejects malformed addresses', () => {
  assert.equal(isValidEmail('reader@example.com'), true);
  assert.equal(isValidEmail('reader@'), false);
  assert.equal(isValidEmail('@example.com'), false);
  assert.equal(isValidEmail('reader example.com'), false);
});

test('new passwords are 8 characters to 72 bytes', () => {
  assert.equal(isValidNewPassword('1234567'), false);
  assert.equal(isValidNewPassword('12345678'), true);
  assert.equal(isValidNewPassword('a'.repeat(72)), true);
  assert.equal(isValidNewPassword('a'.repeat(73)), false);
  assert.equal(isValidNewPassword('é'.repeat(37)), false, 'counts bytes, not letters');
});

test('the most common passwords are refused at sign-up, whatever their case', () => {
  const { isCommonPassword } = authInputs;
  for (const weak of ['password1', 'PASSWORD123', '12345678', 'qwerty123', ' iloveyou ', 'DailyBytes1']) assert.equal(isCommonPassword(weak), true, weak);
  for (const fine of ['correct-horse-1', 'Witcher3-Kaer-Morhen', 'a'.repeat(20)]) assert.equal(isCommonPassword(fine), false, fine);
});
