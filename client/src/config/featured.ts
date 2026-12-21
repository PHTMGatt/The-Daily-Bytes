// Featured defaults: what a brand-new visitor sees before the page knows their taste.
// Edit this list to change them. Order matters: the first is the lead, the last is the
// "weakest" one that a Trending story may replace.

export type FeaturedKind = 'game' | 'tech';

export interface FeaturedPick {
  label: string;
  /** What the news search asks for, and how stories are matched to this pick. */
  query: string;
  kind: FeaturedKind;
}

export const FEATURED_DEFAULTS: FeaturedPick[] = [
  { label: 'GTA 6', query: 'GTA 6', kind: 'game' },
  { label: 'RTX 5090', query: 'RTX 5090', kind: 'tech' },
  { label: 'RTX 5080', query: 'RTX 5080', kind: 'tech' },
  { label: 'Crimson Desert', query: 'Crimson Desert', kind: 'game' },
  { label: 'The Witcher', query: 'The Witcher', kind: 'game' },
];

/** How many picks the page builds around. */
export const FEATURED_COUNT = 5;

/** Trending rule: a story topic covered by at least this many different sources... */
export const TRENDING_MIN_SOURCES = 3;
/** ...within this window. */
export const TRENDING_WINDOW_MS = 48 * 60 * 60 * 1000;
