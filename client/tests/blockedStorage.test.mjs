import test from 'node:test';
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';
import { buildSync } from 'esbuild';

const require = createRequire(import.meta.url);

// A browser set to block site data throws as soon as its storage is named.
const load = (path, hooks = {}) => {
  const { outputFiles } = buildSync({
    entryPoints: [fileURLToPath(new URL(`../src/${path}`, import.meta.url))], bundle: true, write: false, platform: 'node',
    format: 'cjs', packages: 'external', jsx: 'automatic', loader: { '.css': 'empty' },
  });
  const module = { exports: {} };
  const blocked = { get localStorage() { throw new Error('Access is denied for this document.'); } };
  new Function('blocked', 'require', 'module', 'exports', `with (blocked) {${outputFiles[0].text.replace(/^"use strict";/, '')}}`)(blocked, (id) => hooks[id] ?? require(id), module, module.exports);
  return module.exports;
};

test('the site opens with storage blocked: nothing is learned, and the theme is the dark default', () => {
  const { taste, recordSearch } = load('utils/tasteStore.ts');
  recordSearch('elden ring');
  assert.deepEqual(taste.read(), {});

  const themes = [];
  const react = {
    ...require('react'),
    useEffect() {},
    useRef: (current) => ({ current }),
    useState: (initial) => { const value = typeof initial === 'function' ? initial() : initial; themes.push(value); return [value, () => {}]; },
  };
  const router = { ...require('react-router-dom'), useLocation: () => ({ pathname: '/', search: '' }), useNavigate: () => () => {} };
  load('components/Navbar.tsx', { react, 'react-router-dom': router }).default();
  assert.ok(themes.includes('dark'));
});

test('signing in with storage blocked says what to do about it', () => {
  assert.throws(() => load('utils/auth.ts').default.login('x.x.x', '/'), /blocking storage/);
});
