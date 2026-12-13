const PAGES_MAX = 40;

// The server sends saved stories a page at a time. Loads them all, newest first. A story that moves to the next page
// because another tab saved one in between is kept once. Each page starts at the time the last one ended, so removing a
// story in another tab skips none. The place counts only between stories saved at that same time.
export const loadSavedPages = async (loadPage) => {
  const stories = new Map();
  let offset = 0;
  let before;
  for (let page = 0; page < PAGES_MAX; page += 1) {
    const { articles, hasMore, nextBefore } = await loadPage(offset, before);
    for (const article of articles) stories.set(article.id, article);
    if (!hasMore || !articles.length) break;
    if (nextBefore && nextBefore !== before) {
      before = nextBefore;
      offset = 0;
    } else {
      offset += articles.length;
    }
  }
  return [...stories.values()];
};
