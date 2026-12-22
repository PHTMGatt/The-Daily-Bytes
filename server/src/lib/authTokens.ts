import { createHash, randomBytes } from 'crypto';
import { getDb } from '../config/mongo.js';

// One-time codes for email links (reset password, confirm email). The code itself is 32 random bytes
// and travels only in the emailed link; the database keeps a SHA-256 of it, so a leaked database
// cannot be used to reset anyone's password. Each code works once and expires.

export type TokenKind = 'reset' | 'verify';

export interface DailyBytesAuthToken {
  kind: TokenKind;
  tokenHash: string;
  usernameNormalized: string;
  /** For verify codes: the address being confirmed, so a later email change cannot be confirmed by an old link. */
  emailNormalized: string;
  createdAt: Date;
  expiresAt: Date;
}

export const TOKEN_LIFETIME_SECONDS: Record<TokenKind, number> = {
  reset: 15 * 60, // the pre-launch checklist's limit (item 17)
  verify: 24 * 60 * 60,
};

const hashToken = (token: string) => createHash('sha256').update(token).digest('hex');
const tokens = () => getDb().collection<DailyBytesAuthToken>('auth_tokens');

/** A well-formed code: 43 URL-safe characters. Anything else is refused before touching the database. */
export const isWellFormedToken = (token: unknown): token is string => typeof token === 'string' && /^[A-Za-z0-9_-]{43}$/.test(token);

/** Makes a new code for this account, replacing any older code of the same kind. Returns the code. */
export const issueToken = async (kind: TokenKind, usernameNormalized: string, emailNormalized: string) => {
  await tokens().deleteMany({ kind, usernameNormalized });
  const token = randomBytes(32).toString('base64url');
  const now = Date.now();
  await tokens().insertOne({
    kind,
    tokenHash: hashToken(token),
    usernameNormalized,
    emailNormalized,
    createdAt: new Date(now),
    expiresAt: new Date(now + TOKEN_LIFETIME_SECONDS[kind] * 1000),
  });
  return token;
};

/** Uses up a code: returns its record if it was valid and unexpired, and deletes it either way. */
export const consumeToken = async (kind: TokenKind, token: string) => {
  if (!isWellFormedToken(token)) return null;
  const record = await tokens().findOneAndDelete({ kind, tokenHash: hashToken(token) });
  if (!record || record.expiresAt.getTime() <= Date.now()) return null;
  return record;
};

/** Removes every code of one kind for an account (after a password change, all old reset links die). */
export const revokeTokens = (kind: TokenKind, usernameNormalized: string) => tokens().deleteMany({ kind, usernameNormalized });
