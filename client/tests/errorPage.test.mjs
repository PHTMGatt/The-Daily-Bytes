import test from 'node:test';
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { elements, loadComponent } from './component.mjs';

const require = createRequire(import.meta.url);

const show = (error) => {
  const router = { ...require('react-router-dom'), useRouteError: () => error };
  const page = [...elements(loadComponent('pages/ErrorPage', { 'react-router-dom': router })())];
  return { title: page.find((e) => e.type === 'h1').props.children, reload: page.some((e) => e.type === 'button') };
};

test('an unknown address is a missing page', () => {
  assert.deepEqual(show(undefined), { title: "We can't find that page.", reload: false });
  assert.deepEqual(show({ status: 404, statusText: 'Not Found', internal: true, data: '' }), { title: "We can't find that page.", reload: false });
});

test('a crash is not called a missing page, and offers a reload', () => {
  assert.deepEqual(show(new TypeError('x is undefined')), { title: 'Something went wrong.', reload: true });
});
