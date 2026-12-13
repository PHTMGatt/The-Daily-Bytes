import test from 'node:test';
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { elements, loadComponent } from './component.mjs';

const require = createRequire(import.meta.url);

test('all five icon-only rail links have names when their text is hidden', () => {
  const router = { ...require('react-router-dom'), useLocation: () => ({ pathname: '/' }) };
  const SideNav = loadComponent('components/SideNav', { 'react-router-dom': router });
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
  const Navbar = loadComponent('components/Navbar', { react, 'react-router-dom': router });
  for (const path of ['/tech', '/tech/', '/Tech', '/dailybyte', '/', '/saved']) {
    location.pathname = path;
    const form = [...elements(Navbar())].find(({ type }) => type === 'form');
    form.props.onSubmit({ preventDefault() {} });
  }
  assert.deepEqual(destinations, ['/tech', '/tech', '/tech', '/dailybyte', '/dailybyte', '/dailybyte']
    .map((path) => path + '?q=GPU%20%26%20RAM'));
});

test('the account button has a name on phones, where only its icon shows', () => {
  const router = { ...require('react-router-dom'), useLocation: () => ({ pathname: '/', search: '' }), useNavigate: () => () => {} };
  for (const [signedIn, name] of [[false, 'Sign in'], [true, 'Log out']]) {
    const react = {
      ...require('react'),
      useEffect() {},
      useState: (initial) => [initial === false ? signedIn : typeof initial === 'function' ? initial() : initial, () => {}],
    };
    const Navbar = loadComponent('components/Navbar', { react, 'react-router-dom': router });
    const account = [...elements(Navbar())].find(({ props }) => props.className === 'account-button');
    assert.equal(account.props['aria-label'], name);
  }
});
