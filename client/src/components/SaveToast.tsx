import { useEffect } from 'react';
import './SaveToast.css';

const SHOWN_MS = 5000;

/** Says what a Save tap did. `onDone` clears the message after a few seconds. */
export default function SaveToast({ message, onDone }: { message: string; onDone: () => void }) {
  useEffect(() => {
    if (!message) return undefined;
    const timer = window.setTimeout(onDone, SHOWN_MS);
    return () => window.clearTimeout(timer);
    // Restarts only for a new message, not for every render of the page.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [message]);

  return <div className="save-toast" role="status">{message}</div>;
}
