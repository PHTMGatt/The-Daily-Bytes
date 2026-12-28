import bcrypt from 'bcrypt';
import { randomBytes } from 'crypto';
import { Router, Request, Response } from 'express';
import { DailyBytesSavedArticle, DailyBytesUser, getDb } from '../config/mongo.js';
import { asyncRoute } from '../lib/asyncRoute.js';
import { AuthRequiredError, readSession } from '../lib/accountSession.js';
import { consumeToken, isWellFormedToken, issueToken, revokeTokens, TOKEN_LIFETIME_SECONDS } from '../lib/authTokens.js';
import { buildMail, mailEnabled, publicAppUrl, sendMail } from '../lib/mailer.js';
import { fingerprint, securityLog } from '../lib/securityLog.js';
import {
  isDisposableEmail,
  isValidEmail,
  isValidNewUsername,
  isCommonPassword,
  isValidNewPassword,
  normalizeAccountKey,
  normalizeAccountText,
  readPassword,
} from '../lib/authInputs.js';
import { createGuestSessionToken, createSessionToken, isReservedUsername } from '../lib/authSession.js';
import { createRateLimitMiddleware, RateLimiter } from '../lib/rateLimit.js';
import { moveStories } from '../lib/savedStories.js';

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
    message: 'Too many guest sessions started here. Please wait a few minutes and try again.',
  })
);

// Email links: few per address, so nobody can use the site to flood someone's inbox or guess codes.
router.use(
  ['/forgot-password', '/reset-password', '/verify-email', '/resend-verification', '/delete-account'],
  createRateLimitMiddleware({
    windowMs: 15 * 60 * 1000,
    max: 10,
    message: 'Too many requests. Please wait a few minutes and try again.',
  })
);
export const EMAILS_PER_HOUR = 3;
const emailSends = new RateLimiter(60 * 60 * 1000, EMAILS_PER_HOUR, 20_000);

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

const createToken = (username: string, sessionVersion = 0) => createSessionToken(username, getJwtSecret(), sessionVersion);

const users = () => getDb().collection<DailyBytesUser>('users');

const sendVerification = async (user: Pick<DailyBytesUser, 'email' | 'emailNormalized' | 'usernameNormalized'>) => {
  const token = await issueToken('verify', user.usernameNormalized, user.emailNormalized);
  return sendMail(buildMail(
    user.email,
    'Confirm your Daily Bytes email',
    ['Thanks for joining Daily Bytes.', 'Please confirm this is your email to finish setting up your account. The link works for 24 hours.'],
    { label: 'Confirm my email', url: `${publicAppUrl()}/verify-email#token=${token}` },
  ));
};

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
      const after = accountFailures.hit(accountKey);
      securityLog(after.allowed ? 'login_failed' : 'account_locked', { account: fingerprint(accountKey) });
      return res.status(401).json({ message: 'Invalid username or password.' });
    }

    accountFailures.reset(accountKey);
    return res.json({ token: createToken(user.username, user.sessionVersion ?? 0) });
  } catch (error) {
    console.error('Daily Bytes login failed:', error instanceof Error ? error.message : 'unknown error');
    return res.status(500).json({ message: 'Unable to sign in right now.' });
  }
}));

/** The account exists by now, so trouble here must not turn a finished sign-up into an error. */
const bringGuestStories = async (req: Request, account: string) => {
  try {
    const session = await readSession(req);
    if (session.guest) await moveStories(getDb().collection<DailyBytesSavedArticle>('saved_articles'), session.usernameNormalized, account);
  } catch (error) {
    if (!(error instanceof AuthRequiredError)) securityLog('guest_stories_not_moved', { account: fingerprint(account) });
  }
};

