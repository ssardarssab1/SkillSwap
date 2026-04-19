import { useState } from 'react';
import { Link } from 'react-router-dom';
import DummyCourses from './DummyCourses';
import './CoursesSection.css';

const PaidCourses = () => {
  const [signedIn, setSignedIn] = useState(false);
  const [paid, setPaid] = useState(false);

  if (!signedIn) {
    return (
      <div className="courses-access">
        <h2>Paid Courses</h2>
        <p>Please <Link to="/login">Sign In</Link> or <Link to="/register">Sign Up</Link> to access paid courses.</p>
        <button className="auth-button" onClick={() => setSignedIn(true)}>Simulate Sign In</button>
      </div>
    );
  }

  if (!paid) {
    return (
      <div className="courses-access">
        <h2>Paid Courses</h2>
        <p>To access paid courses, please complete payment.</p>
        <button className="auth-button" onClick={() => setPaid(true)}>Simulate Payment</button>
      </div>
    );
  }

  return (
    <div className="courses-access">
      <h2>Paid Courses</h2>
      <DummyCourses type="paid" />
    </div>
  );
};

export default PaidCourses;

