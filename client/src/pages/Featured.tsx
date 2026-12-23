import { useEffect, useRef, useState } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { FiRefreshCw, FiStar } from 'react-icons/fi';
import JumpTo from '../components/JumpTo';
import SaveToast from '../components/SaveToast';
import StoryCard, { StoryArticle, StoryVariant } from '../components/StoryCard';
import { HUBS, jumpCopy } from '../config/hubs';
import { FEATURED_COUNT, FEATURED_DEFAULTS, TRENDING_MIN_SOURCES, TRENDING_WINDOW_MS } from '../config/featured';
import { retrieveNews } from '../api/mainNewsAPI';
import { getSavedUrls, removeSavedArticle, saveArticle } from '../api/savedArticlesAPI';
import auth from '../utils/auth';
import { followSavedMarks, savedUrlKey } from '../utils/savedMarks.js';
import { signInToSave } from '../utils/pendingSave.js';
import { getArticleImage } from '../utils/articleImage';
import { getArticleSource } from '../utils/articleSource.js';
import { cleanSummary, matchStoryTag } from '../utils/storyText.js';
import { choosePicks, findTrending, groupStories } from '../utils/forYou.js';
import { hasHistory, chipKey } from '../utils/taste.js';
import { recordChip, recordOpen, taste, TASTE_CHIPS } from '../utils/tasteStore';
import { createLatestRequestGuard } from '../utils/latestRequest.js';
import { useIsPhone } from '../utils/useIsPhone';
import { SLOW_WAIT_TEXT, useSlowNotice } from '../utils/useSlowNotice';
import '../components/ChipStrip.css';
import './DailyByte.css';
import './Featured.css';

type Kind = 'game' | 'tech';
type Pick = { label: string; query: string; kind: Kind; reason: 'taste' | 'default' | 'trending' };

const POOL_SIZE = 24;
const ROW = 3;
const ROW_OPEN = 9;
const MORE_STEP = 6;

const gameChips = HUBS.gaming.mine.map(([label, query]) => ({ label, query, kind: 'game' as const }));
const techChips = HUBS.tech.mine.map(([label, query]) => ({ label, query, kind: 'tech' as const }));
const TASTE_PICKS = [...gameChips, ...techChips];
const BADGE_CHIPS = {
  game: [...HUBS.gaming.mine, ...HUBS.gaming.topics],
  tech: [...HUBS.tech.mine, ...HUBS.tech.topics],
};
const hubPath = (kind: Kind) => (kind === 'tech' ? HUBS.tech.path : HUBS.gaming.path);

/**
 * Featured: the landing page. The biggest games and tech stories right now (editable defaults in
 * config/featured.ts, one Trending slot), or the reader's own picks once they have used Games and Tech.
 */
