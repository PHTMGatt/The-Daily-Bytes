import test from 'node:test';
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { elements, loadComponent } from './component.mjs';

const require = createRequire(import.meta.url);
const story = { title: 'A story', url: 'https://example.com/a', source: 'IGN', published_at: '2026-12-12T12:00:00Z' };

// The page as it looks once its stories are in.
const openHub = (search = '', hub = 'gaming') => {
  const moves = [];
  const router = {
    ...require('react-router-dom'),
    useLocation: () => ({ pathname: hub === 'tech' ? '/tech' : '/', search }),
    useNavigate: () => (...to) => moves.push(to),
  };
  let lists = 0;
  const react = {
    ...require('react'),
    useEffect() {},
    useRef: (current) => ({ current }),
    useState: (initial) => {
      const value = typeof initial === 'function' ? initial() : initial;
      if (Array.isArray(value) && lists++ === 0) return [[story, { ...story, url: 'https://example.com/b' }], () => {}];
      return [value === true ? false : value, () => {}];
    },
  };
  const page = [...elements(loadComponent('pages/DailyByte', { react, 'react-router-dom': router })({ hub }))];
  const text = (element) => [element.props.children].flat(9).filter((part) => typeof part === 'string').join('');
  return { page, moves, button: (label) => page.find((e) => e.type === 'button' && text(e) === label), text };
};

test('a chip stays on the page it is on, and "All" goes back to the plain address', () => {
  const games = openHub('?q=Elden%20Ring');
  games.button('GTA 6').props.onClick();
  games.button('All my games').props.onClick();
  assert.deepEqual(games.moves, [['/?q=GTA%206'], ['/']]);

  const tech = openHub('', 'tech');
  tech.button('Corsair').props.onClick();
  assert.deepEqual(tech.moves, [['/tech?q=Corsair']]);
});

test('saving while signed out comes back to the same search after signing in', async () => {
  const { page, moves } = openHub('?q=Elden%20Ring');
  const save = page.find((e) => e.props['aria-label'] === 'Save A story');
  await save.props.onClick();
  assert.deepEqual(moves, [['/login', { state: { from: '/?q=Elden%20Ring' } }]]);
});

test('there is one search box, in the header', () => {
  assert.equal(openHub().page.some((e) => e.type === 'input'), false);
});

test('the combined feed has a name, not the words it searches for', () => {
  const { page, text } = openHub();
  const headings = page.filter((e) => e.type === 'h2').map(text);
  assert.ok(headings.includes('My games'), headings.join(', '));
  assert.ok(!page.some((e) => text(e) === 'my games'));
});

test('what a Save did is shown where it stays in view', () => {
  const { page } = openHub();
  assert.ok(page.some((e) => e.type.name === 'SaveToast'));
});
