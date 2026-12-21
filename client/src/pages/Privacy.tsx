import { Link } from 'react-router-dom';
import Auth from '../utils/auth';
import './Auth.css';

const isGuestPass = () => {
  try {
    const payload = JSON.parse(atob(Auth.getToken().split('.')[1].replace(/-/g, '+').replace(/_/g, '/')));
    return payload.guest === true;
  } catch {
    return false;
  }
};

// Plain-language privacy notice (2026-12-21). Not legal advice: have it reviewed before relying on it.
const Privacy = () => {
  const signedInAccount = Auth.loggedIn() && !isGuestPass();
  return (
    <section className="auth-shell">
      <article className="auth-card auth-doc">
        <div className="auth-heading">
          <span className="auth-eyebrow">PRIVACY</span>
          <h1>Your data on Daily Bytes</h1>
          <p>Short version: we keep only what an account needs, never sell or share it, and you can delete it any time.</p>
        </div>

        <h2>What we keep</h2>
        <ul>
          <li><strong>Accounts:</strong> your username, your email, and your password scrambled with bcrypt (nobody can read it back), plus the stories you save.</li>
          <li><strong>Guests:</strong> a random ID and the stories you save, for one hour. Then it is all deleted.</li>
          <li><strong>Not kept:</strong> no payment details, no ads, no trackers or analytics, and your internet address is not stored. Abuse limits count requests in the server's memory for a few minutes and then forget them.</li>
        </ul>

        <h2>Why</h2>
        <ul>
          <li>To sign you in and keep your saved stories.</li>
          <li>Email is used only to confirm your address and to reset your password. No newsletters or marketing.</li>
        </ul>

        <h2>Who helps run the site</h2>
        <ul>
          <li>Render hosts the site, MongoDB Atlas stores the database, and Brevo sends the account emails.</li>
          <li>Story links open the news sites themselves, which have their own privacy rules.</li>
        </ul>

        <h2>In your browser</h2>
        <ul>
          <li>Your sign-in pass and your light or dark choice are kept in your browser's storage. No cookies are used.</li>
        </ul>

        <h2>How long</h2>
        <ul>
          <li>Accounts: until you delete them. Guests: one hour. Reset links: 15 minutes. Email confirmation links: 24 hours.</li>
        </ul>

        <h2>Your choices</h2>
        <ul>
          <li>You can delete your account and everything saved with it at any time. It is permanent.</li>
          <li>Questions: open an issue on the project's <a href="https://github.com/PHTMGatt/The-Daily-Bytes/issues" target="_blank" rel="noreferrer">GitHub page</a>.</li>
        </ul>

        <p className="auth-footer">
          {signedInAccount ? <Link to="/delete-account">Delete my account</Link> : <Link to="/">Back to Daily Bytes</Link>}
        </p>
        <p className="auth-doc-date">Updated 21 December 2026.</p>
      </article>
    </section>
  );
};

export default Privacy;
