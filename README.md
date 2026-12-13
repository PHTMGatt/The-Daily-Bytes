# Daily Bytes

Games. Hardware. Tech. A gaming and tech news dashboard.

[![Live demo](https://img.shields.io/badge/live%20demo-online-2ea44f)](https://the-daily-bytes-o4jo.onrender.com)

![Daily Bytes home page](docs/screenshot.png)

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

The app runs on Render's free plan, so the first visit after a quiet spell can take up to a minute to wake up.

## At a Glance

- **What it is:** a full-stack news dashboard (React + Express + MongoDB) with accounts, saved articles and a no-signup demo session.
- **News source:** [Mediastack](https://mediastack.com/), called only from the server with the key in the `MEDIASTACK_API_KEY` environment variable. The key is never in the repo or the browser. Free RSS feeds are the fallback.
- **Quality gate:** `npm run build` runs the client tests, builds the app, then compiles and tests the server. CI runs it on every pull request.
- **Try it:** open the live link and use the demo or guest option on the login page. No account is needed.

## Security Approach

- **Passwords:** hashed with bcrypt (cost 12). Plain passwords are never stored.
- **Sessions:** signed JWTs with an expiry (12 hours for readers) sent as a bearer token. There are no cookies, so no CSRF surface.
- **Secrets:** every provider key and the JWT secret are server-side environment variables. `.env` is gitignored and CI fails if a secret file is tracked.
- **Abuse limits:** rate limiting on login, register, demo and news routes. Request bodies are capped at 100 KB.
- **News allowance:** at most 300 Mediastack calls a day (`NEWS_DAILY_CALLS`). Half is kept for the three feeds the site opens with (gaming, tech, trending), so one visitor's searches cannot use it all. When a share runs out, stories come from saved results and the free RSS feeds. The count lives in the server's memory, so every restart, deploy or Render wake-up starts it again, and a second server instance would count separately. It limits the damage; it is not an exact daily cap.
- **Headers:** a restrictive set (frame-ancestors none, nosniff, referrer and permissions policies, HSTS on secure requests). There is no CORS middleware, so the API is same-origin only.
- **Data access:** saved articles are keyed by the username from the verified token. Queries use fixed fields with normalized input.
- **Automated checks:** gitleaks secret scan, `npm audit` on production dependencies, and a config check on every pull request. The full checklist, including what was not verified, is in [SECURITY_REPORT.md](SECURITY_REPORT.md).

## Highlights

- **Gaming and Tech hubs** with quick-jump shortcuts for the games and hardware topics I follow (Witcher 3, NVIDIA/RTX, AMD/Radeon, GPU prices, RAM/SSD, PC hardware).
- **One-request default feed expansion** so the homepage can surface gaming and priority PC-hardware stories without multiplying provider calls.
- **Server-side relevance ranking and deduplication** for stronger keyword matches, duplicate headlines, URL duplicates, and freshness tie-breaking.
- **Global search** with focused query routes and synchronized navigation state.
- **MongoDB authentication** with bcrypt password hashing and 12-hour JWT sessions.
- **Passwordless portfolio demo access** issued server-side without exposing the demo credential in React.
- **MongoDB saved articles** with per-user unique URL protection. Each one takes a numbered place (50 for guests, 500 for accounts), so saves sent together can never pass the limit. The list is sent in pages of 50.
- **15-minute bounded news cache** to reduce repeat Mediastack requests, with a stale-cache fallback so a provider hiccup does not blank the page.
- **Free RSS fallback** (IGN, PC Gamer, GameSpot, Eurogamer and others) for gaming and tech queries when Mediastack is rate limited, failing, or empty.
- **Resilient article images** that fall back to branded card art instead of browser broken-image icons.
- **Trending Watch and category feeds** with real loading, error, empty, retry, and pagination states.
- **Daily Horoscope extra** using a server-side API proxy with validated zodiac input and honest provider-backed fields.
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
- API Ninjas for horoscope data
- Render for deployment

## Project Structure

```text
The-Daily-Bytes/
├── client/                 React/Vite application
│   ├── src/api/            Browser API clients
│   ├── src/components/     Shared navigation/news UI
│   ├── src/pages/          Feed, auth, saved, horoscope, category pages
│   ├── src/utils/          Small testable client utilities
│   └── tests/              Native Node regression tests
├── server/                 Express API and production server
│   ├── src/config/         MongoDB connection and indexes
│   ├── src/lib/            Ranking, pagination, auth, cache helpers
│   ├── src/routes/         Auth/news/saved/horoscope endpoints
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

Requires **Node.js 20+** and a MongoDB database (Atlas or local).

| Variable | Required | Notes |
| --- | --- | --- |
| `MONGODB_URI` | yes | Server exits with `MONGODB_URI is required` without it |
| `MONGODB_DB` | no | Defaults to `daily-bytes` |
| `JWT_SECRET_KEY` | yes | Signs reader sessions |
| `MEDIASTACK_API_KEY` | yes, for news | Without it `/api/news` answers `503 News service is not configured` (RSS is only a fallback when Mediastack fails) |
| `NEWS_DAILY_CALLS` | no | Most Mediastack calls per day. Defaults to `300`; `0` turns Mediastack off and leaves the RSS feeds |
| `API_NINJAS_KEY` | no | Without it `/api/horoscope` answers `503` |
| `DEMO_PASSWORD` | no | Production generates a random one when unset; local dev uses a built-in default |
| `PORT` | no | Defaults to `3001` |

Set `MONGODB_URI`, `MONGODB_DB` and `MEDIASTACK_API_KEY` as real environment variables (in your shell, or in the Render dashboard). The server reads those three while its modules load, before `dotenv` loads `server/.env`, so values for them in that file are ignored. `JWT_SECRET_KEY`, `API_NINJAS_KEY`, `DEMO_PASSWORD` and `PORT` can live in `server/.env`.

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
GET  /api/news/:category?
GET  /api/saved?offset=0
GET  /api/saved/urls
POST /api/saved
DELETE /api/saved?id= or ?url=
GET  /api/horoscope
GET  /api/health
```

News provider credentials stay server-side; the React client never receives the Mediastack API key.

## Data

MongoDB uses the `daily-bytes` database with:

- `users` — normalized reader accounts and bcrypt password hashes
- `saved_articles` — authenticated reading-list items with unique user + URL and user + place (`slot`) indexes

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
