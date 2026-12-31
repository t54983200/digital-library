import { useEffect, useState } from 'react';
import { Link, useLocation } from 'react-router-dom';
import { api } from '../api';
import SafeImg from '../components/SafeImg';
import Spinner from '../components/Spinner';
import { formatDate } from '../utils/format';

const FILTERS = [
  { id: 'all', label: 'All' },
  { id: 'active', label: 'Active' },
  { id: 'returned', label: 'Returned' },
  { id: 'cancelled', label: 'Cancelled' },
];

function statusLabel(status) {
  if (status === 'active') return 'Active';
  if (status === 'returned') return 'Returned';
  if (status === 'cancelled') return 'Cancelled';
  return status;
}

export default function BookingsPage() {
  const location = useLocation();
  const [bookings, setBookings] = useState([]);
  const [filter, setFilter] = useState('all');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState(location.state?.notice || '');
  const [busyId, setBusyId] = useState(null);
  const [actionError, setActionError] = useState('');

  useEffect(() => {
    let active = true;
    setLoading(true);
    api
      .getBookings()
      .then((data) => {
        if (active) setBookings(data.bookings || []);
      })
      .catch((err) => {
        if (active) setError(err.message);
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, []);

  function replaceBooking(updated) {
    setBookings((current) =>
      current.map((booking) => (booking.id === updated.id ? updated : booking))
    );
  }

  async function handleReturn(booking) {
    setBusyId(booking.id);
    setActionError('');
    try {
      const data = await api.returnBooking(booking.id);
      replaceBooking(data.booking);
      setNotice(`"${data.booking.title}" was returned.`);
    } catch (err) {
      setActionError(err.message);
    } finally {
      setBusyId(null);
    }
  }

  async function handleCancel(booking) {
    setBusyId(booking.id);
    setActionError('');
    try {
      const data = await api.cancelBooking(booking.id);
      replaceBooking(data.booking);
      setNotice(`Booking for "${data.booking.title}" was cancelled.`);
    } catch (err) {
      setActionError(err.message);
    } finally {
      setBusyId(null);
    }
  }

  const visibleBookings = bookings.filter((booking) =>
    filter === 'all' ? true : booking.status === filter
  );
  const activeCount = bookings.filter((booking) => booking.status === 'active').length;
  const overdueCount = bookings.filter(
    (booking) => booking.status === 'active' && booking.isOverdue
  ).length;

  if (loading) {
    return (
      <div className="page-centered">
        <Spinner label="Loading your bookings…" />
      </div>
    );
  }

  return (
    <div className="page-section bookings-page">
      <div className="page-heading-row">
        <div>
          <p className="eyebrow">Reservations</p>
          <h1>My bookings</h1>
        </div>
        <Link className="btn btn-primary" to="/search">
          Borrow another book
        </Link>
      </div>

      {notice && <div className="alert alert-success">{notice}</div>}
      {actionError && <div className="alert alert-error">{actionError}</div>}
      {error && <div className="alert alert-error">{error}</div>}

      {bookings.length > 0 && (
        <div className="booking-summary">
          <div>
            <span className="stat-value">{bookings.length}</span>
            <span className="stat-label">Total bookings</span>
          </div>
          <div>
            <span className="stat-value">{activeCount}</span>
            <span className="stat-label">Active</span>
          </div>
          <div>
            <span className="stat-value">{overdueCount}</span>
            <span className="stat-label">Overdue</span>
          </div>
        </div>
      )}

      {bookings.length === 0 ? (
        <div className="empty-state">
          <span className="empty-icon">◈</span>
          <h3>No bookings yet</h3>
          <p>Borrow a copy and we will track the due date for you.</p>
          <Link className="btn btn-primary" to="/search">
            Search for a book
          </Link>
        </div>
      ) : (
        <>
          <div className="filter-tabs" role="tablist" aria-label="Filter bookings">
            {FILTERS.map((item) => (
              <button
                key={item.id}
                type="button"
                role="tab"
                aria-selected={filter === item.id}
                className={`filter-tab ${filter === item.id ? 'is-active' : ''}`}
                onClick={() => setFilter(item.id)}
              >
                {item.label}
              </button>
            ))}
          </div>

          {visibleBookings.length === 0 ? (
            <div className="empty-state small">
              <h3>No bookings in this view</h3>
              <p>Try a different filter or borrow another title.</p>
            </div>
          ) : (
            <div className="booking-list">
              {visibleBookings.map((booking) => {
                const isActive = booking.status === 'active';
                const busy = busyId === booking.id;

                return (
                  <article
                    className={`booking-card status-${booking.status}`}
                    key={booking.id}
                  >
                    <Link to={`/books/${booking.bookId}`} className="booking-cover">
                      <SafeImg
                        src={booking.coverImageUrl}
                        title={booking.title}
                        fallback={
                          <span className="booking-cover-fallback">
                            {booking.title.trim().charAt(0).toUpperCase()}
                          </span>
                        }
                      />
                    </Link>

                    <div className="booking-main">
                      <div className="booking-badges">
                        <span className={`badge badge-${booking.status}`}>
                          {statusLabel(booking.status)}
                        </span>
                        {booking.isOverdue && <span className="badge badge-overdue">Overdue</span>}
                      </div>

                      <h3>
                        <Link to={`/books/${booking.bookId}`}>{booking.title}</Link>
                      </h3>
                      <p className="booking-authors">
                        {booking.authors?.join(', ') || 'Unknown author'}
                      </p>

                      <div className="booking-dates">
                        <span>
                          Borrowed <strong>{formatDate(booking.requestDate)}</strong>
                        </span>
                        <span>
                          Due <strong>{formatDate(booking.dueDate)}</strong>
                        </span>
                        {isActive && (
                          <span>
                            {booking.daysLeft > 0
                              ? `${booking.daysLeft} day${booking.daysLeft === 1 ? '' : 's'} left`
                              : booking.isOverdue
                                ? `${-booking.daysLeft} day${-booking.daysLeft === 1 ? '' : 's'} overdue`
                                : 'Due today'}
                          </span>
                        )}
                      </div>

                      {booking.note && <p className="booking-note">“{booking.note}”</p>}

                      {!isActive && booking.returnedAt && (
                        <p className="booking-closed-note">
                          Returned on {formatDate(booking.returnedAt)}
                        </p>
                      )}
                      {!isActive && !booking.returnedAt && (
                        <p className="booking-closed-note">Booking cancelled</p>
                      )}
                    </div>

                    <div className="booking-actions">
                      {isActive ? (
                        <>
                          <button
                            type="button"
                            className="btn btn-primary btn-small"
                            onClick={() => handleReturn(booking)}
                            disabled={busy}
                          >
                            {busy ? 'Updating…' : 'Return copy'}
                          </button>
                          <button
                            type="button"
                            className="btn btn-ghost btn-small"
                            onClick={() => handleCancel(booking)}
                            disabled={busy}
                          >
                            Cancel booking
                          </button>
                        </>
                      ) : (
                        <p className="booking-closed">
                          {booking.status === 'cancelled' ? 'Cancelled' : 'Completed'}
                        </p>
                      )}
                    </div>
                  </article>
                );
              })}
            </div>
          )}
        </>
      )}
    </div>
  );
}