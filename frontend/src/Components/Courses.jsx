import { Link } from 'react-router-dom';
import './CoursesSection.css';

const courses = [
  {
    title: 'Browse Courses',
    icon: 'fas fa-book-open',
    description: 'Explore structured courses with lectures, video, and notes — like a real learning platform.',
    color: 'var(--primary-color)',
    link: '/courses'
  },
  {
    title: 'Teach on SkillSwap',
    icon: 'fas fa-user-tie',
    description: 'Mentors can create professional courses and manage lectures from one panel.',
    color: 'var(--secondary-color)',
    link: '/courses/mentor'
  }
];

const Courses = () => (
  <section className="courses-section" aria-label="Courses">
    <h2 className="courses-title">Learning</h2>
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

