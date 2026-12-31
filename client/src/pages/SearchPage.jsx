import { useEffect, useState } from 'react';
import { Link, useLocation, useNavigate, useSearchParams } from 'react-router-dom';
import BookCard from '../components/BookCard';
import { api } from '../api';
import { useAuth } from '../context/AuthContext';

const PAGE_SIZE = 24;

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
          </div>
        </div>
      ))}
    </div>
  );
}

export default function SearchPage() {
  const [searchParams, setSearchParams] = useSearchParams();
  const navigate = useNavigate();
  const { user } = useAuth();
  const location = useLocation();

  const q = searchParams.get('q') || '';
  const page = Number.parseInt(searchParams.get('page') || '1', 10) || 1;

  const [input, setInput] = useState(q);
  const [results, setResults] = useState([]);
  const [totalItems, setTotalItems] = useState(0);
  const [nextStartIndex, setNextStartIndex] = useState(null);
  const [source, setSource] = useState('');
  const [warning, setWarning] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [busyId, setBusyId] = useState(null);

  useEffect(() => {
    setInput(q);
  }, [q]);

  useEffect(() => {
    if (!q.trim()) {
      setResults([]);
      setTotalItems(0);
      setNextStartIndex(null);
      setSource('');
      setWarning('');
      setError('');
      setLoading(false);
      return;
    }

    let active = true;
    setLoading(true);
    setError('');
    setNotice('');
    setResults([]);
    setTotalItems(0);
    setNextStartIndex(null);

    api
      .searchBooks(q.trim(), page, PAGE_SIZE)
      .then((data) => {
        if (!active) return;
        setResults(data.results || []);
        setTotalItems(data.totalItems ?? (data.results || []).length);
        setNextStartIndex(data.nextStartIndex ?? null);
        setSource(data.source || '');
        setWarning(data.warning || '');
      })
      .catch((err) => {
        if (active) {
          setError(err.message);
          setResults([]);
        }
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
    };
  }, [q, page]);

  function handleSearch(event) {
    event.preventDefault();
    const term = input.trim();
    setSearchParams(term ? { q: term, page: 1 } : {});
  }

  function loadMore() {
    setSearchParams({ q, page: page + 1 });
  }

  async function handleAddToCart(book) {
    if (!user) {
      navigate('/login', { state: { from: location.pathname + location.search } });
      return;
    }

    setBusyId(book.id);
    setError('');
    setNotice('');
    try {
      await api.addToCart(book.id, 1);
      setNotice(`Added "${book.title}" to your cart.`);
    } catch (err) {
      setError(err.message);
    } finally {
      setBusyId(null);
    }
  }

  async function handleBorrow(book) {
    if (!user) {
      navigate('/login', { state: { from: location.pathname + location.search } });
      return;
    }

    setBusyId(book.id);
    setError('');
    setNotice('');
    try {
      await api.createBooking(book.id);
      navigate('/bookings', {
        state: { notice: `"${book.title}" was booked for a 14-day loan.` },
      });
    } catch (err) {
      setError(err.message);
      setBusyId(null);
    }
  }

  const showResults = q.trim().length > 0;

  return (
    <div className="page-page">
      <section className="page-hero">
        <div className="page-hero-inner">
          <p className="eyebrow">Search the catalog</p>
          <h1>Find your next book</h1>
          <p className="page-hero-text">
            Search by title, author, ISBN or keyword. Results come from Google Books when it is
            available, with a local catalog fallback.
          </p>

          <form className="search-bar" onSubmit={handleSearch} role="search">
            <label className="sr-only" htmlFor="book-search">
              Search books
            </label>
            <input
              id="book-search"
              type="search"
              value={input}
              onChange={(event) => setInput(event.target.value)}
              placeholder="Try “Dune”, “Orwell”, or an ISBN"
              autoComplete="off"
            />
            <button type="submit" className="btn btn-primary">
              Search
            </button>
          </form>

          <div className="search-suggestions">
            <span>Popular:</span>
            {['Dune', 'Clean Code', 'Atomic Habits', '1984'].map((term) => (
              <button
                key={term}
                type="button"
                className="chip"
                onClick={() => setSearchParams({ q: term, page: 1 })}
              >
                {term}
              </button>
            ))}
          </div>
        </div>
      </section>

      <section className="section results-section">
        <div className="results-toolbar">
          <p aria-live="polite">
            {loading && results.length === 0
              ? 'Searching…'
              : showResults
                ? `${totalItems} result${totalItems === 1 ? '' : 's'} for “${q}”`
                : 'Search for a title, author or keyword'}
          </p>
          {source && (
            <span className={`source-pill ${source}`}>
              {source === 'google' ? 'Google Books' : 'Local catalog'}
            </span>
          )}
        </div>

        {warning && <div className="alert alert-info">{warning}</div>}
        {error && <div className="alert alert-error">{error}</div>}
        {notice && <div className="alert alert-success">{notice}</div>}

        {!showResults ? (
          <div className="empty-state">
            <span className="empty-icon">▤</span>
            <h3>Start with a search</h3>
            <p>Try a well-known title or author to see the catalog in action.</p>
            <div className="empty-actions">
              <button type="button" className="btn btn-primary" onClick={() => setSearchParams({ q: 'Dune', page: 1 })}>
                Search “Dune”
              </button>
              <Link className="btn btn-ghost" to="/">
                Back to home
              </Link>
            </div>
          </div>
        ) : loading && results.length === 0 ? (
          <SkeletonCards />
        ) : error && results.length === 0 ? (
          <div className="empty-state">
            <h3>Could not load results</h3>
            <p>Check your connection and try again.</p>
            <button type="button" className="btn btn-primary" onClick={() => setSearchParams({ q, page: 1 })}>
              Retry search
            </button>
          </div>
        ) : results.length === 0 ? (
          <div className="empty-state">
            <span className="empty-icon">○</span>
            <h3>No matches found</h3>
            <p>Try a shorter title, a different author, or a keyword such as “history”.</p>
            <button type="button" className="btn btn-ghost" onClick={() => setSearchParams({ q: '', page: 1 })}>
              Clear search
            </button>
          </div>
        ) : (
          <>
            <div className="book-grid">
              {results.map((book) => (
                <BookCard
                  key={book.id}
                  book={book}
                  onAddToCart={handleAddToCart}
                  onBorrow={handleBorrow}
                  busy={busyId === book.id}
                />
              ))}
            </div>
            {nextStartIndex != null && (
              <div className="load-more">
                <button
                  type="button"
                  className="btn btn-ghost"
                  onClick={loadMore}
                  disabled={loading}
                >
                  {loading ? 'Loading…' : 'Load more results'}
                </button>
              </div>
            )}
          </>
        )}
      </section>
    </div>
  );
}