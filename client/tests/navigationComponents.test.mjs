import test from 'node:test';
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { elements, loadComponent } from './component.mjs';

const require = createRequire(import.meta.url);

test('each place has one tab, with a name when its text is hidden', () => {
  const router = { ...require('react-router-dom'), useLocation: () => ({ pathname: '/' }) };
  const SideNav = loadComponent('components/SideNav', { 'react-router-dom': router });
  const links = [...elements(SideNav())].filter(({ type }) => type === router.Link);
  assert.deepEqual(links.map(({ props }) => [props.to, props['aria-label']]), [
    ['/', 'Home'], ['/games', 'Gaming'], ['/tech', 'Tech'], ['/trending', 'Trending'], ['/saved', 'Saved'],
  ]);
});

test('header search stays in Tech and uses Games from other pages', () => {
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
    useRef: (current) => ({ current }),
    useState: (initial) => [typeof initial === 'function' ? initial() : initial, () => {}],
  };
  const Navbar = loadComponent('components/Navbar', { react, 'react-router-dom': router });
  for (const path of ['/tech', '/tech/', '/Tech', '/', '/saved']) {
    location.pathname = path;
    const form = [...elements(Navbar())].find(({ type }) => type === 'form');
    form.props.onSubmit({ preventDefault() {} });
  }
  assert.deepEqual(destinations, ['/tech', '/tech', '/tech', '/games', '/games']
    .map((path) => path + '?q=GPU%20%26%20RAM'));
});

test('the account button has a name on phones, where only its icon shows', () => {
  const router = { ...require('react-router-dom'), useLocation: () => ({ pathname: '/', search: '' }), useNavigate: () => () => {} };
  for (const [signedIn, name] of [[false, 'Sign in'], [true, 'Log out']]) {
    const react = {
      ...require('react'),
      useEffect() {},
      useRef: (current) => ({ current }),
      useState: (initial) => [initial === false ? signedIn : typeof initial === 'function' ? initial() : initial, () => {}],
    };
    const Navbar = loadComponent('components/Navbar', { react, 'react-router-dom': router });
    const account = [...elements(Navbar())].find(({ props }) => props.className === 'account-button');
    assert.equal(account.props['aria-label'], name);
  }
});

test('a guest is asked before logging out; a reader with an account is not', (t) => {
  const pass = (claims) => `x.${Buffer.from(JSON.stringify({ exp: Date.now() / 1000 + 3600, ...claims })).toString('base64url')}.x`;
  const asked = [];
  const left = [];
  let answer = false;
  globalThis.window = { confirm: (words) => { asked.push(words); return answer; }, matchMedia: () => ({ matches: false }), location: { assign: (to) => left.push(to) } };
  t.after(() => { delete globalThis.window; });
  const router = { ...require('react-router-dom'), useLocation: () => ({ pathname: '/', search: '' }), useNavigate: () => () => {} };
  const react = {
    ...require('react'), useEffect() {}, useRef: (current) => ({ current }),
    useState: (initial) => [typeof initial === 'function' ? initial() : initial, () => {}],
  };
  const logOut = (claims) => {
    const Navbar = loadComponent('components/Navbar', { react, 'react-router-dom': router }, pass(claims));
    [...elements(Navbar())].find(({ props }) => props['aria-label'] === 'Log out').props.onClick();
  };
  logOut({ username: 'guest-1', guest: true });
  assert.equal(asked.length, 1);
  assert.match(asked[0], /saved as a guest/);
  assert.deepEqual(left, [], '"Cancel" keeps the guest signed in');
  answer = true;
  logOut({ username: 'guest-1', guest: true });
  assert.deepEqual(left, ['/']);
  logOut({ username: 'reader' });
  assert.equal(asked.length, 2, 'no question for an account');
  assert.deepEqual(left, ['/', '/']);
});

test('an old /dailybyte link opens Games (/games) with its search', () => {
  const router = { ...require('react-router-dom'), useLocation: () => ({ search: '?q=GTA%206' }) };
  const KeepSearchRedirect = loadComponent('components/KeepSearchRedirect', { 'react-router-dom': router });
  assert.equal(KeepSearchRedirect({ to: '/games' }).props.to, '/games?q=GTA%206');
});

test('signing in from the header comes back to the page you were on', () => {
  const location = { pathname: '/tech', search: '?q=NVIDIA%20GPU' };
  const router = { ...require('react-router-dom'), useLocation: () => location, useNavigate: () => () => {} };
  const react = { ...require('react'), useEffect() {}, useRef: (current) => ({ current }), useState: (initial) => [typeof initial === 'function' ? initial() : initial, () => {}] };
  const Navbar = loadComponent('components/Navbar', { react, 'react-router-dom': router });
  const account = [...elements(Navbar())].find(({ props }) => props.className === 'account-button');
  assert.deepEqual(account.props.state, { from: '/tech?q=NVIDIA%20GPU' });
});
