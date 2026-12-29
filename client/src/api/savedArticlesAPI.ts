import auth from '../utils/auth';
import { loadSavedPages, savedStoryQuery } from '../utils/savedPages.js';
import { fetchWithTimeout } from '../utils/requestTimeout.js';

export interface SavedArticlePayload {
  id?: string;
  title: string;
  url: string;
  description?: string;
  image?: string;
  source?: string;
  publishedAt?: string;
  topic?: string;
  savedAt?: string;
}

const request = async (url: string, options: RequestInit = {}, token = auth.getToken()) => {
  const response = await fetchWithTimeout(url, {
    ...options,
    headers: {
      'Content-Type': 'application/json',
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
      ...(options.headers || {}),
    },
  });

  if (response.status === 204) return null;
  const data = await response.json().catch(() => ({}));

  if (!response.ok) {
    throw new Error(data.message || 'Saved articles request failed.');
  }

  return data;
};

export const getSavedArticles = async (): Promise<SavedArticlePayload[]> => {
  // One account for every page, even if somebody signs in as another reader in a second tab meanwhile.
  const token = auth.getToken();
  return loadSavedPages(async (offset: number, before?: number, after?: string) => {
    const start = `${before ? `&before=${before}` : ''}${after ? `&after=${after}` : ''}`;
    const data = await request(`/api/saved?offset=${offset}${start}`, {}, token);
    return {
      articles: Array.isArray(data?.articles) ? data.articles : [],
      hasMore: data?.hasMore === true,
      nextBefore: data?.nextBefore,
      nextAfter: data?.nextAfter,
    };
  });
};

/** Only the addresses, to mark the stories in the feed that are already saved. */
export const getSavedUrls = async (): Promise<string[]> => {
  const data = await request('/api/saved/urls');
  return Array.isArray(data?.urls) ? data.urls : [];
};

/** `token` is for a reader who is only just signing in; without it, the reader who is signed in now. */
export const saveArticle = async (article: SavedArticlePayload, token?: string) => {
  const data = await request('/api/saved', {
    method: 'POST',
    body: JSON.stringify(article),
  }, token);
  return data?.article as SavedArticlePayload;
};

export const removeSavedArticle = async (url: string) => {
  await request(`/api/saved?url=${encodeURIComponent(url)}`, { method: 'DELETE' });
};

/** Removes a story from the saved list itself, where an address can be missing. */
export const removeSavedStory = async (story: SavedArticlePayload) => {
  await request(`/api/saved?${savedStoryQuery(story)}`, { method: 'DELETE' });
};
