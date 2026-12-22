import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { loadComponent } from './component.mjs';

const require = createRequire(import.meta.url);
const src = (path) => readFileSync(new URL(`../src/${path}`, import.meta.url), 'utf8');

test('Featured is the landing page and Games lives at /games', () => {
  const routes = src('main.tsx');
  assert.match(routes, /\{ index: true, element: <Home \/> \}/);
  assert.match(routes, /\{ path: 'games', element: <DailyByte key="gaming" \/> \}/);
  assert.match(src('config/hubs.ts'), /path: '\/games',\s*fallbackTag: 'Gaming'/);
});

test('an old /?q= search link still opens that search in Games', () => {
  const router = { ...require('react-router-dom'), useLocation: () => ({ search: '?q=GTA%206' }) };
  const Home = loadComponent('pages/Home', { 'react-router-dom': router });
  const out = Home();
  assert.equal(out.type, router.Navigate);
  assert.equal(out.props.to, '/games?q=GTA%206');
  assert.equal(out.props.replace, true);
});

test('without a search, / shows Featured', () => {
  const router = { ...require('react-router-dom'), useLocation: () => ({ search: '' }) };
  const Home = loadComponent('pages/Home', { 'react-router-dom': router });
  assert.equal(Home().type.name, 'Featured');
});

test('the page uses only the two opening feeds, so it adds no news calls', () => {
  const page = src('pages/Featured.tsx');
  const calls = page.match(/retrieveNews\(/g) || [];
  assert.equal(calls.length, 2);
  assert.match(page, /HUBS\.gaming\.defaultTopic/);
  assert.match(page, /HUBS\.tech\.defaultTopic/);
});

test('Games and Tech say which section you are in: a visible name and one line', () => {
  const hubs = src('config/hubs.ts');
  assert.match(hubs, /name: 'Gaming',\s*blurb: 'Gaming news/);
  assert.match(hubs, /name: 'Tech',\s*blurb: 'Hardware news/);
  const page = src('pages/DailyByte.tsx');
  assert.match(page, /<header className="page-header">/);
  assert.doesNotMatch(page, /className="sr-only">\{hub\./, 'the section name is no longer hidden');
});
