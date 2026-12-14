import { Router, Request, Response } from 'express';
import { ObjectId, type Filter } from 'mongodb';
import { DailyBytesSavedArticle, getDb } from '../../config/mongo.js';
import { GUEST_SESSION_SECONDS, isGuestUsername, verifySessionToken } from '../../lib/authSession.js';
import { asyncRoute } from '../../lib/asyncRoute.js';
import { createRateLimitMiddleware } from '../../lib/rateLimit.js';
import { normalizeSavedArticle, type SavedArticleSnapshot } from '../../lib/savedArticles.js';
import { readSavedUrls, readStories, saveStory, STORIES_PER_PAGE } from '../../lib/savedStories.js';

const router = Router();

const MAX_SAVED_GUEST = 50;
const MAX_SAVED_ACCOUNT = 500;

const savedStories = () => getDb().collection<DailyBytesSavedArticle>('saved_articles');

router.use(
  createRateLimitMiddleware({
    windowMs: 10 * 60 * 1000,
    max: 300,
    message: 'Too many saved article requests. Please wait a few minutes and try again.',
  })
);

const getJwtSecret = () => {
  const secret = process.env.JWT_SECRET_KEY;
  if (!secret) throw new Error('JWT_SECRET_KEY is required');
  return secret;
};

const getUsernameFromRequest = (req: Request) => {
  const header = req.headers.authorization || '';
  const token = header.startsWith('Bearer ') ? header.slice(7).trim() : '';
  if (!token) throw new Error('AUTH_REQUIRED');

  const payload = verifySessionToken(token, getJwtSecret());
  if (typeof payload === 'string' || typeof payload.username !== 'string' || !payload.username.trim()) {
    throw new Error('AUTH_REQUIRED');
  }

  return payload.username.trim().toLowerCase();
};

const handleAuthError = (error: unknown, res: Response) => {
  if (error instanceof Error && (error.message === 'AUTH_REQUIRED' || error.name === 'JsonWebTokenError' || error.name === 'TokenExpiredError')) {
    res.status(401).json({ message: 'Sign in to manage saved articles.' });
    return true;
  }
  return false;
};

router.get('/', asyncRoute(async (req: Request, res: Response) => {
  try {
    const usernameNormalized = getUsernameFromRequest(req);
    const offset = Math.min(10_000, Math.max(0, Number.parseInt(String(req.query.offset), 10) || 0));
    // `before` and `after` are the saving time and id of the last story on the page before this one.
    // Tabs opened on an older version send only the time, or neither, and count with an offset.
    const before = new Date(Number(req.query.before ?? NaN));
    const after = /^[0-9a-f]{24}$/i.test(String(req.query.after)) ? new ObjectId(String(req.query.after)) : null;
    let since: Filter<DailyBytesSavedArticle> = {};
    if (!Number.isNaN(before.getTime())) {
      since = after ? { $or: [{ savedAt: { $lt: before } }, { savedAt: before, _id: { $lt: after } }] } : { savedAt: { $lte: before } };
    }
    const found = await readStories(savedStories(), { usernameNormalized, ...since }, offset, STORIES_PER_PAGE + 1);
    const articles = found.slice(0, STORIES_PER_PAGE);
    const hasMore = found.length > STORIES_PER_PAGE;
    const last = articles[articles.length - 1];
    const next = hasMore && last?.savedAt instanceof Date ? { nextBefore: last.savedAt.getTime(), nextAfter: last.id } : {};

    return res.json({ articles, hasMore, ...next });
  } catch (error) {
    if (handleAuthError(error, res)) return;
    console.error('Failed to load saved Daily Bytes articles:', error);
    return res.status(500).json({ message: 'Unable to load saved articles right now.' });
  }
}));

router.get('/urls', asyncRoute(async (req: Request, res: Response) => {
  try {
    return res.json({ urls: await readSavedUrls(savedStories(), getUsernameFromRequest(req)) });
  } catch (error) {
    if (handleAuthError(error, res)) return;
    console.error('Failed to load saved Daily Bytes addresses:', error);
    return res.status(500).json({ message: 'Unable to load saved articles right now.' });
  }
}));

router.post('/', asyncRoute(async (req: Request, res: Response) => {
  try {
    const usernameNormalized = getUsernameFromRequest(req);
    let article: SavedArticleSnapshot;
    try {
      article = normalizeSavedArticle(req.body || {});
    } catch (error) {
      return res.status(400).json({ message: error instanceof Error ? error.message : 'That article cannot be saved.' });
    }

    const savedAt = new Date();
    const guest = isGuestUsername(usernameNormalized);
    const cap = guest ? MAX_SAVED_GUEST : MAX_SAVED_ACCOUNT;
    const result = await saveStory(savedStories(), cap, {
      usernameNormalized,
      ...article,
      savedAt,
      ...(guest ? { expiresAt: new Date(savedAt.getTime() + GUEST_SESSION_SECONDS * 1000) } : {}),
    });
    if (result === 'full') {
      return res.status(400).json({ message: `You can save up to ${cap} articles. Remove some to save more.` });
    }

    const [saved] = await readStories(savedStories(), { usernameNormalized, url: article.url }, 0, 1);
    return res.status(result === 'saved' ? 201 : 200).json({ article: saved });
  } catch (error) {
    if (handleAuthError(error, res)) return;
    console.error('Failed to save Daily Bytes article:', error);
    return res.status(500).json({ message: 'Unable to save that article right now.' });
  }
}));

router.delete('/', asyncRoute(async (req: Request, res: Response) => {
  try {
    const usernameNormalized = getUsernameFromRequest(req);

    // A story whose address is too long to send can only be named by its id.
    if (req.query.id !== undefined) {
      const id = String(req.query.id);
      if (!/^[0-9a-f]{24}$/i.test(id)) return res.status(400).json({ message: 'A valid article id is required.' });
      await savedStories().deleteOne({ _id: new ObjectId(id), usernameNormalized });
      return res.status(204).send();
    }

    const url = String(req.query.url || '').trim();

    let parsed: URL;
    try {
      parsed = new URL(url);
    } catch {
      return res.status(400).json({ message: 'A valid article URL is required.' });
    }
    if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') {
      return res.status(400).json({ message: 'A valid article URL is required.' });
    }

    await savedStories().deleteOne({
      usernameNormalized,
      url: parsed.toString(),
    });

    return res.status(204).send();
  } catch (error) {
    if (handleAuthError(error, res)) return;
    console.error('Failed to remove saved Daily Bytes article:', error);
    return res.status(500).json({ message: 'Unable to remove that saved article right now.' });
  }
}));

export default router;
