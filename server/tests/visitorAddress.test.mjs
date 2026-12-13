import test from 'node:test';
import assert from 'node:assert/strict';
import { visitorKey } from '../dist/lib/visitorAddress.js';

const from = (ip, named) => ({ ip, headers: named ? { 'cf-connecting-ip': named } : {} });
const onRender = (run) => {
  const before = process.env.RENDER;
  process.env.RENDER = 'true';
  try { run(); } finally {
    if (before === undefined) delete process.env.RENDER; else process.env.RENDER = before;
  }
};

test('one IPv6 network counts as one visitor, and IPv4 stays exact', () => {
  assert.equal(visitorKey(from('2001:db8:1:2::1')), visitorKey(from('2001:DB8:1:2:ffff:0:0:9')));
  assert.notEqual(visitorKey(from('2001:db8:1:2::1')), visitorKey(from('2001:db8:1:3::1')));
  assert.equal(visitorKey(from('203.0.113.1')), '203.0.113.1');
  assert.equal(visitorKey(from('::ffff:203.0.113.1')), '203.0.113.1');
  assert.equal(visitorKey(from(undefined)), 'unknown');
});

test('the address named by Cloudflare counts on Render only, and only when it is an address', () => {
  assert.equal(visitorKey(from('10.0.0.1', '203.0.113.7')), '10.0.0.1');
  onRender(() => {
    assert.equal(visitorKey(from('10.0.0.1', '203.0.113.7')), '203.0.113.7');
    assert.equal(visitorKey(from('10.0.0.1', 'anything')), '10.0.0.1');
  });
});
