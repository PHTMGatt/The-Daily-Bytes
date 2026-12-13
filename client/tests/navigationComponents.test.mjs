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
  new Function('require', 'module', 'exports', outputFiles[0].text)(load, module, module.exports);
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
