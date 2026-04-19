import './Home.css';
import { Link } from 'react-router-dom';
import Courses from './Courses';

const Home = () => {
  const features = [
    {
      title: 'Project Management',
      description: 'Upload, assign, submit, review, and complete projects with a clear workflow.',
      icon: 'fa-solid fa-diagram-project',
    },
    {
      title: 'Mentor Guidance',
      description: 'Mentors oversee progress, request revisions, and approve final delivery.',
      icon: 'fa-solid fa-user-tie',
    },
    {
      title: 'Student Collaboration',
      description: 'Students receive assignments, submit work, and communicate in-context.',
      icon: 'fa-solid fa-people-group',
    },
    {
      title: 'Secure Payments',
      description: 'Track payment status and unlock final files after completion milestones.',
      icon: 'fa-solid fa-shield-halved',
    },
    {
      title: 'Real-time Chat',
      description: 'Keep conversations organized per project with timestamps and history.',
      icon: 'fa-regular fa-comments',
    },
  ];

  const howItWorks = [
    { step: '1', title: 'Client uploads project', description: 'Define requirements, skills, deadline, and budget.' },
    { step: '2', title: 'Mentor assigns student', description: 'Mentors select students and guide execution.' },
    { step: '3', title: 'Student completes work', description: 'Students submit deliverables and iterate on feedback.' },
    { step: '4', title: 'Payment & delivery', description: 'Payment is completed and final files are unlocked.' },
  ];

  const roles = [
    {
      title: 'Client',
      description: 'Post projects, track progress, and receive final deliverables.',
      icon: 'fa-solid fa-briefcase',
      to: '/register?role=client',
    },
    {
      title: 'Mentor',
      description: 'Assign students, review submissions, and ensure quality outcomes.',
      icon: 'fa-solid fa-chalkboard-user',
      to: '/register?role=mentor',
    },
    {
      title: 'Student',
      description: 'Work on real projects, learn fast, and build a verified portfolio.',
      icon: 'fa-solid fa-graduation-cap',
      to: '/register?role=student',
    },
  ];

  return (
    <div className="landing">
      {/* HERO */}
      <section className="landing-hero">
        <div className="landing-hero-bg" aria-hidden="true" />
        <div className="landing-hero-inner container">
          <div className="landing-hero-left">
            <div className="landing-eyebrow">SkillSwap Platform</div>
            <h1 className="landing-title">Connect Clients, Mentors, and Students in One Smart Platform</h1>
            <p className="landing-subtitle">
              A streamlined project workflow with collaboration, mentor review, secure payments, and messaging—built for
              modern learning and delivery.
            </p>

            <div className="landing-cta-row">
              <Link to="/register" className="btn btn-gradient btn-lg">Get Started</Link>
              <Link to="/login" className="btn btn-outline btn-lg">Login</Link>
              <Link to="/projects" className="btn btn-secondary btn-lg">Explore Projects</Link>
            </div>

            <div className="landing-trust">
              <div className="trust-item">
                <span className="trust-dot" /> Structured workflow
              </div>
              <div className="trust-item">
                <span className="trust-dot" /> Role-based dashboards
              </div>
              <div className="trust-item">
                <span className="trust-dot" /> Project-focused communication
              </div>
            </div>
          </div>

          <div className="landing-hero-right" aria-hidden="true">
            <div className="hero-media">
              <img
                src="/images/hero/hero-mentor-student.jpg"
                alt=""
                className="hero-image"
                loading="eager"
              />
              <div className="hero-media-overlay" />
              <div className="hero-floating-card hero-card-1">
                <div className="hero-card-title">Workflow</div>
                <div className="hero-card-body">Upload → Assign → Submit → Review → Pay → Complete</div>
              </div>
              <div className="hero-floating-card hero-card-2">
                <div className="hero-card-title">Collaboration</div>
                <div className="hero-card-body">Chat, files, progress—kept in one place.</div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* FEATURES */}
      <section className="landing-section">
        <div className="container">
          <div className="landing-section-header">
            <h2 className="section-title">Features built for real delivery</h2>
            <p className="section-subtitle">Everything you need to manage projects end-to-end across roles.</p>
          </div>

          <div className="landing-grid">
            {features.map((item) => (
              <div key={item.title} className="landing-card">
                <div className="landing-card-icon">
                  <i className={item.icon} aria-hidden="true" />
                </div>
                <h3 className="landing-card-title">{item.title}</h3>
                <p className="landing-card-text">{item.description}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* COURSES (Restored) */}
      <section className="landing-section">
        <div className="container">
          <Courses />
        </div>
      </section>

      {/* HOW IT WORKS */}
      <section className="landing-section landing-section-alt">
        <div className="container">
          <div className="landing-section-header">
            <h2 className="section-title">How it works</h2>
            <p className="section-subtitle">A simple flow that keeps everyone aligned.</p>
          </div>

          <div className="landing-steps">
            {howItWorks.map((item) => (
              <div key={item.step} className="landing-step">
                <div className="landing-step-number">{item.step}</div>
                <div>
                  <div className="landing-step-title">{item.title}</div>
                  <div className="landing-step-desc">{item.description}</div>
                </div>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* ROLES */}
      <section className="landing-section" id="roles">
        <div className="container">
          <div className="landing-section-header">
            <h2 className="section-title">Built for every role</h2>
            <p className="section-subtitle">Choose how you want to participate—clients, mentors, or students.</p>
          </div>

          <div className="landing-roles">
            {roles.map((role) => (
              <Link key={role.title} to={role.to} className="landing-role">
                <div className="landing-role-icon">
                  <i className={role.icon} aria-hidden="true" />
                </div>
                <div className="landing-role-body">
                  <div className="landing-role-title">{role.title}</div>
                  <div className="landing-role-desc">{role.description}</div>
                </div>
                <div className="landing-role-cta" aria-hidden="true">→</div>
              </Link>
            ))}
          </div>

          <div className="landing-auth-hint">
            Already have an account? <Link to="/login">Login here</Link>
          </div>
        </div>
      </section>

      {/* FINAL CTA */}
      <section className="landing-cta">
        <div className="container">
          <div className="landing-cta-surface">
            <div>
              <h2 className="landing-cta-title">Start your journey today</h2>
              <p className="landing-cta-text">Create an account and move your next project from idea to delivery.</p>
            </div>
            <Link to="/register" className="btn btn-gradient btn-lg">Get Started</Link>
          </div>
        </div>
      </section>
    </div>
  );
};
export default Home;

