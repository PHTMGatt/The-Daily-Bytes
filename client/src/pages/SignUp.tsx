import { useState, FormEvent, ChangeEvent } from 'react';
import { Link, Navigate, useLocation } from 'react-router-dom';

import Auth from '../utils/auth';
import { returnPath } from '../utils/returnPath.js';
import { finishSignIn, pendingSave } from '../utils/pendingSave.js';
import { signUp } from '../api/authAPI';
import { saveArticle } from '../api/savedArticlesAPI';
import { isPasswordTooLong } from '../utils/newPassword';
import { UserLogin } from '../interfaces/UserLogin';
import { SLOW_WAIT_TEXT, useSlowNotice } from '../utils/useSlowNotice';
import './Auth.css';

const SignUp = () => {
  const { state } = useLocation();
  const [signUpData, setSignUpData] = useState<UserLogin>({
    username: '',
    password: '',
    email: '',
  });
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const slowWait = useSlowNotice(loading);
  const toSave = pendingSave(state);

  const handleChange = (e: ChangeEvent<HTMLInputElement>) => {
    const { name, value } = e.target;
    setSignUpData((prev) => ({ ...prev, [name]: value }));
    setError('');
  };

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (isPasswordTooLong(signUpData.password ?? '')) {
      setError('That password is too long. Accents and emoji count as more than one of the 72 characters.');
      return;
    }
    setLoading(true);
    setError('');

    try {
      const data = await signUp(signUpData);
      if (!data?.token) throw new Error('Unable to create a session.');
      // With email confirmation on, the bar at the top asks them to open the link we just sent.
      await finishSignIn(data.token, state, { save: saveArticle, login: (pass: string, next: string) => Auth.login(pass, next) });
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to create your account.');
      setLoading(false);
    }
  };

  // A guest may make an account: only a reader who has one is sent on.
  const guest = Auth.isGuest();
  if (Auth.loggedIn() && !guest) return <Navigate to={returnPath(state)} replace />;

  return (
    <section className="auth-shell">
      <div className="auth-card">
        <div className="auth-heading">
          <span className="auth-eyebrow">READER ACCOUNT</span>
          <h1>Create your account</h1>
          <p>
            Keep your saved stories on every device. Use your own email: it is only for confirming your account and resetting your password.
          </p>
        </div>

        {guest && (
          <div className="auth-note">Stories you saved as a guest don't move to a new account. Open the ones you want to keep, then save them again.</div>
        )}
        {toSave && (
          <div className="auth-note" role="status">Create your account, and we'll save “{toSave.title}” for you.</div>
        )}

        <form className="auth-form" onSubmit={handleSubmit}>
          <label className="auth-field">
            <span>Email</span>
            <input
              type="email"
              name="email"
              value={signUpData.email ?? ''}
              onChange={handleChange}
              autoComplete="email"
              placeholder="you@example.com"
              maxLength={254}
              required
            />
          </label>

          <label className="auth-field">
            <span>Username</span>
            <input
              type="text"
              name="username"
              value={signUpData.username ?? ''}
              onChange={handleChange}
              autoComplete="username"
              placeholder="Choose a username"
              minLength={3}
              maxLength={40}
              required
            />
          </label>

          <label className="auth-field">
            <span>Password</span>
            <input
              type="password"
              name="password"
              value={signUpData.password ?? ''}
              onChange={handleChange}
              autoComplete="new-password"
              placeholder="8–72 characters"
              minLength={8}
              maxLength={72}
              required
            />
          </label>

          {error && <div className="auth-error" role="alert">{error}</div>}

          <button className="auth-primary" type="submit" disabled={loading}>
            {loading ? 'Creating account…' : 'Create account'}
          </button>
          {slowWait && <p className="auth-wait" role="status">{SLOW_WAIT_TEXT}</p>}
        </form>

        <p className="auth-footer">
          Already registered? <Link to="/login" state={{ ...state, switchAccount: true }}>Sign in</Link>
        </p>
        <p className="auth-footer auth-small">
          <Link to="/privacy">How we handle your data</Link>
        </p>
      </div>
    </section>
  );
};

export default SignUp;
