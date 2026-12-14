import test from 'node:test';
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { elements, loadComponent } from './component.mjs';

const require = createRequire(import.meta.url);
const story = { title: 'A story', url: 'https://example.com/a', source: 'IGN', published_at: '2026-12-12T12:00:00Z' };

// The page as it looks once its stories are in, or while loading with `stories` null.
const openHub = (search = '', hub = 'gaming', stories = [story, { ...story, url: 'https://example.com/b' }]) => {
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
      if (Array.isArray(value) && lists++ === 0) return [stories ?? [], () => {}];
      return [value === true ? !stories : value, () => {}];
    },
  };
  const page = [...elements(loadComponent('pages/DailyByte', { react, 'react-router-dom': router })({ hub }), ['ChipStrip', 'StoryCard'])];
  const text = (element) => [element.props.children].flat(9).filter((part) => typeof part === 'string').join('');
  return { page, moves, button: (label) => page.find((e) => e.type === 'button' && text(e) === label), text };
};

test('a chip stays on the page it is on, and "All" goes back to the plain address', () => {
  const games = openHub('?q=Elden%20Ring');
  games.button('GTA 6').props.onClick();
  games.button('All').props.onClick();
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

test('a feed is called by its name, not by the words it searches for', () => {
  for (const [search, hub, name] of [['', 'gaming', 'My games'], ['', 'tech', 'My gear'], ['?q=The%20Witcher%203', 'gaming', 'Witcher 3']]) {
    for (const stories of [null, []]) {
      const { page, text } = openHub(search, hub, stories);
      const card = page.find((e) => /db-(loading|state)-card/.test(e.props.className));
      const words = [...elements(card)].map(text).join(' ');
      assert.ok(words.includes(name), words);
      assert.doesNotMatch(words, /my games stories|my gear stories|The Witcher 3/);
    }
  }
});

test('what a Save did is shown where it stays in view', () => {
  const { page } = openHub();
  assert.ok(page.some((e) => e.type.name === 'SaveToast'));
});
