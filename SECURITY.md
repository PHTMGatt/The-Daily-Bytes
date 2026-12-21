# Daily Bytes security

The five pre-launch security documents in one place (from Bryen's Notion list "Five security documents before launch"). Last reviewed 2026-12-21. Not legal advice: the data rules and the [privacy page](client/src/pages/Privacy.tsx) should get a qualified review before anyone relies on them for compliance.

## 1. Security rules

- **Input:** the server checks every input itself. Text fields must be strings, and lengths and formats are checked before any work (email at most 254 characters, username 3–40 plain characters, password 8–72 bytes). JSON bodies are capped at 100 KB. Queries use fixed fields, never reader-built filters.
- **Keys:** the JWT secret and the news API key live only in server environment variables. The server refuses to start with a missing or short JWT secret. The client never receives a key. `.env` is gitignored, and CI fails on tracked secret files.
- **HTTPS:** Render serves HTTPS only, and production always sends HSTS.
- **Browser rules:** strict same-origin CSP (`script-src 'self'`, no inline script), `frame-ancestors 'none'`, nosniff, Referrer and Permissions policies, Cross-Origin-Resource-Policy `same-origin`, no CORS. API answers are `no-store`.
- **Errors:** visitors get a short message; details go only to the server log. No source maps ship.

## 2. Login rules

| Role | How | Lasts | Can |
|---|---|---|---|
| Reader | Username + password (bcrypt, cost 12) | 12 hours | Read; save after confirming email |
| Guest | "Browse as a guest": random 128-bit ID | 1 hour, then signed out and saves deleted | Read, save up to 50 |
| Admin | none exist | | |

- Sign-up refuses throwaway inboxes, the most common passwords and look-alike usernames.
- 10 wrong passwords lock an account for 15 minutes, whatever address the guesses come from. Per-address limits cover sign-in, sign-up, guest sessions and the email routes.
- **Forgot password:** a one-time link (32 random bytes, only the SHA-256 stored) that lasts 15 minutes and works once. The answer is the same for unknown emails, and an address gets at most 3 emails an hour. A new password ends every older session.
- Every request re-checks the account. A pass for a deleted account, or one older than the last password change, is refused.

## 3. Data rules

| Data | Why | Where | Deleted |
|---|---|---|---|
| Username, email | Sign-in, account emails | MongoDB Atlas | When the reader deletes the account |
| Password | Sign-in | MongoDB, bcrypt hash only | With the account |
| Saved stories | The reading list | MongoDB | With the account; guests after 1 hour (TTL index) |
| Email link codes | Confirm email, reset password | MongoDB, SHA-256 only | When used, or after 15 minutes / 24 hours (TTL index) |
| Visitor addresses | Abuse limits | Server memory only | Within the limit window (minutes to an hour) |

- Never stored: payment cards, IP addresses, tracking or analytics data.
- Processors: Render (hosting), MongoDB Atlas (database) and Brevo (account emails, once switched on).
- Readers delete their account themselves at `/delete-account`; it needs their password.

## 4. Threat map

| Entry point | Reaches | Main risk | Guard | Risk now |
|---|---|---|---|---|
| `POST /api/auth/login` | users | Password guessing | Per-account lock + per-address limit, equal-time answers | Low |
| `POST /api/auth/register` | users | Junk or look-alike accounts, CPU load | Limits, email checks, common-password and throwaway-domain lists | Low |
| `POST /api/auth/forgot-password`, `reset-password` | users, auth_tokens | Account takeover, account fishing, inbox flooding | Hashed single-use 15-minute codes, same answer, mail cap, `PUBLIC_APP_URL` only | Low |
| `POST /api/auth/verify-email`, `resend-verification` | users, auth_tokens | Confirming someone else's email | Code tied to account and address | Low |
| `POST /api/auth/demo` | none (stateless) | Guest flooding | Per-address limit, 1-hour pass | Low |
| `POST /api/auth/delete-account` | users, saved_articles, auth_tokens | Deleting someone else | Own pass + password + account lock | Low |
| `/api/saved` | saved_articles | Reading or changing another reader's list | Account key only from the signed pass; caps 50/500 | Low |
| `/api/news` | News providers | Spending the paid allowance | Daily call budget, RSS fallback, cache | Low |
| Static pages | none | XSS, clickjacking | React escaping, strict CSP, frame-ancestors none | Low |

## 5. Launch checklist

| Step | Status |
|---|---|
| Code review | Done 2026-12-21 (Red Ops pass and lockdown review) |
| Login test | Done: headless click-through of sign-up, confirm, reset, guest hour and delete account (17/17) |
| Encryption check | HTTPS + HSTS; passwords bcrypt; email codes SHA-256; Atlas encrypts at rest (provider default, not checked from here) |
| Pen test report | Local attack script 64/64; GitHub security-high GO; CircleCI red-ops (`redops=high`); see `D:/Code/_handoff/daily-bytes-review/` |
| Sign-off | Bryen (Yes/No in chat) before going live |

Still for the owner:
- Revoke the old NewsAPI and Mediastack keys found in public history.
- Confirm or rotate the demo user's password on Render.
- Review Atlas network access.
- Set up email (Brevo) so confirmation and reset can switch on.
