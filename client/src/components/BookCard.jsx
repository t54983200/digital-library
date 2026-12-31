import { Link } from 'react-router-dom';
import { availabilityLabel, coverInitial, formatPrice } from '../utils/format';
import { safeImageUrl } from '../utils/urls';

export default function BookCard({ book, onAddToCart, onBorrow, busy = false }) {
  const cover = safeImageUrl(book.coverImageUrl);
  const unavailable = book.availableCopies <= 0;

  return (
    <article className="book-card">
      <Link
        to={`/books/${book.id}`}
        className="book-cover-link"
        aria-label={`View details for ${book.title}`}
      >
        <div className="book-cover">
          {cover ? (
            <img src={cover} alt={`Cover of ${book.title}`} loading="lazy" referrerPolicy="no-referrer" />
          ) : (
            <div className="book-cover-fallback">
              <span>{coverInitial(book)}</span>
              <small>{book.authors?.[0] || 'Libra'}</small>
            </div>
          )}
        </div>
      </Link>

      <div className="book-card-body">
        <p className="book-kicker">
          {book.publishedDate ? book.publishedDate.slice(0, 4) : 'Book'}
          {book.authors?.[0] ? ` · ${book.authors[0]}` : ''}
        </p>
        <h3 className="book-title">
          <Link to={`/books/${book.id}`}>{book.title}</Link>
        </h3>

        <div className="book-card-meta">
          <span className="price">{formatPrice(book)}</span>
          <span className={`availability ${unavailable ? 'unavailable' : ''}`}>
            {availabilityLabel(book)}
          </span>
        </div>

        <div className="book-card-actions">
          {onAddToCart && (
            <button
              type="button"
              className="btn btn-small btn-primary"
              onClick={() => onAddToCart(book)}
              disabled={busy}
            >
              {busy ? 'Working…' : 'Add to cart'}
            </button>
          )}
          {onBorrow && (
            <button
              type="button"
              className="btn btn-small btn-copper"
              onClick={() => onBorrow(book)}
              disabled={busy || unavailable}
            >
              {unavailable ? 'On loan' : 'Borrow'}
            </button>
          )}
          <Link className="btn btn-small btn-ghost" to={`/books/${book.id}`}>
            Details
          </Link>
        </div>
      </div>
    </article>
  );
}