const PAGES_MAX = 40;

// The server sends saved stories a page at a time. Loads them all, newest first. A story that moves to the next page
// because another tab saved one in between is kept once. Each page starts right after the last story of the one before,
// named by its time and id, so removing a story in another tab skips none. A server that gives no id is asked by place.
export const loadSavedPages = async (loadPage) => {
  const stories = new Map();
  let offset = 0;
  let before;
  let after;
  for (let page = 0; page < PAGES_MAX; page += 1) {
    const { articles, hasMore, nextBefore, nextAfter } = await loadPage(offset, before, after);
    for (const article of articles) stories.set(article.id, article);
    if (!hasMore || !articles.length) break;
    if (nextBefore && (nextAfter || nextBefore !== before)) {
      before = nextBefore;
      after = nextAfter;
      offset = 0;
    } else {
      offset += articles.length;
    }
  }
  return [...stories.values()];
};
