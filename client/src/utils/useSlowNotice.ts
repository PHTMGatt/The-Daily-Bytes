import { useEffect, useState } from 'react';
import { SLOW_NOTICE_MS } from './requestTimeout.js';

/** True once `waiting` has lasted SLOW_NOTICE_MS, so a loading card can say why it is slow. */
export const SLOW_WAIT_TEXT = 'Waking up the news server. The first visit can take up to a minute.';

export function useSlowNotice(waiting: boolean) {
  const [slow, setSlow] = useState(false);

  useEffect(() => {
    setSlow(false);
    if (!waiting) return undefined;
    const timer = setTimeout(() => setSlow(true), SLOW_NOTICE_MS);
    return () => clearTimeout(timer);
  }, [waiting]);

  return slow;
}