export default function Featured() {
  const location = useLocation();
  const navigate = useNavigate();
  const isPhone = useIsPhone();
  const [feeds, setFeeds] = useState<{ game: StoryArticle[]; tech: StoryArticle[] }>({ game: [], tech: [] });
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
    ]).then(([games, tech]) => {
      if (!requestGuard.isCurrent(token)) return;
      const list = (r: PromiseSettledResult<{ articles?: StoryArticle[] }>) =>
        (r.status === 'fulfilled' && Array.isArray(r.value?.articles) ? r.value.articles : []);
      const next = { game: list(games), tech: list(tech) };
      setFeeds(next);
      const failed = [games, tech].find((r): r is PromiseRejectedResult => r.status === 'rejected');
      if (!next.game.length && !next.tech.length && failed) {
        setError(failed.reason instanceof Error ? failed.reason.message : 'Unable to load stories right now.');
      }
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

  const articles = [...feeds.game, ...feeds.tech];
  const slowLoad = useSlowNotice(loading && articles.length === 0);

  const trending = findTrending(articles, [...FEATURED_DEFAULTS, ...TASTE_PICKS], tasteNow.at, {
    windowMs: TRENDING_WINDOW_MS,
    minSources: TRENDING_MIN_SOURCES,
  });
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
  const techUrls = new Set(feeds.tech.map((a) => a.url));
  const kindOf = (article: StoryArticle): Kind => (techUrls.has(article.url) && !feeds.game.some((a) => a.url === article.url) ? 'tech' : 'game');

  // Badge: the featured topic the story is about, else the game, part or topic it names (as on Games and Tech).
  const tagFor = (article: StoryArticle) => {
    const pick = picks.find((p) => byPick(p).includes(article));
    if (pick) return pick.label;
    const kind = kindOf(article);
    return matchStoryTag(article, BADGE_CHIPS[kind], kind === 'tech' ? HUBS.tech.fallbackTag : HUBS.gaming.fallbackTag);
  };

  const resetPicks = () => {
    taste.reset(TASTE_CHIPS.map(chipKey));
    setTasteNow({ picks: taste.read(), at: Date.now() });
  };

  const openPick = (pick: Pick) => {
    recordChip(pick.query);
    navigate(`${hubPath(pick.kind)}?q=${encodeURIComponent(pick.query)}`);
  };

  const savedCopy = (article: StoryArticle) => ({
    title: article.title,
    url: article.url,
    description: cleanSummary(article.description),
    image: getArticleImage(article),
    source: getArticleSource(article),
    publishedAt: article.publishedAt || article.published_at || '',
    topic: tagFor(article),
  });

  const toggleSaved = async (article: StoryArticle) => {
    if (!auth.loggedIn()) {
      navigate('/login', { state: signInToSave(location.pathname + location.search, savedCopy(article)) });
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
        const saved = await saveArticle(savedCopy(article));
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
        onOpen={() => recordOpen(tag)}
        {...extra}
      />
    );
  };

  // Lead = newest story of the strongest pick that has one; Top stories = the newest of each other pick.
  const withStories = picks.filter((pick) => byPick(pick).length > 0);
  const lead = withStories[0] ? byPick(withStories[0])[0] : articles[0];
  const used = new Set<StoryArticle>([lead].filter(Boolean));

  // Gaming / Tech rows: featured-topic stories of that kind first, then the rest of that feed, so a row is never half empty.
  const rowFor = (kind: Kind) => {
    const fromPicks = picks.filter((p) => p.kind === kind).flatMap((p) => byPick(p));
    const fromFeed = (kind === 'tech' ? feeds.tech : feeds.game);
    const list: StoryArticle[] = [];
    for (const a of [...fromPicks, ...fromFeed]) if (!used.has(a) && !list.includes(a)) list.push(a);
    return list;
  };
  const gaming = rowFor('game').slice(0, ROW_OPEN);
  gaming.slice(0, openRows.game ? ROW_OPEN : ROW).forEach((a) => used.add(a));
  const tech = rowFor('tech').slice(0, ROW_OPEN);
  tech.slice(0, openRows.tech ? ROW_OPEN : ROW).forEach((a) => used.add(a));
  const more = [...rest, ...articles].filter((a, i, all) => !used.has(a) && all.indexOf(a) === i);

  const row = (id: Kind, title: string, list: StoryArticle[]) => {
    if (!list.length) return null;
    const open = !!openRows[id];
    return (
      <section aria-labelledby={`ft-${id}`}>
        <div className="db-section-title">
          <h2 id={`ft-${id}`}>{title}</h2>
          <button type="button" className="db-see-all" onClick={() => navigate(hubPath(id))}>
            Open {id === 'tech' ? 'Tech' : 'Gaming'}
          </button>
        </div>
        <div className="db-news-grid" id={`ft-${id}-grid`}>
          {list.slice(0, open ? ROW_OPEN : ROW).map((article) => card(article, 'standard'))}
        </div>
        {list.length > ROW && (
          <div className="ft-row-toggle">
            <button
              type="button"
              className="db-see-all"
              aria-expanded={open}
              aria-controls={`ft-${id}-grid`}
              onClick={() => setOpenRows((rows) => ({ ...rows, [id]: !open }))}
            >
              {open ? 'Show less' : `Show more ${title.toLowerCase()}`}
            </button>
          </div>
        )}
      </section>
    );
  };

  return (
    <div className="dailybyte-page featured-page">
      <header className="page-header">
        <h1><FiStar className="page-header-icon" aria-hidden="true" />Featured</h1>
        <p className="page-header-sub">
          {learned ? (
            <>Picked from what you read.{' '}<button type="button" className="chip-reset" onClick={resetPicks}>Reset</button></>
          ) : (
            'The biggest stories in games and tech right now.'
          )}
        </p>
      </header>

      <div className="chip-row ft-topics" role="group" aria-label="Featured topics">
        {picks.map((pick) => (
          <button type="button" key={pick.label} className="chip" onClick={() => openPick(pick)}>
            {pick.reason === 'trending' && <span className="ft-trending">Trending</span>}
            {pick.label}
          </button>
        ))}
      </div>

      <SaveToast message={saveNotice} onDone={() => setSaveNotice('')} />

      {loading && !articles.length ? (
        <div className="db-loading-card" role="status">
          <FiRefreshCw className="spin" aria-hidden="true" />
          <span>Loading featured stories…</span>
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
          <p>Nothing new right now. Try Gaming or Tech.</p>
          <button type="button" onClick={() => navigate(HUBS.gaming.path)}>Open Gaming</button>
        </div>
      ) : (
        <>
          {/* Lead + "Jump to" (the original side list, back by Bryen's ask 2026-12-21); phones use the topic row. */}
          <div className={`db-front${isPhone ? '' : ' has-rail has-jump'}`}>
            {card(lead, 'lead')}
            {!isPhone && (
              <JumpTo
                id="ft-jump-heading"
                items={picks.map((pick) => ({
                  label: pick.label,
                  copy: pick.reason === 'trending' ? 'Trending now across the news sites.' : jumpCopy(pick.label, pick.kind),
                  onSelect: () => openPick(pick),
                }))}
              />
            )}
          </div>

          {row('game', 'Gaming', gaming)}
          {row('tech', 'Tech', tech)}

          {more.length > 0 && (
            <section aria-labelledby="ft-more">
              <div className="db-section-title">
                <h2 id="ft-more">More stories</h2>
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
