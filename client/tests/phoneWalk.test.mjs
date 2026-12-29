import test from 'node:test';
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { readFileSync } from 'node:fs';
import { elements, loadComponent } from './component.mjs';

const require = createRequire(import.meta.url);
const src = (path) => readFileSync(new URL(`../src/${path}`, import.meta.url), 'utf8');

const navbar = (phone, storage) => {
  const log = [];
  let ref = 0;
  const react = {
    ...require('react'),
    useEffect: (run) => log.push(run),
    useRef: (current) => (ref++ === 0 ? { current: { blur: () => log.push('blur') } } : { current }),
    useState: (initial) => [typeof initial === 'function' ? initial() : initial, () => {}],
  };
  const router = { ...require('react-router-dom'), useLocation: () => ({ pathname: '/', search: '?q=GTA' }), useNavigate: () => (path) => log.push(path) };
  globalThis.window = { matchMedia: () => ({ matches: phone }) };
  try {
    const page = [...elements(loadComponent('components/Navbar', { react, 'react-router-dom': router }, storage)())];
    return { page, log };
  } finally { delete globalThis.window; }
};

test('searching on a phone puts the keyboard away, so the results can be seen; a desktop keeps its place', () => {
  for (const [phone, expected] of [[true, ['blur', '/games?q=GTA']], [false, ['/games?q=GTA']]]) {
    const { page, log } = navbar(phone);
    log.length = 0;
    page.find((e) => e.type === 'form').props.onSubmit({ preventDefault() {} });
    assert.deepEqual(log, expected);
  }
});

test('what a Save did shows above the tab bar on a phone held sideways too', () => {
  assert.match(src('components/SaveToast.css'), /@media \(max-width: 760px\), \(max-height: 480px\) \{\s*\.save-toast \{\s*bottom: calc\(82px/);
});

test('the search field leaves 44px to tap inside its border, sideways too', () => {
  const heights = [...src('components/Navbar.css').matchAll(/\.nav-search \{[^}]*?height: (\d+)px/g)].map(([, px]) => Number(px));
  assert.equal(heights.length, 3);
  assert.ok(heights.every((px) => px >= 46), String(heights));
});

test('a new page opens at its top; Back and a reload keep the place the browser remembers', () => {
  const opened = (type) => {
    const moves = [];
    const react = { ...require('react'), useEffect() {}, useLayoutEffect: (run) => run(), useState: (initial) => [typeof initial === 'function' ? initial() : initial, () => {}] };
    const router = { ...require('react-router-dom'), useLocation: () => ({ pathname: '/privacy', search: '' }), useNavigationType: () => type };
    globalThis.window = { scrollTo: (...to) => moves.push(to) };
    try { loadComponent('App', { react, 'react-router-dom': router })(); } finally { delete globalThis.window; }
    return moves;
  };
  assert.deepEqual(['PUSH', 'REPLACE', 'POP'].map(opened), [[[0, 0]], [[0, 0]], []]);
  // The router's own <ScrollRestoration> goes back before the stories are in, and lands near the top.
  assert.doesNotMatch(src('App.tsx'), /<ScrollRestoration/);
});

test('older stories are not called "saved", which here means the reading list', () => {
  for (const file of ['pages/DailyByte.tsx', 'components/NewsComponent.tsx']) assert.doesNotMatch(src(file), /recently saved|news provider/i, file);
});
