import { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import Auth from '../utils/auth';
import { watchAccount } from '../utils/accountWatch.js';
import { fetchAccountStatus, resendVerification, type AccountStatus } from '../api/accountAPI';
import './AccountBanner.css';

const minutesLeft = (expiresAt: number) => Math.max(0, Math.ceil((expiresAt - Date.now()) / 60_000));

/**
 * One slim bar under the header when the reader needs to know something about their account:
 * a guest sees how much of their hour is left (and is signed out when it ends); a new account
 * sees "confirm your email" until they click the link.
 */
const AccountBanner = () => {
  const [status, setStatus] = useState<AccountStatus | null>(null);
  const [, setTick] = useState(0);
  const [resend, setResend] = useState('');
  const navigate = useNavigate();

  useEffect(() => {
    let alive = true;
    const load = () => {
      if (!Auth.loggedIn()) return setStatus(null);
      fetchAccountStatus().then((next) => alive && setStatus(next)).catch(() => alive && setStatus(null));
    };
    load();
    const stopWatching = watchAccount(() => Auth.getToken(), load);
    window.addEventListener('daily-bytes-account', load);
    return () => {
      alive = false;
      stopWatching();
      window.removeEventListener('daily-bytes-account', load);
    };
  }, []);

  // Guests: refresh the minutes, and sign out the moment the hour is up.
  useEffect(() => {
    if (!status?.guest) return undefined;
    const end = () => {
      Auth.clearToken();
      setStatus(null);
      window.dispatchEvent(new Event('daily-bytes-account'));
      const { pathname, search } = window.location;
      // Never take a half-filled sign-up or sign-in form away.
      if (/^\/(signup|login)\/?$/.test(pathname)) return;
      navigate('/login?guest=ended', { state: { from: pathname + search } });
    };
    const wait = status.expiresAt - Date.now();
    if (wait <= 0) {
      end();
      return undefined;
    }
    const ending = window.setTimeout(end, Math.min(wait, 2_147_000_000));
    // A sleeping phone can hold the first timer back, so the clock is checked here too.
    const ticking = window.setInterval(() => (Date.now() >= status.expiresAt ? end() : setTick((n) => n + 1)), 30_000);
    return () => {
      window.clearTimeout(ending);
      window.clearInterval(ticking);
    };
  }, [status, navigate]);

  if (!status) return null;

  if (status.guest) {
    const left = minutesLeft(status.expiresAt);
    return (
      <div className="account-banner" role="status">
        <span><strong>Guest</strong> · {left} min left. Your saves are deleted when the hour ends.</span>
        <Link to="/signup">Create a free account for saves that last</Link>
      </div>
    );
  }

  if (status.mailEnabled && !status.emailVerified) {
    const sendAgain = async () => {
      setResend('Sending…');
      try {
        setResend((await resendVerification()).message);
      } catch (err) {
        setResend(err instanceof Error ? err.message : 'Could not send. Try again later.');
      }
    };
    return (
      <div className="account-banner" role="status">
        <span><strong>Confirm your email</strong> to save stories. We sent a link to your inbox.</span>
        {resend ? <span className="account-banner-note">{resend}</span> : (
          <button type="button" onClick={sendAgain}>Send again</button>
        )}
      </div>
    );
  }

  return null;
};

export default AccountBanner;
