import { formatSourceName } from '../utils/articleSource.js';
import { useEffect, useState } from 'react';
import { FiArrowUpRight, FiBookmark, FiTrash2 } from 'react-icons/fi';
import { Link } from 'react-router-dom';
import ArticleImage from '../components/ArticleImage';
import { getSavedArticles, removeSavedArticle, SavedArticlePayload } from '../api/savedArticlesAPI';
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
  const [articles, setArticles] = useState<SavedArticlePayload[]>([]);
  const [loading, setLoading] = useState(auth.loggedIn());
  const [loadError, setLoadError] = useState('');
  const [error, setError] = useState('');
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

  const viewState = getNewsViewState({ loading, error: loadError, articleCount: articles.length });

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
        <Link to="/login">Sign in to save stories</Link>
      </section>
    );
  }

  return (
    <section className="saved-page">
      <header className="saved-header">
        <div>
          <span className="saved-kicker"><FiBookmark /> SAVED ARTICLES</span>
          <h1>Your reading list.</h1>
          <p>Gaming, hardware, pricing, and anything else you wanted to keep.</p>
        </div>
        <Link to="/">Back to the feed</Link>
      </header>

      {error && <div className="saved-message error" role="alert">{error}</div>}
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
        <div className="saved-grid">
          {articles.map((article) => (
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
