// What the reader uses most: one score per game or gear chip, kept only in this browser.
// Clicking a chip, searching for it or opening a story about it adds to its score; scores halve
// every two weeks so recent use beats old habits. Nothing here is ever sent to the server.

export const TASTE_KEY = 'db-taste-v1';
export const HALF_LIFE_MS = 14 * 24 * 60 * 60 * 1000;
export const VISIBLE_CHIPS = 6;
const MAX_ENTRIES = 200;

export const WEIGHTS = { click: 1, search: 1, open: 0.5 };

const norm = (text) => String(text ?? '').toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim();

/** Stable key for a chip: its query, normalised ("The Witcher 3" -> "the witcher 3"). */
export const chipKey = ([, query]) => norm(query);

/** A score as it stands now, after fading since it was last used. */
export const currentScore = (entry, now) => {
  if (!entry || !(entry.score > 0)) return 0;
  const age = Math.max(0, now - (Number(entry.at) || 0));
  return entry.score * 0.5 ** (age / HALF_LIFE_MS);
};

/** Adds one use to a chip's score and returns the new taste (the old one is not changed). */
export const addUse = (taste, key, kind, now) => {
  const weight = WEIGHTS[kind];
  if (!key || !weight) return taste;
  const next = { ...taste, [key]: { score: currentScore(taste[key], now) + weight, at: now } };
  const keys = Object.keys(next);
  if (keys.length <= MAX_ENTRIES) return next;
  // Keep the strongest entries when the list gets long.
  keys.sort((a, b) => currentScore(next[b], now) - currentScore(next[a], now));
  return Object.fromEntries(keys.slice(0, MAX_ENTRIES).map((k) => [k, next[k]]));
};

/**
 * Chips by what the reader uses, highest first. Ties (including no history at all) keep the
 * saved order, so a new visitor sees the list exactly as it is written in hubs.ts.
 */
export const rankChips = (chips, taste, now) =>
  chips
    .map((chip, index) => ({ chip, index, score: currentScore(taste?.[chipKey(chip)], now) }))
    .sort((a, b) => b.score - a.score || a.index - b.index)
    .map(({ chip }) => chip);

/** True when the reader has used any of these chips. */
export const hasHistory = (chips, taste, now) => chips.some((chip) => currentScore(taste?.[chipKey(chip)], now) > 0);

/** Chips a free-text search is about: "witcher" -> The Witcher 3, "rtx 5090 price" -> RTX 5090. */
export const chipsForSearch = (search, chips) => {
  const text = norm(search);
  if (text.length < 3) return [];
  const padded = ` ${text} `;
  return chips.filter(([label, query]) => {
    const names = [norm(label), norm(query)].filter(Boolean);
    return names.some((name) => padded.includes(` ${name} `))
      || (text.length >= 4 && names.some((name) => ` ${name} `.includes(padded)));
  });
};

/** First chips to show: the top `count`, plus the active chip if it ranks lower. */
export const visibleChips = (ranked, activeKey, count = VISIBLE_CHIPS) => {
  const top = ranked.slice(0, count);
  const active = ranked.slice(count).find((chip) => chipKey(chip) === activeKey);
  return active ? [...top, active] : top;
};

/** Reads and writes the taste in localStorage. Broken or blocked storage just means no history. */
export const createTasteStore = (storage, clock = () => Date.now()) => {
  const read = () => {
    try {
      const parsed = JSON.parse(storage?.getItem(TASTE_KEY) || '{}');
      return parsed && typeof parsed === 'object' && !Array.isArray(parsed) ? parsed : {};
    } catch {
      return {};
    }
  };
  const write = (taste) => {
    try {
      storage?.setItem(TASTE_KEY, JSON.stringify(taste));
    } catch {
      // Private mode or full storage: the page still works, it just does not learn.
    }
  };
  return {
    read,
    record(keys, kind) {
      const list = (Array.isArray(keys) ? keys : [keys]).filter(Boolean);
      if (!list.length) return;
      const now = clock();
      write(list.reduce((taste, key) => addUse(taste, key, kind, now), read()));
    },
    reset(keys) {
      if (!keys) {
        try { storage?.removeItem(TASTE_KEY); } catch { /* nothing to clear */ }
        return;
      }
      const taste = read();
      for (const key of keys) delete taste[key];
      write(taste);
    },
  };
};
