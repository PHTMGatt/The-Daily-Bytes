import { returnPath } from './returnPath.js';

// A Save tapped while signed out travels to the sign-in page in that page's own history entry, so only signing in from
// there carries it out: a reader who turns back and signs in another way saves nothing. The page says it will happen
// (Login, SignUp), it happens once, and what came of it is said on the page the reader lands on (App).
const USED_KEY = 'db-save-used';
const NOTICE_KEY = 'db-save-notice';

const read = (key) => { try { return sessionStorage.getItem(key) || ''; } catch { return ''; } };
const write = (key, value) => { try { sessionStorage.setItem(key, value); } catch { /* not remembered */ } };

/** The sign-in page's state for "save this, then come back here". */
export const signInToSave = (from, article) => ({ from, save: { article, askedAt: Date.now() } });

/** The story this sign-in page was opened to save, or null when there is none or it was already dealt with. */
export const pendingSave = (state) => {
  const { article, askedAt } = state?.save ?? {};
  if (typeof article?.url !== 'string' || typeof article?.title !== 'string' || !askedAt) return null;
  return read(USED_KEY) === String(askedAt) ? null : article;
};

/** Signs in with `token`, saves the story the reader asked for, and opens the page they came from. */
export const finishSignIn = async (token, state, { save, login }) => {
  const article = pendingSave(state);
  if (article) {
    write(USED_KEY, String(state.save.askedAt));
    try {
      await save(article, token);
      write(NOTICE_KEY, 'Saved to your reading list.');
    } catch (error) {
      write(NOTICE_KEY, `“${article.title}” was not saved. ${error instanceof Error ? error.message : 'Please try again.'}`);
    }
  }
  login(token, returnPath(state));
};

/** What came of that save, once. */
export const takeSaveNotice = () => {
  const notice = read(NOTICE_KEY);
  if (notice) write(NOTICE_KEY, '');
  return notice;
};
