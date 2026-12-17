import { Navigate, useLocation } from 'react-router-dom';
import { useEffect, useState } from 'react';
import { readJSON, STORAGE_KEYS } from '../lib/storage.js';
import { updateAuthUser, clearAuthSession, hasSessionHint, useAuth } from '../lib/authStore.js';
import { refreshAccessToken } from '../lib/apiClient.js';
import { apiMe } from '../lib/api.js';

export default function AuthGuard({ children }) {
  const location = useLocation();
  const { token: liveToken } = useAuth();
  const [verified, setVerified] = useState(() => Boolean(readJSON(STORAGE_KEYS.auth, null)?.token));
  const [checking, setChecking] = useState(true);
  const [error, setError] = useState(null);

  useEffect(() => {
    let mounted = true;

    async function verifyToken() {
      let auth = readJSON(STORAGE_KEYS.auth, null);
      let activeToken = auth?.token || liveToken;

      if (!activeToken && hasSessionHint()) {
        activeToken = await refreshAccessToken();
        if (!mounted) return;
        auth = readJSON(STORAGE_KEYS.auth, null);
      }

      if (!activeToken) {
        if (mounted) {
          setVerified(false);
          setChecking(false);
        }
        return;
      }

      // Reuse recently verified session (within 60s) to avoid redundant /auth/me calls on every route change
      const recentlyVerified =
        Boolean(auth?.user) &&
        auth?.token === activeToken &&
        typeof auth?.updatedAt === 'number' &&
        Date.now() - auth.updatedAt < 60_000;

      if (recentlyVerified) {
        if (mounted) {
          setVerified(true);
          setError(null);
          setChecking(false);
        }
        return;
      }

      try {
        const response = await apiMe(activeToken);
        if (!mounted) return;
        const latestAuth = readJSON(STORAGE_KEYS.auth, auth);
        if (response?.user && latestAuth?.token) {
          updateAuthUser(response.user);
          setVerified(true);
          setError(null);
        } else {
          clearAuthSession();
          setVerified(false);
        }
      } catch (err) {
        if (!mounted) return;
        const status = err?.status;
        if (status === 401 || status === 403) {
          clearAuthSession();
          setVerified(false);
          setError(err?.message || 'Session expired');
        } else {
          // Network outage: keep optimistic cached session if user object exists
          setVerified(Boolean(auth?.user));
        }
      } finally {
        if (mounted) setChecking(false);
      }
    }

    verifyToken();
    return () => { mounted = false; };
  }, [location.pathname, liveToken]);

  if (checking && !verified) {
    return (
      <div className="min-h-[40vh] flex items-center justify-center">
        <div className="flex items-center gap-2 text-muted">
          <div className="h-4 w-4 animate-spin rounded-full border-2 border-primary border-t-transparent" />
          <span className="text-sm">Verifying session...</span>
        </div>
      </div>
    );
  }

  if (!verified || !liveToken) {
    if (location.pathname === '/auth') return children;
    return <Navigate to="/auth" replace state={{ from: location.pathname, error }} />;
  }

  return children;
}

export { AuthGuard as ProtectedRoute };
