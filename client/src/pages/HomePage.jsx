import { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import BookCard from '../components/BookCard';
import { api } from '../api';
import { useAuth } from '../context/AuthContext';

function SkeletonCards({ count = 6 }) {
  return (
    <div className="book-grid" aria-hidden="true">
      {Array.from({ length: count }).map((_, index) => (
        <div className="book-card skeleton-card" key={index}>
          <div className="book-cover skeleton" />
          <div className="book-card-body">
            <span className="skeleton-line short" />
            <span className="skeleton-line" />
            <span className="skeleton-line" />
            <span className="skeleton-line short" />
          </div>
        </div>
      ))}
    </div>
  );
}

export default function HomePage() {
  const { user } = useAuth();
  const navigate = useNavigate();
  const [featured, setFeatured] = useState([]);
  const [summary, setSummary] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [reloadToken, setReloadToken] = useState(0);
  const [query, setQuery] = useState('');

  useEffect(() => {
    let active = true;
    setLoading(true);
    setError('');

    Promise.all([api.catalogBooks('', 6), user ? api.accountSummary() : null])
      .then(([catalog, account]) => {
        if (!active) return;
        setFeatured(catalog.results || []);
        if (account) setSummary(account.summary);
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
  }, [user?.id, reloadToken]);

  function handleSearch(event) {
    event.preventDefault();
    const term = query.trim();
    navigate(term ? `/search?q=${encodeURIComponent(term)}` : '/search');
  }

  return (
    <>
      <section className="hero">
        <div className="hero-inner">
          <div className="hero-copy">
            <p className="eyebrow">Your shelf, anywhere</p>
            <h1>A digital library for the books you actually want to read.</h1>
            <p className="hero-lede">
              Search the catalog, reserve a copy, add editions to your cart, and manage
              everything from one account.
            </p>

            <form className="hero-search" onSubmit={handleSearch} role="search">
              <label className="sr-only" htmlFor="hero-search">
                Search books
              </label>
              <input
                id="hero-search"
                type="search"
                value={query}
                onChange={(event) => setQuery(event.target.value)}
                placeholder="Search by title, author or ISBN"
                autoComplete="off"
              />
              <button type="submit" className="btn btn-primary">
                Search
              </button>
            </form>

            <div className="hero-quick">
              <Link to="/search">Browse all books</Link>
              {user ? (
                <Link to="/bookings">View my bookings</Link>
              ) : (
                <Link to="/register">Start borrowing</Link>
              )}
            </div>
          </div>

          <div className="hero-visual" aria-hidden="true">
            <div className="hero-shelf">
              <div className="shelf-book book-a">
                <span>DUNE</span>
                <small>Frank Herbert</small>
              </div>
              <div className="shelf-book book-b">
                <span>1984</span>
                <small>George Orwell</small>
              </div>
              <div className="shelf-book book-c">
                <span>CLEAN CODE</span>
                <small>R. Martin</small>
              </div>
            </div>
            <div className="hero-note-card">
              <span className="hero-note-icon">◆</span>
              <p>
                <strong>14-day loans</strong>
                <br />
                Due dates are tracked automatically.
              </p>
            </div>
          </div>
        </div>
      </section>

      {user && summary && (
        <section className="stats-strip" aria-label="Your library summary">
          <div className="stat-card">
            <span className="stat-icon">◈</span>
            <div>
              <span className="stat-value">{summary.activeBookings}</span>
              <span className="stat-label">Active bookings</span>
            </div>
          </div>
          <div className="stat-card">
            <span className="stat-icon">▤</span>
            <div>
              <span className="stat-value">{summary.orders}</span>
              <span className="stat-label">Orders</span>
            </div>
          </div>
          <div className="stat-card">
            <span className="stat-icon">◫</span>
            <div>
              <span className="stat-value">{summary.cartItems}</span>
              <span className="stat-label">Cart items</span>
            </div>
          </div>
        </section>
      )}

      <section className="section">
        <div className="section-head">
          <div>
            <p className="eyebrow">From the catalog</p>
            <h2>Featured on the shelf</h2>
          </div>
          <Link className="text-link" to="/search">
            Search all books →
          </Link>
        </div>

        {error && (
          <div className="alert alert-error">
            {error}{' '}
            <button type="button" className="link-button" onClick={() => setReloadToken((n) => n + 1)}>
              Try again
            </button>
          </div>
        )}

        {loading ? (
          <SkeletonCards />
        ) : featured.length > 0 ? (
          <div className="book-grid">
            {featured.map((book) => (
              <BookCard key={book.id} book={book} />
            ))}
          </div>
        ) : (
          <div className="empty-state">
            <h3>No featured books yet</h3>
            <p>Run the server seed command to populate the catalog.</p>
          </div>
        )}
      </section>

      {user ? (
        <section className="section">
          <div className="section-head">
            <div>
              <p className="eyebrow">Your account</p>
              <h2>Your library at a glance</h2>
            </div>
          </div>
          <div className="quick-grid">
            <Link className="quick-card" to="/bookings">
              <span className="quick-icon">◈</span>
              <h3>My bookings</h3>
              <p>View, return or cancel active loans and reservations.</p>
              <span className="quick-link">Manage bookings →</span>
            </Link>
            <Link className="quick-card" to="/cart">
              <span className="quick-icon">◫</span>
              <h3>Shopping cart</h3>
              <p>Review digital editions and checkout when you are ready.</p>
              <span className="quick-link">Open cart →</span>
            </Link>
            <Link className="quick-card" to="/orders">
              <span className="quick-icon">▤</span>
              <h3>My orders</h3>
              <p>See order history, totals and the books you have bought.</p>
              <span className="quick-link">View orders →</span>
            </Link>
            <Link className="quick-card" to="/account">
              <span className="quick-icon">◍</span>
              <h3>Account</h3>
              <p>Update your name, change your password or delete your account.</p>
              <span className="quick-link">Manage account →</span>
            </Link>
          </div>
        </section>
      ) : (
        <section className="section">
          <div className="guest-cta">
            <div>
              <p className="eyebrow">New to Libra</p>
              <h2>Ready to get started?</h2>
              <p>
                Create a free account to borrow books, build a cart and track every order in
                one place.
              </p>
            </div>
            <div className="guest-cta-actions">
              <Link className="btn btn-primary" to="/register">
                Create an account
              </Link>
              <Link className="btn btn-ghost" to="/login">
                Log in
              </Link>
            </div>
          </div>
        </section>
      )}

      <section className="section">
        <div className="section-head">
          <div>
            <p className="eyebrow">How it works</p>
            <h2>Three steps, one shelf</h2>
          </div>
        </div>
        <div className="steps-grid">
          <article className="step">
            <span className="step-number">01</span>
            <h3>Search and choose</h3>
            <p>Find books by title, author or ISBN using Google Books, with a local catalog as a fallback.</p>
          </article>
          <article className="step">
            <span className="step-number">02</span>
            <h3>Borrow or buy</h3>
            <p>Reserve a copy for a 14-day loan, or add digital editions to your cart and check out.</p>
          </article>
          <article className="step">
            <span className="step-number">03</span>
            <h3>Manage your account</h3>
            <p>Track due dates, view orders, update your profile and change your password whenever you need.</p>
          </article>
        </div>
      </section>
    </>
  );
}