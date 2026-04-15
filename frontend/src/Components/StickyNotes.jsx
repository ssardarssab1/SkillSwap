import React, { useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import './StickyNotes.css';

const StickyNotes = () => {
  const navigate = useNavigate();

  // Check if user is logged in (you can replace this with actual auth check)
  const isLoggedIn = () => {
    // Check localStorage, context, or your auth state
    return localStorage.getItem('isLoggedIn') === 'true';
  };

  const handleLearnAndShare = () => {
    if (isLoggedIn()) {
      // Redirect to courses or learning pages
      navigate('/courses/unpaid');
    } else {
      // Redirect to signup/register page
      navigate('/register');
    }
  };

  const handleSkillExchange = () => {
    navigate('/skill-exchange');
  };

  const handleEarnCertificate = () => {
    navigate('/earn-certificate');
  };

  useEffect(() => {
    const handleScroll = () => {
       console.log("scrolling...");
      const wrapper = document.querySelector('.sticky-notes-wrapper');
      if (!wrapper) return;

      // 👇 Change this number to control when the small notes disappear
      const scrollThreshold = 900; // increase = disappear later, decrease = disappear sooner

      if (window.scrollY > scrollThreshold) {
        wrapper.classList.add('scrolled');
      } else {
        wrapper.classList.remove('scrolled');
      }
    };

    // Attach scroll listener
    window.addEventListener('scroll', handleScroll);

    // Cleanup when component unmounts
    return () => window.removeEventListener('scroll', handleScroll);
  }, []);

  return (
    <section className="sticky-notes-section">
      {/* Left decorative icons */}
      <div className="decoration-left">
        <div className="decoration-icon">
          <i className="fas fa-lightbulb"></i>
        </div>
        <div className="decoration-icon">
          <i className="fas fa-users"></i>
        </div>
        <div className="decoration-icon">
          <i className="fas fa-rocket"></i>
        </div>
      </div>

      {/* Sticky Notes */}
      <div className="sticky-notes-wrapper">
        {/* Instruction Label with Lock Icon */}
        <div className="notes-instruction-label">
          <i className="fas fa-lock"></i>
          <span>Click on any of the 3 notes to view detailed information.</span>
        </div>

        <button 
          className="sticky-note small-note left-note" 
          onClick={handleSkillExchange}
          aria-label="Learn about Skill Exchange"
        >
          <span>Skill Exchange</span>
        </button>

        <button 
          className="sticky-note large-note" 
          onClick={handleLearnAndShare}
          aria-label="Start Learning and Sharing"
        >
          <span>Learn & Share</span>
        </button>

        <button 
          className="sticky-note small-note right-note" 
          onClick={handleEarnCertificate}
          aria-label="Learn how to earn certificates"
        >
          <span>Earn Certificates</span>
        </button>
      </div>

      {/* Right decorative icons */}
      <div className="decoration-right">
        <div className="decoration-icon">
          <i className="fas fa-graduation-cap"></i>
        </div>
        <div className="decoration-icon">
          <i className="fas fa-handshake"></i>
        </div>
        <div className="decoration-icon">
          <i className="fas fa-trophy"></i>
        </div>
      </div>
    </section>
  );
};

export default StickyNotes;

