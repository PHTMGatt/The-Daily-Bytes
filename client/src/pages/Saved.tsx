import { formatSourceName } from '../utils/articleSource.js';
import { useEffect, useRef, useState } from 'react';
import { FiArrowUpRight, FiBookmark, FiSearch, FiTrash2 } from 'react-icons/fi';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import ArticleImage from '../components/ArticleImage';
import { getSavedArticles, removeSavedArticle, saveArticle, SavedArticlePayload } from '../api/savedArticlesAPI';
import auth from '../utils/auth';
import { getNewsViewState } from '../utils/newsViewState';
import './Saved.css';

const formatDate = (value?: string) => {
  if (!value) return 'Saved story';
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return 'Saved story';
  return date.toLocaleDateString(undefined, { month: 'short', day: 'numeric', year: 'numeric' });
};

export default function Saved() {
  const { state } = useLocation();
  const navigate = useNavigate();
  const [retrying, setRetrying] = useState(false);
  const [articles, setArticles] = useState<SavedArticlePayload[]>([]);
  const [loading, setLoading] = useState(auth.loggedIn());
  const [loadError, setLoadError] = useState('');
  const [error, setError] = useState('');
  const [attempt, setAttempt] = useState(0);
  const [filter, setFilter] = useState('');
  const filterInput = useRef<HTMLInputElement>(null);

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

  const viewState = getNewsViewState({ loading, error: loadError, articleCount: articles.length });

  const words = filter.trim().toLowerCase().split(/\s+/).filter(Boolean);
  const matches = words.length ? articles.filter((article) => {
    const searchable = [article.title, article.topic, formatSourceName(article.source)].join(' ').toLowerCase();
    return words.every((word) => searchable.includes(word));
  }) : articles;

  const remove = async (url: string) => {
    try {
      await removeSavedArticle(url);
      setArticles((current) => current.filter((article) => article.url !== url));
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to remove that story.');
    }
  };

  if (!auth.loggedIn()) {
    return (
      <section className="saved-page saved-empty-state">
        <FiBookmark />
        <span className="saved-kicker">YOUR READING LIST</span>
        <h1>Save the stories you want to come back to.</h1>
        <p>Sign in (or browse as a guest) and tap Save on any story to keep it here.</p>
        <Link to="/login" state={{ readingList: true }}>Sign in to save stories</Link>
      </section>
    );
  }

  return (
    <section className="saved-page">
      <header className="saved-header">
        <h1>Your reading list</h1>
        <Link to="/">Back to the feed</Link>
      </header>

      {viewState === 'ready' && (
        <div className="saved-tools">
          <div className="saved-filter">
            <FiSearch aria-hidden="true" />
            <input
              ref={filterInput}
              type="search"
              aria-label="Filter saved stories"
              aria-controls="saved-results"
              placeholder="Filter by title, topic or source"
              value={filter}
              onChange={(event) => setFilter(event.target.value)}
            />
            {filter && (
              <button type="button" onClick={() => {
                setFilter('');
                filterInput.current?.focus();
              }}>
                Clear<span className="sr-only"> filter</span>
              </button>
            )}
          </div>
          <p className="saved-count" role="status">
            {words.length
              ? matches.length === 0 ? 'No matching stories' : `${matches.length} of ${articles.length} saved`
              : `${articles.length} saved ${articles.length === 1 ? 'story' : 'stories'}`}
          </p>
        </div>
      )}

      {state?.pendingArticle && (
        <div className="saved-message error" role="alert">
          Couldn’t save “{state.pendingArticle.title}”. {error || state.saveError}
          <button type="button" disabled={retrying} className="saved-retry" onClick={async () => {
            setRetrying(true);
            try {
              await saveArticle(state.pendingArticle);
              setError('');
              setAttempt((n) => n + 1);
              navigate('/saved', { replace: true, state: null });
            } catch (err) {
              setError(err instanceof Error ? err.message : 'Unable to save this story.');
            } finally {
              setRetrying(false);
            }
          }}>Retry save</button>
        </div>
      )}
      {error && !state?.pendingArticle && <div className="saved-message error" role="alert">{error}</div>}
      {viewState === 'loading' ? (
        <div className="saved-message" role="status">Loading saved stories...</div>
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
          <Link to="/trending" className="saved-secondary">See what's trending</Link>
        </div>
      ) : (
        <div className="saved-grid" id="saved-results">
          {matches.map((article) => (
            <article className="saved-card" key={article.url}>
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
                  <a href={article.url} target="_blank" rel="noopener noreferrer">
                    Open story <FiArrowUpRight />
                  </a>
                  <button type="button" onClick={() => remove(article.url)} aria-label={`Remove ${article.title} from saved articles`}>
                    <FiTrash2 /> Remove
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
