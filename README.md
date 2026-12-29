# Daily Bytes

[![Validate](https://github.com/PHTMGatt/The-Daily-Bytes/actions/workflows/validate.yml/badge.svg)](https://github.com/PHTMGatt/The-Daily-Bytes/actions/workflows/validate.yml)
[![License: MIT](https://img.shields.io/badge/License-MIT-yellow.svg)](LICENSE)

**Gaming and PC hardware news without the filler.** One page for the games and gear you follow, with duplicates and shopping listings filtered out.

**[Try it live](https://the-daily-bytes-o4jo.onrender.com)** and choose **Browse as a guest** on the sign-in page to save stories without an account. It runs on a free plan, so the first visit can take up to a minute to wake up.

![Daily Bytes on a desktop and a phone](docs/screenshot.png)

<sub>Sample headlines and the app's own fallback art, not live news.</sub>

## What it does

- **Featured:** the biggest game and tech stories right now.
- **Gaming and Tech:** a lead story, a ranked top list and a Latest feed, with one tap for each game or part you follow.
- **Learns privately:** the shortcuts you use most move to the front. That stays in your browser and is never sent anywhere.
- **Search and Trending** across both.
- **Saved stories:** a reading list for guests (an hour) and accounts.
- **Works for everyone:** phone layout, keyboard use, dark and light themes.

## How it's built

| Part | Tools |
|---|---|
| Client | React 18, TypeScript, Vite, React Router |
| Server | Node.js 22, Express, TypeScript |
| Data | MongoDB: accounts, saved stories, one-time email codes |
| News | Mediastack, with free RSS feeds as the fallback |
| Hosting | Render: one service for the API and the site |

Some choices worth a look:

- **News keeps coming when the provider doesn't.** If Mediastack fails, is rate limited or has no key, [RSS feeds](server/src/lib/rssFeeds.ts) take over, and recent results are kept as a last resort.
- **A daily call budget.** [`callBudget.ts`](server/src/lib/callBudget.ts) reserves half of it for the feeds the site opens with, so one visitor's searches can't use it all.
- **Ranking on the server.** [`newsQuality.ts`](server/src/lib/newsQuality.ts) removes duplicates and shopping listings and puts fresh, relevant stories first.
- **Never an endless spinner.** Requests give up after 75 seconds with a Try again button.
- **Security written down.** Rules, threat map and launch checklist are in [SECURITY.md](SECURITY.md).

The API, routes, settings and data rules are in the [reference](docs/REFERENCE.md).

## How it's tested

`npm run build` is the gate: no build without passing tests. GitHub Actions runs it on every pull request to main.

| Check | What it covers |
|---|---|
| Server tests (Node test runner) | Sign-in, lockout and email links, one reader never reaching another's list, saved-story limits, news outages, hostile input |
| Client tests (Node test runner) | Feeds, search, routes, saving, error and retry states, colour contrast |
| Security | Secret scans, dependency audits and CodeQL. A deeper level adds API fuzzing and a ZAP scan of a local copy |

What was found, fixed and not checked is in [SECURITY_REPORT.md](SECURITY_REPORT.md).

## Run it yourself

You need Node.js 22 and a MongoDB database, local or Atlas. A news key is optional.

```bash
git clone https://github.com/PHTMGatt/The-Daily-Bytes.git
cd The-Daily-Bytes
npm install            # root, client and server
```

Create `server/.env`:

```env
MONGODB_URI=your_mongodb_connection_string
JWT_SECRET_KEY=a_random_secret_of_32_or_more_characters
MEDIASTACK_API_KEY=optional
```

| Command | What it does |
|---|---|
| `npm run start:dev` | Site on localhost:3000, API on 3001, live reload |
| `npm test` | All tests |
| `npm run build`, then `npm start` | Production build on port 3001 |

Every setting is listed in the [reference](docs/REFERENCE.md#settings).

## Where it came from

Daily Bytes began in spring 2025 as a class team project in Nicholas Dear's repository, [n6dd/The-Daily-Bytes](https://github.com/n6dd/The-Daily-Bytes): a general news site on Express, PostgreSQL and Sequelize. I was one of its developers. This is my fork, which I have maintained on my own since. In it I:

- turned it into a gaming and tech site
- moved accounts from PostgreSQL to MongoDB, and added saved stories and guest sessions
- moved news calls behind the server, with caching, ranking and the RSS fallback
- added the security work, the tests (the original had none) and the automated checks

I use AI coding assistants for much of this work. Recent commits made with them carry a `Co-Authored-By` line; some older ones don't. I review and decide what ships.

[MIT License](LICENSE), with Nicholas Dear's copyright line kept.
