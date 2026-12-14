/** Reads a call limit from the environment. An explicit 0 means no calls; blank or broken text means the default. */
export const readCallLimit = (value: string | undefined, fallback: number) => {
  const limit = value?.trim() ? Math.floor(Number(value)) : NaN;
  return Number.isFinite(limit) && limit >= 0 ? limit : fallback;
};

/**
 * Caps paid provider calls for the whole site, so many visitors together cannot drain the quota.
 * Ordinary calls can never use the last `kept` ones. The count lives in memory: a restart starts it again.
 */
export class CallBudget {
  private used = 0;
  private openUsed = 0;
  private resetAt = 0;

  constructor(private readonly max: number, private readonly windowMs: number, private readonly kept = 0) {}

  /** Uses up one call. False once the window's calls are gone. */
  spend(now = Date.now(), mayUseKept = false) {
    if (now >= this.resetAt) {
      this.used = 0;
      this.openUsed = 0;
      this.resetAt = now + this.windowMs;
    }
    if (this.used >= this.max) return false;
    if (!mayUseKept) {
      if (this.openUsed >= this.max - this.kept) return false;
      this.openUsed += 1;
    }
    this.used += 1;
    return true;
  }
}
