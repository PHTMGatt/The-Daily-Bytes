import test from 'node:test';
import assert from 'node:assert/strict';

import { elements, loadComponent } from './component.mjs';
import { followSavedMarks } from '../src/utils/savedMarks.js';

const soon = () => new Promise((resolve) => { setImmediate(resolve); });

// A tab with a feed open. `answers` holds each request for the saved addresses until the test answers it.
const openFeed = (token) => {
  const tab = new EventTarget();
  const feed = { token, marks: null, changes: 0, answers: [] };
  feed.stop = followSavedMarks({
    account: { getToken: () => feed.token, loggedIn: () => feed.token !== '' },
    load: () => new Promise((resolve, reject) => { feed.answers.push({ resolve, reject }); }),
    show: (marks) => { feed.marks = [...marks]; },
    onAccountChange: () => { feed.changes += 1; },
    tab,
  });
  feed.becomes = (next) => {
    feed.token = next;
    tab.dispatchEvent(new Event('storage'));
  };
  return feed;
};

test('the saved marks follow the account when another tab changes it', async () => {
  const feed = openFeed('reader A');
  feed.answers[0].resolve(['a1', 'a2']);
  await soon();
  assert.deepEqual(feed.marks, ['a1', 'a2']);
  assert.equal(feed.changes, 0);

  feed.becomes('');
  assert.deepEqual(feed.marks, [], 'signed out: gone at once');
  assert.equal(feed.answers.length, 1, 'signed out: nothing to ask for');

  feed.becomes('reader B');
  feed.answers[1].resolve(['b1']);
  await soon();
  assert.deepEqual(feed.marks, ['b1']);
  assert.equal(feed.changes, 2);

  feed.becomes('reader C');
  feed.answers[2].reject(new Error('offline'));
  await soon();
  assert.deepEqual(feed.marks, []);
});

test('a late answer for the last reader is ignored, and so is any answer after leaving the page', async () => {
  const feed = openFeed('reader A');
  feed.becomes('reader B');
  assert.equal(feed.answers.length, 2, 'asks again for the new reader');
  feed.answers[1].resolve(['b1']);
  feed.answers[0].resolve(['a1']);
  await soon();
  assert.deepEqual(feed.marks, ['b1']);

  feed.becomes('reader C');
  feed.stop();
  feed.answers[2].resolve(['c1']);
  await soon();
  assert.deepEqual(feed.marks, []);
  feed.becomes('reader D');
  assert.equal(feed.answers.length, 3);
});

test('both feeds show Saved for accented story addresses returned encoded by the server', () => {
  const stories = ['café', 'résumé'].map((title) => ({ title, url: 'https://example.com/' + title }));
  const saved = new Set(stories.map(({ url }) => new URL(url).href));
  const react = {
    useEffect() {},
    useRef: (current) => ({ current }),
    useState(initial) {
      if (Array.isArray(initial)) return [stories];
      if (initial instanceof Set) return [saved];
      return [initial === true ? false : initial];
    },
  };
  const router = { useLocation: () => ({ search: '' }), useNavigate: () => () => {} };
  for (const name of ['components/NewsComponent', 'pages/DailyByte']) {
    const Feed = loadComponent(name, { react, 'react-router-dom': router });
    const marks = [...elements(Feed({}), ['StoryCard'])].filter(({ props }) => /^story-save/.test(props.className))
      .map(({ props }) => [props['aria-label'], props['aria-pressed']]);
    assert.deepEqual(marks, stories.map(({ title }) => ['Remove ' + title, true]), name);
  }
});
