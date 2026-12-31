import { useEffect, useRef, useState } from 'react';
import { Link, useLocation } from 'react-router-dom';
import { api } from '../api';
import SafeImg from '../components/SafeImg';
import Spinner from '../components/Spinner';
import { formatMoney, formatPrice } from '../utils/format';

function createCheckoutKey() {
  return crypto.randomUUID?.()
    || `${Date.now().toString(36)}-${Math.random().toString(36).slice(2)}`;
}

export default function CartPage() {
  const location = useLocation();
  const checkoutKeyRef = useRef(createCheckoutKey());
  const [cart, setCart] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState(location.state?.notice || '');
  const [busy, setBusy] = useState(false);
  const [checkoutBusy, setCheckoutBusy] = useState(false);
  const [order, setOrder] = useState(null);

  useEffect(() => {
    let active = true;
    setLoading(true);
    api
      .getCart()
      .then((data) => {
        if (active) setCart(data);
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

  function applyCart(nextCart, message) {
    setCart(nextCart);
    if (message) setNotice(message);
  }

  async function changeQuantity(bookId, quantity) {
    setBusy(true);
    setError('');
    try {
      const next = await api.updateCartItem(bookId, quantity);
      applyCart(next, quantity === 0 ? 'Item removed from your cart.' : '');
      checkoutKeyRef.current = createCheckoutKey();
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  }

  async function removeItem(bookId) {
    setBusy(true);
    setError('');
    try {
      const next = await api.removeFromCart(bookId);
      applyCart(next, 'Item removed from your cart.');
      checkoutKeyRef.current = createCheckoutKey();
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  }

  async function handleCheckout() {
    setCheckoutBusy(true);
    setError('');
    try {
      const data = await api.checkout(checkoutKeyRef.current);
      setOrder(data.order);
      setCart(data.cart);
      setNotice(`Order ${data.order.orderNumber} confirmed.`);
      checkoutKeyRef.current = createCheckoutKey();
    } catch (err) {
      setError(err.message);
    } finally {
      setCheckoutBusy(false);
    }
  }

  if (loading) {
    return (
      <div className="page-centered">
        <Spinner label="Loading your cart…" />
      </div>
    );
  }

  if (error && !cart) {
    return (
      <div className="page-section">
        <div className="empty-state">
          <h1>Could not load your cart</h1>
          <p>{error}</p>
          <button type="button" className="btn btn-primary" onClick={() => window.location.reload()}>
            Try again
          </button>
        </div>
      </div>
    );
  }

  if (order) {
    return (
      <div className="page-section">
        <div className="checkout-success">
          <span className="success-check" aria-hidden="true">
            ✓
          </span>
          <p className="eyebrow">Order confirmed</p>
          <h1>Thank you for your order</h1>
          <p className="checkout-order-text">
            <strong>{order.orderNumber}</strong> · {formatMoney(order.total, order.currency)}
          </p>
          <p className="muted">
            Your digital editions are ready in your account. This demo checkout does not collect
            payment.
          </p>
          <div className="checkout-success-actions">
            <Link className="btn btn-primary" to="/orders">
              View my orders
            </Link>
            <Link className="btn btn-ghost" to="/search">
              Continue shopping
            </Link>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="page-section cart-page">
      <div className="page-heading-row">
        <div>
          <p className="eyebrow">Shopping cart</p>
          <h1>Your cart</h1>
        </div>
        <Link className="btn btn-ghost" to="/search">
          Find more books
        </Link>
      </div>

      {notice && <div className="alert alert-success">{notice}</div>}
      {error && <div className="alert alert-error">{error}</div>}

      {cart.items.length === 0 ? (
        <div className="empty-state">
          <span className="empty-icon">◫</span>
          <h3>Your cart is empty</h3>
          <p>Add some digital editions to get started.</p>
          <Link className="btn btn-primary" to="/search">
            Search for books
          </Link>
        </div>
      ) : (
        <div className="cart-layout">
          <div className="cart-items">
            {cart.items.map((item) => (
              <article className="cart-item" key={item.id}>
                <Link to={`/books/${item.bookId}`} className="cart-item-cover">
                  <SafeImg
                    src={item.book.coverImageUrl}
                    title={item.book.title}
                    fallback={
                      <span className="cart-item-cover-fallback">
                        {item.book.title.trim().charAt(0).toUpperCase()}
                      </span>
                    }
                  />
                </Link>

                <div className="cart-item-info">
                  <div className="cart-item-title-row">
                    <h2>
                      <Link to={`/books/${item.bookId}`}>{item.book.title}</Link>
                    </h2>
                    <button
                      type="button"
                      className="link-button danger"
                      onClick={() => removeItem(item.bookId)}
                      disabled={busy || checkoutBusy}
                    >
                      Remove
                    </button>
                  </div>
                  <p className="cart-item-meta">
                    {item.book.authors?.join(', ') || 'Unknown author'}
                    {item.book.publishedDate ? ` · ${item.book.publishedDate.slice(0, 4)}` : ''}
                  </p>
                  <p className="cart-item-price">{formatPrice(item.book)} each</p>
                </div>

                <div className="cart-item-quantity">
                  <button
                    type="button"
                    className="quantity-button"
                    onClick={() => changeQuantity(item.bookId, item.quantity - 1)}
                    disabled={busy || checkoutBusy || item.quantity <= 1}
                    aria-label="Decrease quantity"
                  >
                    −
                  </button>
                  <span aria-live="polite">{item.quantity}</span>
                  <button
                    type="button"
                    className="quantity-button"
                    onClick={() => changeQuantity(item.bookId, item.quantity + 1)}
                    disabled={busy || checkoutBusy || item.quantity >= 10}
                    aria-label="Increase quantity"
                  >
                    +
                  </button>
                </div>

                <div className="cart-item-total">{formatMoney(item.lineTotal, item.book.priceCurrency)}</div>
              </article>
            ))}

            <button
              type="button"
              className="link-button danger cart-clear"
              onClick={async () => {
                if (!window.confirm('Clear your entire cart?')) return;
                setBusy(true);
                setError('');
                try {
                  const next = await api.clearCart();
                  applyCart(next, 'Your cart was cleared.');
                  checkoutKeyRef.current = createCheckoutKey();
                } catch (err) {
                  setError(err.message);
                } finally {
                  setBusy(false);
                }
              }}
              disabled={busy || checkoutBusy}
            >
              Clear cart
            </button>
          </div>

          <aside className="cart-summary">
            <h2>Summary</h2>
            <div className="summary-line">
              <span>Items ({cart.itemCount})</span>
              <span>{formatMoney(cart.subtotal, cart.currency)}</span>
            </div>
            <div className="summary-line">
              <span>Shipping</span>
              <span>Free</span>
            </div>
            <div className="summary-line summary-total">
              <span>Total</span>
              <span>{formatMoney(cart.total, cart.currency)}</span>
            </div>
            <button
              type="button"
              className="btn btn-primary btn-block"
              onClick={handleCheckout}
              disabled={checkoutBusy || cart.items.length === 0}
            >
              {checkoutBusy ? 'Processing order…' : 'Checkout'}
            </button>
            <p className="summary-note">Demo checkout — no payment is collected.</p>
            <Link className="text-link center" to="/bookings">
              View my bookings
            </Link>
          </aside>
        </div>
      )}
    </div>
  );
}