import { Navigate, useLocation } from 'react-router-dom';
import AuthGuard from './AuthGuard.jsx';
import { useAuth } from '../lib/authStore.js';
import { isPremiumUser } from '../lib/premium.js';

function PremiumGate({ children }) {
  const location = useLocation();
  const { user } = useAuth();

  if (!isPremiumUser(user)) {
    return <Navigate to="/plans" replace state={{ from: location.pathname, upgrade: true }} />;
  }

  return children;
}

export default function PremiumRoute({ children }) {
  return (
    <AuthGuard>
      <PremiumGate>{children}</PremiumGate>
    </AuthGuard>
  );
}

export { PremiumRoute as ProtectedPremiumRoute };
