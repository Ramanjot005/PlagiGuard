import { Link } from 'react-router-dom'
import PgIcon from './PgIcon.jsx'

const CURRENT_YEAR = new Date().getFullYear()

export default function Footer({ user = null }) {
  const dashboardPath = user?.role === 'instructor' ? '/instructor' : '/student'

  return (
    <footer className="pg-footer">
      <div className="pg-footer-main">
        <div className="pg-footer-brand-block">
          <div className="pg-footer-brand">
            <span className="pg-brand-icon">
              <PgIcon name="shield" size={18} />
            </span>
            <span>PlagiGuard</span>
          </div>
          <p>
            A clearer academic integrity workspace for students, researchers and instructors.
          </p>
          <div className="pg-footer-security">
            <strong>Transparent comparison</strong>
            <span>Tokenization · N-grams · Jaccard similarity · Instructor review</span>
          </div>
        </div>

        <div className="pg-footer-col">
          <div className="pg-footer-kicker">Workspace</div>
          {user ? (
            <>
              <Link to={dashboardPath}>Dashboard</Link>
              <Link to="/assignments">Assignments</Link>
              <Link to="/profile">Profile</Link>
              {user.role === 'instructor' && <Link to="/settings">Similarity Settings</Link>}
            </>
          ) : (
            <>
              <Link to="/login">Sign In</Link>
              <Link to="/register">Create Account</Link>
            </>
          )}
        </div>

        <div className="pg-footer-col">
          <div className="pg-footer-kicker">Detection Engine</div>
          <span>Text normalization</span>
          <span>N-gram tokenization</span>
          <span>Jaccard similarity</span>
          <span>Assignment-scoped checks</span>
        </div>

        <div className="pg-footer-col">
          <div className="pg-footer-kicker">Academic Roles</div>
          <span>Student submissions</span>
          <span>Instructor review</span>
          <span>Threshold controls</span>
          <span>Marking &amp; feedback</span>
        </div>
      </div>

      <div className="pg-footer-bottom">
        <span>© {CURRENT_YEAR} PlagiGuard</span>
        <span>Built for academic review · Transparent comparison</span>
      </div>
    </footer>
  )
}
