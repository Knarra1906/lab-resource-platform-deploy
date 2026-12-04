import { Link, Outlet } from 'react-router-dom'
import Navbar from '../components/Navbar'
import { useAuth } from '../context/AuthContext'

const currentYear = new Date().getFullYear()

export default function MainLayout() {
  const { isAuthenticated } = useAuth()

  return (
    <div className="app-layout">
      <Navbar />

      <div className="app-content-wrapper">
        <main className="app-main">
          <Outlet />
        </main>

        <footer className="app-footer">
          <p>
            © {currentYear} OptiLab.
            <span> Smarter laboratory resource management.</span>
            {isAuthenticated && (
              <>
                {' · '}
                <Link to="/feedback" className="footer-feedback-link">
                  Share Feedback
                </Link>
              </>
            )}
          </p>
        </footer>
      </div>
    </div>
  )
}
