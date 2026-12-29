import { HUBS } from '../config/hubs';
import { chipKey, chipsForSearch, createTasteStore } from './taste.js';

/** The chips that learn from use: every game in "My games" and every part in "My gear". */
export const TASTE_CHIPS = [...HUBS.gaming.mine, ...HUBS.tech.mine];

// Even naming blocked storage throws, and this runs before the first page is drawn.
const browserStorage = () => {
  try { return typeof localStorage === 'undefined' ? undefined : localStorage; } catch { return undefined; }
};

/** One store for the whole site, in this browser only. */
export const taste = createTasteStore(browserStorage());

const sameText = (a: string, b: string) => a.trim().toLowerCase() === b.trim().toLowerCase();

/** The reader picked a chip (its query). Topics and "All" are not games, so they are ignored. */
export const recordChip = (query: string) => {
  const chip = TASTE_CHIPS.find(([, chipQuery]) => sameText(chipQuery, query));
  if (chip) taste.record(chipKey(chip), 'click');
};

/** The reader searched: count the games or parts the words are about. */
export const recordSearch = (search: string) => {
  taste.record(chipsForSearch(search, TASTE_CHIPS).map(chipKey), 'search');
};

/** The reader opened a story whose badge is a game or part. */
export const recordOpen = (tag?: string) => {
  if (!tag) return;
  const chip = TASTE_CHIPS.find(([label]) => sameText(label, tag));
  if (chip) taste.record(chipKey(chip), 'open');
};
