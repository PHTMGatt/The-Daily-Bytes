import type { NextFunction, Request, Response } from 'express';

// Headers that are safe for every response. The page loads everything from this site (the Vite
// build emits external scripts and one stylesheet, no inline ones; React sets styles through the
// DOM, which CSP allows), so everything defaults to same-origin. The one exception: article
// images come from any publisher host, so img-src allows any web or data image.
// Red Ops 2026-12-21: ZAP flagged the old policy for having no default-src (a wildcard).
export const CONTENT_SECURITY_POLICY = [
  "default-src 'self'",
  "script-src 'self'",
  "style-src 'self'",
  "img-src 'self' data: https: http:",
  "font-src 'self'",
  "connect-src 'self'",
  "manifest-src 'self'",
  "frame-ancestors 'none'",
  "object-src 'none'",
  "base-uri 'self'",
  "form-action 'self'",
].join('; ');

const BASE_HEADERS: Record<string, string> = {
  'Content-Security-Policy': CONTENT_SECURITY_POLICY,
  'X-Content-Type-Options': 'nosniff',
  'X-Frame-Options': 'DENY',
  'Referrer-Policy': 'strict-origin-when-cross-origin',
  'Permissions-Policy': 'camera=(), microphone=(), geolocation=(), payment=()',
  'Cross-Origin-Opener-Policy': 'same-origin',
  // Other sites can't embed this site's files (part of ZAP's Spectre isolation finding).
  'Cross-Origin-Resource-Policy': 'same-origin',
};

const HSTS = 'max-age=15552000; includeSubDomains';

// API responses carry per-user data (saved articles, sessions); keep them out of shared caches.
const API_CACHE_CONTROL = 'no-store';

export const securityHeaders = (req: Request, res: Response, next: NextFunction) => {
  for (const [name, value] of Object.entries(BASE_HEADERS)) {
    res.setHeader(name, value);
  }
  // Production is only ever served over HTTPS (Render), so always tell browsers to stay on HTTPS
  // there, even if a proxy hop hides that this request was secure. Browsers ignore it over HTTP.
  if (req.secure || process.env.NODE_ENV === 'production') {
    res.setHeader('Strict-Transport-Security', HSTS);
  }
  if (req.path === '/api' || req.path.startsWith('/api/')) {
    res.setHeader('Cache-Control', API_CACHE_CONTROL);
  }
  next();
};
