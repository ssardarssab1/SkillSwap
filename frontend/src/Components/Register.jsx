import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import api from '../lib/api';
import './Register.css';

const Register = () => {
  const navigate = useNavigate();

  const [role, setRole] = useState('student');
  const [formData, setFormData] = useState({
    name: '',
    email: '',
    password: '',
    expertise: ''
  });

  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  const handleChange = (e) => {
    setFormData({
      ...formData,
      [e.target.name]: e.target.value
    });
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    setLoading(true);

    try {
      const payload = {
        name: formData.name,
        email: formData.email,
        password: formData.password,
        role: role,
        expertise: role === 'mentor' ? [formData.expertise] : []
      };

      await api.post(
        '/api/auth/register',
        payload
      );

      navigate('/login');
    } catch (err) {
      setError(err.response?.data?.message || 'Registration failed');
    } finally {
      setLoading(false);
    }
  };

  const getRoleInfo = (selectedRole) => {
    const descriptions = {
      student: {
        icon: '📚',
        title: 'Student',
        description: 'Learn and grow your skills'
      },
      mentor: {
        icon: '🎓',
        title: 'Mentor',
        description: 'Guide and teach others'
      },
      client: {
        icon: '💼',
        title: 'Client',
        description: 'Post projects and hire talent'
      }
    };
    return descriptions[selectedRole];
  };

  const selectedRoleInfo = getRoleInfo(role);

  return (
    <div className="register-container">
      <div className="register-card">
        {/* Header Section */}
        <div className="register-header">
          <h1>Create Your Account</h1>
          <p className="header-subtitle">Join SkillSwap and start your journey</p>
        </div>

        {/* Role Selection Section */}
        <div className="role-selection-section">
          <h3 className="section-title">Choose Your Role</h3>
          <div className="role-selector">
            <button
              className={`role-card ${role === 'student' ? 'active' : ''}`}
              onClick={() => setRole('student')}
              type="button"
            >
              <span className="role-icon">📚</span>
              <span className="role-label">Student</span>
              <span className="role-description">Learn &amp; grow</span>
            </button>
            <button
              className={`role-card ${role === 'mentor' ? 'active' : ''}`}
              onClick={() => setRole('mentor')}
              type="button"
            >
              <span className="role-icon">🎓</span>
              <span className="role-label">Mentor</span>
              <span className="role-description">Guide others</span>
            </button>
            <button
              className={`role-card ${role === 'client' ? 'active' : ''}`}
              onClick={() => setRole('client')}
              type="button"
            >
              <span className="role-icon">💼</span>
              <span className="role-label">Client</span>
              <span className="role-description">Post projects</span>
            </button>
          </div>
          <p className="role-description-text">You are registering as a <strong>{selectedRoleInfo.title}</strong></p>
        </div>

        {/* Form Section */}
        <form onSubmit={handleSubmit} className="register-form">
          <div className="form-group">
            <label htmlFor="name">Full Name</label>
            <input
              type="text"
              id="name"
              name="name"
              placeholder="Enter your full name"
              value={formData.name}
              onChange={handleChange}
              required
            />
          </div>

          <div className="form-group">
            <label htmlFor="email">Email Address</label>
            <input
              type="email"
              id="email"
              name="email"
              placeholder="Enter your email"
              value={formData.email}
              onChange={handleChange}
              required
            />
          </div>

          <div className="form-group">
            <label htmlFor="password">Password</label>
            <input
              type="password"
              id="password"
              name="password"
              placeholder="Minimum 6 characters"
              value={formData.password}
              onChange={handleChange}
              minLength={6}
              required
            />
          </div>

          {/* Mentor-only field */}
          {role === 'mentor' && (
            <div className="form-group mentor-expertise">
              <label htmlFor="expertise">Your Expertise</label>
              <input
                type="text"
                id="expertise"
                name="expertise"
                placeholder="e.g. React, Node.js, UI Design"
                value={formData.expertise}
                onChange={handleChange}
                required
              />
              <small className="helper-text">Tell students what you specialize in</small>
            </div>
          )}

          {error && <div className="error-message">{error}</div>}

          <button type="submit" disabled={loading} className="submit-button">
            {loading ? (
              <>
                <span className="loader"></span>
                Creating Account...
              </>
            ) : (
              'Create Account'
            )}
          </button>
        </form>

        {/* Footer Section */}
        <div className="register-footer">
          <p>Already have an account? <Link to="/login">Sign in here</Link></p>
        </div>
      </div>
    </div>
  );
};

export default Register;

