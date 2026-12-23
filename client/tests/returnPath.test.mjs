import test from 'node:test';
import assert from 'node:assert/strict';

import { returnPath } from '../src/utils/returnPath.js';

test('signing in goes back to the feed, search or page it started from', () => {
  assert.equal(returnPath({ from: '/?q=Elden%20Ring' }), '/?q=Elden%20Ring');
  assert.equal(returnPath({ from: '/saved' }), '/saved');
});

test('without a page to go back to it opens Games', () => {
  for (const state of [null, undefined, {}, { from: 5 }, { from: '' }, { from: '/login' }, { from: '/signup?x=1' }, { from: '/forgot-password' }, { from: '/reset-password' }, { from: '/verify-email' }]) {
    assert.equal(returnPath(state), '/');
  }
});

test('it never leaves this site', () => {
  for (const from of ['https://evil.test', '//evil.test', '/\\\\evil.test', '/\\evil.test', 'javascript:alert(1)', '/\t/evil.test', '/\n/evil.test']) {
    assert.equal(returnPath({ from }), '/', JSON.stringify(from));
  }
});

test('an address that only turns into another site once it is tidied up is refused too', () => {
  for (const from of [
    '//daily.bytes//evil.example/x', '/\\daily.bytes//evil.example/x', '//daily.bytes/\\evil.example/x', '//DAILY.BYTES//evil.example/x',
    '//daily.bytes:80//evil.example/x', '//u@daily.bytes//evil.example/x', '//u\uff20daily.bytes//evil.example/x',
    '/.//evil.example/x', '/a/..//evil.example', '/%2e//evil.example', '//[',
  ]) {
    assert.equal(returnPath({ from }), '/', JSON.stringify(from));
  }
});

test('tabs, line breaks and encoded slashes do not open a way out, whatever the result', () => {
  const site = 'https://daily-bytes.example';
  for (const from of [
    '//daily.bytes/\t/evil.example/x', '//daily.bytes/\n/evil.example/x', '//daily.bytes/\r\n/evil.example/x', '/\t/daily.bytes//evil.example/x',
    '/.\t//evil.example/x', '/a/.\n.//evil.example/x', '/\t.//evil.example/x',
    '/%2fevil.example', '/%2F%2Fevil.example', '/%5cevil.example', '/%5C%5Cevil.example', '/.%2f/evil.example', '//daily.bytes/%2fevil.example', '//daily.bytes/%5cevil.example',
  ]) {
    const result = returnPath({ from });
    assert.match(result, /^\/(?!\/)/, JSON.stringify(from));
    // The browser opens the result from a page of this site.
    assert.equal(new URL(result, `${site}/login`).origin, site, JSON.stringify(from));
  }
});

test('an address that cannot be read opens Games', () => {
  for (const from of ['//[', '//[::1', '//%', '//a b/', '//daily.bytes:99999/x', '//daily.bytes:x/', '//\\']) {
    assert.equal(returnPath({ from }), '/', JSON.stringify(from));
  }
});
