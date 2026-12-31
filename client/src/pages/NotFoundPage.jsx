import { Link } from 'react-router-dom';

export default function NotFoundPage() {
  return (
    <div className="page-section">
      <div className="empty-state">
        <span className="empty-icon">404</span>
        <h1>Page not found</h1>
        <p>The page you are looking for does not exist or has been moved.</p>
        <div className="empty-actions">
          <Link className="btn btn-primary" to="/">
            Back to home
          </Link>
          <Link className="btn btn-ghost" to="/search">
            Search the catalog
          </Link>
        </div>
      </div>
    </div>
  );
}