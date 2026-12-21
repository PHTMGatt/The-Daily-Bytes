import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const css = (path) => readFileSync(new URL(`../src/${path}`, import.meta.url), 'utf8');
const lum = (hex) => {
  const [r, g, b] = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255)
    .map((v) => (v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4));
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
};
const ratio = (a, b) => { const [x, y] = [lum(a), lum(b)].sort((m, n) => n - m); return (x + 0.05) / (y + 0.05); };
const token = (src, name) => src.match(new RegExp(`${name}:\\s*(#[0-9a-f]{6})`, 'i'))?.[1];

test('white text on the filled red buttons meets WCAG AA (4.5:1)', () => {
  const app = css('App.css');
  for (const name of ['--db-accent-fill', '--db-accent-fill-hover']) {
    const hex = token(app, name);
    assert.ok(hex, `${name} is defined`);
    assert.ok(ratio(hex, '#ffffff') >= 4.5, `${name} ${hex} is ${ratio(hex, '#ffffff').toFixed(2)}:1`);
  }
});

test('buttons with white text use the fill red, not the bright accent', () => {
  assert.match(css('pages/Auth.css'), /\.auth-primary \{\s*background: var\(--db-accent-fill\)/);
  assert.match(css('App.css'), /\.skip-link \{[^}]*background: var\(--db-accent-fill\)/);
  assert.match(css('pages/ErrorPage.css'), /\.error-primary \{\s*background: var\(--db-accent-fill/);
});

test('red text on the light page stays readable', () => {
  const light = css('App.css').split('body.light')[1];
  const hex = token(light, '--db-accent');
  assert.ok(hex && ratio(hex, '#ffffff') >= 4.5, `light accent ${hex}`);
});
