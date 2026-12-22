import { useState, FormEvent } from 'react';
import { Link } from 'react-router-dom';
import Auth from '../utils/auth';
import { readLinkToken, resetPassword } from '../api/accountAPI';
import { isPasswordTooLong } from '../utils/newPassword';
import './Auth.css';

// The code is read once from the emailed link and kept only in this page's memory.
const linkToken = { value: '' };

const ResetPassword = () => {
  const [token] = useState(() => (linkToken.value = readLinkToken() || linkToken.value));
  const [password, setPassword] = useState('');
  const [confirm, setConfirm] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [done, setDone] = useState('');

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (password !== confirm) return setError('The two passwords are different.');
    if (isPasswordTooLong(password)) return setError('That password is too long. Accents and emoji count as more than one of the 72 characters.');
    setLoading(true);
    setError('');
    try {
      const { message } = await resetPassword(token, password);
      Auth.clearToken();
      linkToken.value = '';
      setDone(message);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Something went wrong. Please try again.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <section className="auth-shell">
      <div className="auth-card">
        <div className="auth-heading">
          <span className="auth-eyebrow">READER ACCESS</span>
          <h1>Choose a new password</h1>
          <p>Changing it signs you out everywhere, so only you are signed in afterwards.</p>
        </div>

        {done ? (
          <>
            <div className="auth-note" role="status">{done}</div>
            <p className="auth-footer"><Link to="/login">Sign in</Link></p>
          </>
        ) : !token ? (
          <>
            <div className="auth-error" role="alert">This link is not complete. Open the newest email we sent, or ask for a new link.</div>
            <p className="auth-footer"><Link to="/forgot-password">Send a new link</Link></p>
          </>
        ) : (
          <form className="auth-form" onSubmit={handleSubmit}>
            <label className="auth-field">
              <span>New password</span>
              <input type="password" name="password" value={password} onChange={(e) => { setPassword(e.target.value); setError(''); }}
                autoComplete="new-password" placeholder="8–72 characters" minLength={8} maxLength={72} required />
            </label>
            <label className="auth-field">
              <span>Type it again</span>
              <input type="password" name="confirm" value={confirm} onChange={(e) => { setConfirm(e.target.value); setError(''); }}
                autoComplete="new-password" minLength={8} maxLength={72} required />
            </label>
            {error && <div className="auth-error" role="alert">{error}</div>}
            <button className="auth-primary" type="submit" disabled={loading}>
              {loading ? 'Saving…' : 'Save new password'}
            </button>
          </form>
        )}
      </div>
    </section>
  );
};

export default ResetPassword;
