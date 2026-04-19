import './CoursesSection.css';

const dummyCourses = {
  paid: [
    { title: 'Advanced React', desc: 'Deep dive into React hooks and performance.' },
    { title: 'Fullstack Development', desc: 'Learn backend and frontend integration.' }
  ],
  unpaid: [
    { title: 'Intro to HTML', desc: 'Basics of HTML for beginners.' },
    { title: 'CSS Fundamentals', desc: 'Learn how to style web pages.' }
  ]
};

const DummyCourses = ({ type }) => (
  <div className="dummy-courses-list">
    <div className="dummy-courses-header">
      <h3>{type === 'paid' ? 'Paid Courses' : 'Unpaid Courses'}</h3>
      <span className={`course-pill ${type === 'paid' ? 'is-paid' : 'is-unpaid'}`}>
        {type === 'paid' ? 'Paid' : 'Free'}
      </span>
    </div>
    <ul>
      {dummyCourses[type].map(course => (
        <li key={course.title} className="dummy-course-item">
          <strong>{course.title}</strong>
          <p>{course.desc}</p>
          <button className="auth-button">Watch Course</button>
        </li>
      ))}
    </ul>
  </div>
);

export default DummyCourses;

