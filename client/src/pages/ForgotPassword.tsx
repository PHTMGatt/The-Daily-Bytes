import { useState, FormEvent } from 'react';
import { Link, useLocation } from 'react-router-dom';
import { forgotPassword } from '../api/accountAPI';
import './Auth.css';

const ForgotPassword = () => {
  // Kept for the way back to sign-in: the page the reader came from, and a story waiting to be saved.
  const { state } = useLocation();
  const [email, setEmail] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [sent, setSent] = useState('');

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setError('');
    try {
      setSent((await forgotPassword(email)).message);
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
          <h1>Forgot your password?</h1>
          <p>Enter the email you signed up with. We'll send a link to choose a new password.</p>
        </div>

        {sent ? (
          <div className="auth-note" role="status">{sent}</div>
        ) : (
          <form className="auth-form" onSubmit={handleSubmit}>
            <label className="auth-field">
              <span>Email</span>
              <input
                type="email"
                name="email"
                value={email}
                onChange={(e) => { setEmail(e.target.value); setError(''); }}
                autoComplete="email"
                placeholder="you@example.com"
                maxLength={254}
                required
              />
            </label>
            {error && <div className="auth-error" role="alert">{error}</div>}
            <button className="auth-primary" type="submit" disabled={loading}>
              {loading ? 'Sending…' : 'Send reset link'}
            </button>
          </form>
        )}

        <p className="auth-footer">
          Remembered it? <Link to="/login" state={state}>Sign in</Link>
        </p>
      </div>
    </section>
  );
};

export default ForgotPassword;
