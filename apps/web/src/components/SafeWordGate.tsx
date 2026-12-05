import { Navigate, Outlet } from 'react-router-dom';
import { WebRoutes } from '@biruh-enat/shared';
import { isSafeWordUnlocked } from '../lib/safe-word-gate';

/**
 * When a custom Safe Word is configured and the current session is locked
 * (fresh session or after Quick Exit), redirects protected routes to /notes.
 */
export function SafeWordGate() {
  if (!isSafeWordUnlocked()) {
    return <Navigate to={WebRoutes.notes} replace />;
  }
  return <Outlet />;
}
