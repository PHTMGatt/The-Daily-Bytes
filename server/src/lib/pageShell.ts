import { readFileSync } from 'fs';
import path from 'path';
import type { Request, Response } from 'express';
import { mailEnabled } from './mailer.js';

/** index.html, read once. Null when the client has not been built, so the API can still start alone. */
export const readPageShell = (clientDistPath: string) => {
  try {
    return readFileSync(path.join(clientDistPath, 'index.html'), 'utf8');
  } catch {
    return null;
  }
};

/**
 * Answers every page address with the app's one page. It comes from memory: this route has no
 * request limit, so it must not open a file per request (CodeQL js/missing-rate-limiting).
 * While email works the page is marked, so sign-in only offers "Forgot password?" when a link can be sent.
 */
export const servePageShell = (clientDistPath: string) => {
  const built = readPageShell(clientDistPath);
  const shell = built && mailEnabled() ? built.replace('<html ', '<html data-mail="on" ') : built;

  return (_req: Request, res: Response) => {
    if (shell === null) return res.status(404).json({ message: 'Not found.' });
    res.setHeader('Cache-Control', 'public, max-age=0');
    return res.type('html').send(shell);
  };
};
