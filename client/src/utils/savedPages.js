const PAGES_MAX = 40;

// The server sends saved stories a page at a time. Loads them all, newest first. A story that moves to the next page
// because another tab saved one in between is kept once.
export const loadSavedPages = async (loadPage) => {
  const stories = new Map();
  let offset = 0;
  for (let page = 0; page < PAGES_MAX; page += 1) {
    const { articles, hasMore } = await loadPage(offset);
    for (const article of articles) stories.set(article.id, article);
    offset += articles.length;
    if (!hasMore || !articles.length) break;
  }
  return [...stories.values()];
};
