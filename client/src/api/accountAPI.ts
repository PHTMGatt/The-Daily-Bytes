import Auth from '../utils/auth';
import { fetchWithTimeout } from '../utils/requestTimeout.js';

export interface AccountStatus {
  guest: boolean;
  emailVerified: boolean;
  mailEnabled: boolean;
  /** When the sign-in pass ends, in milliseconds since 1970. */
  expiresAt: number;
}

const post = async (path: string, body?: unknown, signedIn = false) => {
  const headers: Record<string, string> = { 'Content-Type': 'application/json' };
  if (signedIn) headers.Authorization = `Bearer ${Auth.getToken()}`;
  const response = await fetchWithTimeout(`/api/auth/${path}`, {
    method: 'POST',
    headers,
    body: body === undefined ? undefined : JSON.stringify(body),
  });
  const data = await response.json().catch(() => ({}));
  if (!response.ok) throw new Error(data.message || 'Something went wrong. Please try again.');
  return data as { message: string };
};

export const forgotPassword = (email: string) => post('forgot-password', { email: email.trim() });
export const resetPassword = (token: string, password: string) => post('reset-password', { token, password });
export const verifyEmail = (token: string) => post('verify-email', { token });
export const resendVerification = () => post('resend-verification', undefined, true);

/** The signed-in reader's status, or null when the pass is no longer accepted (it is then cleared). */
export const fetchAccountStatus = async (): Promise<AccountStatus | null> => {
  const token = Auth.getToken();
  const response = await fetchWithTimeout('/api/auth/me', { headers: { Authorization: `Bearer ${token}` } });
  if (response.status === 401) {
    // Somebody may have signed in again while this was on its way.
    if (Auth.getToken() === token) {
      Auth.clearToken();
      window.dispatchEvent(new Event('daily-bytes-account'));
    }
    return null;
  }
  if (!response.ok) throw new Error('Account status unavailable.');
  return response.json();
};

/** The one-time code from an emailed link (#token=...). Kept out of the address: never sent to the server in logs. */
export const readLinkToken = () => {
  const match = window.location.hash.match(/token=([A-Za-z0-9_-]{43})/);
  if (match) window.history.replaceState(null, '', window.location.pathname);
  return match ? match[1] : '';
};

export const deleteAccount = (password: string) => post('delete-account', { password }, true);
