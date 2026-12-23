import test from 'node:test';
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { elements, loadComponent } from './component.mjs';

const require = createRequire(import.meta.url);

const show = (error) => {
  const router = { ...require('react-router-dom'), useRouteError: () => error };
  const page = [...elements(loadComponent('pages/ErrorPage', { 'react-router-dom': router })())];
  const links = page.filter((e) => e.type === router.Link).map((e) => [e.props.to, [e.props.children].flat().filter((part) => typeof part === 'string').join('').trim()]);
  return { title: page.find((e) => e.type === 'h1').props.children, reload: page.some((e) => e.type === 'button'), links };
};

test('an unknown address is a missing page', () => {
  for (const error of [undefined, { status: 404, statusText: 'Not Found', internal: true, data: '' }]) {
    const { title, reload } = show(error);
    assert.deepEqual({ title, reload }, { title: "We can't find that page.", reload: false });
  }
});

test('a crash is not called a missing page, and offers a reload', () => {
  const { title, reload } = show(new TypeError('x is undefined'));
  assert.deepEqual({ title, reload }, { title: 'Something went wrong.', reload: true });
});

test('each way out opens the feed it names', () => {
  assert.deepEqual(show(undefined).links, [['/games', 'Gaming'], ['/tech', 'Tech']]);
});
