// Which source answers a news request.
// Gaming and tech searches (no Mediastack category) have free RSS feeds behind them, so they keep
// working without a Mediastack key (local dev, a revoked or expired key). Category feeds have no
// RSS fallback and still need the key.
export type NewsSource = 'unconfigured' | 'rss-only' | 'provider';

export const planNewsSource = ({ hasKey, category }: { hasKey: boolean; category: string }): NewsSource => {
  if (hasKey) return 'provider';
  return category ? 'unconfigured' : 'rss-only';
};
