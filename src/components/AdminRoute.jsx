import { Navigate, useLocation } from 'react-router-dom';
import AuthGuard from './AuthGuard.jsx';
import { useAuth } from '../lib/authStore.js';
import { isAdminUser } from '../lib/premium.js';

function AdminGate({ children }) {
  const location = useLocation();
  const { user } = useAuth();

  if (!isAdminUser(user)) {
    return <Navigate to="/resumes" replace state={{ from: location.pathname, forbidden: true }} />;
  }

  return children;
}

export default function AdminRoute({ children }) {
  return (
    <AuthGuard>
      <AdminGate>{children}</AdminGate>
    </AuthGuard>
  );
}
