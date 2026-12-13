import test from 'node:test';
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';
import { Children, isValidElement } from 'react';
import { buildSync } from 'esbuild';

const require = createRequire(import.meta.url);

// Run the component with test hooks and its real JSX, without a browser.
const loadComponent = (name, hooks) => {
  const entry = new URL('../src/components/' + name + '.tsx', import.meta.url);
  const { outputFiles } = buildSync({
    entryPoints: [fileURLToPath(entry)], bundle: true, write: false, platform: 'node',
    format: 'cjs', packages: 'external', jsx: 'automatic', loader: { '.css': 'empty' },
  });
  const module = { exports: {} };
  const load = (id) => hooks[id] ?? require(id);
  const run = new Function('require', 'module', 'exports', 'localStorage', outputFiles[0].text);
  run(load, module, module.exports, { getItem: () => null, removeItem() {} });
  return module.exports.default;
};

function* elements(element) {
  if (!isValidElement(element)) return;
  yield element;
  for (const child of Children.toArray(element.props.children)) yield* elements(child);
}

test('all five icon-only rail links have names when their text is hidden', () => {
  const router = { ...require('react-router-dom'), useLocation: () => ({ pathname: '/' }) };
  const SideNav = loadComponent('SideNav', { 'react-router-dom': router });
  const links = [...elements(SideNav())].filter(({ type }) => type === router.Link);
  assert.deepEqual(links.map(({ props }) => [props.to, props['aria-label']]), [
    ['/', 'Home'], ['/dailybyte', 'Gaming'], ['/tech', 'Tech'], ['/saved', 'Saved'], ['/trending', 'Trending'],
  ]);
});

test('header search stays in Tech and uses Gaming from other pages', () => {
  const destinations = [];
  const location = { pathname: '/', search: '?q=GPU+%26+RAM' };
  const router = {
    ...require('react-router-dom'),
    useLocation: () => location,
    useNavigate: () => (path) => destinations.push(path),
  };
  const react = {
    ...require('react'),
    useEffect() {},
    useState: (initial) => [typeof initial === 'function' ? initial() : initial, () => {}],
  };
  const Navbar = loadComponent('Navbar', { react, 'react-router-dom': router });
  for (const path of ['/tech', '/tech/', '/Tech', '/dailybyte', '/', '/saved']) {
    location.pathname = path;
    const form = [...elements(Navbar())].find(({ type }) => type === 'form');
    form.props.onSubmit({ preventDefault() {} });
  }
  assert.deepEqual(destinations, ['/tech', '/tech', '/tech', '/dailybyte', '/dailybyte', '/dailybyte']
    .map((path) => path + '?q=GPU%20%26%20RAM'));
});
