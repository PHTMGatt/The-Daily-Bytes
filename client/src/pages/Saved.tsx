import { formatSourceName } from '../utils/articleSource.js';
import { useEffect, useRef, useState } from 'react';
import { FiArrowUpRight, FiBookmark, FiTrash2 } from 'react-icons/fi';
import { Link } from 'react-router-dom';
import ArticleImage from '../components/ArticleImage';
import SaveToast from '../components/SaveToast';
import { getSavedArticles, removeSavedStory, SavedArticlePayload } from '../api/savedArticlesAPI';
import { watchAccount } from '../utils/accountWatch.js';
import auth from '../utils/auth';
import { getNewsViewState } from '../utils/newsViewState';
import { savedStoryKey } from '../utils/savedPages.js';
import { SLOW_WAIT_TEXT, useSlowNotice } from '../utils/useSlowNotice';
import './Saved.css';

const formatDate = (value?: string) => {
  if (!value) return 'Saved story';
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return 'Saved story';
  return date.toLocaleDateString(undefined, { month: 'short', day: 'numeric', year: 'numeric' });
};

export default function Saved() {
  const [articles, setArticles] = useState<SavedArticlePayload[]>([]);
  const [loading, setLoading] = useState(auth.loggedIn());
  const [loadError, setLoadError] = useState('');
  const [notice, setNotice] = useState('');
  const [removing, setRemoving] = useState('');
  const gridRef = useRef<HTMLDivElement>(null);
  const headingRef = useRef<HTMLHeadingElement>(null);
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    if (!auth.loggedIn()) return;

    let cancelled = false;
    setLoading(true);
    setLoadError('');
    getSavedArticles()
      .then((items) => { if (!cancelled) setArticles(items); })
      .catch((err) => {
        if (!cancelled) setLoadError(err instanceof Error ? err.message : 'Unable to load saved stories.');
      })
      .finally(() => { if (!cancelled) setLoading(false); });
    return () => { cancelled = true; };
  }, [attempt]);

  // Another tab can sign out or sign in as somebody else: never leave the last reader's stories on screen.
  useEffect(() => watchAccount(() => auth.getToken(), () => {
    setArticles([]);
    setNotice('');
    setLoadError('');
    setLoading(auth.loggedIn());
    setAttempt((n) => n + 1);
  }), []);

  const viewState = getNewsViewState({ loading, error: loadError, articleCount: articles.length });
  const slowLoad = useSlowNotice(viewState === 'loading');

  const remove = async (story: SavedArticlePayload) => {
    const key = savedStoryKey(story);
    if (removing === key) return;
    setRemoving(key);
    setNotice('');
    try {
      await removeSavedStory(story);
      // The card goes, and its button with it: go on from the next story, or from the top when it was the last.
      const buttons = [...(gridRef.current?.querySelectorAll<HTMLElement>('.saved-card-actions button') ?? [])];
      const at = articles.findIndex((article) => savedStoryKey(article) === key);
      if (buttons[at]?.matches(':focus')) (buttons[at + 1] ?? buttons[at - 1] ?? headingRef.current)?.focus({ preventScroll: true });
      setArticles((current) => current.filter((article) => savedStoryKey(article) !== key));
      setNotice('Removed from saved articles.');
    } catch (err) {
      setNotice(err instanceof Error ? err.message : 'Unable to remove that story.');
    } finally {
      setRemoving('');
    }
  };

  if (!auth.loggedIn()) {
    return (
      <section className="saved-page saved-empty-state">
        <FiBookmark />
        <span className="saved-kicker">YOUR READING LIST</span>
        <h1>Save the stories you want to come back to.</h1>
        <p>Sign in (or browse as a guest) and tap Save on any story to keep it here.</p>
        <Link to="/login" state={{ from: '/saved' }}>Sign in to save stories</Link>
      </section>
    );
  }

  return (
    <section className="saved-page">
      <header className="saved-header">
        <div>
          <span className="saved-kicker"><FiBookmark /> SAVED ARTICLES</span>
          <h1 ref={headingRef} tabIndex={-1}>Your reading list.</h1>
          <p>Gaming, hardware, pricing, and anything else you wanted to keep.</p>
        </div>
        <Link to="/">Back to the feed</Link>
      </header>

      <SaveToast message={notice} onDone={() => setNotice('')} />
      {viewState === 'loading' ? (
        <div className="saved-message" role="status">{slowLoad ? SLOW_WAIT_TEXT : 'Loading saved stories…'}</div>
      ) : viewState === 'error' ? (
        <div className="saved-message error" role="alert">
          {loadError}{' '}
          <button type="button" className="saved-retry" onClick={() => setAttempt((n) => n + 1)}>Try again</button>
        </div>
      ) : viewState === 'empty' ? (
        <div className="saved-empty-state inline">
          <FiBookmark />
          <h2>Nothing saved yet.</h2>
          <p>Tap Save on any story and it will show up here.</p>
          <Link to="/trending" className="saved-secondary">See the latest stories</Link>
        </div>
      ) : (
        <div className="saved-grid" ref={gridRef}>
          {articles.map((article) => (
            <article className="saved-card" key={savedStoryKey(article)}>
              <div className="saved-card-media">
                <ArticleImage src={article.image} fallbackLabel={formatSourceName(article.source)} fallbackClassName="saved-image-fallback" />
                <span>{article.topic || 'Saved'}</span>
              </div>
              <div className="saved-card-body">
                <div className="saved-card-meta">
                  <span>{formatSourceName(article.source)}</span>
                  <span>•</span>
                  <span>{formatDate(article.publishedAt || article.savedAt)}</span>
                </div>
                <h2>{article.title}</h2>
                <p>{article.description || 'Open the original story for the full details.'}</p>
                <div className="saved-card-actions">
                  {article.url && (
                    <a href={article.url} target="_blank" rel="noopener noreferrer">
                      Open story <FiArrowUpRight />
                    </a>
                  )}
                  <button type="button" onClick={() => remove(article)} aria-disabled={removing === savedStoryKey(article)} aria-label={`Remove ${article.title} from saved articles`}>
                    <FiTrash2 /> {removing === savedStoryKey(article) ? 'Removing…' : 'Remove'}
                  </button>
                </div>
              </div>
            </article>
          ))}
        </div>
      )}
    </section>
  );
}
