import React from 'react';
import './SkillExchange.css';

const SkillExchange = () => {
  return (
    <div className="skill-exchange-page">
      <div className="skill-exchange-hero">
        <h1>Skill Exchange</h1>
        <p>Share your expertise and learn from others through collaborative project work</p>
      </div>

      <div className="skill-exchange-content">
        <section className="exchange-section">
          <div className="section-icon">
            <i className="fas fa-exchange-alt"></i>
          </div>
          <h2>What is Skill Exchange?</h2>
          <p>
            Skill Exchange is a collaborative platform feature where students, mentors, and clients 
            work together on real-world projects. It's a dynamic ecosystem where skills are shared, 
            knowledge is exchanged, and everyone grows through practical experience. Whether you're 
            a student looking to apply your learning, a mentor guiding others, or a client seeking 
            talented individuals for your projects, Skill Exchange creates meaningful connections.
          </p>
        </section>

        <section className="exchange-section">
          <div className="section-icon">
            <i className="fas fa-upload"></i>
          </div>
          <h2>How to Upload Your Project</h2>
          <p>Share your project with the community and find the right talent:</p>
          
          <div className="upload-steps">
            <div className="upload-step">
              <div className="step-number">1</div>
              <div className="step-content">
                <h3>Create an Account</h3>
                <p>Sign up as a Client to post projects or as a Mentor to guide students through project work.</p>
              </div>
            </div>

            <div className="upload-step">
              <div className="step-number">2</div>
              <div className="step-content">
                <h3>Navigate to Project Portal</h3>
                <p>Click on the "Projects" menu and select "Upload Project" to begin.</p>
              </div>
            </div>

            <div className="upload-step">
              <div className="step-number">3</div>
              <div className="step-content">
                <h3>Fill Project Details</h3>
                <p>Provide comprehensive information including title, description, required skills, budget, and deadline.</p>
              </div>
            </div>

            <div className="upload-step">
              <div className="step-number">4</div>
              <div className="step-content">
                <h3>Set Requirements</h3>
                <p>Specify skill levels, experience needed, and any special requirements for the project.</p>
              </div>
            </div>

            <div className="upload-step">
              <div className="step-number">5</div>
              <div className="step-content">
                <h3>Submit for Review</h3>
                <p>Your project will be reviewed by our team to ensure quality and clarity before being made available to the community.</p>
              </div>
            </div>
          </div>
        </section>

        <section className="exchange-section interaction-section">
          <div className="section-icon">
            <i className="fas fa-users-cog"></i>
          </div>
          <h2>How Mentors & Students Interact</h2>
          
          <div className="interaction-grid">
            <div className="interaction-card">
              <div className="card-icon mentor-icon">
                <i className="fas fa-chalkboard-teacher"></i>
              </div>
              <h3>Mentor's Role</h3>
              <ul>
                <li><i className="fas fa-check"></i> Browse and select projects from the project portal</li>
                <li><i className="fas fa-check"></i> Assign projects to students based on skill level</li>
                <li><i className="fas fa-check"></i> Provide guidance, feedback, and code reviews</li>
                <li><i className="fas fa-check"></i> Monitor progress and milestone completion</li>
                <li><i className="fas fa-check"></i> Evaluate final submissions and provide grades</li>
                <li><i className="fas fa-check"></i> Communicate with clients about project status</li>
              </ul>
            </div>

            <div className="interaction-card">
              <div className="card-icon student-icon">
                <i className="fas fa-user-graduate"></i>
              </div>
              <h3>Student's Role</h3>
              <ul>
                <li><i className="fas fa-check"></i> Receive project assignments from mentors</li>
                <li><i className="fas fa-check"></i> Work on real-world projects to build skills</li>
                <li><i className="fas fa-check"></i> Submit work for mentor review and feedback</li>
                <li><i className="fas fa-check"></i> Collaborate with other students on team projects</li>
                <li><i className="fas fa-check"></i> Update progress regularly in the dashboard</li>
                <li><i className="fas fa-check"></i> Build portfolio through completed projects</li>
              </ul>
            </div>

            <div className="interaction-card">
              <div className="card-icon client-icon">
                <i className="fas fa-briefcase"></i>
              </div>
              <h3>Client's Role</h3>
              <ul>
                <li><i className="fas fa-check"></i> Post projects with clear requirements</li>
                <li><i className="fas fa-check"></i> Review applications from mentors</li>
                <li><i className="fas fa-check"></i> Track project progress through the dashboard</li>
                <li><i className="fas fa-check"></i> Communicate expectations and provide feedback</li>
                <li><i className="fas fa-check"></i> Review final deliverables</li>
                <li><i className="fas fa-check"></i> Rate and review completed work</li>
              </ul>
            </div>
          </div>
        </section>

        <section className="exchange-section criteria-section">
          <div className="section-icon">
            <i className="fas fa-clipboard-check"></i>
          </div>
          <h2>Project Acceptance Criteria</h2>
          <p>To ensure quality and fairness, all projects must meet these standards:</p>
          
          <div className="criteria-grid">
            <div className="criteria-card">
              <i className="fas fa-align-left"></i>
              <h3>Clear Description</h3>
              <p>Projects must have detailed descriptions outlining objectives, scope, and expected outcomes.</p>
            </div>

            <div className="criteria-card">
              <i className="fas fa-tools"></i>
              <h3>Defined Skills</h3>
              <p>Required technical skills and experience levels must be clearly specified.</p>
            </div>

            <div className="criteria-card">
              <i className="fas fa-calendar-check"></i>
              <h3>Realistic Timeline</h3>
              <p>Deadlines should be achievable and provide adequate time for quality work.</p>
            </div>

            <div className="criteria-card">
              <i className="fas fa-dollar-sign"></i>
              <h3>Fair Compensation</h3>
              <p>Budget should be appropriate for the work scope (if applicable).</p>
            </div>

            <div className="criteria-card">
              <i className="fas fa-shield-alt"></i>
              <h3>Community Guidelines</h3>
              <p>Projects must align with our community standards and ethical practices.</p>
            </div>

            <div className="criteria-card">
              <i className="fas fa-graduation-cap"></i>
              <h3>Learning Value</h3>
              <p>Projects should provide educational value and skill development opportunities.</p>
            </div>
          </div>
        </section>

        <section className="exchange-section process-section">
          <div className="section-icon">
            <i className="fas fa-route"></i>
          </div>
          <h2>The Skill Exchange Process</h2>
          
          <div className="process-timeline">
            <div className="timeline-item">
              <div className="timeline-dot"></div>
              <div className="timeline-content">
                <h3>Project Posted</h3>
                <p>Client uploads project with details and requirements</p>
              </div>
            </div>

            <div className="timeline-item">
              <div className="timeline-dot"></div>
              <div className="timeline-content">
                <h3>Review & Approval</h3>
                <p>Platform team reviews project for quality and compliance</p>
              </div>
            </div>

            <div className="timeline-item">
              <div className="timeline-dot"></div>
              <div className="timeline-content">
                <h3>Mentor Selection</h3>
                <p>Mentors browse projects and select ones matching their expertise</p>
              </div>
            </div>

            <div className="timeline-item">
              <div className="timeline-dot"></div>
              <div className="timeline-content">
                <h3>Student Assignment</h3>
                <p>Mentors assign projects to qualified students</p>
              </div>
            </div>

            <div className="timeline-item">
              <div className="timeline-dot"></div>
              <div className="timeline-content">
                <h3>Active Development</h3>
                <p>Students work on projects with mentor guidance</p>
              </div>
            </div>

            <div className="timeline-item">
              <div className="timeline-dot"></div>
              <div className="timeline-content">
                <h3>Review & Feedback</h3>
                <p>Regular check-ins, code reviews, and progress updates</p>
              </div>
            </div>

            <div className="timeline-item">
              <div className="timeline-dot"></div>
              <div className="timeline-content">
                <h3>Final Submission</h3>
                <p>Completed work is submitted for final review</p>
              </div>
            </div>

            <div className="timeline-item">
              <div className="timeline-dot"></div>
              <div className="timeline-content">
                <h3>Completion & Recognition</h3>
                <p>Project marked complete, certificates awarded, feedback exchanged</p>
              </div>
            </div>
          </div>
        </section>

        <section className="exchange-section value-section">
          <div className="section-icon">
            <i className="fas fa-star"></i>
          </div>
          <h2>Value for All Users</h2>
          
          <div className="value-grid">
            <div className="value-card">
              <i className="fas fa-graduation-cap"></i>
              <h3>For Students</h3>
              <ul>
                <li>Gain real-world project experience</li>
                <li>Build a professional portfolio</li>
                <li>Receive expert mentorship</li>
                <li>Earn certificates and recognition</li>
                <li>Develop industry-relevant skills</li>
              </ul>
            </div>

            <div className="value-card">
              <i className="fas fa-chalkboard-teacher"></i>
              <h3>For Mentors</h3>
              <ul>
                <li>Share knowledge and give back</li>
                <li>Work on diverse projects</li>
                <li>Build your reputation</li>
                <li>Earn through quality guidance</li>
                <li>Expand professional network</li>
              </ul>
            </div>

            <div className="value-card">
              <i className="fas fa-business-time"></i>
              <h3>For Clients</h3>
              <ul>
                <li>Access talented individuals</li>
                <li>Cost-effective solutions</li>
                <li>Quality-assured work</li>
                <li>Support learning community</li>
                <li>Find future hires</li>
              </ul>
            </div>
          </div>
        </section>

        <section className="cta-section">
          <h2>Ready to Exchange Skills?</h2>
          <p>Join our thriving community and start your skill exchange journey today</p>
          <div className="cta-buttons">
            <a href="/projects" className="btn btn-primary">Browse Projects</a>
            <a href="/projects/upload" className="btn btn-secondary">Upload a Project</a>
            <a href="/register" className="btn btn-tertiary">Join Community</a>
          </div>
        </section>
      </div>
    </div>
  );
};

export default SkillExchange;

