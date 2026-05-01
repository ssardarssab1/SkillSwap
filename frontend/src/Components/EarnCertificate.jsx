import React from 'react';
import './EarnCertificate.css';

const EarnCertificate = () => {
  return (
    <div className="earn-certificate-page">
      <div className="certificate-hero">
        <h1>Earn Your Certificate</h1>
        <p>Showcase your skills and achievements with verified certificates</p>
      </div>

      <div className="certificate-content">
        <section className="certificate-section">
          <div className="section-icon">
            <i className="fas fa-certificate"></i>
          </div>
          <h2>What is a Certificate?</h2>
          <p>
            A SkillSwap Certificate is an official recognition of your learning achievements 
            and skill development on our platform. These certificates validate your expertise 
            and commitment to continuous learning, making them valuable additions to your 
            professional portfolio, resume, or LinkedIn profile.
          </p>
          <div className="certificate-benefits">
            <div className="benefit-item">
              <i className="fas fa-check-circle"></i>
              <span>Industry-recognized credential</span>
            </div>
            <div className="benefit-item">
              <i className="fas fa-check-circle"></i>
              <span>Verifiable and shareable</span>
            </div>
            <div className="benefit-item">
              <i className="fas fa-check-circle"></i>
              <span>Boost your career prospects</span>
            </div>
            <div className="benefit-item">
              <i className="fas fa-check-circle"></i>
              <span>Demonstrate real-world skills</span>
            </div>
          </div>
        </section>

        <section className="certificate-section">
          <div className="section-icon">
            <i className="fas fa-route"></i>
          </div>
          <h2>How to Earn a Certificate</h2>
          <p>Follow these steps to earn your SkillSwap Certificate:</p>
          
          <div className="steps-container">
            <div className="step-card">
              <div className="step-number">1</div>
              <h3>Enroll in a Course</h3>
              <p>Choose from our wide range of courses across various skill domains. Browse both free and paid courses that match your learning goals.</p>
            </div>

            <div className="step-card">
              <div className="step-number">2</div>
              <h3>Complete All Modules</h3>
              <p>Work through all course modules, watching videos, reading materials, and completing hands-on exercises. Engage with mentors and peers.</p>
            </div>

            <div className="step-card">
              <div className="step-number">3</div>
              <h3>Submit Projects</h3>
              <p>Apply your knowledge by completing practical projects. Your work will be reviewed by experienced mentors who provide constructive feedback.</p>
            </div>

            <div className="step-card">
              <div className="step-number">4</div>
              <h3>Pass Assessments</h3>
              <p>Demonstrate your mastery through quizzes, assignments, and final assessments. A minimum passing score of 70% is required.</p>
            </div>

            <div className="step-card">
              <div className="step-number">5</div>
              <h3>Receive Your Certificate</h3>
              <p>Upon successful completion, your certificate will be automatically generated and available for download in your dashboard.</p>
            </div>
          </div>
        </section>

        <section className="certificate-section requirements-section">
          <div className="section-icon">
            <i className="fas fa-clipboard-check"></i>
          </div>
          <h2>Requirements & Eligibility</h2>
          
          <div className="requirements-grid">
            <div className="requirement-card">
              <h3>Minimum Requirements</h3>
              <ul>
                <li><i className="fas fa-user-check"></i> Active SkillSwap account</li>
                <li><i className="fas fa-book-open"></i> Course enrollment</li>
                <li><i className="fas fa-percentage"></i> 100% module completion</li>
                <li><i className="fas fa-tasks"></i> All assignments submitted</li>
                <li><i className="fas fa-chart-line"></i> Minimum 70% assessment score</li>
              </ul>
            </div>

            <div className="requirement-card">
              <h3>Timeline</h3>
              <ul>
                <li><i className="fas fa-clock"></i> Self-paced learning (most courses)</li>
                <li><i className="fas fa-calendar-alt"></i> 4-12 weeks typical duration</li>
                <li><i className="fas fa-redo"></i> Unlimited retakes on assessments</li>
                <li><i className="fas fa-infinity"></i> Lifetime access to materials</li>
              </ul>
            </div>

            <div className="requirement-card">
              <h3>Certificate Features</h3>
              <ul>
                <li><i className="fas fa-shield-alt"></i> Unique verification code</li>
                <li><i className="fas fa-download"></i> PDF download available</li>
                <li><i className="fas fa-share-alt"></i> Social media sharing</li>
                <li><i className="fas fa-link"></i> LinkedIn integration</li>
              </ul>
            </div>
          </div>
        </section>

        <section className="certificate-section outcomes-section">
          <div className="section-icon">
            <i className="fas fa-trophy"></i>
          </div>
          <h2>Outcomes & Benefits</h2>
          
          <div className="outcomes-grid">
            <div className="outcome-card">
              <i className="fas fa-briefcase"></i>
              <h3>Career Advancement</h3>
              <p>Stand out to employers with verified credentials that demonstrate your commitment to professional development.</p>
            </div>

            <div className="outcome-card">
              <i className="fas fa-network-wired"></i>
              <h3>Professional Network</h3>
              <p>Connect with fellow certificate holders and expand your professional network within your skill domain.</p>
            </div>

            <div className="outcome-card">
              <i className="fas fa-brain"></i>
              <h3>Proven Expertise</h3>
              <p>Validate your skills with tangible proof that you've mastered specific competencies through practical application.</p>
            </div>

            <div className="outcome-card">
              <i className="fas fa-chart-bar"></i>
              <h3>Portfolio Enhancement</h3>
              <p>Add certificates to your portfolio, website, or professional profiles to showcase your continuous learning journey.</p>
            </div>
          </div>
        </section>

        <section className="cta-section">
          <h2>Ready to Start Your Journey?</h2>
          <p>Explore our courses and begin earning certificates today</p>
          <div className="cta-buttons">
            <a href="/courses?type=free" className="btn btn-primary">Browse Free Courses</a>
            <a href="/courses?type=paid" className="btn btn-secondary">Explore Premium Courses</a>
          </div>
        </section>
      </div>
    </div>
  );
};

export default EarnCertificate;

