import crypto from 'crypto';
import jwt from 'jsonwebtoken';

export const DEMO_USERNAME = 'demo';
export const SESSION_DURATION = '12h';

// Each "Try as guest" visitor gets a private, throwaway guest identity (a random, unguessable ID)
// so two visitors never see or change each other's saved articles. A guest lasts one hour: then the
// pass stops working and the database deletes everything that guest saved (Bryen, 2026-12-21).
export const GUEST_PREFIX = 'guest-';
export const GUEST_SESSION_SECONDS = 60 * 60;

export const createGuestUsername = () => `${GUEST_PREFIX}${crypto.randomBytes(16).toString('hex')}`;

export const isGuestUsername = (username: string) => username.toLowerCase().startsWith(GUEST_PREFIX);

/** Names nobody may register or log in with (the old shared demo and the guest namespace). */
export const isReservedUsername = (usernameNormalized: string) =>
  usernameNormalized === DEMO_USERNAME || isGuestUsername(usernameNormalized);

export const createGuestSessionToken = (secret: string) =>
  jwt.sign({ username: createGuestUsername(), guest: true }, secret, { expiresIn: GUEST_SESSION_SECONDS });

/** `sv` is the account's session version: changing the password raises it, which ends every older pass. */
export const createSessionToken = (username: string, secret: string, sessionVersion = 0) =>
  jwt.sign({ username, sv: sessionVersion }, secret, { expiresIn: SESSION_DURATION });

export const verifySessionToken = (token: string, secret: string) =>
  jwt.verify(token, secret, { algorithms: ['HS256'] });
