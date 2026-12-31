import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { api } from '../api';
import SafeImg from '../components/SafeImg';
import Spinner from '../components/Spinner';
import { formatDateTime, formatMoney } from '../utils/format';

export default function OrdersPage() {
  const [orders, setOrders] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    let active = true;
    setLoading(true);
    api
      .getOrders()
      .then((data) => {
        if (active) setOrders(data.orders || []);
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

  if (loading) {
    return (
      <div className="page-centered">
        <Spinner label="Loading your orders…" />
      </div>
    );
  }

  return (
    <div className="page-section orders-page">
      <div className="page-heading-row">
        <div>
          <p className="eyebrow">Purchases</p>
          <h1>My orders</h1>
        </div>
        <Link className="btn btn-ghost" to="/search">
          Browse more books
        </Link>
      </div>

      {error && <div className="alert alert-error">{error}</div>}

      {orders.length === 0 ? (
        <div className="empty-state">
          <span className="empty-icon">▤</span>
          <h3>No orders yet</h3>
          <p>When you check out a cart, your order will appear here.</p>
          <Link className="btn btn-primary" to="/search">
            Start shopping
          </Link>
        </div>
      ) : (
        <div className="orders-list">
          {orders.map((order) => (
            <article className="order-card" key={order.id}>
              <header className="order-header">
                <div>
                  <p className="order-label">Order</p>
                  <h2>{order.orderNumber}</h2>
                  <p className="order-date">Placed {formatDateTime(order.placedAt)}</p>
                </div>
                <div className="order-header-side">
                  <span className={`badge badge-${order.status}`}>{order.status}</span>
                  <strong className="order-total">
                    {formatMoney(order.total, order.currency)}
                  </strong>
                </div>
              </header>

              <ul className="order-items">
                {order.items.map((item, index) => (
                  <li key={`${item.title}-${index}`}>
                    <div className="order-item-cover">
                      <SafeImg
                        src={item.coverImageUrl}
                        title={item.title}
                        fallback={<span>{item.title.trim().charAt(0).toUpperCase()}</span>}
                      />
                    </div>
                    <div className="order-item-info">
                      <p>{item.title}</p>
                      <span>by {item.authors?.join(', ') || 'Unknown author'}</span>
                      <span>
                        Qty {item.quantity} · {formatMoney(item.unitPrice, item.currency)} each
                      </span>
                    </div>
                    <span className="order-item-total">
                      {formatMoney(item.lineTotal, item.currency)}
                    </span>
                  </li>
                ))}
              </ul>

              <footer className="order-footer">
                <div>
                  <span>Subtotal</span>
                  <span>{formatMoney(order.subtotal, order.currency)}</span>
                </div>
                <div>
                  <span>Shipping</span>
                  <span>Free</span>
                </div>
                <div className="order-grand-total">
                  <span>Total</span>
                  <strong>{formatMoney(order.total, order.currency)}</strong>
                </div>
              </footer>
            </article>
          ))}
        </div>
      )}
    </div>
  );
}