import bcrypt from 'bcrypt';
import { randomBytes } from 'crypto';
import { Router, Request, Response } from 'express';
import { DailyBytesUser, getDb } from '../config/mongo.js';
import { asyncRoute } from '../lib/asyncRoute.js';
import {
  isValidEmail,
  isCommonPassword,
  isValidNewPassword,
  normalizeAccountKey,
  normalizeAccountText,
  readPassword,
} from '../lib/authInputs.js';
import { createGuestSessionToken, createSessionToken, isReservedUsername } from '../lib/authSession.js';
import { createRateLimitMiddleware, RateLimiter } from '../lib/rateLimit.js';

const router = Router();

// Login/register run bcrypt, so cap attempts per client to slow brute force and CPU exhaustion.
router.use(
  ['/login', '/register'],
  createRateLimitMiddleware({
    windowMs: 15 * 60 * 1000,
    max: 30,
    message: 'Too many sign-in attempts. Please wait a few minutes and try again.',
  })
);

// Demo sessions skip bcrypt but still hit MongoDB and mint a token, so cap them separately and more loosely.
router.use(
  '/demo',
  createRateLimitMiddleware({
    windowMs: 15 * 60 * 1000,
    max: 60,
    message: 'Too many demo requests. Please wait a few minutes and try again.',
  })
);

// Failed sign-ins per account, from any address: stops guessing one account's password from many
// addresses (Red Ops 2026-12-21). Unknown names count too, so the answer never reveals which names
// exist. A correct password clears the count.
export const ACCOUNT_FAILURES_MAX = 10;
const accountFailures = new RateLimiter(15 * 60 * 1000, ACCOUNT_FAILURES_MAX, 20_000);

const getJwtSecret = () => {
  const secret = process.env.JWT_SECRET_KEY;
  if (!secret) throw new Error('JWT_SECRET_KEY is required');
  return secret;
};

// Checked when the username is unknown, so both kinds of wrong login take the same time.
const unknownUserHash = bcrypt.hash(randomBytes(24).toString('base64url'), 12);

const createToken = (username: string) => createSessionToken(username, getJwtSecret());

router.post('/demo', async (_req: Request, res: Response) => {
  try {
    // A fresh private guest per visitor (no shared account, nothing to collide with).
    return res.json({ token: createGuestSessionToken(getJwtSecret()) });
  } catch (error) {
    console.error('Daily Bytes demo session failed:', error instanceof Error ? error.message : 'unknown error');
    return res.status(500).json({ message: 'Unable to start demo access right now.' });
  }
});

router.post('/login', asyncRoute(async (req: Request, res: Response) => {
  const username = normalizeAccountText(req.body?.username);
  const password = readPassword(req.body?.password);

  if (!username || !password) {
    return res.status(400).json({ message: 'Username and password are required.' });
  }

  if (isReservedUsername(normalizeAccountKey(username))) {
    return res.status(401).json({ message: 'Invalid username or password.' });
  }

  const accountKey = normalizeAccountKey(username);
  const attempts = accountFailures.check(accountKey);
  if (!attempts.allowed) {
    res.setHeader('Retry-After', String(attempts.retryAfterSeconds));
    return res.status(429).json({ message: 'Too many failed sign-ins for this account. Please wait a few minutes and try again.' });
  }

  try {
    const users = getDb().collection<DailyBytesUser>('users');
    const user = await users.findOne({ usernameNormalized: accountKey });

    const matches = await bcrypt.compare(password, user?.passwordHash ?? (await unknownUserHash));
    if (!user || !matches) {
      accountFailures.hit(accountKey);
      return res.status(401).json({ message: 'Invalid username or password.' });
    }

    accountFailures.reset(accountKey);
    return res.json({ token: createToken(user.username) });
  } catch (error) {
    console.error('Daily Bytes login failed:', error instanceof Error ? error.message : 'unknown error');
    return res.status(500).json({ message: 'Unable to sign in right now.' });
  }
}));

router.post('/register', asyncRoute(async (req: Request, res: Response) => {
  const username = normalizeAccountText(req.body?.username);
  const email = normalizeAccountText(req.body?.email);
  const password = readPassword(req.body?.password);

  if (!username || !email || !password) {
    return res.status(400).json({ message: 'Username, email, and password are required.' });
  }

  if (
    username.length < 3 ||
    username.length > 40 ||
    !isValidNewPassword(password) ||
    !isValidEmail(email)
  ) {
    return res.status(400).json({
      message: 'Use a 3–40 character username, a valid email, and a password of 8 to 72 characters. Accents and emoji count as more than one.',
    });
  }

  if (isCommonPassword(password)) {
    return res.status(400).json({ message: 'That password is one of the most common ones and easy to guess. Please pick another.' });
  }

  if (isReservedUsername(normalizeAccountKey(username))) {
    return res.status(409).json({ message: 'That username is reserved.' });
  }

  try {
    const users = getDb().collection<DailyBytesUser>('users');
    await users.insertOne({
      username,
      usernameNormalized: normalizeAccountKey(username),
      email,
      emailNormalized: normalizeAccountKey(email),
      passwordHash: await bcrypt.hash(password, 12),
      createdAt: new Date(),
    });

    return res.status(201).json({ token: createToken(username) });
  } catch (error: any) {
    if (error?.code === 11000) {
      return res.status(409).json({ message: 'That username or email is already registered.' });
    }

    console.error('Daily Bytes registration failed:', error instanceof Error ? error.message : 'unknown error');
    return res.status(500).json({ message: 'Unable to create your account right now.' });
  }
}));

export default router;
