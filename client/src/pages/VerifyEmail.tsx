import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { readLinkToken, verifyEmail } from '../api/accountAPI';
import './Auth.css';

const VerifyEmail = () => {
  const [state, setState] = useState<{ status: 'working' | 'done' | 'failed'; message: string }>({ status: 'working', message: '' });

  useEffect(() => {
    const token = readLinkToken();
    if (!token) {
      setState({ status: 'failed', message: 'This link is not complete. Open the newest email we sent you.' });
      return;
    }
    verifyEmail(token)
      .then(({ message }) => {
        setState({ status: 'done', message });
        window.dispatchEvent(new Event('daily-bytes-account'));
      })
      .catch((err) => setState({ status: 'failed', message: err instanceof Error ? err.message : 'That link did not work.' }));
  }, []);

  return (
    <section className="auth-shell">
      <div className="auth-card">
        <div className="auth-heading">
          <span className="auth-eyebrow">READER ACCOUNT</span>
          <h1>{state.status === 'done' ? 'Email confirmed' : state.status === 'failed' ? 'Link not accepted' : 'Confirming…'}</h1>
        </div>
        {state.message && <div className={state.status === 'failed' ? 'auth-error' : 'auth-note'} role="status">{state.message}</div>}
        <p className="auth-footer"><Link to="/">Go to Daily Bytes</Link></p>
      </div>
    </section>
  );
};

export default VerifyEmail;
