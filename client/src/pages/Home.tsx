import { Navigate, useLocation } from 'react-router-dom';
import ForYou from './ForYou';

/** The landing page is For you. Old links and bookmarks like /?q=GTA%206 were Games searches: they open Games. */
export default function Home() {
  const { search } = useLocation();
  if (new URLSearchParams(search).get('q')?.trim()) return <Navigate to={`/games${search}`} replace />;
  return <ForYou />;
}
