import test from 'node:test';
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { elements, loadComponent } from './component.mjs';

const require = createRequire(import.meta.url);

// A control that disappears when it is used takes the keyboard focus with it, back to the top of the page.
const strip = (active, topicsOpen, refs) => {
  let ref = 0;
  let state = 0;
  const react = {
    ...require('react'),
    useEffect() {},
    useRef: () => refs[ref++],
    useState: (initial) => [state++ === 0 ? topicsOpen : typeof initial === 'function' ? initial() : initial, () => {}],
  };
  const picked = [];
  const ChipStrip = loadComponent('components/ChipStrip', { react });
  const page = [...elements(ChipStrip({ label: 'My games', allQuery: 'my games', mine: [['DOOM', 'DOOM']], topics: [['Xbox', 'Xbox']], active, onSelect: (query) => picked.push(query) }))];
  return { page, picked };
};
const target = (name, log, focused = true) => ({ focus: () => log.push(name), matches: () => focused });

test('picking in the Topics sheet, which then closes, leaves the focus on the Topics button', () => {
  const log = [];
  const { page, picked } = strip('my games', true, [{ current: null }, { current: null }, { current: target('Topics', log) }]);
  page.find((e) => e.type === 'button' && e.props.children === 'Xbox').props.onClick();
  assert.deepEqual([picked, log], [['Xbox'], ['Topics']]);
});

test('a chip in the row keeps the focus itself', () => {
  const log = [];
  const { page } = strip('my games', false, [{ current: null }, { current: null }, { current: target('Topics', log) }]);
  page.find((e) => e.type === 'button' && e.props.children === 'DOOM').props.onClick();
  assert.deepEqual(log, []);
});

test('clearing a topic, whose chip then goes, moves the focus to All', () => {
  const log = [];
  const row = { querySelector: (what) => (what === '.chip:not(.chip-extra)' ? target('All', log) : null) };
  const { page, picked } = strip('Xbox', false, [{ current: row }, { current: null }, { current: target('Topics', log) }]);
  page.find((e) => /^Clear Xbox/.test(e.props['aria-label'] || '')).props.onClick();
  assert.deepEqual([picked, log], [['my games'], ['All']]);
});

test('Save keeps the focus while it works, and a second tap does nothing until it is done', () => {
  const taps = [];
  const StoryCard = loadComponent('components/StoryCard', {});
  const save = (saving) => [...elements(StoryCard({ article: { title: 'A', url: 'https://example.com/a' }, saving, onToggleSave: () => taps.push(saving) }))].find((e) => e.props['aria-label'] === 'Save A');
  assert.equal(save(true).props.disabled, undefined, 'a disabled button loses the focus');
  save(true).props.onClick();
  save(false).props.onClick();
  assert.deepEqual(taps, [false]);
});

test('turning a page of Trending goes on from its heading, because the buttons go while it loads', () => {
  const log = [];
  let list = true;
  const react = {
    ...require('react'),
    useEffect() {},
    useRef: () => ({ current: target('heading', log) }),
    useState: (initial) => {
      if (Array.isArray(initial) && list) { list = false; return [[{ title: 'A', url: 'https://example.com/a' }], () => {}]; }
      return [initial === true ? false : initial === 0 ? 40 : typeof initial === 'function' ? initial() : initial, () => {}];
    },
  };
  const router = { ...require('react-router-dom'), useLocation: () => ({ pathname: '/trending', search: '' }), useNavigate: () => () => {} };
  const page = [...elements(loadComponent('components/NewsComponent', { react, 'react-router-dom': router })({ keywords: 'gaming' }))];
  page.find((e) => e.type === 'button' && e.props.children === 'Next').props.onClick();
  assert.deepEqual(log, ['heading']);
});

// The Saved page with stories `a`, `b` and `c` in it.
const savedPage = (t, reply, focused) => {
  const log = [];
  const stories = ['a', 'b', 'c'].map((id) => ({ id, title: id, url: `https://example.com/${id}` }));
  const realFetch = globalThis.fetch;
  globalThis.fetch = async () => reply;
  t.after(() => { globalThis.fetch = realFetch; });
  const refs = [{ current: { querySelectorAll: () => stories.map((s) => target(s.id, log, focused)) } }, { current: target('heading', log) }];
  const said = [];
  let ref = 0;
  let lists = 0;
  const react = {
    ...require('react'),
    useEffect() {},
    useRef: () => refs[ref++],
    useState: (initial) => [Array.isArray(initial) && lists++ === 0 ? stories : initial === true ? false : initial, (value) => { if (typeof value === 'string' && value) said.push(value); }],
  };
  const router = require('react-router-dom');
  const pass = `x.${Buffer.from(JSON.stringify({ exp: Date.now() / 1000 + 3600 })).toString('base64url')}.x`;
  const page = [...elements(loadComponent('pages/Saved', { react, 'react-router-dom': router }, pass)())];
  return { log, said, remove: (id) => page.find((e) => e.props['aria-label'] === `Remove ${id} from saved articles`).props.onClick(), toast: page.some((e) => e.type.name === 'SaveToast') };
};

test('removing a saved story says so where it can be seen, and goes on from the next story', async (t) => {
  const { log, said, remove, toast } = savedPage(t, { ok: true, status: 204 });
  assert.ok(toast);
  await remove('b');
  await remove('c');
  assert.deepEqual(log, ['c', 'b']);
  assert.ok(said.includes('Removed from saved articles.'));
});

test('a reader who has moved on meanwhile is not pulled back', async (t) => {
  const { log, remove } = savedPage(t, { ok: true, status: 204 }, false);
  await remove('b');
  assert.deepEqual(log, []);
});

test('a story that could not be removed says why, and keeps the focus where it was', async (t) => {
  const { log, said, remove } = savedPage(t, { ok: false, status: 500, json: async () => ({ message: 'Unable to remove that saved article right now.' }) });
  await remove('b');
  assert.deepEqual(log, []);
  assert.ok(said.includes('Unable to remove that saved article right now.'));
});
