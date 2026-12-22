// From the "20 ways a stranger hacks a vibecoded app" list (Bryen's Notion, 2026-12-21):
// request smuggling (#9) and prototype pollution (#16), against the real Express stack.
import test, { before, after } from 'node:test';
import assert from 'node:assert/strict';
import net from 'node:net';
import express from 'express';

process.env.JWT_SECRET_KEY = 'only-for-tests-and-long-enough-to-be-accepted';
const { errorHandler } = await import('../dist/lib/asyncRoute.js');
const { securityHeaders } = await import('../dist/lib/securityHeaders.js');

let server;
let port;
before(async () => {
  const app = express();
  app.set('trust proxy', 1);
  app.use(securityHeaders);
  app.use(express.json({ limit: '100kb' }));
  app.post('/echo', (req, res) => res.json({ keys: Object.keys(req.body ?? {}) }));
  app.use(errorHandler);
  server = app.listen(0, '127.0.0.1');
  await new Promise((resolve) => server.once('listening', resolve));
  port = server.address().port;
});
after(() => new Promise((resolve) => { server.close(resolve); server.closeAllConnections(); }));

const raw = (text) => new Promise((resolve) => {
  const socket = net.connect(port, '127.0.0.1', () => socket.end(text));
  let reply = '';
  socket.on('data', (chunk) => { reply += chunk; });
  socket.on('close', () => resolve(reply));
  socket.setTimeout(3000, () => socket.destroy());
});

test('a request with both Content-Length and Transfer-Encoding is refused (no smuggling)', async () => {
  const reply = await raw('POST /echo HTTP/1.1\r\nHost: x\r\nContent-Type: application/json\r\nContent-Length: 4\r\nTransfer-Encoding: chunked\r\n\r\n0\r\n\r\nGET /admin HTTP/1.1\r\nHost: x\r\n\r\n');
  assert.match(reply, /^HTTP\/1\.1 400/);
  assert.equal((reply.match(/HTTP\/1\.1 /g) || []).length, 1, 'the hidden second request is never answered');
});

test('__proto__ in a JSON body cannot pollute every object', async () => {
  for (const body of ['{"__proto__":{"polluted":"yes"}}', '{"constructor":{"prototype":{"polluted":"yes"}}}']) {
    const res = await fetch(`http://127.0.0.1:${port}/echo`, { method: 'POST', headers: { 'content-type': 'application/json' }, body });
    assert.ok(res.status < 500);
    assert.equal({}.polluted, undefined);
    assert.equal(Object.prototype.polluted, undefined);
  }
});
