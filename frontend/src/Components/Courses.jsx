import { Link } from 'react-router-dom';
import './CoursesSection.css';

const courses = [
  {
    title: 'Paid Courses',
    icon: 'fas fa-money-check-alt',
    description: 'Access premium content and expert-led sessions for advanced skill development.',
    color: 'var(--primary-color)',
    link: '/courses/paid'
  },
  {
    title: 'Unpaid Courses',
    icon: 'fas fa-book-open',
    description: 'Explore a wide range of free courses and resources to learn at your own pace in skill swap.',
    color: 'var(--secondary-color)',
    link: '/courses/unpaid'
  },
  {
    title: 'Mentor Opportunities',
    icon: 'fas fa-user-tie',
    description: 'Become a mentor, share your expertise, and while building your reputation.',
    color: 'var(--secondary-color)',
    link: '/courses/mentor'
  }
];

const Courses = () => (
  <section className="courses-section" aria-label="Courses and payment options">
    <h2 className="courses-title">Courses & Opportunities</h2>
    <div className="courses-grid">
      {courses.map(course => (
        <Link
          to={course.link}
          key={course.title}
          className="course-card-link"
        >
          <div className="course-card" style={{ borderTop: `6px solid ${course.color}` }}>
            <i className={course.icon + " course-icon"} style={{ color: course.color }}></i>
            <h3>{course.title}</h3>
            <p>{course.description}</p>
          </div>
        </Link>
      ))}
    </div>
  </section>
);

export default Courses;

