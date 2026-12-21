import { Navigate, useLocation } from 'react-router-dom';
import Featured from './Featured';

/** The landing page is Featured. Old links and bookmarks like /?q=GTA%206 were Games searches: they open Games. */
export default function Home() {
  const { search } = useLocation();
  if (new URLSearchParams(search).get('q')?.trim()) return <Navigate to={`/games${search}`} replace />;
  return <Featured />;
}
