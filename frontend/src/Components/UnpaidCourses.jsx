import { useState } from 'react';
import { Link } from 'react-router-dom';
import DummyCourses from './DummyCourses';
import './CoursesSection.css';

const UnpaidCourses = () => {
  const [signedIn, setSignedIn] = useState(false);

  if (!signedIn) {
    return (
      <div className="courses-access">
        <h2>Unpaid Courses</h2>
        <p>Please <Link to="/login">Sign In</Link> or <Link to="/register">Sign Up</Link> to access free courses.</p>
        <button className="auth-button" onClick={() => setSignedIn(true)}>Simulate Sign In</button>
      </div>
    );
  }

  return (
    <div className="courses-access">
      <h2>Unpaid Courses</h2>
      <DummyCourses type="unpaid" />
    </div>
  );
};

export default UnpaidCourses;

