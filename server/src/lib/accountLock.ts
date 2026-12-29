import { createHmac } from 'crypto';
import { getDb } from '../config/mongo.js';

// Failed sign-ins per account, from any address: stops guessing one account's password from many
// addresses (Red Ops 2026-12-21). Unknown names count too, so the answer never reveals which names
// exist. A correct password clears the count.
//
// The count is in the database, so a restart does not give a guesser a fresh start. The name is
// stored scrambled, and the database removes the count when the wait is over.

export const ACCOUNT_FAILURES_MAX = 10;
const WINDOW_MS = 15 * 60 * 1000;

export interface DailyBytesLoginFailures {
  _id: string;
  count: number;
  expiresAt: Date;
}

const failures = () => getDb().collection<DailyBytesLoginFailures>('login_failures');

const idOf = (accountKey: string) => {
  const secret = process.env.JWT_SECRET_KEY;
  if (!secret) throw new Error('JWT_SECRET_KEY is required');
  return createHmac('sha256', secret).update(`login:${accountKey}`).digest('hex');
};

/**
 * Counts one try. Call it before checking the password, so guesses sent at the same moment cannot
 * slip past, and clearFailures when the password was right.
 */
export const countTry = async (accountKey: string, now = Date.now()) => {
  const _id = idOf(accountKey);
  const expiresAt = new Date(now + WINDOW_MS);
  // The database clears old counts about once a minute; until then an old one starts again at zero.
  await failures().updateOne({ _id, expiresAt: { $lte: new Date(now) } }, { $set: { count: 0, expiresAt } });
  const entry = await failures().findOneAndUpdate(
    { _id },
    { $inc: { count: 1 }, $setOnInsert: { expiresAt } },
    { upsert: true, returnDocument: 'after' }
  );
  const count = entry?.count ?? 1;
  return {
    allowed: count <= ACCOUNT_FAILURES_MAX,
    last: count >= ACCOUNT_FAILURES_MAX,
    retryAfterSeconds: Math.max(1, Math.ceil(((entry?.expiresAt ?? expiresAt).getTime() - now) / 1000)),
  };
};

export const clearFailures = (accountKey: string) => failures().deleteOne({ _id: idOf(accountKey) });
