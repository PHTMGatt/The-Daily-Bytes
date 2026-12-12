import type { ErrorRequestHandler, NextFunction, Request, RequestHandler, Response } from 'express';

/**
 * Express 4 does not catch errors from async handlers. Without this, one unexpected
 * error ends the whole server instead of one request.
 */
export const asyncRoute =
  (handler: (req: Request, res: Response, next: NextFunction) => Promise<unknown>): RequestHandler =>
  (req, res, next) => {
    Promise.resolve()
      .then(() => handler(req, res, next))
      .catch(next);
  };

/** Last stop for every error: a short answer for the visitor, the detail only in the log. */
export const errorHandler: ErrorRequestHandler = (error, _req, res, next) => {
  if (res.headersSent) return next(error);

  const status = Number(error?.status ?? error?.statusCode);
  if (status >= 400 && status < 500) {
    return res.status(status).json({ message: 'That request could not be read.' });
  }

  console.error('Daily Bytes request failed:', error instanceof Error ? error.message : 'unknown error');
  return res.status(500).json({ message: 'Something went wrong. Please try again.' });
};
