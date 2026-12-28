import type { Collection, Filter } from 'mongodb';
import type { DailyBytesSavedArticle } from '../config/mongo.js';
import { SAVED_URL_MAX } from './savedArticles.js';

type Stories = Collection<DailyBytesSavedArticle>;

export const STORIES_PER_PAGE = 50;
const MARKED_URLS_MAX = 1000;

// Stories saved before there were size limits can be huge, so the database cuts every field before it sends them.
const text = (field: string, max = 500) => ({
  $cond: [{ $eq: [{ $type: `$${field}` }, 'string'] }, { $substrCP: [`$${field}`, 0, max] }, ''],
});

// Half an address is no use. One character too many shows that it was cut.
const address = (field: string) => text(field, SAVED_URL_MAX + 1);
const wholeAddress = (value: string) => (value.length > SAVED_URL_MAX ? '' : value);

/** A reader's stories, newest first. A picture or story address that is too long to send comes back empty. */
export const readStories = async (stories: Stories, match: Filter<DailyBytesSavedArticle>, skip: number, limit: number) => {
  const found = await stories.aggregate([
    { $match: match },
    // Cut first, so sorting never has to hold huge stories in memory.
    {
      $project: {
        title: text('title'),
        url: address('url'),
        description: text('description', 2000),
        image: address('image'),
        source: text('source'),
        publishedAt: text('publishedAt'),
        topic: text('topic'),
        savedAt: 1,
      },
    },
    // The id settles the order of stories saved at the same moment, so pages always agree on it.
    { $sort: { savedAt: -1, _id: -1 } },
    { $skip: skip },
    { $limit: limit },
  ]).toArray();
  return found.map(({ _id, ...story }) => ({
    ...story,
    id: String(_id),
    savedAt: story.savedAt as unknown,
    url: wholeAddress(story.url),
    image: wholeAddress(story.image),
  }));
};

/** Only the addresses, for marking the stories in the feed that are already saved. */
export const readSavedUrls = async (stories: Stories, usernameNormalized: string) => {
  const found = await stories.aggregate([
    { $match: { usernameNormalized } },
    { $sort: { savedAt: -1 } },
    { $limit: MARKED_URLS_MAX },
    { $project: { _id: 0, url: address('url') } },
  ]).toArray();
  return found.map(({ url }) => wholeAddress(url)).filter(Boolean);
};

/**
 * Gives a guest's stories to the account that guest just made. A new account is empty, so no address or place can clash,
 * and without `expiresAt` they no longer end with the guest hour.
 */
export const moveStories = (stories: Stories, guest: string, account: string) =>
  stories.updateMany({ usernameNormalized: guest }, { $set: { usernameNormalized: account }, $unset: { expiresAt: '' } });

const isDuplicate = (error: unknown) => (error as { code?: unknown } | null)?.code === 11000;

/**
 * Saves a story in one of the reader's numbered places. The database lets a place be taken once, so saves that arrive
 * together can never push the list past the cap, and the last free place always goes to exactly one of them.
 * Stories without a number, saved by a version from before places had them, each use up one of the last places.
 */
export const saveStory = async (stories: Stories, cap: number, story: DailyBytesSavedArticle) => {
  const { usernameNormalized, url } = story;
  const alreadySaved = () => stories.countDocuments({ usernameNormalized, url }, { limit: 1 });

  for (let attempt = 0; attempt < 30; attempt += 1) {
    if (await alreadySaved()) return 'already saved';

    const saved = await stories.find({ usernameNormalized }).limit(cap).project<{ slot?: number }>({ _id: 0, slot: 1 }).toArray();
    const taken = new Set(saved.map(({ slot }) => slot));
    const unused = Array.from({ length: cap }, (_, slot) => slot).filter((slot) => !taken.has(slot));
    // Offering only as many as there is room for, lowest first, keeps every save that is racing within the cap.
    const free = unused.slice(0, cap - saved.length);
    // This same story, sent twice at once, may have just taken the last place.
    if (!free.length) return (await alreadySaved()) ? 'already saved' : 'full';

    try {
      // Any of them will do. A random one keeps saves that arrive together out of each other's way.
      await stories.insertOne({ ...story, slot: free[Math.floor(Math.random() * free.length)] });
      return 'saved';
    } catch (error) {
      // Another save took this place, or saved this same story, a moment earlier. Look again.
      if (!isDuplicate(error)) throw error;
    }
  }
  throw new Error('Every free place was taken while saving');
};
