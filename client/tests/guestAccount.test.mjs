import test from 'node:test';
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { elements, loadComponent } from './component.mjs';

const require = createRequire(import.meta.url);
const pass = (claims) => `x.${Buffer.from(JSON.stringify({ exp: Date.now() / 1000 + 3600, ...claims })).toString('base64url')}.x`;
const GUEST = pass({ username: 'guest-1', guest: true });
const READER = pass({ username: 'reader' });

const words = (page) => page.flatMap((e) => [e.props.children].flat(9)).filter((part) => typeof part === 'string').join(' ');

const openPage = (name, token, state = null, states = {}) => {
  const router = {
    ...require('react-router-dom'),
    useLocation: () => ({ pathname: '/', search: '', state }),
    useSearchParams: () => [new URLSearchParams()],
    useNavigate: () => () => {},
  };
  let at = 0;
  const react = {
    ...require('react'),
    useEffect() {},
    useState: (initial) => [at in states ? states[at++] : (at++, typeof initial === 'function' ? initial() : initial), () => {}],
  };
  const element = loadComponent(`pages/${name}`, { react, 'react-router-dom': router }, token)();
  const page = [...elements(element)];
  return { page, router, sentTo: element.type === router.Navigate ? element.props.to : null, form: page.some((e) => e.type === 'form') };
};

test('a guest who taps "Create a free account" gets the form; only a reader with an account is sent on', () => {
  const guest = openPage('SignUp', GUEST);
  assert.equal(guest.sentTo, null);
  assert.ok(guest.form);
  assert.match(words(guest.page), /saved as a guest move to your new account/);
  assert.equal(openPage('SignUp', READER).sentTo, '/');
  assert.doesNotMatch(words(openPage('SignUp', null).page), /as a guest/);
});

test('a guest can go on from sign-up to the account they already have, and is not offered a second guest hour', () => {
  const signUp = openPage('SignUp', GUEST);
  const link = signUp.page.find((e) => e.type === signUp.router.Link && e.props.to === '/login');
  const login = openPage('Login', GUEST, link.props.state);
  assert.ok(login.form);
  assert.equal(login.page.some((e) => e.props.className === 'auth-demo'), false);
  // Back from a page to the sign-in that led to it still moves on.
  assert.equal(openPage('Login', GUEST, { from: '/tech' }).sentTo, '/tech');
});

test('sign-in says which of its two buttons is at work', () => {
  const label = (busy, className) => openPage('Login', null, null, { 1: busy }).page.find((e) => e.props.className === className).props.children;
  assert.deepEqual([label('guest', 'auth-demo'), label('guest', 'auth-primary')], ['Starting…', 'Sign in']);
  assert.deepEqual([label('account', 'auth-demo'), label('account', 'auth-primary')], ['Browse as a guest', 'Signing in…']);
});

const mailWorks = (t) => {
  globalThis.document = { documentElement: { dataset: { mail: 'on' } } };
  t.after(() => { delete globalThis.document; });
};

test('"Forgot password?" is only offered while the site can send email', (t) => {
  const offered = () => { const { page, router } = openPage('Login', null); return page.some((e) => e.type === router.Link && e.props.to === '/forgot-password'); };
  assert.equal(offered(), false);
  mailWorks(t);
  assert.equal(offered(), true);
});

test('a trip through "Forgot password?" keeps the page to go back to and the story to save', (t) => {
  mailWorks(t);
  const state = { from: '/tech', save: { article: { url: 'https://example.com/a', title: 'A' }, askedAt: 1 } };
  for (const [name, to] of [['Login', '/forgot-password'], ['ForgotPassword', '/login']]) {
    const { page, router } = openPage(name, null, state);
    assert.equal(page.find((e) => e.type === router.Link && e.props.to === to).props.state, state, name);
  }
});

test('a guest has no account to delete, so there is no password to ask for', () => {
  const guest = openPage('DeleteAccount', GUEST);
  assert.equal(guest.form, false);
  assert.match(words(guest.page), /no account to delete/);
  assert.ok(openPage('DeleteAccount', READER).form);
});

// The banner with a guest pass that ends in `ms`, on the page at `pathname`.
const banner = (t, pathname, ms) => {
  const moves = [];
  const timers = {};
  globalThis.window = {
    location: { pathname, search: '?q=Hitman' },
    setTimeout: (run, wait) => { timers.end = { run, wait }; },
    setInterval: (run) => { timers.tick = run; },
    clearTimeout() {}, clearInterval() {}, addEventListener() {}, removeEventListener() {}, dispatchEvent() {},
  };
  t.after(() => { delete globalThis.window; });
  const status = { guest: true, emailVerified: true, mailEnabled: false, expiresAt: Date.now() + ms };
  const effects = [];
  let first = true;
  const react = {
    ...require('react'),
    useEffect: (run) => effects.push(run),
    useState: (initial) => { const value = first ? status : initial; first = false; return [value, () => {}]; },
  };
  const router = { ...require('react-router-dom'), useNavigate: () => (...to) => moves.push(to) };
  loadComponent('components/AccountBanner', { react, 'react-router-dom': router }, GUEST)();
  effects[1]();
  return { moves, timers };
};

test('when the guest hour ends, signing in again comes back to the page they were reading', (t) => {
  const { moves, timers } = banner(t, '/games', 60_000);
  timers.end.run();
  assert.deepEqual(moves, [['/login?guest=ended', { state: { from: '/games?q=Hitman' } }]]);
});

test('the hour ending never takes a half-filled sign-up or sign-in form away', (t) => {
  for (const path of ['/signup', '/login']) {
    const { moves, timers } = banner(t, path, 60_000);
    timers.end.run();
    assert.deepEqual(moves, [], path);
  }
});

test('a phone that slept through the end is told as soon as it is back', (t) => {
  const { moves, timers } = banner(t, '/games', 60_000);
  t.mock.method(Date, 'now', () => 9e15);
  timers.tick();
  assert.equal(moves.length, 1);
});
