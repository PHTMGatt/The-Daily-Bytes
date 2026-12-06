import { Navigate, useLocation } from 'react-router-dom';

/** Redirect that keeps the query string, so old links like /dailybyte?q=GTA%206 still open the search. */
export default function KeepSearchRedirect({ to }: { to: string }) {
  const { search } = useLocation();
  return <Navigate to={`${to}${search}`} replace />;
}
