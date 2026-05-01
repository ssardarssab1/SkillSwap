import { Link } from 'react-router-dom';

const StudentProgress = ({ courseId, progress, testPassed, testLoading }) => {
  const percent = Number(progress?.percent ?? 0);
  const totalLectures = Number(progress?.totalLectures ?? 0);
  const completedCount = Number(progress?.completedCount ?? 0);
  const isCompleted = totalLectures === 0 ? true : percent >= 100;

  return (
    <section className="course-panel" aria-label="Testing phase status" style={{ marginTop: '1rem' }}>
      <h2 style={{ marginTop: 0 }}>Testing Phase</h2>
      <div className="helper-text">
        Course progress: <strong>{completedCount}/{totalLectures}</strong> ({percent}%)
      </div>

      {!isCompleted ? (
        <div className="helper-text" style={{ marginTop: '0.4rem' }}>
          Complete all lectures to unlock the test.
        </div>
      ) : testLoading ? (
        <div className="helper-text" style={{ marginTop: '0.4rem' }}>Checking test status…</div>
      ) : testPassed ? (
        <div style={{ marginTop: '0.7rem' }}>
          <div className="helper-text">
            <strong>Passed</strong> — Earning phase unlocked.
          </div>
          <div className="course-actions" style={{ marginTop: '0.75rem' }}>
            <Link className="btn-primary-soft" to="/student-dashboard">
              Go to Student Dashboard
            </Link>
          </div>
        </div>
      ) : (
        <div style={{ marginTop: '0.7rem' }}>
          <div className="helper-text">
            You’ve completed the course. Start the mentor test to unlock earning phase.
          </div>
          <div className="course-actions" style={{ marginTop: '0.75rem' }}>
            <Link className="btn-primary-soft" to={`/courses/${courseId}/test`}>
              Start Test
            </Link>
          </div>
        </div>
      )}
    </section>
  );
};

export default StudentProgress;
