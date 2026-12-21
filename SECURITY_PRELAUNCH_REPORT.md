# Daily Bytes pre-launch security report (2026-12-21)

**Verdict: GO for the code on `claude-forge`**, once CircleCI `redops=high` passes. The owner items at the end are outside the code.

**Sources checked:**
- The Ceez/Alpha 27-point checklist.
- "20 pen-test ways a stranger hacks a vibecoded app".
- "Five security documents before launch".
- The CircleCI red-ops pages.
- The Mongo audit `security:audit:2026-12-12`.

Everything was tested locally against fake data, never against the live site. Results are **PASS**, **FIXED** (fixed today, with a test), **N/A** or **OWNER** (needs Bryen's own accounts).

Evidence: server 206 tests, client 141, local attack script 64/64, headless click-through 17/17, GitHub `security-high` GO.

## 27-point checklist

| # | Item | Result | Evidence |
|---|---|---|---|
| 1 | Authentication | PASS | JWT HS256 only, 12 h; account re-checked on every request (`lib/accountSession.ts`) |
| 2 | API keys server-side only | PASS | No key in `client/src`; news key only in server env |
| 3 | Database locked down, authorization | PASS / OWNER | Every query uses the account from the signed pass. Atlas network access needs review: OWNER |
| 4 | HTTPS/TLS | PASS | Render HTTPS; HSTS always in production (`securityHeaders.test`) |
| 5 | Password hashing | PASS | bcrypt cost 12 with a 72-byte limit. Argon2id is not used: bcrypt 12 is still OWASP-acceptable, and changing it would mean re-hashing every account at sign-in. |
| 6 | Server-side validation | FIXED | Inputs checked on the server; new usernames limited to plain characters |
| 7 | XSS | PASS | React escaping, no `innerHTML`, strict CSP with no inline script |
| 8 | Audit logging without secrets | PASS | `securityLog` events with hashed account fingerprints only; passwords never logged |
| 9 | Admin routes | N/A | No admin role or routes exist |
| 10 | Parameterized / NoSQL injection | PASS | Non-strings become empty text; queries use fixed fields (attack script) |
| 11 | Environment and config | PASS | Server refuses to start with a short JWT secret; `.env` gitignored; CI blocks tracked secret files |
| 12 | Rate limiting | PASS | Per address and per account; email cap 3 per hour |
| 13 | CORS | PASS | No CORS headers: same-origin only |
| 14 | Security headers + CSP | PASS | CSP, frame-ancestors, nosniff, CORP, HSTS (tests + ZAP) |
| 15 | Secure cookies | N/A | No cookies; the bearer pass lives in localStorage, protected by the strict CSP |
| 16 | CSRF | PASS | No cookies, so a browser cannot send the pass on its own |
| 17 | Reset links: 15 min, single use, no enumeration | FIXED | Was 30 min, now 15 (`accountEmail.test`) |
| 18 | Upload limits | N/A | No uploads; JSON bodies capped at 100 KB |
| 19 | Server-side prices | N/A | Nothing is sold |
| 20 | Debug off in production | PASS | Short error answers; no stack traces; no source maps |
| 21 | Vulnerable dependencies | PASS | `npm audit` clean in CI (security-low) |
| 22 | Unused packages | PASS | Client has 4 dependencies, all used |
| 23 | Exposed files, `.git`, source maps | PASS | Only the build folder is served (attack script, ZAP) |
| 24 | Git-history secret scan | PASS | gitleaks full history in security-med and CircleCI red-ops |
| 25 | Revoke leaked keys | OWNER | Old NewsAPI ×2 and Mediastack keys in public history |
| 26 | Full review incl. IDOR | PASS | One reader cannot read, change or delete another's saves (tests) |
| 27 | Re-run tests + report | PASS | This report |

## 20 pen-test ways

| # | Attack | Result | Why |
|---|---|---|---|
| 1 | HTTP/2 Rapid Reset | N/A | Handled by Render and Cloudflare at the edge, not by the app |
| 2 | 52+ character username login bypass | PASS | No bcrypt-based cache keys; usernames 3–40 characters; passwords at most 72 bytes |
| 3 | SAML signature bypass | N/A | No SAML |
| 4 | nOAuth email spoof | N/A | No outside sign-in |
| 5 | GraphQL alias brute force | N/A | No GraphQL; per-account lock anyway |
| 6 | 2FA code replay | N/A | No 2FA. Email codes are single use. |
| 7 | ReDoS | PASS | Lengths are checked before any regex |
| 8 | JWT RS256→HS256 confusion | PASS | `algorithms: ['HS256']` pinned |
| 9 | Request smuggling (CL.TE) | PASS | Refused with 400 (`protocolAttacks.test`) |
| 10 | Cache poisoning | PASS | API answers `no-store`; reset links use only `PUBLIC_APP_URL`, never the Host header |
| 11 | Spoofed IP to dodge limits | PASS | `cf-connecting-ip` trusted only on Render; per-account limits too |
| 12 | Views bypass RLS | N/A | MongoDB, no views |
| 13 | `Math.random` tokens | PASS | All tokens use `crypto.randomBytes`; `Math.random` only picks a storage slot |
| 14 | Timing attack | PASS | Unknown users still run a bcrypt compare |
| 15 | Padding oracle | N/A | No CBC encryption |
| 16 | Prototype pollution | PASS | `__proto__` and `constructor` bodies tested (`protocolAttacks.test`) |
| 17 | SSTI | N/A | No server templates; email HTML is escaped |
| 18 | XXE | PASS | The RSS reader uses plain text matching and never resolves XML entities |
| 19 | WebSocket hijack | N/A | No WebSockets |
| 20 | Unicode look-alike usernames | FIXED | New usernames are plain characters only (`accountEmail.test`) |

## Five security documents

| Document | Result |
|---|---|
| Security rules | FIXED: `SECURITY.md` §1 |
| Login rules (roles, session timeout) | FIXED: `SECURITY.md` §2 |
| Data rules (kept, processed, deleted) | FIXED: `SECURITY.md` §3, the `/privacy` page, and `/delete-account` |
| Threat map | FIXED: `SECURITY.md` §4 |
| Launch checklist + sign-off | FIXED: `SECURITY.md` §5. Bryen signs off. |

## Mongo audit 2026-12-12 follow-ups

| Item | Result |
|---|---|
| security-1212 fixes in main | PASS: news allowance, saved cap and slot index, visitor address, password byte limit all present in main |
| Per-account login limit | FIXED earlier today |
| Email ownership at sign-up | FIXED earlier today. Switches on once email (Brevo) is set up. |
| Privacy page | FIXED |
| Old keys, Render demo password, Atlas network, Dependabot, main branch protection | OWNER |
