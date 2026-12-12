/** Caps paid provider calls for the whole site, so many visitors together cannot drain the quota. */
export class CallBudget {
  private used = 0;
  private resetAt = 0;

  constructor(private readonly max: number, private readonly windowMs: number) {}

  /** Uses up one call. False once the window's calls are gone. */
  spend(now = Date.now()) {
    if (now >= this.resetAt) {
      this.used = 0;
      this.resetAt = now + this.windowMs;
    }
    if (this.used >= this.max) return false;
    this.used += 1;
    return true;
  }
}
