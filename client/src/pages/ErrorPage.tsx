import { isRouteErrorResponse, Link, useRouteError } from 'react-router-dom';
import { FiCpu, FiRefreshCw } from 'react-icons/fi';
import { FaGamepad } from 'react-icons/fa';
import './ErrorPage.css';

/** Shown for unknown addresses (inside the site) and when a page crashes (on its own). */
const ErrorPage = () => {
  const error = useRouteError();
  const missing = !error || (isRouteErrorResponse(error) && error.status === 404);

  return (
    <section className="error-page" aria-labelledby="error-title">
      <div className="error-card">
        {missing && <div className="error-code" aria-hidden="true">404</div>}

        <div className="error-copy">
          <h1 id="error-title">{missing ? "We can't find that page." : 'Something went wrong.'}</h1>
          <p>{missing ? 'It may have moved. Pick a feed to carry on.' : 'This page stopped working. Reloading usually fixes it.'}</p>
        </div>

        <div className="error-actions">
          {!missing && (
            <button type="button" className="error-primary" onClick={() => window.location.reload()}>
              <FiRefreshCw /> Reload
            </button>
          )}
          <Link className={missing ? 'error-primary' : undefined} to="/games">
            <FaGamepad /> Gaming
          </Link>
          <Link to="/tech">
            <FiCpu /> Tech
          </Link>
        </div>
      </div>
    </section>
  );
};

export default ErrorPage;
