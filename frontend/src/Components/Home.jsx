import './Home.css';
import StickyNotes from './StickyNotes';
import About from './About';
import Courses from './Courses';
import Product from './Product';
import Resources from './Resources';
import Contact from './Contact';
import { useEffect } from 'react';
import { Link } from 'react-router-dom';

const Home = () => {
  const handleGetStarted = () => {
    document.getElementById('contact-section').scrollIntoView({ behavior: 'smooth' });
  };

  useEffect(() => {
    const wrapper = document.querySelector('.sticky-notes-wrapper');
    const onScroll = () => {
      if (!wrapper) return;
      const rect = wrapper.getBoundingClientRect();
      
      if (rect.top < window.innerHeight * 0.2) {
        wrapper.classList.add('scrolled');
      } else {
        wrapper.classList.remove('scrolled');
      }
      
      if (rect.bottom < window.innerHeight * 0.2) {
        wrapper.classList.add('scrolled-large');
      } else {
        wrapper.classList.remove('scrolled-large');
      }
    };
    window.addEventListener('scroll', onScroll);
    return () => window.removeEventListener('scroll', onScroll);
  }, []);

  return (
    <div className="home">
      {/* Hero Section */}
      <section className="hero">
        <div className="hero-container">
          <div className="hero-content">
            <div className="hero-brand">
              <h1>Skill Swap</h1>
            </div>
            <div className="hero-text">
              <h2>Connect, Learn, and Grow with a Vibrant Community</h2>
              <p>Exchange skills and knowledge with passionate mentors and learners. Unlock new opportunities and earn recognition for your achievements through our innovative skill-sharing platform.</p>
              
              {/* Role Selection Buttons */}
              <div className="role-selection">
                <h3>What brings you here?</h3>
                <div className="role-buttons">
                  <Link to="/register?role=client" className="role-btn client-role">
                    <i className="fas fa-briefcase"></i>
                    <span>Post a Project</span>
                    <small>I have projects to assign</small>
                  </Link>
                  <Link to="/register?role=mentor" className="role-btn mentor-role">
                    <i className="fas fa-chalkboard-user"></i>
                    <span>Become a Mentor</span>
                    <small>I want to guide students</small>
                  </Link>
                  <Link to="/register?role=student" className="role-btn student-role">
                    <i className="fas fa-graduation-cap"></i>
                    <span>Join as Student</span>
                    <small>I want to learn & grow</small>
                  </Link>
                </div>
                <p className="existing-user">Already have an account? <Link to="/login" className="login-link">Sign In</Link></p>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Sticky Notes Section */}
      <StickyNotes />

      {/* About Section */}
      <About />

      {/* Courses Section */}
      <Courses />

      {/* Product Section */}
      <Product />

      {/* Resources Section */}
      <Resources />

      {/* Contact Section */}
      <Contact />
    </div>
  );
};
export default Home;

