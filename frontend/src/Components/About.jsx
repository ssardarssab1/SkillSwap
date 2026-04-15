import React from 'react';
import './About.css';

const About = () => (
  <section className="about" id="about-section">
    {/* About Header with Two Columns */}
    <div className="about-header">
      <div className="about-container">
        <div className="about-content">
          <div className="about-text">
            <h1>About Skill Swap</h1>
            <p>Empowering learners and mentors to exchange knowledge, build connections, and grow together in a collaborative learning environment.</p>
          </div>
        </div>
      </div>
    </div>

    {/* Mission Section */}
    <section className="mission">
      <h2>Our Mission</h2>
      <p>To create a global community where skills and knowledge flow freely between people, enabling personal and professional growth for everyone.</p>
    </section> 

    {/* Values Section */}
    <section className="values">
      <h2>Our Values</h2>
      <div className="values-grid">
        <div className="value-card">
          <h3>Community First</h3>
          <p>Building strong connections between learners and teachers</p>
        </div>
        <div className="value-card">
          <h3>Quality Learning</h3>
          <p>Ensuring high-quality educational experiences</p>
        </div>
        <div className="value-card">
          <h3>Accessibility</h3>
          <p>Making education available to everyone</p>
        </div>
      </div>
    </section>
  </section>
);

export default About;

