// For you: which five things the page is about, and which stories go under each. Pure, so it is tested.
import { chipKey, currentScore } from './taste.js';
import { matchStoryTag } from './storyText.js';

const NONE = '\u0000';
const norm = (value) => String(value ?? '').trim().toLowerCase().replace(/\s+/g, ' ');
const keyOf = (pick) => norm(pick.query);
const timeOf = (article) => Date.parse(article?.publishedAt || article?.published_at || '') || 0;
const sourceOf = (article) => norm(typeof article?.source === 'string' ? article.source : article?.source?.name || article?.source?.id);

/** True when the story is about this pick (same matcher as the card badges). */
export const isAbout = (article, pick) => matchStoryTag(article, [[pick.label, pick.query]], NONE) === pick.label;

/**
 * Deterministic Trending: among `candidates`, the one covered by the most different sources in the
 * last `windowMs` (at least `minSources`). Ties: more stories, then label A-Z. Null when none qualifies.
 */
export const findTrending = (articles, candidates, now, { windowMs, minSources }) => {
  const recent = (articles || []).filter((article) => {
    const at = timeOf(article);
    return at > 0 && now - at <= windowMs && at <= now + 60_000;
  });
  let best = null;
  for (const pick of candidates) {
    const about = recent.filter((article) => isAbout(article, pick));
    const sources = new Set(about.map(sourceOf).filter(Boolean)).size;
    if (sources < minSources) continue;
    const better = !best
      || sources > best.sources
      || (sources === best.sources && about.length > best.stories)
      || (sources === best.sources && about.length === best.stories && pick.label.localeCompare(best.pick.label) < 0);
    if (better) best = { pick, sources, stories: about.length };
  }
  return best ? best.pick : null;
};

/**
 * The page's picks, strongest first. Taste (chips the reader used) comes first; the editable defaults
 * fill the gaps. A Trending topic replaces the weakest DEFAULT only, never something the reader chose.
 * @returns {Array<{label: string, query: string, kind: string, reason: 'taste'|'default'|'trending'}>}
 */
export const choosePicks = ({ tasteChips, defaults, taste, now, count, trending }) => {
  const chosen = [];
  const has = (pick) => chosen.some((item) => keyOf(item) === keyOf(pick) || norm(item.label) === norm(pick.label));

  const used = tasteChips
    .map((chip, index) => ({ chip, index, score: currentScore(taste?.[chipKey([chip.label, chip.query])], now) }))
    .filter((item) => item.score > 0)
    .sort((a, b) => b.score - a.score || a.index - b.index);
  for (const { chip } of used) if (chosen.length < count && !has(chip)) chosen.push({ ...chip, reason: 'taste' });
  for (const pick of defaults) if (chosen.length < count && !has(pick)) chosen.push({ ...pick, reason: 'default' });

  if (trending && !has(trending)) {
    for (let i = chosen.length - 1; i >= 0; i -= 1) {
      if (chosen[i].reason === 'default') {
        chosen[i] = { ...trending, reason: 'trending' };
        break;
      }
    }
  }
  return chosen;
};

/**
 * Stories per pick, newest first, each story under one pick only (the strongest it is about).
 * `rest` holds stories about none of the picks, newest first.
 */
export const groupStories = (articles, picks) => {
  const seen = new Set();
  const unique = (articles || []).filter((article) => {
    const key = norm(article?.url);
    if (!key || seen.has(key)) return false;
    seen.add(key);
    return true;
  }).sort((a, b) => timeOf(b) - timeOf(a));
  const byPick = new Map(picks.map((pick) => [keyOf(pick), []]));
  const rest = [];
  for (const article of unique) {
    const pick = picks.find((item) => isAbout(article, item));
    if (pick) byPick.get(keyOf(pick)).push(article);
    else rest.push(article);
  }
  return { byPick: (pick) => byPick.get(keyOf(pick)) || [], rest };
};
