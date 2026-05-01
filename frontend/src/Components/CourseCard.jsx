import { Link } from 'react-router-dom';

const clampPercent = (value) => {
  const n = Number(value);
  if (!Number.isFinite(n)) return 0;
  return Math.max(0, Math.min(100, n));
};

const CourseCard = ({
  course,
  testResult,
  testStatusLoading,
  onGoToEarningPhase
}) => {
  const percent = clampPercent(course?.percent);
  const totalLectures = Number(course?.totalLectures ?? 0);
  const completedCount = Number(course?.completedCount ?? 0);

  const isCompleted = totalLectures === 0 ? true : percent >= 100;

  const attempted = Boolean(testResult);
  const passed = Boolean(testResult?.passed);
  const testPercent = clampPercent(testResult?.percent);

  const showStatus = isCompleted && attempted && !testStatusLoading;
  const statusKind = passed ? 'passed' : 'failed';

  const renderPrimaryAction = () => {
    if (!course?.canContinue) {
      return (
        <button type="button" className="dashboard-action-btn" disabled aria-disabled="true">
          Continue Learning
        </button>
      );
    }

    if (!isCompleted) {
      return (
        <Link to={`/courses/${course.id}/learn`} className="dashboard-action-btn">
          Continue Learning
        </Link>
      );
    }

    if (testStatusLoading) {
      return (
        <button type="button" className="dashboard-action-btn" disabled aria-disabled="true">
          Loading…
        </button>
      );
    }

    if (!attempted) {
      return (
        <Link to={`/courses/${course.id}/test`} className="dashboard-action-btn">
          Take Test
        </Link>
      );
    }

    if (!passed) {
      return (
        <Link to={`/courses/${course.id}/test`} className="dashboard-action-btn">
          Retake Test
        </Link>
      );
    }

    return (
      <button type="button" className="dashboard-action-btn" onClick={onGoToEarningPhase}>
        Go to Earning Phase
      </button>
    );
  };

  return (
    <div className="enrolled-course-card">
      <div className="course-card-top">
        <div>
          <h3 className="enrolled-course-title">{course.title}</h3>
          <div className="enrolled-course-meta">
            <span>Mentor: {course.mentorName}</span>
            <span>•</span>
            <span>{percent}% complete</span>
            <span>•</span>
            <span>{course.paymentLabel}</span>
            {course.totalLectures ? (
              <>
                <span>•</span>
                <span>
                  {completedCount}/{totalLectures} lectures
                </span>
              </>
            ) : null}
          </div>
        </div>

        {showStatus ? (
          <div className={`course-test-badge is-${statusKind}`} aria-label={`Test ${statusKind}`}>
            {passed ? 'Passed' : 'Failed'}
            <span className="course-test-badge-score">{testPercent}%</span>
          </div>
        ) : null}
      </div>

      <div className="enrolled-course-actions">
        <Link to={`/courses/${course.id}`} className="dashboard-action-btn is-secondary">
          Course Details
        </Link>
        {renderPrimaryAction()}
      </div>
    </div>
  );
};

export default CourseCard;
