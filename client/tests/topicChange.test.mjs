import test from 'node:test';
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { readFileSync } from 'node:fs';
import { loadComponent } from './component.mjs';

const require = createRequire(import.meta.url);

test('the older-stories notice is cleared as soon as a new topic starts loading', (t) => {
  // Which useState call holds the notice, read from the page so this follows the code.
  const source = readFileSync(new URL('../src/pages/DailyByte.tsx', import.meta.url), 'utf8');
  const states = [...source.matchAll(/const \[(\w+), \w+\] = useState/g)].map((match) => match[1]);
  const staleAt = states.indexOf('stale');
  assert.notEqual(staleAt, -1);

  // The news request never answers, so only what happens before the answer is seen.
  const realFetch = globalThis.fetch;
  globalThis.fetch = () => new Promise(() => {});
  // A wide screen.
  globalThis.window = { matchMedia: () => ({ matches: false, addEventListener() {} }) };
  t.after(() => { globalThis.fetch = realFetch; delete globalThis.window; });

  const set = [];
  let call = 0;
  const effects = [];
  const react = {
    ...require('react'),
    useState: (initial) => {
      const at = call++;
      return [typeof initial === 'function' ? initial() : initial, (value) => set.push([at, value])];
    },
    useRef: (value) => ({ current: value }),
    useEffect: (run) => effects.push(run),
  };
  const router = { ...require('react-router-dom'), useLocation: () => ({ pathname: '/dailybyte', search: '?q=Elden+Ring' }), useNavigate: () => () => {} };
  loadComponent('pages/DailyByte', { react, 'react-router-dom': router })({});
  // The first effect follows the screen size, the second loads the topic.
  effects[0]();
  effects[1]();
  assert.deepEqual(set.filter(([at]) => at === staleAt), [[staleAt, false]]);
});
