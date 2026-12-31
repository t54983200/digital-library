import { Navigate, Outlet, useLocation } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import Spinner from './Spinner';
import { safeReturnPath } from '../utils/redirect';

export default function ProtectedRoute() {
  const { user, loading } = useAuth();
  const location = useLocation();

  if (loading) {
    return (
      <div className="page-centered">
        <Spinner label="Checking your session…" />
      </div>
    );
  }

  const from = safeReturnPath(`${location.pathname}${location.search}`, '/');

  if (!user) {
    return <Navigate to="/login" state={{ from }} replace />;
  }

  return <Outlet />;
}