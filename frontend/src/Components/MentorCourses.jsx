import { useEffect } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import './Home.css';

const MentorCourses = () => {
  const navigate = useNavigate();

  useEffect(() => {
    const token = localStorage.getItem('token');
    const user = JSON.parse(localStorage.getItem('user') || 'null');

    if (token && user?.role === 'mentor') {
      navigate('/mentor-dashboard', { replace: true });
    }
  }, [navigate]);

  return (
    <div className="courses-access">
      <h2>Mentor Access</h2>
      <p>Please <Link to="/login">Sign In</Link> to access your mentor dashboard.</p>
    </div>
  );
};

export default MentorCourses;

