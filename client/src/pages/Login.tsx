import { useState, FormEvent, ChangeEvent } from 'react';
import { Link } from 'react-router-dom';

import useReaderLogin from '../utils/useReaderLogin';
import { demoLogin, login } from '../api/authAPI';
import { UserLogin } from '../interfaces/UserLogin';
import './Auth.css';

const Login = () => {
  const [loginData, setLoginData] = useState<UserLogin>({
    username: '',
    password: '',
  });
  const { finish, pending, state } = useReaderLogin();
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  const handleChange = (e: ChangeEvent<HTMLInputElement>) => {
    const { name, value } = e.target;
    setLoginData((prev) => ({ ...prev, [name]: value }));
    setError('');
  };

  const authenticate = async (credentials: UserLogin) => {
    setLoading(true);
    setError('');
    try {
      const data = await login(credentials);
      await finish(data?.token);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to sign in.');
      setLoading(false);
    }
  };

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    await authenticate(loginData);
  };

  const handleDemoLogin = async () => {
    setLoading(true);
    setError('');
    try {
      const data = await demoLogin();
      await finish(data?.token);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not start a guest session. Try again.');
      setLoading(false);
    }
  };

  return (
    <section className="auth-shell">
      <div className="auth-card">
        <div className="auth-heading">
          <span className="auth-eyebrow">READER ACCESS</span>
          <h1>{pending ? 'Save this story' : 'Welcome back'}</h1>
          {pending && <p className="auth-story">{pending.title}</p>}
          <p>
            Sign in to keep your saved stories on every device. Or just browse as a guest: it's private to you and clears after a day.
          </p>
        </div>

        <button
          className="auth-demo"
          type="button"
          onClick={handleDemoLogin}
          disabled={loading}
        >
          {loading ? 'Starting…' : 'Browse as a guest'}
        </button>

        <div className="auth-divider"><span>or sign in</span></div>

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

          {error && <div className="auth-error" role="alert">{error}</div>}

          <button className="auth-primary" type="submit" disabled={loading}>
            {loading ? 'Signing in…' : 'Sign in'}
          </button>
        </form>

        <p className="auth-footer">
          New reader? <Link to="/signup" state={state}>Create an account</Link>
        </p>
      </div>
    </section>
  );
};

export default Login;
