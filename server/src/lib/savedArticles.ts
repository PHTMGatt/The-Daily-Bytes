export interface SavedArticleInput {
  title?: unknown;
  url?: unknown;
  description?: unknown;
  image?: unknown;
  source?: unknown;
  publishedAt?: unknown;
  topic?: unknown;
}

export interface SavedArticleSnapshot {
  title: string;
  url: string;
  description: string;
  image: string;
  source: string;
  publishedAt: string;
  topic: string;
}

// Far above any real story, so one visitor cannot fill the database with huge saves.
const clean = (value: unknown, max = 500) => (typeof value === 'string' ? value.trim().slice(0, max) : '');

const URL_MAX_LENGTH = 2048;
// Accented letters make an address longer once it is written the standard way.
export const SAVED_URL_MAX = 4096;

const cleanHttpUrl = (value: unknown, field: string, required = false) => {
  const text = clean(value, URL_MAX_LENGTH + 1);
  if (!text && !required) return '';
  if (text.length > URL_MAX_LENGTH) throw new Error(`${field} is too long.`);

  let url: URL;
  try {
    url = new URL(text);
    if (url.protocol !== 'http:' && url.protocol !== 'https:') throw new Error();
  } catch {
    throw new Error(`${field} must be a valid http(s) URL.`);
  }
  if (url.toString().length > SAVED_URL_MAX) throw new Error(`${field} is too long.`);
  return url.toString();
};

export const normalizeSavedArticle = (input: SavedArticleInput): SavedArticleSnapshot => {
  const title = clean(input.title);
  if (!title) throw new Error('Article title is required.');

  return {
    title,
    url: cleanHttpUrl(input.url, 'Article URL', true),
    description: clean(input.description, 2000),
    image: cleanHttpUrl(input.image, 'Article image'),
    source: clean(input.source),
    publishedAt: clean(input.publishedAt),
    topic: clean(input.topic),
  };
};
