import { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { api } from '../api';
import { useAuth } from '../context/AuthContext';
import Spinner from '../components/Spinner';
import { formatDate } from '../utils/format';

export default function AccountPage() {
  const { user, updateUser, updateSession, logout } = useAuth();
  const navigate = useNavigate();

  const [profile, setProfile] = useState(null);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState('');

  const [name, setName] = useState('');
  const [profileBusy, setProfileBusy] = useState(false);
  const [profileMessage, setProfileMessage] = useState('');
  const [profileError, setProfileError] = useState('');

  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [passwordBusy, setPasswordBusy] = useState(false);
  const [passwordMessage, setPasswordMessage] = useState('');
  const [passwordError, setPasswordError] = useState('');

  const [deletePassword, setDeletePassword] = useState('');
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [deleteBusy, setDeleteBusy] = useState(false);
  const [deleteError, setDeleteError] = useState('');

  useEffect(() => {
    let active = true;
    setLoading(true);
    api
      .accountSummary()
      .then((data) => {
        if (!active) return;
        setProfile(data);
        setName(data.user.name);
      })
      .catch((err) => {
        if (active) setLoadError(err.message);
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, []);

  async function handleProfileSubmit(event) {
    event.preventDefault();
    setProfileBusy(true);
    setProfileError('');
    setProfileMessage('');

    try {
      const data = await api.updateProfile(name);
      updateUser(data.user);
      setProfile((current) => (current ? { ...current, user: data.user } : current));
      setProfileMessage('Profile updated successfully.');
    } catch (err) {
      setProfileError(err.message);
    } finally {
      setProfileBusy(false);
    }
  }

  async function handlePasswordSubmit(event) {
    event.preventDefault();
    setPasswordError('');
    setPasswordMessage('');

    if (newPassword.length < 8) {
      setPasswordError('New password must be at least 8 characters.');
      return;
    }
    if (newPassword !== confirmPassword) {
      setPasswordError('Passwords do not match.');
      return;
    }
    if (newPassword === currentPassword) {
      setPasswordError('New password must be different from the current password.');
      return;
    }

    setPasswordBusy(true);
    try {
      const data = await api.changePassword(currentPassword, newPassword);
      updateSession(data);
      setProfile((current) => (current ? { ...current, user: data.user } : current));
      setCurrentPassword('');
      setNewPassword('');
      setConfirmPassword('');
      setPasswordMessage(data.message || 'Password updated successfully.');
    } catch (err) {
      setPasswordError(err.message);
    } finally {
      setPasswordBusy(false);
    }
  }

  async function handleDeleteSubmit(event) {
    event.preventDefault();
    setDeleteError('');
    setDeleteBusy(true);

    try {
      await api.deleteAccount(deletePassword);
      await logout();
      navigate('/login', { replace: true, state: { message: 'Your account has been deleted.' } });
    } catch (err) {
      setDeleteError(err.message);
      setDeleteBusy(false);
    }
  }

  if (loading) {
    return (
      <div className="page-centered">
        <Spinner label="Loading account…" />
      </div>
    );
  }

  if (loadError) {
    return (
      <div className="page-section">
        <div className="empty-state">
          <h1>Could not load your account</h1>
          <p>{loadError}</p>
          <button type="button" className="btn btn-primary" onClick={() => window.location.reload()}>
            Try again
          </button>
        </div>
      </div>
    );
  }

  const currentUser = profile?.user || user;
  const summary = profile?.summary;

  return (
    <div className="page-section account-page">
      <div className="page-heading-row">
        <div>
          <p className="eyebrow">Account management</p>
          <h1>My account</h1>
        </div>
        <Link className="btn btn-ghost" to="/bookings">
          My bookings
        </Link>
      </div>

      <div className="account-layout">
        <div className="account-main">
          <section className="account-card">
            <div className="account-card-head">
              <div>
                <p className="eyebrow">Profile</p>
                <h2>Personal details</h2>
              </div>
              <span className="avatar" aria-hidden="true">
                {currentUser?.name?.trim()?.charAt(0).toUpperCase() || 'U'}
              </span>
            </div>

            <form className="stack-form" onSubmit={handleProfileSubmit}>
              <label className="field">
                <span>Full name</span>
                <input
                  type="text"
                  value={name}
                  onChange={(event) => setName(event.target.value)}
                  autoComplete="name"
                  required
                />
              </label>

              <label className="field">
                <span>Email</span>
                <input type="email" value={currentUser?.email || ''} disabled />
              </label>

              <div className="form-actions">
                <button type="submit" className="btn btn-primary" disabled={profileBusy}>
                  {profileBusy ? 'Saving…' : 'Save name'}
                </button>
                {profileMessage && <span className="inline-success">{profileMessage}</span>}
              </div>

              {profileError && <div className="alert alert-error">{profileError}</div>}
            </form>
          </section>

          <section className="account-card">
            <div className="account-card-head">
              <div>
                <p className="eyebrow">Security</p>
                <h2>Change password</h2>
              </div>
              <span className="avatar avatar-small" aria-hidden="true">
                ●
              </span>
            </div>

            <form className="stack-form" onSubmit={handlePasswordSubmit}>
              <label className="field">
                <span>Current password</span>
                <input
                  type="password"
                  autoComplete="current-password"
                  value={currentPassword}
                  onChange={(event) => setCurrentPassword(event.target.value)}
                  required
                />
              </label>
              <label className="field">
                <span>New password</span>
                <input
                  type="password"
                  autoComplete="new-password"
                  value={newPassword}
                  onChange={(event) => setNewPassword(event.target.value)}
                  minLength={8}
                  required
                />
              </label>
              <label className="field">
                <span>Confirm new password</span>
                <input
                  type="password"
                  autoComplete="new-password"
                  value={confirmPassword}
                  onChange={(event) => setConfirmPassword(event.target.value)}
                  minLength={8}
                  required
                />
              </label>

              <div className="form-actions">
                <button type="submit" className="btn btn-copper" disabled={passwordBusy}>
                  {passwordBusy ? 'Updating…' : 'Update password'}
                </button>
                {passwordMessage && <span className="inline-success">{passwordMessage}</span>}
              </div>

              {passwordError && <div className="alert alert-error">{passwordError}</div>}
            </form>
          </section>
        </div>

        <aside className="account-side">
          <section className="account-card summary-card">
            <h2>Library summary</h2>
            <div className="summary-stats">
              <div>
                <strong>{summary?.activeBookings ?? 0}</strong>
                <span>Active bookings</span>
              </div>
              <div>
                <strong>{summary?.orders ?? 0}</strong>
                <span>Orders</span>
              </div>
              <div>
                <strong>{summary?.cartItems ?? 0}</strong>
                <span>Cart items</span>
              </div>
            </div>
            <p className="muted small">
              Member since {formatDate(currentUser?.memberSince)}
            </p>
            <Link className="text-link" to="/orders">
              View all orders →
            </Link>
          </section>

          <section className="account-card danger-zone">
            <h2>Danger zone</h2>
            <p className="muted small">
              Deleting your account permanently removes your bookings, cart and orders. This
              cannot be undone.
            </p>

            <form className="stack-form" onSubmit={handleDeleteSubmit}>
              <label className="field">
                <span>Account password</span>
                <input
                  type="password"
                  autoComplete="current-password"
                  value={deletePassword}
                  onChange={(event) => setDeletePassword(event.target.value)}
                  required
                />
              </label>

              <label className="checkbox-field">
                <input
                  type="checkbox"
                  checked={confirmDelete}
                  onChange={(event) => setConfirmDelete(event.target.checked)}
                />
                <span>I understand this action cannot be undone.</span>
              </label>

              {deleteError && <div className="alert alert-error">{deleteError}</div>}

              <button
                type="submit"
                className="btn btn-danger"
                disabled={deleteBusy || !confirmDelete}
              >
                {deleteBusy ? 'Deleting…' : 'Delete my account'}
              </button>
            </form>
          </section>
        </aside>
      </div>
    </div>
  );
}