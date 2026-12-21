import test from 'node:test';
import assert from 'node:assert/strict';

import { securityHeaders } from '../dist/lib/securityHeaders.js';

const run = (req) => {
  const headers = {};
  let nexted = false;
  securityHeaders(req, { setHeader: (k, v) => { headers[k] = v; } }, () => { nexted = true; });
  return { headers, nexted };
};

test('sets baseline hardening headers and continues the chain', () => {
  const { headers, nexted } = run({ path: '/', secure: false });
  assert.equal(nexted, true);
  assert.equal(headers['X-Content-Type-Options'], 'nosniff');
  assert.equal(headers['X-Frame-Options'], 'DENY');
  assert.equal(headers['Referrer-Policy'], 'strict-origin-when-cross-origin');
  assert.ok(headers['Permissions-Policy']);
});

test('sends HSTS over secure requests, and always in production', () => {
  const was = process.env.NODE_ENV;
  process.env.NODE_ENV = 'development';
  assert.equal(run({ path: '/', secure: false }).headers['Strict-Transport-Security'], undefined);
  assert.match(run({ path: '/', secure: true }).headers['Strict-Transport-Security'], /max-age=\d+/);
  process.env.NODE_ENV = 'production';
  assert.match(run({ path: '/', secure: false }).headers['Strict-Transport-Security'], /max-age=\d+/);
  process.env.NODE_ENV = was;
});

test('marks API responses no-store but not static assets', () => {
  assert.equal(run({ path: '/api/saved', secure: true }).headers['Cache-Control'], 'no-store');
  assert.equal(run({ path: '/api', secure: true }).headers['Cache-Control'], 'no-store');
  assert.equal(run({ path: '/assets/app.js', secure: true }).headers['Cache-Control'], undefined);
  assert.equal(run({ path: '/apiary', secure: true }).headers['Cache-Control'], undefined);
});

test('CSP keeps everything same-origin except publisher images', () => {
  const { headers } = run({ path: '/', secure: true });
  const csp = headers['Content-Security-Policy'];
  for (const rule of ["default-src 'self'", "script-src 'self'", "style-src 'self'", "connect-src 'self'", "frame-ancestors 'none'", "object-src 'none'", "base-uri 'self'", "form-action 'self'"]) {
    assert.ok(csp.includes(rule), rule);
  }
  assert.match(csp, /img-src 'self' data: https: http:/, 'pictures from any news site still load');
  assert.doesNotMatch(csp, /unsafe-inline|unsafe-eval/);
  assert.equal(headers['Cross-Origin-Resource-Policy'], 'same-origin');
});

test('CSP restricts scripts to same-origin without inline or eval', () => {
  const csp = run({ path: '/', secure: true }).headers['Content-Security-Policy'];
  assert.match(csp, /script-src 'self'(;|$)/);
  assert.doesNotMatch(csp, /unsafe-inline|unsafe-eval/);
});
