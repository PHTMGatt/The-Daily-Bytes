import { useState, FormEvent } from 'react';
import { Link, Navigate } from 'react-router-dom';
import Auth from '../utils/auth';
import { deleteAccount } from '../api/accountAPI';
import './Auth.css';

const DeleteAccount = () => {
  const [password, setPassword] = useState('');
  const [sure, setSure] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [done, setDone] = useState('');

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setError('');
    try {
      const { message } = await deleteAccount(password);
      Auth.clearToken();
      window.dispatchEvent(new Event('daily-bytes-account'));
      setDone(message);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Something went wrong. Please try again.');
    } finally {
      setLoading(false);
    }
  };

  const guest = Auth.isGuest();
  const guestEnds = new Date(Auth.endsAt()).toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' });
  if (!done && !Auth.loggedIn()) return <Navigate to="/login" state={{ from: '/delete-account' }} replace />;

  return (
    <section className="auth-shell">
      <div className="auth-card">
        <div className="auth-heading">
          <span className="auth-eyebrow">READER ACCOUNT</span>
          <h1>Delete my account</h1>
          {!done && !guest && <p>This permanently deletes your account and every story you saved. It cannot be undone.</p>}
        </div>

        {done || guest ? (
          <>
            <div className="auth-note" role="status">{done || `You are browsing as a guest, so there is no account to delete. Everything you saved is deleted at ${guestEnds}, when your guest hour ends.`}</div>
            <p className="auth-footer"><Link to="/">Back to Daily Bytes</Link></p>
          </>
        ) : (
          <form className="auth-form" onSubmit={handleSubmit}>
            <label className="auth-field">
              <span>Your password</span>
              <input type="password" name="password" value={password} onChange={(e) => { setPassword(e.target.value); setError(''); }}
                autoComplete="current-password" required />
            </label>
            <label className="auth-check">
              <input type="checkbox" checked={sure} onChange={(e) => setSure(e.target.checked)} />
              <span>Yes, delete everything for good.</span>
            </label>
            {error && <div className="auth-error" role="alert">{error}</div>}
            <button className="auth-primary" type="submit" disabled={loading || !sure}>
              {loading ? 'Deleting…' : 'Delete my account'}
            </button>
          </form>
        )}

        <p className="auth-footer"><Link to="/privacy">Privacy</Link></p>
      </div>
    </section>
  );
};

export default DeleteAccount;
