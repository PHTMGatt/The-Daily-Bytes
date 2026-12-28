import { readFileSync } from 'fs';
import path from 'path';
import type { Request, Response } from 'express';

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
 */
export const servePageShell = (clientDistPath: string) => {
  const shell = readPageShell(clientDistPath);

  return (_req: Request, res: Response) => {
    if (shell === null) return res.status(404).json({ message: 'Not found.' });
    res.setHeader('Cache-Control', 'public, max-age=0');
    return res.type('html').send(shell);
  };
};
