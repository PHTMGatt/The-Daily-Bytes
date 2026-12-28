const TOKEN_KEY = 'daily_bytes_session';

const decodePayload = (token: string): { username?: string; exp?: number; guest?: boolean } => {
  try {
    const payload = token.split('.')[1];
    if (!payload) return {};
    const normalized = payload.replace(/-/g, '+').replace(/_/g, '/');
    const padded = normalized.padEnd(Math.ceil(normalized.length / 4) * 4, '=');
    const json = decodeURIComponent(
      atob(padded)
        .split('')
        .map((char) => `%${char.charCodeAt(0).toString(16).padStart(2, '0')}`)
        .join('')
    );
    return JSON.parse(json);
  } catch {
    return {};
  }
};

class AuthService {
  loggedIn() {
    const token = this.getToken();
    if (!token || this.isTokenExpired(token)) {
      this.clearToken();
      return false;
    }
    return true;
  }

  isTokenExpired(token: string) {
    const { exp } = decodePayload(token);
    return !exp || exp * 1000 <= Date.now();
  }

  /** Signed in with a one-hour guest pass, not an account. */
  isGuest() {
    return this.loggedIn() && decodePayload(this.getToken()).guest === true;
  }

  /** When the sign-in pass ends, in milliseconds since 1970. */
  endsAt() {
    return (decodePayload(this.getToken()).exp ?? 0) * 1000;
  }

  getToken(): string {
    try {
      return localStorage.getItem(TOKEN_KEY) || '';
    } catch {
      return '';
    }
  }

  /** `next` is a page of this site, from returnPath. */
  login(token: string, next = '/') {
    try {
      localStorage.setItem(TOKEN_KEY, token);
    } catch {
      throw new Error("Your browser is blocking storage for this site, so it can't keep you signed in. Allow it and try again.");
    }
    // Takes the place of the sign-in page, so Back goes to what came before it.
    window.location.replace(next);
  }

  clearToken() {
    try {
      localStorage.removeItem(TOKEN_KEY);
    } catch {
      // Storage can be unavailable in restrictive browser modes.
    }
  }

  logout() {
    this.clearToken();
    window.location.assign('/');
  }
}

export default new AuthService();
