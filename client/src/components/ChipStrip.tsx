import { useEffect, useRef, useState } from 'react';
import { FiChevronDown, FiSliders, FiX } from 'react-icons/fi';
import type { Chip } from '../config/hubs';
import { rowScrollDelta } from '../utils/feedLayout.js';
import { VISIBLE_CHIPS, chipKey, visibleChips } from '../utils/taste.js';
import './ChipStrip.css';

interface ChipStripProps {
  /** Accessible name for the strip ("My games"). */
  label: string;
  /** Query for the combined "All" feed. */
  allQuery: string;
  mine: Chip[];
  topics: Chip[];
  active: string;
  onSelect: (query: string) => void;
  /** True once the order comes from the reader's own use: shows the note and Reset. */
  learned?: boolean;
  onReset?: () => void;
}

const openKey = (label: string) => `db-chips-open:${label.toLowerCase()}`;

/** "Show all" is remembered for this visit only (sessionStorage); blocked storage = closed. */
const readOpen = (label: string) => {
  try { return sessionStorage.getItem(openKey(label)) === '1'; } catch { return false; }
};
const writeOpen = (label: string, open: boolean) => {
  try { sessionStorage.setItem(openKey(label), open ? '1' : '0'); } catch { /* not remembered */ }
};

// Width of the row's edge fade (24px) plus the chip focus ring.
const CHIP_EDGE = 28;

const same = (a: string, b: string) => a.trim().toLowerCase() === b.trim().toLowerCase();

/**
 * One horizontal row of filters: All, then the user's games/gear, then a Topics button that opens a
 * sheet with the broader topics. An active topic or a free-text search shows as the first chip,
 * removable, so the row always says what the feed is.
 */
