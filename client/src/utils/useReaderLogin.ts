import { useLocation, useNavigate } from 'react-router-dom';
import { saveArticle, SavedArticlePayload } from '../api/savedArticlesAPI';
import auth from './auth';

// Keep a bookmark request with the sign-in screen that originated it. A reader
// who cancels or returns to a different story cannot save an old request.
export default function useReaderLogin() {
  const { state } = useLocation();
  const navigate = useNavigate();
  const pending: SavedArticlePayload | undefined = state?.pendingArticle;

  const finish = async (token?: string) => {
    if (!token) throw new Error('Unable to create a session.');
    auth.storeToken(token);
    if (!pending) {
      navigate(state?.readingList ? '/saved' : '/', { replace: true });
      return;
    }
    try {
      await saveArticle(pending);
      navigate('/saved', { replace: true });
    } catch (error) {
      navigate('/saved', { replace: true, state: {
        pendingArticle: pending,
        saveError: error instanceof Error ? error.message : 'Unable to save this story.',
      } });
    }
  };
  return { finish, pending, state };
}
