import { useState, FormEvent, ChangeEvent } from 'react';
import { Link, Navigate, useLocation, useSearchParams } from 'react-router-dom';

import Auth from '../utils/auth';
import { returnPath } from '../utils/returnPath.js';
import { finishSignIn, pendingSave } from '../utils/pendingSave.js';
import { demoLogin, login } from '../api/authAPI';
import { saveArticle } from '../api/savedArticlesAPI';
import { UserLogin } from '../interfaces/UserLogin';
import { siteSendsMail } from '../utils/siteMail.js';
import { SLOW_WAIT_TEXT, useSlowNotice } from '../utils/useSlowNotice';
import './Auth.css';

const Login = () => {
  const { state } = useLocation();
  const [params] = useSearchParams();
  const guestEnded = params.get('guest') === 'ended';
  const [loginData, setLoginData] = useState<UserLogin>({
    username: '',
    password: '',
  });
  // Which of the two buttons is at work, so only that one says so.
  const [loading, setLoading] = useState<'' | 'guest' | 'account'>('');
  const [error, setError] = useState('');
  const [guestError, setGuestError] = useState('');
  const slowWait = useSlowNotice(loading !== '');
  const toSave = pendingSave(state);

  const handleChange = (e: ChangeEvent<HTMLInputElement>) => {
    const { name, value } = e.target;
    setLoginData((prev) => ({ ...prev, [name]: value }));
    setError('');
  };

  const completeLogin = async (token?: string) => {
    if (!token) throw new Error('Unable to create a session.');
    await finishSignIn(token, state, { save: saveArticle, login: (pass: string, next: string) => Auth.login(pass, next) });
  };

  const authenticate = async (credentials: UserLogin) => {
    setLoading('account');
    setError('');
    setGuestError('');
    try {
      const data = await login(credentials);
      await completeLogin(data?.token);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to sign in.');
      setLoading('');
    }
  };

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    await authenticate(loginData);
  };

  const handleDemoLogin = async () => {
    setLoading('guest');
    setError('');
    setGuestError('');
    try {
      const data = await demoLogin();
      await completeLogin(data?.token);
    } catch (err) {
      setGuestError(err instanceof Error ? err.message : 'Could not start a guest session. Try again.');
      setLoading('');
    }
  };

  // A guest who comes from sign-up to use the account they already have.
  const switching = state?.switchAccount === true && Auth.isGuest();
  if (Auth.loggedIn() && !switching) return <Navigate to={returnPath(state)} replace />;

  return (
    <section className="auth-shell">
      <div className="auth-card">
        <div className="auth-heading">
          <span className="auth-eyebrow">READER ACCESS</span>
          <h1>Welcome back</h1>
          <p>
            {switching
              ? "Sign in to keep your saved stories on every device. Stories you saved as a guest don't move to your account."
              : "Sign in to keep your saved stories on every device. Or just browse as a guest for an hour: it's private to you, and everything is deleted when the hour ends."}
          </p>
        </div>

        {guestEnded && (
          <div className="auth-note" role="status">Your guest hour is up and its saves are deleted. Start a new guest session, or create a free account to keep your saves.</div>
        )}

        {toSave && (
          <div className="auth-note" role="status">Sign in or browse as a guest, and we'll save “{toSave.title}” for you.</div>
        )}

        {/* A second guest pass would lose the first one's saves. */}
        {!switching && (
          <>
            <button
              className="auth-demo"
              type="button"
              onClick={handleDemoLogin}
              disabled={loading !== ''}
            >
              {loading === 'guest' ? 'Starting…' : 'Browse as a guest'}
            </button>
            {guestError && <div className="auth-error" role="alert">{guestError}</div>}

            <div className="auth-divider"><span>or sign in</span></div>
          </>
        )}

        <form className="auth-form" onSubmit={handleSubmit}>
          <label className="auth-field">
            <span>Username</span>
            <input
              type="text"
              name="username"
              value={loginData.username ?? ''}
              onChange={handleChange}
              autoComplete="username"
              placeholder="Enter your username"
              required
            />
          </label>

          <label className="auth-field">
            <span>Password</span>
            <input
              type="password"
              name="password"
              value={loginData.password ?? ''}
              onChange={handleChange}
              autoComplete="current-password"
              placeholder="Enter your password"
              required
            />
          </label>

          {siteSendsMail() && <p className="auth-forgot"><Link to="/forgot-password" state={state}>Forgot password?</Link></p>}

          {error && <div className="auth-error" role="alert">{error}</div>}

          <button className="auth-primary" type="submit" disabled={loading !== ''}>
            {loading === 'account' ? 'Signing in…' : 'Sign in'}
          </button>
          {slowWait && <p className="auth-wait" role="status">{SLOW_WAIT_TEXT}</p>}
        </form>

        <p className="auth-footer">
          New reader? <Link to="/signup" state={state}>Create an account</Link>
        </p>
        <p className="auth-footer auth-small">
          <Link to="/privacy">Privacy</Link>
        </p>
      </div>
    </section>
  );
};

export default Login;
