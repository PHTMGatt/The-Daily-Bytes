import { FiArrowUpRight, FiZap } from 'react-icons/fi';
import './JumpTo.css';

export interface JumpItem {
  label: string;
  copy: string;
  onSelect: () => void;
}

/**
 * The "Jump to" list from the original Daily Bytes (Bryen asked for it back, 2026-12-21):
 * a red lightning heading and big red numbers, one tap opens that topic's stories.
 */
export default function JumpTo({ items, id }: { items: JumpItem[]; id: string }) {
  if (!items.length) return null;
  return (
    <aside className="jt-panel" aria-labelledby={id}>
      <div className="jt-heading">
        <FiZap aria-hidden="true" />
        <div>
          <span>ONE TAP</span>
          <h2 id={id}>Jump to</h2>
        </div>
      </div>
      <div className="jt-list">
        {items.map((item, index) => (
          <button type="button" key={item.label} onClick={item.onSelect}>
            <span className="jt-number" aria-hidden="true">{index + 1}</span>
            <span className="jt-copy">
              <strong>{item.label}</strong>
              <small>{item.copy}</small>
            </span>
            <FiArrowUpRight aria-hidden="true" />
          </button>
        ))}
      </div>
    </aside>
  );
}
