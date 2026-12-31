import { useEffect, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { api } from '../api';
import { useAuth } from '../context/AuthContext';
import Spinner from '../components/Spinner';
import {
  availabilityLabel,
  coverInitial,
  formatDate,
  formatPrice,
} from '../utils/format';
import { safeImageUrl, safePreviewUrl } from '../utils/urls';

function BookArt({ book, large = false }) {
  const cover = safeImageUrl(book.coverImageUrl);
  return (
    <div className={`book-cover ${large ? 'book-cover-large' : ''}`}>
      {cover ? (
        <img src={cover} alt={`Cover of ${book.title}`} referrerPolicy="no-referrer" />
      ) : (
        <div className="book-cover-fallback">
          <span>{coverInitial(book)}</span>
          <small>{book.authors?.[0] || 'Libra'}</small>
        </div>
      )}
    </div>
  );
}

function displayYear(value) {
  if (!value) return '—';
  if (/^\d{4}$/.test(value)) return value;
  return formatDate(value);
}

export default function BookDetailPage() {
  const { id } = useParams();
  const navigate = useNavigate();
  const { user } = useAuth();

  const [book, setBook] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [cartQuantity, setCartQuantity] = useState(0);
  const [busy, setBusy] = useState('');
  const [actionError, setActionError] = useState('');

  useEffect(() => {
    let active = true;
    setLoading(true);
    setError('');
    setBook(null);
    setCartQuantity(0);
    setActionError('');

    api
      .getBook(id)
      .then((data) => {
        if (active) setBook(data.book);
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
  }, [id]);

  useEffect(() => {
    if (!user || !book) return;

    let active = true;
    api
      .getCart()
      .then((cart) => {
        if (!active) return;
        const item = cart.items.find((entry) => entry.bookId === book.id);
        setCartQuantity(item?.quantity || 0);
      })
      .catch(() => {
        // Cart is optional context for the detail page.
      });

    return () => {
      active = false;
    };
  }, [user?.id, book?.id]);

  async function handleAddToCart() {
    if (!user) {
      navigate('/login', { state: { from: `/books/${id}` } });
      return;
    }

    setBusy('cart');
    setActionError('');
    try {
      await api.addToCart(book.id, 1);
      navigate('/cart', { state: { notice: `Added "${book.title}" to your cart.` } });
    } catch (err) {
      setActionError(err.message);
      setBusy('');
    }
  }

  async function handleBorrow() {
    if (!user) {
      navigate('/login', { state: { from: `/books/${id}` } });
      return;
    }

    setBusy('borrow');
    setActionError('');
    try {
      await api.createBooking(book.id);
      navigate('/bookings', {
        state: { notice: `"${book.title}" was booked for a 14-day loan.` },
      });
    } catch (err) {
      setActionError(err.message);
      setBusy('');
    }
  }

  if (loading) {
    return (
      <div className="page-centered">
        <Spinner label="Loading book…" />
      </div>
    );
  }

  if (error || !book) {
    return (
      <div className="page-section">
        <div className="empty-state">
          <span className="empty-icon">?</span>
          <h1>Book not found</h1>
          <p>{error || 'This book is not in the catalog right now.'}</p>
          <Link className="btn btn-primary" to="/search">
            Search the catalog
          </Link>
        </div>
      </div>
    );
  }

  const unavailable = book.availableCopies <= 0;
  const previewUrl = safePreviewUrl(book.previewLink);

  return (
    <div className="page-section book-detail-page">
      <Link className="back-link" to="/search">
        ← Back to search
      </Link>

      <div className="book-detail-grid">
        <div className="book-detail-cover">
          <BookArt book={book} large />
          <p className="cover-note">
            {book.coverImageUrl
              ? 'Cover image from Google Books'
              : 'Cover art not available for this edition'}
          </p>
        </div>

        <div className="book-detail-info">
          <p className="eyebrow">{book.categories?.[0] || 'Book'}</p>
          <h1>{book.title}</h1>
          <p className="book-detail-authors">
            by {book.authors?.join(', ') || 'Unknown author'}
          </p>

          <div className="book-detail-price-row">
            <span className="price price-large">{formatPrice(book)}</span>
            <span className={`availability ${unavailable ? 'unavailable' : ''}`}>
              {availabilityLabel(book)}
            </span>
          </div>

          <div className="book-detail-actions">
            <button
              type="button"
              className="btn btn-primary"
              onClick={handleAddToCart}
              disabled={busy !== ''}
            >
              {busy === 'cart' ? 'Adding…' : cartQuantity > 0 ? `In cart (${cartQuantity})` : 'Add to cart'}
            </button>
            <button
              type="button"
              className="btn btn-copper"
              onClick={handleBorrow}
              disabled={busy !== '' || unavailable}
            >
              {busy === 'borrow' ? 'Booking…' : unavailable ? 'All copies on loan' : 'Borrow for 14 days'}
            </button>
          </div>

          {actionError && <div className="alert alert-error">{actionError}</div>}

          {previewUrl && (
            <a
              className="text-link"
              href={previewUrl}
              target="_blank"
              rel="noopener noreferrer"
            >
              Preview in Google Books ↗
            </a>
          )}
        </div>
      </div>

      <div className="book-detail-sections">
        <section className="detail-panel">
          <h2>About this book</h2>
          <p className="book-description">
            {book.description || 'No description was provided for this edition.'}
          </p>
        </section>

        <aside className="detail-panel detail-meta">
          <h2>Book details</h2>
          <dl>
            <div>
              <dt>Author(s)</dt>
              <dd>{book.authors?.join(', ') || '—'}</dd>
            </div>
            <div>
              <dt>Publisher</dt>
              <dd>{book.publisher || '—'}</dd>
            </div>
            <div>
              <dt>Published</dt>
              <dd>{displayYear(book.publishedDate)}</dd>
            </div>
            <div>
              <dt>Pages</dt>
              <dd>{book.pageCount ? `${book.pageCount}` : '—'}</dd>
            </div>
            <div>
              <dt>ISBN</dt>
              <dd>{book.isbn || '—'}</dd>
            </div>
            <div>
              <dt>Language</dt>
              <dd>{book.language?.toUpperCase() || '—'}</dd>
            </div>
            <div>
              <dt>Rating</dt>
              <dd>
                {book.averageRating > 0
                  ? `★ ${Number(book.averageRating).toFixed(1)} (${book.ratingsCount} ratings)`
                  : 'No ratings yet'}
              </dd>
            </div>
            <div>
              <dt>Copies</dt>
              <dd>
                {book.availableCopies} of {book.totalCopies} available
              </dd>
            </div>
          </dl>
        </aside>
      </div>
    </div>
  );
}