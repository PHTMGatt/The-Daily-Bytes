import assert from 'node:assert/strict';
import { before, after, beforeEach } from 'node:test';
import { installFakeMongo } from './fakeMongo.mjs';
import { startTestApp } from './testApp.mjs';

process.env.JWT_SECRET_KEY = 'only-for-tests-and-long-enough-to-be-accepted';
process.env.MONGODB_URI = 'mongodb://127.0.0.1:1';

export const db = installFakeMongo();
const { connectMongo } = await import('../../dist/config/mongo.js');
const { createSessionToken } = await import('../../dist/lib/authSession.js');
const { default: savedRoutes } = await import('../../dist/routes/api/savedArticles.js');

export const saves = db.collection('saved_articles');
let app;
let visitor = 0;

// Each round gets an empty list and its own address, so the request limit never gets in the way.
export const startRound = () => {
  saves.docs = [];
  db.fault = null;
  visitor += 1;
};

before(async () => {
  await connectMongo();
  app = await startTestApp('/api/saved', savedRoutes);
});
after(() => app.close());
beforeEach(startRound);

// `token` sends that exact token instead of a fresh one for `user` (for forged or broken tokens).
// Signing in needs a real account now (a pass for a deleted account is refused), so `user` gets one.
const ensureAccount = (user) => {
  const users = db.collection('users');
  const key = user.toLowerCase();
  if (!users.docs.some((doc) => doc.usernameNormalized === key)) {
    users.add({ username: user, usernameNormalized: key, email: `${key}@example.test`, emailNormalized: `${key}@example.test`, passwordHash: 'x', createdAt: new Date(), emailVerified: true });
  }
};

export const call = (method, path, { body, user = 'reader', token } = {}) => {
  if (user && token === undefined) ensureAccount(user);
  const bearer = token ?? (user ? createSessionToken(user, process.env.JWT_SECRET_KEY) : '');
  return app.send(method, path, {
    body,
    ip: `10.2.0.${visitor}`,
    headers: bearer ? { authorization: `Bearer ${bearer}` } : {},
  });
};

// Saves made before slots and size limits existed: no slot number, any length.
export const oldSave = (i, extra = {}) => ({
  usernameNormalized: 'reader',
  title: `Old ${i}`,
  url: `https://example.com/old/${i}`,
  description: 'Old story',
  image: '',
  source: 'Example',
  publishedAt: '2026-10-25T20:00:00Z',
  topic: 'gaming',
  savedAt: new Date(1_700_000_000_000 + i),
  ...extra,
});

export const addOldSaves = (count, extra) => {
  for (let i = 0; i < count; i += 1) saves.add(oldSave(i, extra));
  assert.equal(owned(), count);
};

export const owned = (user = 'reader') => saves.docs.filter((doc) => doc.usernameNormalized === user).length;
