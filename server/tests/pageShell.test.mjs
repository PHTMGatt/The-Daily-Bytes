import test from 'node:test';
import assert from 'node:assert/strict';
import express from 'express';
import { mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { servePageShell } from '../dist/lib/pageShell.js';

const withServer = async (folder, run) => {
  const app = express();
  app.get('*', servePageShell(folder));
  const server = app.listen(0, '127.0.0.1');
  await new Promise((resolve) => server.once('listening', resolve));
  try {
    await run(`http://127.0.0.1:${server.address().port}`);
  } finally {
    server.closeAllConnections();
    await new Promise((resolve) => server.close(resolve));
  }
};

test('every page address gets the app page from memory, without opening the file again', async () => {
  const folder = mkdtempSync(path.join(tmpdir(), 'daily-bytes-page-'));
  try {
    writeFileSync(path.join(folder, 'index.html'), '<!doctype html><title>Daily Bytes</title>');
    await withServer(folder, async (base) => {
      rmSync(path.join(folder, 'index.html'));
      for (const address of ['/saved', '/reset-password?token=x', '/..%2f..%2fetc%2fpasswd']) {
        const res = await fetch(base + address);
        assert.equal(res.status, 200);
        assert.match(res.headers.get('content-type'), /text\/html/);
        assert.equal(res.headers.get('cache-control'), 'public, max-age=0');
        assert.equal(await res.text(), '<!doctype html><title>Daily Bytes</title>');
      }
    });
  } finally {
    rmSync(folder, { recursive: true, force: true });
  }
});

test('the page is marked only while the site can send email', async () => {
  const folder = mkdtempSync(path.join(tmpdir(), 'daily-bytes-page-'));
  const mail = { MAIL_TRANSPORT: 'outbox', PUBLIC_APP_URL: 'https://dailybytes.test' };
  try {
    writeFileSync(path.join(folder, 'index.html'), '<!doctype html><html lang="en"></html>');
    const page = () => {
      let sent;
      const handler = servePageShell(folder);
      handler({}, { setHeader() {}, type() { return this; }, send(html) { sent = html; } });
      return sent;
    };
    assert.doesNotMatch(page(), /data-mail/);
    Object.assign(process.env, mail);
    assert.match(page(), /<html data-mail="on" lang="en">/);
  } finally {
    Object.keys(mail).forEach((name) => delete process.env[name]);
    rmSync(folder, { recursive: true, force: true });
  }
});

test('a server without a built client says not found instead of failing to start', async () => {
  const folder = mkdtempSync(path.join(tmpdir(), 'daily-bytes-page-'));
  try {
    await withServer(folder, async (base) => {
      const res = await fetch(`${base}/saved`);
      assert.equal(res.status, 404);
    });
  } finally {
    rmSync(folder, { recursive: true, force: true });
  }
});
