import { Link } from 'react-router-dom';
import MiniProjectSection from './MiniProjectSection';

const isMiniProjectConfigured = (miniProject) => {
  if (!miniProject) return false;
  const title = String(miniProject.title || '').trim();
  const description = String(miniProject.description || '').trim();
  const durationHours = Number(miniProject.durationHours || 0);
  return Boolean(title && description && durationHours > 0);
};

const TestResult = ({ result, onRetake, courseId, test }) => {
  if (!result) return null;

  const passed = Boolean(result.passed);
  const percent = Number(result.percent ?? 0);
  const score = Number(result.score ?? 0);
  const total = Number(result.totalQuestions ?? 0);
  const passingMarks = Number(result.passingMarks ?? 60);
  const miniProjectEnabled = isMiniProjectConfigured(test?.miniProject);

  return (
    <section className="course-panel" aria-label="Test result">
      <h1 style={{ marginTop: 0 }}>Test Result</h1>

      <div style={{ display: 'flex', gap: '0.75rem', flexWrap: 'wrap', alignItems: 'center' }}>
        <span
          className="course-status-badge"
          style={{
            background: passed ? 'rgba(22,163,74,0.16)' : 'rgba(185,28,28,0.12)',
            borderColor: passed ? 'rgba(22,163,74,0.32)' : 'rgba(185,28,28,0.25)',
            color: passed ? 'var(--success-color)' : 'var(--danger-color)'
          }}
        >
          {passed ? 'PASS' : 'FAIL'}
        </span>
        <div className="helper-text">Score: <strong>{score}/{total}</strong></div>
        <div className="helper-text">Percent: <strong>{percent}%</strong></div>
        <div className="helper-text">Passing Marks: <strong>{passingMarks}%</strong></div>
      </div>

      {passed ? (
        <div className="helper-text" style={{ marginTop: '0.75rem' }}>
          {miniProjectEnabled
            ? 'Phase 1 passed. Complete the mini project (Phase 2) to unlock earning phase.'
            : 'Earning phase unlocked. You can now work on projects.'}
        </div>
      ) : (
        <div className="helper-text" style={{ marginTop: '0.75rem' }}>
          You didn’t reach the passing marks. You can retake the test.
        </div>
      )}

      <div className="course-actions" style={{ marginTop: '1rem' }}>
        <Link className="btn-secondary-soft" to={`/courses/${courseId}/learn`}>
          Back to Learning
        </Link>
        {passed && !miniProjectEnabled ? (
          <Link className="btn-primary-soft" to="/student-dashboard">
            Go to Earning Phase
          </Link>
        ) : !passed ? (
          <button type="button" className="btn-primary-soft" onClick={onRetake}>
            Retake Test
          </button>
        ) : null}
      </div>

      {passed && miniProjectEnabled ? <MiniProjectSection courseId={courseId} /> : null}
    </section>
  );
};

export default TestResult;