const ChipStrip = ({ label, allQuery, mine, topics, active, onSelect, learned = false, onReset }: ChipStripProps) => {
  const [topicsOpen, setTopicsOpen] = useState(false);
  const [showAll, setShowAll] = useState(() => readOpen(label));
  // One strip per page, so its label makes a unique id.
  const rowId = `chips-${label.toLowerCase().replace(/[^a-z0-9]+/g, '-')}`;
  const [edges, setEdges] = useState({ start: false, end: false });
  const rowRef = useRef<HTMLDivElement>(null);
  const stripRef = useRef<HTMLDivElement>(null);
  const topicsButtonRef = useRef<HTMLButtonElement>(null);
  const activeTopic = topics.find(([, query]) => same(query, active));
  const isAll = same(active, allQuery);
  const inMine = mine.some(([, query]) => same(query, active));
  // Topic or free-text search: show it as a removable chip at the start of the row.
  const extraLabel = isAll || inMine ? '' : activeTopic ? activeTopic[0] : active.trim();
  const activeKey = inMine ? chipKey(mine.find(([, query]) => same(query, active)) as Chip) : '';
  const shown: Chip[] = showAll ? mine : visibleChips(mine, activeKey);
  const hiddenCount = mine.length - shown.length;
  const canCollapse = mine.length > VISIBLE_CHIPS;
  const toggleAll = () => {
    setShowAll((open) => {
      writeOpen(label, !open);
      return !open;
    });
  };

  useEffect(() => {
    const row = rowRef.current;
    if (!row) return undefined;
    const update = () =>
      setEdges({
        start: row.scrollLeft > 4,
        end: row.scrollLeft + row.clientWidth < row.scrollWidth - 4,
      });
    update();
    row.addEventListener('scroll', update, { passive: true });
    window.addEventListener('resize', update);
    return () => {
      row.removeEventListener('scroll', update);
      window.removeEventListener('resize', update);
    };
  }, [mine.length, extraLabel, showAll]);

  // Keep the active chip in view by scrolling the row only (never the page).
  useEffect(() => {
    const row = rowRef.current;
    const chip = row?.querySelector<HTMLElement>('.chip.active');
    if (!row || !chip) return;
    const left = chip.offsetLeft - row.offsetLeft;
    if (left < row.scrollLeft || left + chip.offsetWidth > row.scrollLeft + row.clientWidth) {
      // Clear the 24px edge fade (ChipStrip.css) so the active chip is never washed out.
      row.scrollLeft = Math.max(0, left - 32);
    }
  }, [active]);

  // Topics sheet: Escape or a click outside closes it and returns focus to the button.
  useEffect(() => {
    if (!topicsOpen) return undefined;
    const close = () => {
      setTopicsOpen(false);
      topicsButtonRef.current?.focus();
    };
    const onKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape') close();
    };
    const onPointer = (event: PointerEvent) => {
      if (!stripRef.current?.contains(event.target as Node)) setTopicsOpen(false);
    };
    document.addEventListener('keydown', onKey);
    document.addEventListener('pointerdown', onPointer);
    return () => {
      document.removeEventListener('keydown', onKey);
      document.removeEventListener('pointerdown', onPointer);
    };
  }, [topicsOpen]);

  // The sheet closes on a pick, and the first chip goes once it is cleared. Whoever used it goes on from the chip
  // that stays, instead of from the top of the page.
  const pick = (query: string) => {
    if (topicsOpen) topicsButtonRef.current?.focus();
    setTopicsOpen(false);
    onSelect(query);
  };
  const clear = () => {
    pick(allQuery);
    rowRef.current?.querySelector<HTMLElement>('.chip:not(.chip-extra)')?.focus();
  };

  const chip = ([chipLabel, query]: Chip, index = 0) => (
    <button
      type="button"
      key={chipLabel}
      className={`chip${same(query, active) ? ' active' : ''}${showAll && index >= VISIBLE_CHIPS ? ' chip-enter' : ''}`}
      aria-pressed={same(query, active)}
      onClick={() => pick(query)}
    >
      {chipLabel}
    </button>
  );

  return (
    <div className="chip-strip" ref={stripRef}>
      <div className="chip-strip-bar">
        <div
          ref={rowRef}
          id={rowId}
          className={`chip-row${showAll ? ' expanded' : ''}${!showAll && edges.start ? ' fade-start' : ''}${!showAll && edges.end ? ' fade-end' : ''}`}
          role="group"
          aria-label={label}
          onFocus={(event) => {
            // Tab can land on a half-hidden chip (under the fade or beside Topics): show all of it.
            if (!event.target.matches(':focus-visible')) return;
            const row = event.currentTarget;
            row.scrollLeft += rowScrollDelta(
              event.target.getBoundingClientRect(),
              row.getBoundingClientRect(),
              CHIP_EDGE,
            );
          }}
        >
          {extraLabel && (
            <button
              type="button"
              className="chip active chip-extra"
              onClick={clear}
              aria-label={`Clear ${extraLabel}, show all`}
            >
              {extraLabel}
              <FiX aria-hidden="true" />
            </button>
          )}
          {chip(['All', allQuery])}
          {shown.map((item, index) => chip(item, index))}
        </div>
        {canCollapse && (
          <button
            type="button"
            className="chip chip-more"
            aria-expanded={showAll}
            aria-controls={rowId}
            title="Sorted by what you use"
            onClick={toggleAll}
          >
            {showAll ? 'Show less' : `+${hiddenCount} more`}
            <FiChevronDown aria-hidden="true" className={`chip-topics-chevron${showAll ? ' flip' : ''}`} />
          </button>
        )}
        <button
          ref={topicsButtonRef}
          type="button"
          className={`chip chip-topics${activeTopic ? ' has-active' : ''}`}
          aria-expanded={topicsOpen}
          aria-controls={topicsOpen ? 'chip-topics-sheet' : undefined}
          aria-label={activeTopic ? `Topics (${activeTopic[0]} selected)` : 'Topics'}
          onClick={() => setTopicsOpen((open) => !open)}
        >
          <FiSliders aria-hidden="true" />
          <span className="chip-topics-label">Topics</span>
          <FiChevronDown aria-hidden="true" className={`chip-topics-chevron${topicsOpen ? ' flip' : ''}`} />
          {activeTopic && <span className="chip-topics-dot" aria-hidden="true" />}
        </button>
      </div>
      {learned && onReset && (
        <p className="chip-strip-note">
          Sorted by what you use.{' '}
          <button type="button" className="chip-reset" onClick={onReset}>Reset my picks</button>
        </p>
      )}
      {topicsOpen && (
        <div className="chip-sheet" id="chip-topics-sheet" role="group" aria-label="Topics">
          {topics.map((item) => chip(item))}
        </div>
      )}
    </div>
  );
};

export default ChipStrip;
