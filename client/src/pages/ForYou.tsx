import { useEffect, useRef, useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { FiRefreshCw } from 'react-icons/fi';
import SaveToast from '../components/SaveToast';
import StoryCard, { StoryArticle, StoryVariant } from '../components/StoryCard';
import { HUBS } from '../config/hubs';
import { FEATURED_COUNT, FEATURED_DEFAULTS, TRENDING_MIN_SOURCES, TRENDING_WINDOW_MS } from '../config/featured';
import { retrieveNews } from '../api/mainNewsAPI';
import { getSavedUrls, removeSavedArticle, saveArticle } from '../api/savedArticlesAPI';
import auth from '../utils/auth';
import { followSavedMarks, savedUrlKey } from '../utils/savedMarks.js';
import { getArticleImage } from '../utils/articleImage';
import { getArticleSource } from '../utils/articleSource.js';
import { cleanSummary } from '../utils/storyText.js';
import { choosePicks, findTrending, groupStories } from '../utils/forYou.js';
import { hasHistory, chipKey } from '../utils/taste.js';
import { recordChip, recordOpen, taste, TASTE_CHIPS } from '../utils/tasteStore';
import { createLatestRequestGuard } from '../utils/latestRequest.js';
import { useIsPhone } from '../utils/useIsPhone';
import { SLOW_WAIT_TEXT, useSlowNotice } from '../utils/useSlowNotice';
import '../components/ChipStrip.css';
import './DailyByte.css';
import './ForYou.css';

type Pick = { label: string; query: string; kind: 'game' | 'tech'; reason: 'taste' | 'default' | 'trending' };

const POOL_SIZE = 24;
const MORE_STEP = 6;

const gameChips = HUBS.gaming.mine.map(([label, query]) => ({ label, query, kind: 'game' as const }));
const techChips = HUBS.tech.mine.map(([label, query]) => ({ label, query, kind: 'tech' as const }));
const TASTE_PICKS = [...gameChips, ...techChips];
const hubPath = (pick: Pick) => (pick.kind === 'tech' ? HUBS.tech.path : HUBS.gaming.path);

export default function ForYou() {
  const location = useLocation();
  const navigate = useNavigate();
  const isPhone = useIsPhone();
  const [articles, setArticles] = useState<StoryArticle[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [attempt, setAttempt] = useState(0);
  const [savedUrls, setSavedUrls] = useState<Set<string>>(new Set());
  const [savingUrl, setSavingUrl] = useState('');
  const [saveNotice, setSaveNotice] = useState('');
  const [openRows, setOpenRows] = useState<Record<string, boolean>>({});
  const [moreShown, setMoreShown] = useState(MORE_STEP);
  // Taste as it was when the visit began, like the hubs: nothing moves under the cursor.
  const [tasteNow, setTasteNow] = useState(() => ({ picks: taste.read(), at: Date.now() }));
  const requestGuard = useRef(createLatestRequestGuard()).current;

  // The two opening feeds the hubs already use (cached on the server), so this page costs no extra news calls.
  useEffect(() => {
    const token = requestGuard.start();
    setLoading(true);
    setError('');
    Promise.allSettled([
      retrieveNews(undefined, 1, POOL_SIZE, HUBS.gaming.defaultTopic),
      retrieveNews(undefined, 1, POOL_SIZE, HUBS.tech.defaultTopic),
    ]).then((results) => {
      if (!requestGuard.isCurrent(token)) return;
      const loaded = results.flatMap((r) => (r.status === 'fulfilled' && Array.isArray(r.value?.articles) ? r.value.articles : []));
      setArticles(loaded);
      const failed = results.find((r): r is PromiseRejectedResult => r.status === 'rejected');
      if (!loaded.length && failed) setError(failed.reason instanceof Error ? failed.reason.message : 'Unable to load stories right now.');
    }).finally(() => {
      if (requestGuard.isCurrent(token)) setLoading(false);
    });
    return () => requestGuard.invalidate();
  }, [attempt, requestGuard]);

  useEffect(() => followSavedMarks({
    account: auth,
    load: getSavedUrls,
    show: setSavedUrls,
    onAccountChange: () => setSaveNotice(''),
  }), []);

  const slowLoad = useSlowNotice(loading && articles.length === 0);

  const candidates = [...FEATURED_DEFAULTS, ...TASTE_PICKS];
  const trending = findTrending(articles, candidates, tasteNow.at, { windowMs: TRENDING_WINDOW_MS, minSources: TRENDING_MIN_SOURCES });
  const picks = choosePicks({
    tasteChips: TASTE_PICKS,
    defaults: FEATURED_DEFAULTS,
    taste: tasteNow.picks,
    now: tasteNow.at,
    count: FEATURED_COUNT,
    trending,
  }) as Pick[];
  const learned = hasHistory(TASTE_CHIPS, tasteNow.picks, tasteNow.at);
  const grouped = groupStories(articles, picks);
  const byPick = (pick: Pick) => grouped.byPick(pick) as StoryArticle[];
  const rest = grouped.rest as StoryArticle[];

  const tagFor = (article: StoryArticle) => {
    const pick = picks.find((p) => byPick(p).includes(article));
    if (!pick) return 'For you';
    return pick.reason === 'trending' ? `Trending · ${pick.label}` : pick.label;
  };

  const resetPicks = () => {
    taste.reset(TASTE_CHIPS.map(chipKey));
    setTasteNow({ picks: taste.read(), at: Date.now() });
  };

  const openPick = (pick: Pick) => {
    recordChip(pick.query);
    navigate(`${hubPath(pick)}?q=${encodeURIComponent(pick.query)}`);
  };

  const toggleSaved = async (article: StoryArticle) => {
    if (!auth.loggedIn()) {
      navigate('/login', { state: { from: location.pathname + location.search } });
      return;
    }
    const reader = auth.getToken();
    const key = savedUrlKey(article.url);
    setSavingUrl(article.url);
    setSaveNotice('');
    try {
      if (savedUrls.has(key)) {
        await removeSavedArticle(article.url);
        if (auth.getToken() !== reader) return;
        setSavedUrls((current) => {
          const next = new Set(current);
          next.delete(key);
          return next;
        });
        setSaveNotice('Removed from saved articles.');
      } else {
        const saved = await saveArticle({
          title: article.title,
          url: article.url,
          description: cleanSummary(article.description),
          image: getArticleImage(article),
          source: getArticleSource(article),
          publishedAt: article.publishedAt || article.published_at || '',
          topic: tagFor(article).replace(/^Trending · /, ''),
        });
        if (auth.getToken() !== reader) return;
        setSavedUrls((current) => new Set(current).add(savedUrlKey(saved?.url || article.url)));
        setSaveNotice('Saved to your reading list.');
      }
    } catch (err) {
      if (auth.getToken() !== reader) return;
      setSaveNotice(err instanceof Error ? err.message : 'Unable to update saved articles.');
    } finally {
      setSavingUrl('');
    }
  };

  const card = (article: StoryArticle, variant: StoryVariant, extra?: { rank?: number; showImage?: boolean }) => {
    const tag = tagFor(article);
    return (
      <StoryCard
        key={article.url}
        article={article}
        variant={variant}
        tag={tag}
        saved={savedUrls.has(savedUrlKey(article.url))}
        saving={savingUrl === article.url}
        onToggleSave={extra?.showImage === false ? undefined : toggleSaved}
        onOpen={() => recordOpen(tag.replace(/^Trending · /, ''))}
        {...extra}
      />
    );
  };

  const withStories = picks.filter((pick) => byPick(pick).length > 0);
  const lead = withStories[0] ? byPick(withStories[0])[0] : rest[0];
  const railStories = withStories.slice(1).map((pick) => byPick(pick)[0]).filter((a) => a && a !== lead);
  const used = new Set([lead, ...railStories]);

  // "Your games" / "Your tech": the newest story of each pick of that kind, then the rest behind Show all.
  const row = (kind: 'game' | 'tech') => {
    const own = picks.filter((pick) => pick.kind === kind);
    const first = own.map((pick) => byPick(pick).find((a) => !used.has(a))).filter(Boolean) as StoryArticle[];
    const others = own.flatMap((pick) => byPick(pick)).filter((a) => !used.has(a) && !first.includes(a));
    return { first, others };
  };
  const games = row('game');
  const tech = row('tech');
  for (const a of [...games.first, ...games.others, ...tech.first, ...tech.others]) used.add(a);
  const more = rest.filter((a) => !used.has(a));

  const section = (id: string, title: string, data: { first: StoryArticle[]; others: StoryArticle[] }) => {
    if (!data.first.length) return null;
    const open = !!openRows[id];
    const shown = open ? [...data.first, ...data.others].slice(0, 9) : data.first.slice(0, 3);
    const canOpen = data.first.length + data.others.length > 3;
    return (
      <section aria-labelledby={`fy-${id}`}>
        <div className="db-section-title">
          <h2 id={`fy-${id}`}>{title}</h2>
          {canOpen && (
            <button
              type="button"
              className="db-see-all"
              aria-expanded={open}
              aria-controls={`fy-${id}-grid`}
              onClick={() => setOpenRows((rows) => ({ ...rows, [id]: !open }))}
            >
              {open ? 'Show less' : 'Show all'}
            </button>
          )}
        </div>
        <div className="db-news-grid" id={`fy-${id}-grid`}>
          {shown.map((article) => card(article, 'standard'))}
        </div>
      </section>
    );
  };

  return (
    <div className="dailybyte-page for-you-page">
      <header className="fy-header">
        <h1>For you</h1>
        <p className="fy-sub">
          {learned ? (
            <>Sorted by what you use.{' '}<button type="button" className="chip-reset" onClick={resetPicks}>Reset my picks</button></>
          ) : (
            'The biggest things in games and tech right now. Use Games and Tech and this page learns what you like.'
          )}
        </p>
      </header>

      <div className="fy-picks" role="group" aria-label="Your top picks">
        {picks.map((pick) => (
          <button type="button" key={pick.label} className={`chip${pick.reason === 'trending' ? ' fy-trending' : ''}`} onClick={() => openPick(pick)}>
            {pick.reason === 'trending' && <span className="fy-trending-label">Trending</span>}
            {pick.label}
          </button>
        ))}
        <Link className="chip chip-more" to={HUBS.gaming.path}>+ Add games or gear</Link>
      </div>

      <SaveToast message={saveNotice} onDone={() => setSaveNotice('')} />

      {loading && !articles.length ? (
        <div className="db-loading-card" role="status">
          <FiRefreshCw className="spin" aria-hidden="true" />
          <span>Loading your picks…</span>
          {slowLoad && <span className="db-slow-note">{SLOW_WAIT_TEXT}</span>}
        </div>
      ) : error ? (
        <div className="db-state-card" role="alert">
          <h2>Feed unavailable</h2>
          <p>{error}</p>
          <button type="button" onClick={() => setAttempt((n) => n + 1)}>Try again</button>
        </div>
      ) : !lead ? (
        <div className="db-state-card">
          <h2>No stories found</h2>
          <p>Nothing new on your picks right now. Try Games or Tech.</p>
          <button type="button" onClick={() => navigate(HUBS.gaming.path)}>Open Games</button>
        </div>
      ) : (
        <>
          <div className={`db-front${railStories.length && !isPhone ? ' has-rail' : ''}`}>
            {card(lead, 'lead')}
            {railStories.length > 0 && !isPhone && (
              <section className="db-top-rail" aria-labelledby="fy-top-heading">
                <h2 id="fy-top-heading" className="db-rail-heading">Top for you</h2>
                {railStories.map((article, index) => card(article, 'compact', { rank: index + 1, showImage: false }))}
              </section>
            )}
          </div>

          {section('games', 'Your games', games)}
          {section('tech', 'Your tech', tech)}

          {more.length > 0 && (
            <section aria-labelledby="fy-more">
              <div className="db-section-title">
                <h2 id="fy-more">More for you</h2>
              </div>
              <div className="db-news-grid">
                {more.slice(0, moreShown).map((article) => card(article, 'standard'))}
              </div>
              {more.length > moreShown && (
                <div className="db-load-more">
                  <button type="button" onClick={() => setMoreShown((n) => n + MORE_STEP)}>Show more</button>
                </div>
              )}
            </section>
          )}
        </>
      )}
    </div>
  );
}
