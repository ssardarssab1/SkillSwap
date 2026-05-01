const normalizePaymentStatus = (value) => {
  const normalized = String(value || 'none').trim().toLowerCase();
  if (normalized === 'paid') return 'pending';
  if (['none', 'pending', 'confirmed', 'failed'].includes(normalized)) return normalized;
  return 'none';
};

const StudentCourseStatus = ({ course }) => {
  if (!course) return null;

  const isPaid = Number(course.price) > 0;
  const isEnrolled = Boolean(course.isEnrolled);
  const paymentStatus = normalizePaymentStatus(course.paymentStatus);

  if (!isPaid) {
    return (
      <div className="course-panel" aria-label="Course status">
        <h3 style={{ marginTop: 0 }}>Status</h3>
        <div className="helper-text">
          Enrollment: <span className={isEnrolled ? 'course-status-badge is-confirmed' : 'course-status-badge is-pending'}>
            {isEnrolled ? 'Enrolled' : 'Not Enrolled'}
          </span>
        </div>
      </div>
    );
  }

  const badgeClass = paymentStatus === 'confirmed'
    ? 'course-status-badge is-confirmed'
    : paymentStatus === 'pending'
      ? 'course-status-badge is-pending'
      : paymentStatus === 'failed'
        ? 'course-status-badge is-failed'
        : 'course-status-badge is-pending';

  const label = paymentStatus === 'confirmed'
    ? 'Payment Confirmed'
    : paymentStatus === 'pending'
      ? 'Payment Pending'
      : paymentStatus === 'failed'
        ? 'Payment Failed'
        : 'Payment Required';

  const detail = paymentStatus === 'confirmed'
    ? 'You can now access course lectures.'
    : paymentStatus === 'pending'
      ? 'Waiting for approval from mentor.'
      : paymentStatus === 'failed'
        ? 'Payment failed. Please try again.'
        : 'Enroll in paid course to start payment.';

  return (
    <div className="course-panel" aria-label="Course payment status">
      <h3 style={{ marginTop: 0 }}>Payment Status</h3>
      <div className="helper-text">
        <span className={badgeClass}>{label}</span>
      </div>
      <div className="helper-text" style={{ marginTop: '0.35rem' }}>{detail}</div>
      {course.paymentEntry?.transactionId ? (
        <div className="helper-text" style={{ marginTop: '0.35rem' }}>
          Transaction ID: <strong>{course.paymentEntry.transactionId}</strong>
        </div>
      ) : null}
    </div>
  );
};

export default StudentCourseStatus;
