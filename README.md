# Daily Bytes

Games. Hardware. Tech. A gaming and tech news dashboard.

[![Live demo](https://img.shields.io/badge/live%20demo-online-2ea44f)](https://the-daily-bytes-o4jo.onrender.com)

![Daily Bytes Games page on desktop](docs/screenshot.png)

![Daily Bytes Tech page on desktop](docs/screenshot-tech.png)

<p>
  <img src="docs/screenshot-phone.png" alt="Daily Bytes Games page on a phone" width="300">
  <img src="docs/screenshot-latest-phone.png" alt="Daily Bytes Latest page on a phone" width="300">
</p>

Screenshots use sample headlines and the app's own fallback art, not live news or real accounts.

Daily Bytes is a gaming- and tech-first news dashboard built around the topics I actually follow: games, Witcher/CDPR, NVIDIA/RTX and AMD/Radeon hardware, GPU pricing, RAM/DDR5/SSD pricing, and enthusiast PC hardware.

The app is a React + Express project with a server-side news proxy, MongoDB-backed reader accounts and saved articles, and a one-click demo session for portfolio visitors.

## Where it came from, and what I did

Daily Bytes began in spring 2025 as a class team project in my teammate Nicholas Dear's repository, [n6dd/The-Daily-Bytes](https://github.com/n6dd/The-Daily-Bytes): a general news site (sports, health, entertainment, a daily horoscope) on Express, PostgreSQL and Sequelize. I was one of its developers. This repository is my fork, and I have maintained it on my own since.

What I changed in the fork:

- Turned it into a gaming and tech dashboard, with hubs and shortcuts for the topics I follow.
- Moved accounts from PostgreSQL to MongoDB and added saved articles, guest sessions and the one-click demo.
- Moved all news calls behind the server, with caching, a daily call allowance, ranking and de-duplication, and free RSS feeds as the fallback.
- Added the security work described below, the test suites (the original had none) and the CI and security pipelines.

I use AI coding assistants for much of this work. Recent commits made with them carry a `Co-Authored-By` line; some older ones don't. I review and decide what ships. The MIT licence keeps Nicholas Dear's copyright line.

## Live App

**https://the-daily-bytes-o4jo.onrender.com**

The app runs on Render's free plan, so the first visit after a quiet spell can take up to a minute to wake up. The page says so after a few seconds, and every request gives up after 75 seconds with a Try again button instead of loading forever.

## At a Glance

- **What it is:** a full-stack news dashboard (React + Express + MongoDB) with accounts, saved articles and a no-signup demo session.
- **News source:** [Mediastack](https://mediastack.com/), called only from the server with the key in the `MEDIASTACK_API_KEY` environment variable. The key is never in the repo or the browser. Free RSS feeds are the fallback.
- **Quality gate:** `npm run build` runs the client tests, builds the app, then compiles and tests the server. CI runs it on every pull request.
- **Try it:** open the live link and use the demo or guest option on the login page. No account is needed.

## Security Approach

- **Passwords:** hashed with bcrypt (cost 12). Plain passwords are never stored.
- **Sessions:** signed JWTs with an expiry (12 hours for readers, 1 hour for guests) sent as a bearer token. There are no cookies, so no CSRF surface. Changing the password ends every older session.
- **Accounts:** sign-up refuses the most common passwords and throwaway inboxes. With email switched on, new readers confirm their address before they can save stories, and "Forgot password?" emails a one-time link (15 minutes, single use, only its SHA-256 is stored; the same answer whether or not the email has an account). After 10 wrong passwords an account is locked for 15 minutes, whatever address the guesses come from.
- **Guests:** each guest gets a random 128-bit ID and their own space. After an hour the guest is signed out and the database deletes everything they saved.
- **Browser rules:** a strict same-origin Content Security Policy and Cross-Origin-Resource-Policy.
- **Secrets:** every provider key and the JWT secret are server-side environment variables. `.env` is gitignored and CI fails if a secret file is tracked.
- **Abuse limits:** rate limiting on login, register, demo and news routes. Request bodies are capped at 100 KB.
- **News allowance:** at most 300 Mediastack calls a day (`NEWS_DAILY_CALLS`). Half is kept for the three feeds the site opens with (games, tech, latest), so one visitor's searches cannot use it all. When a share runs out, stories come from saved results and the free RSS feeds. The count lives in the server's memory, so every restart, deploy or Render wake-up starts it again, and a second server instance would count separately. It limits the damage; it is not an exact daily cap.
- **Headers:** a restrictive set (frame-ancestors none, nosniff, referrer and permissions policies, HSTS always in production). There is no CORS middleware, so the API is same-origin only.
- **Data access:** saved articles are keyed by the username from the verified token. Queries use fixed fields with normalized input.
- **Automated checks:** gitleaks secret scan, `npm audit` on production dependencies, and a config check on every pull request. The full checklist, including what was not verified, is in [SECURITY_REPORT.md](SECURITY_REPORT.md). Security, login and data rules, the threat map and the launch checklist are in [SECURITY.md](SECURITY.md).

## Highlights

- **Games and Tech pages** with one chip strip for the games and gear I follow (Witcher 3, RTX, Ryzen, RAM prices) and a Topics button for the broader ones.
- **Chips that learn, privately:** each strip shows the 6 you use most (chosen chips, matching searches and opened stories, with recent use counting more), plus "+N more" for the rest and "Reset my picks". The scores live only in this browser's localStorage; nothing is sent to the server.
- **Featured landing page:** the biggest games and tech stories right now (editable list in `client/src/config/featured.ts`, one Trending slot), then Gaming and Tech rows. Once you use Games and Tech it picks from what you read, all in your browser.
- **Games and Tech built to scan:** each says which section you are in, then a lead story, a ranked Top stories rail (wider screens), a topic section and a Latest feed, all as square image cards. "Load more" never reshuffles what is already on screen.
- **Story cards that explain themselves:** the whole card is one link, and its tag names the game or part the story is about.
- **Latest page** as one numbered list, two columns on wide screens.
- **Phone layout:** the same square cards, a header that hides while reading, a bottom tab bar and 44px tap targets.
- **Keyboard friendly:** skip link, and focus is not left hidden behind the header, tab bar or chip row.
- **Readable:** text and buttons meet WCAG AA contrast (4.5:1) in both themes on every page checked; a test keeps the red buttons there.
- **Feed cleanup:** shopping listings are filtered out of the news.
- **One-request default feed expansion** so the homepage can surface gaming and priority PC-hardware stories without multiplying provider calls.
- **Server-side relevance ranking and deduplication** for stronger keyword matches, duplicate headlines, URL duplicates, and freshness tie-breaking.
- **Global search** with focused query routes and synchronized navigation state.
- **MongoDB authentication** with bcrypt password hashing and 12-hour JWT sessions.
- **Passwordless portfolio demo access** issued server-side without exposing the demo credential in React.
- **MongoDB saved articles** with per-user unique URL protection. Each one takes a numbered place (50 for guests, 500 for accounts), so saves sent together can never pass the limit. The list is sent in pages of 50.
- **15-minute bounded news cache** to reduce repeat Mediastack requests, with a stale-cache fallback so a provider hiccup does not blank the page.
- **Free RSS fallback** (IGN, PC Gamer, GameSpot, Eurogamer and others) for gaming and tech queries when Mediastack has no key, is rate limited, failing, or empty.
- **Resilient article images:** a skeleton while loading, then branded card art if an image fails or stalls, never a broken-image icon.
- **Real loading, error, empty, retry and pagination states** on the feeds, Saved and sign-in.
- **Responsive dark/light presentation** with a compact mobile navigation layout.

## Stack

### Client
- React 18
- TypeScript
- Vite
- React Router
- React Icons

### Server
- Node.js
- Express
- TypeScript
- MongoDB Atlas
- bcrypt
- JSON Web Tokens
- Axios

### External Services
- Mediastack for news data (plus free RSS feeds as a fallback)
- Render for deployment

## Project Structure

```text
The-Daily-Bytes/
├── client/                 React/Vite application
│   ├── src/api/            Browser API clients
│   ├── src/components/     Shared navigation/news UI
│   ├── src/config/         Chips and copy for the Games and Tech pages
│   ├── src/pages/          Hubs, latest, saved, auth
│   ├── src/utils/          Small testable client utilities
│   └── tests/              Native Node regression tests
├── server/                 Express API and production server
│   ├── src/config/         MongoDB connection and indexes
│   ├── src/lib/            Ranking, pagination, auth, cache helpers
│   ├── src/routes/         Auth/news/saved endpoints
│   └── tests/              Native Node regression tests
└── docs/superpowers/       Design and implementation notes for major passes
```

## Local Setup

### 1. Clone

```bash
git clone https://github.com/PHTMGatt/The-Daily-Bytes.git
cd The-Daily-Bytes
```

### 2. Install

The root install script installs both server and client dependencies.

```bash
npm install
```

### 3. Configure environment variables

Requires **Node.js 22** (the version CI runs) and a MongoDB database (Atlas or local).

| Variable | Required | Notes |
| --- | --- | --- |
| `MONGODB_URI` | yes | Server exits with `MONGODB_URI is required` without it |
| `MONGODB_DB` | no | Defaults to `daily-bytes` |
| `JWT_SECRET_KEY` | yes | Signs reader sessions. At least 32 characters, or the server exits at startup |
| `MEDIASTACK_API_KEY` | no | Without it gaming and tech stories come from the free RSS feeds |
| `NEWS_DAILY_CALLS` | no | Most Mediastack calls per day. Defaults to `300`; `0` turns Mediastack off and leaves the RSS feeds |
| `DEMO_PASSWORD` | no | When unset, `NODE_ENV=production` generates a random one; otherwise a built-in local default is used |
| `PORT` | no | Defaults to `3001` |
| `MAIL_TRANSPORT` | no | `brevo` turns on account emails (confirm email, forgot password). `outbox` is a local mail catcher for development (refused in production). Unset: email features are off and the site works without them |
| `BREVO_API_KEY` | with `brevo` | Brevo transactional email API key (free tier) |
| `MAIL_FROM` | with `brevo` | The sender address confirmed in Brevo |
| `PUBLIC_APP_URL` | with email | The site address used in emailed links, e.g. `https://the-daily-bytes-o4jo.onrender.com`. Must be `https` in production; never taken from the request |
| `MAIL_OUTBOX_FILE` | no | With `outbox`, also write caught messages to this file |

Put them in `server/.env`, or set them as real environment variables (in your shell, or in the Render dashboard). A real environment variable wins over the file.

Do not commit real credentials.

### 4. Development

```bash
npm run start:dev
```

This runs the Express API on port `3001` (nodemon) and, once it is up, the Vite dev server on `http://localhost:3000`, which proxies `/api` to the server.

### 5. Production build

```bash
npm run build
npm start         # node server/dist/server.js on PORT (default 3001)
```

`npm run build` is also the test gate: it runs the client tests, builds the React app, then compiles the server and runs the server tests. `npm start` does not rebuild, so run `npm run build` first. Render runs `npm run render-build`, then `npm start`.

## API Overview

```text
POST /api/auth/login
POST /api/auth/register
POST /api/auth/demo
POST /api/auth/forgot-password
POST /api/auth/reset-password
POST /api/auth/verify-email
POST /api/auth/resend-verification
POST /api/auth/delete-account
GET  /api/auth/me
GET  /api/news/:category?
GET  /api/saved?offset=0
GET  /api/saved/urls
POST /api/saved
DELETE /api/saved?id= or ?url=
GET  /api/health
```

`/api/news` with no category returns the gaming feed, and unknown `/api` paths answer with a JSON `404`.

News provider credentials stay server-side; the React client never receives the Mediastack API key.

### App routes

`/` (Featured), `/games`, `/tech`, `/trending`, `/saved`, `/login`, `/signup`, `/forgot-password`, `/reset-password`, `/verify-email`, `/privacy`, `/delete-account`. Old `/dailybyte` and `/?q=` links open Games.

## Data

MongoDB uses the `daily-bytes` database with:

- `users` — normalized reader accounts and bcrypt password hashes
- `saved_articles` — authenticated reading-list items with unique user + URL and user + place (`slot`) indexes; guest items carry `expiresAt` and are deleted by a TTL index
- `auth_tokens` — one-time email codes (SHA-256 only), deleted by a TTL index when they expire

The demo account is seeded during server startup and receives the same ordinary reader session shape as normal accounts.

## Testing

```bash
npm test
```

The root test command runs both client and server native Node test suites (the server suite compiles the TypeScript first). Lint the client with `cd client && npm run lint`.

CI: `validate.yml` runs `npm ci` and `npm run build` on every pull request; the `security-*` workflows add secrets, audit and deeper scans.

## Deployment

Daily Bytes is deployed as a Render web service. The Express server serves the built Vite assets and handles `/api/*` routes from the same service.

**Live:** https://the-daily-bytes-o4jo.onrender.com

## Repository

**GitHub:** https://github.com/PHTMGatt/The-Daily-Bytes
