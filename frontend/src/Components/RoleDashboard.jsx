import { useEffect } from 'react';
import { useNavigate } from 'react-router-dom';

const RoleDashboard = () => {
  const navigate = useNavigate();

  useEffect(() => {
    const token = localStorage.getItem('token');
    const user = JSON.parse(localStorage.getItem('user'));

    // If no token or user info, redirect to login
    if (!token || !user) {
      navigate('/login', { replace: true });
      return;
    }

    // Redirect based on role
    switch (user.role) {
      case 'student':
        navigate('/student-dashboard', { replace: true });
        break;
      case 'mentor':
        navigate('/mentor-dashboard', { replace: true });
        break;
      case 'client':
        navigate('/client-dashboard', { replace: true });
        break;
      default:
        navigate('/', { replace: true });
        break;
    }
  }, [navigate]);

  return (
    <div style={{
      display: 'flex',
      justifyContent: 'center',
      alignItems: 'center',
      minHeight: '100vh',
      background: 'var(--light-gray)'
    }}>
      <p>Redirecting to your dashboard...</p>
    </div>
  );
};

export default RoleDashboard;

