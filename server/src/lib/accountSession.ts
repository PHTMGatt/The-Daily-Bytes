import type { Request } from 'express';
import { DailyBytesUser, getDb } from '../config/mongo.js';
import { isGuestUsername, verifySessionToken } from './authSession.js';
import { mailEnabled } from './mailer.js';

export interface SessionInfo {
  usernameNormalized: string;
  guest: boolean;
  /** Whether this reader may use account features. Always true for guests, and while email is off. */
  emailVerified: boolean;
  /** When the pass ends, in milliseconds since 1970. */
  expiresAt: number;
}

export class AuthRequiredError extends Error {
  constructor() { super('AUTH_REQUIRED'); this.name = 'AuthRequiredError'; }
}

const getJwtSecretKey = () => {
  const secret = process.env.JWT_SECRET_KEY;
  if (!secret) throw new Error('JWT_SECRET_KEY is required');
  return secret;
};

const bearerToken = (req: Request) => {
  const header = req.headers.authorization || '';
  return header.startsWith('Bearer ') ? header.slice(7).trim() : '';
};

/**
 * Reads and checks the reader's sign-in pass. Throws AuthRequiredError when there is none, it is
 * forged or expired, the account no longer exists, or the password was changed after it was issued.
 */
export const readSession = async (req: Request): Promise<SessionInfo> => {
  const token = bearerToken(req);
  if (!token) throw new AuthRequiredError();

  let payload;
  try {
    payload = verifySessionToken(token, getJwtSecretKey());
  } catch {
    throw new AuthRequiredError();
  }
  if (typeof payload === 'string' || typeof payload.username !== 'string' || !payload.username.trim()) {
    throw new AuthRequiredError();
  }

  const usernameNormalized = payload.username.trim().toLowerCase();
  const expiresAt = typeof payload.exp === 'number' ? payload.exp * 1000 : 0;

  if (isGuestUsername(usernameNormalized)) {
    if (payload.guest !== true) throw new AuthRequiredError();
    return { usernameNormalized, guest: true, emailVerified: true, expiresAt };
  }

  const user = await getDb().collection<DailyBytesUser>('users').findOne(
    { usernameNormalized },
    { projection: { _id: 0, sessionVersion: 1, emailVerified: 1 } },
  );
  if (!user) throw new AuthRequiredError();
  const passVersion = typeof payload.sv === 'number' ? payload.sv : 0;
  if ((user.sessionVersion ?? 0) !== passVersion) throw new AuthRequiredError();

  return { usernameNormalized, guest: false, emailVerified: !mailEnabled() || user.emailVerified === true, expiresAt };
};
