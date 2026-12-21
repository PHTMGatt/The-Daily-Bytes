import { createHash } from 'crypto';

// One line per security event, for spotting attacks in the server log. Never contains passwords,
// one-time codes, tokens or email addresses: accounts appear only as a short one-way fingerprint.

export const fingerprint = (value: string) => createHash('sha256').update(value).digest('hex').slice(0, 12);

export const securityLog = (event: string, details: Record<string, string | number | boolean> = {}) => {
  if (process.env.NODE_ENV === 'test' || process.env.SECURITY_LOG === 'off') return;
  const parts = Object.entries(details).map(([key, value]) => `${key}=${String(value).replace(/\s+/g, '_').slice(0, 60)}`);
  console.warn(`[security] ${event}${parts.length ? ` ${parts.join(' ')}` : ''}`);
};
