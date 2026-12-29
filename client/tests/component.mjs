import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';
import { Children, isValidElement } from 'react';
import { buildSync } from 'esbuild';

const require = createRequire(import.meta.url);

// Run the component with test hooks and its real JSX, without a browser. `token` is the sign-in pass the browser holds.
export const loadComponent = (name, hooks, token = null) => {
  const entry = new URL('../src/' + name + '.tsx', import.meta.url);
  const { outputFiles } = buildSync({
    entryPoints: [fileURLToPath(entry)], bundle: true, write: false, platform: 'node',
    format: 'cjs', packages: 'external', jsx: 'automatic', loader: { '.css': 'empty' },
  });
  const module = { exports: {} };
  const load = (id) => hooks[id] ?? require(id);
  const run = new Function('require', 'module', 'exports', 'localStorage', outputFiles[0].text);
  run(load, module, module.exports, { getItem: (key) => (key === 'daily_bytes_session' ? token : null), removeItem() { token = null; }, setItem() {} });
  return module.exports.default;
};

// `inside` names our own parts to look into as well, such as 'StoryCard'.
export function* elements(element, inside = []) {
  if (!isValidElement(element)) return;
  yield element;
  if (inside.includes(element.type.name)) yield* elements(element.type(element.props), inside);
  for (const child of Children.toArray(element.props.children)) yield* elements(child, inside);
}