router.post('/register', asyncRoute(async (req: Request, res: Response) => {
  const username = normalizeAccountText(req.body?.username);
  const email = normalizeAccountText(req.body?.email);
  const password = readPassword(req.body?.password);

  if (!username || !email || !password) {
    return res.status(400).json({ message: 'Username, email, and password are required.' });
  }

  if (!isValidNewUsername(username)) {
    return res.status(400).json({ message: 'Use a 3–40 character username of plain letters, numbers, dots, dashes or underscores.' });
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

  if (isDisposableEmail(email)) {
    return res.status(400).json({ message: 'Please use your own email address, not a throwaway inbox.' });
  }

  if (isCommonPassword(password)) {
    return res.status(400).json({ message: 'That password is one of the most common ones and easy to guess. Please pick another.' });
  }

  if (isReservedUsername(normalizeAccountKey(username))) {
    return res.status(409).json({ message: 'That username is reserved.' });
  }

  try {
    const account = {
      username,
      usernameNormalized: normalizeAccountKey(username),
      email,
      emailNormalized: normalizeAccountKey(email),
      passwordHash: await bcrypt.hash(password, 12),
      createdAt: new Date(),
      emailVerified: false,
      sessionVersion: 0,
    };
    await users().insertOne(account);
    await bringGuestStories(req, account.usernameNormalized);

    const verificationRequired = mailEnabled();
    if (verificationRequired) {
      // Sent after answering, so the reply time never depends on the mail service.
      void sendVerification(account).catch(() => securityLog('verify_mail_failed', { account: fingerprint(account.usernameNormalized) }));
    }
    return res.status(201).json({ token: createToken(username), verificationRequired });
  } catch (error: any) {
    if (error?.code === 11000) {
      return res.status(409).json({ message: 'That username or email is already registered.' });
    }

    console.error('Daily Bytes registration failed:', error instanceof Error ? error.message : 'unknown error');
    return res.status(500).json({ message: 'Unable to create your account right now.' });
  }
}));

const FORGOT_ANSWER = 'If that email has an account, we sent a link to reset the password. It works for 15 minutes.';

// Same answer, same speed, whether or not the email has an account: the work happens after replying.
router.post('/forgot-password', asyncRoute(async (req: Request, res: Response) => {
  const email = normalizeAccountText(req.body?.email);
  if (!email || !isValidEmail(email)) {
    return res.status(400).json({ message: 'Enter the email you signed up with.' });
  }
  if (!mailEnabled()) {
    return res.status(503).json({ message: "We can't send reset emails yet. You can still browse as a guest, or create a new account with another email." });
  }

  const emailNormalized = normalizeAccountKey(email);
  void (async () => {
    if (!emailSends.hit(`reset:${emailNormalized}`).allowed) {
      securityLog('reset_throttled', { email: fingerprint(emailNormalized) });
      return;
    }
    const user = await users().findOne({ emailNormalized });
    if (!user || isReservedUsername(user.usernameNormalized)) {
      securityLog('reset_unknown_email', { email: fingerprint(emailNormalized) });
      return;
    }
    const token = await issueToken('reset', user.usernameNormalized, emailNormalized);
    await sendMail(buildMail(
      user.email,
      'Reset your Daily Bytes password',
      ['Someone asked to reset the password for your Daily Bytes account.', `If it was you, choose a new password with the button below. The link works for ${TOKEN_LIFETIME_SECONDS.reset / 60} minutes and only once.`],
      { label: 'Choose a new password', url: `${publicAppUrl()}/reset-password#token=${token}` },
    ));
    securityLog('reset_requested', { account: fingerprint(user.usernameNormalized) });
  })().catch(() => securityLog('reset_failed'));

  return res.json({ message: FORGOT_ANSWER });
}));

router.post('/reset-password', asyncRoute(async (req: Request, res: Response) => {
  const token = req.body?.token;
  const password = readPassword(req.body?.password);
  if (!isWellFormedToken(token) || !password) {
    return res.status(400).json({ message: 'This reset link is not valid. Ask for a new one.' });
  }
  // Checked before the code is used up, so a weak password does not waste the link.
  if (!isValidNewPassword(password)) {
    return res.status(400).json({ message: 'Use a password of 8 to 72 characters. Accents and emoji count as more than one.' });
  }
  if (isCommonPassword(password)) {
    return res.status(400).json({ message: 'That password is one of the most common ones and easy to guess. Please pick another.' });
  }

  const record = await consumeToken('reset', token);
  if (!record) {
    securityLog('reset_link_refused');
    return res.status(400).json({ message: 'This reset link has expired or was already used. Ask for a new one.' });
  }

  // Raising the session version signs the account out everywhere, including anyone who had the old password.
  // Opening the emailed link also proves the reader owns the address.
  const changed = await users().updateOne(
    { usernameNormalized: record.usernameNormalized, emailNormalized: record.emailNormalized },
    { $set: { passwordHash: await bcrypt.hash(password, 12), emailVerified: true }, $inc: { sessionVersion: 1 } },
  );
  if (!changed.matchedCount) {
    return res.status(400).json({ message: 'This reset link has expired or was already used. Ask for a new one.' });
  }
  await revokeTokens('reset', record.usernameNormalized);
  accountFailures.reset(record.usernameNormalized);
  securityLog('password_reset', { account: fingerprint(record.usernameNormalized) });
  return res.json({ message: 'Your password is changed and every old sign-in is ended. Sign in with the new password.' });
}));

router.post('/verify-email', asyncRoute(async (req: Request, res: Response) => {
  const refused = () => res.status(400).json({ message: 'This confirmation link has expired or was already used. Sign in and send a new one.' });
  const token = req.body?.token;
  if (!isWellFormedToken(token)) return refused();

  const record = await consumeToken('verify', token);
  if (!record) return refused();
  const confirmed = await users().updateOne(
    { usernameNormalized: record.usernameNormalized, emailNormalized: record.emailNormalized },
    { $set: { emailVerified: true } },
  );
  if (!confirmed.matchedCount) return refused();
  securityLog('email_verified', { account: fingerprint(record.usernameNormalized) });
  return res.json({ message: 'Your email is confirmed. You are all set.' });
}));

const sessionOr401 = async (req: Request, res: Response) => {
  try {
    return await readSession(req);
  } catch (error) {
    if (error instanceof AuthRequiredError) {
      res.status(401).json({ message: 'Please sign in again.' });
      return null;
    }
    throw error;
  }
};

router.post('/resend-verification', asyncRoute(async (req: Request, res: Response) => {
  const session = await sessionOr401(req, res);
  if (!session) return;
  if (session.guest) return res.status(400).json({ message: 'Guests have no email to confirm.' });
  if (!mailEnabled()) return res.status(503).json({ message: 'Email is not available yet.' });

  const user = await users().findOne({ usernameNormalized: session.usernameNormalized });
  if (!user) return res.status(401).json({ message: 'Please sign in again.' });
  if (user.emailVerified === true) return res.json({ message: 'Your email is already confirmed.' });
  if (!emailSends.hit(`verify:${user.usernameNormalized}`).allowed) {
    return res.status(429).json({ message: 'We already sent a few links. Check your inbox and spam folder, or try again in an hour.' });
  }
  await sendVerification(user);
  return res.json({ message: 'We sent a new link. Check your inbox.' });
}));

/**
 * Deletes the signed-in reader's account and everything stored for it (saves, open email links).
 * Needs the password again, and counts wrong ones toward the same per-account lock as sign-in.
 */
router.post('/delete-account', asyncRoute(async (req: Request, res: Response) => {
  const session = await sessionOr401(req, res);
  if (!session) return;
  if (session.guest) return res.status(400).json({ message: 'Guest sessions delete themselves when the hour ends.' });

  const password = readPassword(req.body?.password);
  const key = session.usernameNormalized;
  if (!accountFailures.check(key).allowed) {
    return res.status(429).json({ message: 'Too many wrong passwords for this account. Please wait a few minutes and try again.' });
  }
  const user = await users().findOne({ usernameNormalized: key });
  if (!user) return res.status(401).json({ message: 'Please sign in again.' });
  if (!password || !(await bcrypt.compare(password, user.passwordHash))) {
    accountFailures.hit(key);
    securityLog('delete_refused', { account: fingerprint(key) });
    return res.status(401).json({ message: 'That password is not right.' });
  }

  await getDb().collection('saved_articles').deleteMany({ usernameNormalized: key });
  await getDb().collection('auth_tokens').deleteMany({ usernameNormalized: key });
  await users().deleteOne({ usernameNormalized: key });
  accountFailures.reset(key);
  securityLog('account_deleted', { account: fingerprint(key) });
  return res.json({ message: 'Your account and everything saved with it are deleted.' });
}));

/** Who the pass belongs to, for the site's banners: guest time left, or whether the email is confirmed. */
router.get('/me', asyncRoute(async (req: Request, res: Response) => {
  const session = await sessionOr401(req, res);
  if (!session) return;
  return res.json({
    guest: session.guest,
    emailVerified: session.emailVerified,
    mailEnabled: mailEnabled(),
    expiresAt: session.expiresAt,
  });
}));

export default router;
