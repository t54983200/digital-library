import { useState } from 'react';
import { Link, Navigate, useLocation } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import Spinner from '../components/Spinner';
import { safeReturnPath } from '../utils/redirect';

export default function AuthPage({ mode }) {
  const isLogin = mode === 'login';
  const { user, loading, login, register } = useAuth();
  const location = useLocation();
  const from = safeReturnPath(location.state?.from, '/');
  const notice = location.state?.message || '';

  const [form, setForm] = useState({ name: '', email: '', password: '', confirm: '' });
  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  if (loading) {
    return (
      <div className="page-centered">
        <Spinner label="Loading…" />
      </div>
    );
  }

  if (user) return <Navigate to={from} replace />;

  function updateField(field, value) {
    setForm((previous) => ({ ...previous, [field]: value }));
  }

  async function handleSubmit(event) {
    event.preventDefault();
    setError('');

    if (!form.email.trim()) {
      setError('Enter your email address.');
      return;
    }

    if (!isLogin) {
      if (form.name.trim().length < 2) {
        setError('Name must be at least 2 characters.');
        return;
      }
      if (form.password.length < 8) {
        setError('Password must be at least 8 characters.');
        return;
      }
      if (form.password !== form.confirm) {
        setError('Passwords do not match.');
        return;
      }
    }

    setSubmitting(true);
    try {
      if (isLogin) {
        await login(form.email.trim(), form.password);
      } else {
        await register(form.name.trim(), form.email.trim(), form.password);
      }
    } catch (err) {
      setError(err.message);
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="auth-page">
      <section className="auth-aside">
        <div className="auth-aside-inner">
          <Link to="/" className="auth-brand">
            <span aria-hidden="true">◈</span> Libra
          </Link>

          <p className="eyebrow eyebrow-light">{isLogin ? 'Welcome back' : 'Join the library'}</p>
          <h1>{isLogin ? 'Pick up where you left off.' : 'A better way to borrow, browse and buy.'}</h1>
          <p className="auth-aside-text">
            {isLogin
              ? 'Log in to manage your bookings, cart and orders, or to keep your reading list up to date.'
              : 'Create an account to search the catalog, borrow copies, add digital editions to your cart, and look after your account.'}
          </p>

          <ul className="auth-benefits">
            <li>Search a growing catalog with Google Books metadata</li>
            <li>Borrow copies with automatic due-date tracking</li>
            <li>Keep orders, cart and account details in one place</li>
          </ul>

          <div className="auth-book-decor" aria-hidden="true">
            <span className="decor-book decor-one" />
            <span className="decor-book decor-two" />
            <span className="decor-book decor-three" />
            <span className="decor-quote">“A room without books is like a body without a soul.”</span>
          </div>
        </div>
      </section>

      <section className="auth-main">
        <div className="auth-card">
          <div className="auth-card-head">
            <h2>{isLogin ? 'Log in' : 'Create your account'}</h2>
            <p>
              {isLogin
                ? 'Use the email and password you signed up with.'
                : 'It only takes a moment to join the library.'}
            </p>
          </div>

          {notice && <div className="alert alert-info">{notice}</div>}

          <form className="auth-form" onSubmit={handleSubmit} noValidate>
            {!isLogin && (
              <label className="field">
                <span>Full name</span>
                <input
                  type="text"
                  autoComplete="name"
                  value={form.name}
                  onChange={(event) => updateField('name', event.target.value)}
                  placeholder="Ada Lovelace"
                  required
                />
              </label>
            )}

            <label className="field">
              <span>Email</span>
              <input
                type="email"
                autoComplete="email"
                value={form.email}
                onChange={(event) => updateField('email', event.target.value)}
                placeholder="you@example.com"
                required
              />
            </label>

            <label className="field">
              <span>Password</span>
              <input
                type="password"
                autoComplete={isLogin ? 'current-password' : 'new-password'}
                value={form.password}
                onChange={(event) => updateField('password', event.target.value)}
                placeholder={isLogin ? 'Your password' : 'At least 8 characters'}
                required
              />
            </label>

            {!isLogin && (
              <label className="field">
                <span>Confirm password</span>
                <input
                  type="password"
                  autoComplete="new-password"
                  value={form.confirm}
                  onChange={(event) => updateField('confirm', event.target.value)}
                  placeholder="Re-enter your password"
                  required
                />
              </label>
            )}

            {error && (
              <div className="alert alert-error" role="alert">
                {error}
              </div>
            )}

            <button type="submit" className="btn btn-primary btn-block" disabled={submitting}>
              {submitting ? 'Please wait…' : isLogin ? 'Log in' : 'Create account'}
            </button>
          </form>

          <p className="auth-switch">
            {isLogin ? "Don't have an account? " : 'Already part of the library? '}
            <Link to={isLogin ? '/register' : '/login'}>
              {isLogin ? 'Create an account' : 'Log in'}
            </Link>
          </p>

          <p className="auth-hint">
            Passwords are hashed with bcrypt. Sessions use JWT tokens and expire automatically.
          </p>
        </div>
      </section>
    </div>
  );
}