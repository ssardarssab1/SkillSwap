import { useEffect, useState } from 'react';
import { Link, useNavigate, useLocation } from 'react-router-dom';
import './Navbar.css';

const Navbar = () => {
  const [isOpen, setIsOpen] = useState(false);
  const [userRole, setUserRole] = useState(null);
  const navigate = useNavigate();
  const location = useLocation();

  useEffect(() => {
    const storedUser = localStorage.getItem('user');
    if (!storedUser) {
      setUserRole(null);
      return;
    }

    try {
      const user = JSON.parse(storedUser);
      setUserRole(user?.role || null);
    } catch (error) {
      setUserRole(null);
    }
  }, [location.pathname]);

  const logout = () => {
    localStorage.removeItem('token');
    localStorage.removeItem('user');
    setUserRole(null);
    navigate('/login', { replace: true });
  };

  return (
    <nav className="navbar">
      <div className="navbar-brand">
        <Link to="/" className="logo">Skill Swap</Link>
      </div>

      {/* Mobile menu button */}
      <button className="mobile-menu" onClick={() => setIsOpen(!isOpen)}>
        <span className={`hamburger ${isOpen ? 'active' : ''}`}></span>
      </button>

      {/* Navigation links */}
      <div className={`navbar-links ${isOpen ? 'active' : ''}`}>
        <Link to="/" className="nav-link">Home</Link>
        <Link to="/about" className="nav-link">About</Link>
        <Link to="/mentors" className="nav-link">Explore Mentors</Link>
        <Link to="/projects" className="nav-link">Projects</Link>
        <Link to="/contact" className="nav-link">Contact</Link>

        {/* Role-based Navigation */}
        {userRole === 'mentor' && (
          <>
            <Link to="/mentor-dashboard" className="nav-link dashboard-link">
              <i className="fas fa-th-large"></i> My Dashboard
            </Link>
            <Link to="/projects/upload" className="nav-link action-link">
              <i className="fas fa-plus"></i> Post Project
            </Link>
          </>
        )}
        {userRole === 'student' && (
          <Link to="/student-dashboard" className="nav-link dashboard-link">
            <i className="fas fa-th-large"></i> My Projects
          </Link>
        )}
        {userRole === 'client' && (
          <>
            <Link to="/client-dashboard" className="nav-link dashboard-link">
              <i className="fas fa-th-large"></i> My Dashboard
            </Link>
            <Link to="/projects/upload" className="nav-link action-link">
              <i className="fas fa-plus"></i> Post Project
            </Link>
          </>
        )}

        {/* Auth Links */}
        {!userRole ? (
          <>
            <Link to="/login" className="nav-link login-btn">Login</Link>
            <Link to="/register" className="nav-link register-btn">Sign Up</Link>
          </>
        ) : (
          <button className="nav-link logout-btn" onClick={logout}>Logout</button>
        )}
      </div>
    </nav>
  );
};

export default Navbar;

