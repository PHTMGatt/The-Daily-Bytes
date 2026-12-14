import test from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

test('the server reads its settings from the .env file beside it', () => {
  const folder = mkdtempSync(path.join(tmpdir(), 'daily-bytes-start-'));
  try {
    // Not a database address, so the start stops as soon as it has read this.
    writeFileSync(path.join(folder, '.env'), 'MONGODB_URI=from-the-file\nJWT_SECRET_KEY=only-for-tests-and-long-enough-to-be-accepted\n');
    const { MONGODB_URI, JWT_SECRET_KEY, ...env } = process.env;
    const { stderr } = spawnSync(process.execPath, [fileURLToPath(new URL('../dist/server.js', import.meta.url))], { cwd: folder, env, encoding: 'utf8', timeout: 30_000 });
    assert.doesNotMatch(stderr, /MONGODB_URI is required/);
    assert.match(stderr, /Invalid scheme/);
  } finally {
    rmSync(folder, { recursive: true, force: true });
  }
});
