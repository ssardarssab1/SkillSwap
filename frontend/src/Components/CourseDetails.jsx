import { useEffect, useMemo, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import api, { API_BASE_URL } from '../lib/api';
import { showError, showSuccess } from '../utils/notificationService';
import PrivateChat from './PrivateChat';
import PaymentForm from './PaymentForm';
import PaymentReceipt from './PaymentReceipt';
import StudentCourseStatus from './StudentCourseStatus';
import './CoursesPlatform.css';

const getAuth = () => {
  const token = localStorage.getItem('token');
  const user = JSON.parse(localStorage.getItem('user') || 'null');
  return { token, user };
};

const normalizePaymentStatus = (value) => {
  const normalized = String(value || 'none').trim().toLowerCase();
  if (normalized === 'paid') return 'pending';
  if (['pending', 'confirmed', 'failed', 'none'].includes(normalized)) return normalized;
  return 'none';
};

const CourseDetails = () => {
  const { id } = useParams();
  const navigate = useNavigate();
  const { token, user } = useMemo(getAuth, []);

  const [course, setCourse] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const [busyAction, setBusyAction] = useState('');
  const [chatOpen, setChatOpen] = useState(false);
  const [showPaymentForm, setShowPaymentForm] = useState(false);
  const [receipt, setReceipt] = useState(null);
  const [waitingAcknowledged, setWaitingAcknowledged] = useState(false);
  const [paymentStatus, setPaymentStatus] = useState('none');

  const fetchCourseDetails = async ({ withLoading = true } = {}) => {
    if (withLoading) setLoading(true);
    setError('');
    try {
      const headers = token ? { Authorization: `Bearer ${token}` } : undefined;
      const res = await api.get(`/api/courses/${id}`, { headers });
      const updatedCourse = res.data ? { ...res.data } : null;
      setCourse(updatedCourse);
      setPaymentStatus(
        normalizePaymentStatus(res.data?.paymentStatus || (res.data?.isPurchased ? 'confirmed' : 'none'))
      );
    } catch (err) {
      setError(err.response?.data?.message || 'Failed to load course');
    } finally {
      if (withLoading) setLoading(false);
    }
  };

  // Backward-compatible alias (older code paths / mental model).
  const load = fetchCourseDetails;

  useEffect(() => {
    fetchCourseDetails();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [id]);

  useEffect(() => {
    if (!course || !user) return;
    console.log('Payment:', paymentStatus);
    console.log('User role:', user.role);
  }, [course, paymentStatus, user]);

  useEffect(() => {
    if (!token || user?.role !== 'student' || paymentStatus !== 'pending') return undefined;

    const intervalId = setInterval(() => {
      fetchCourseDetails({ withLoading: false });
    }, 10000);

    return () => clearInterval(intervalId);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [token, user?.role, paymentStatus, id]);

  const onEnroll = async () => {
    if (!token) return navigate('/login');
    if (user?.role !== 'student') return;

    setBusy(true);
    setBusyAction('enroll');
    setError('');
    try {
      await api.post(
        `/api/courses/${id}/enroll`,
        {},
        { headers: { Authorization: `Bearer ${token}` } }
      );
      showSuccess('Enrollment successful.', 'Enrollment');
      await load();
    } catch (err) {
      const status = err.response?.status;
      if (status === 401 || status === 403) {
        const serverMessage = String(err.response?.data?.message || '');
        if (/waiting for mentor approval|pending mentor confirmation|pending mentor approval/i.test(serverMessage)) setError('Waiting for mentor approval');
        else {
          setError('Unauthorized action.');
          showError('Unauthorized action.', 'Access');
        }
      } else if (status === 402) {
        const serverMessage = String(err.response?.data?.message || '');
        if (/failed|cancelled/i.test(serverMessage)) {
          setError('Payment failed. Please try again.');
          showError('Payment failed. Please try again.', 'Payment');
        }
        else if (/waiting for mentor approval|pending mentor confirmation|pending mentor approval/i.test(serverMessage)) setError('Waiting for mentor approval');
        else setError(serverMessage || 'Enrollment failed');
      } else {
        setError(err.response?.data?.message || 'Enrollment failed');
      }
    } finally {
      setBusy(false);
      setBusyAction('');
    }
  };

  const submitPayment = async () => {
    if (!token) return navigate('/login');
    if (user?.role !== 'student') return;

    setBusy(true);
    setBusyAction('pay');
    setError('');
    try {
      const res = await api.post(
        '/api/payments',
        { courseId: id },
        { headers: { Authorization: `Bearer ${token}` } }
      );

      const payment = res.data?.payment;
      setReceipt({
        courseTitle: res.data?.course?.title || course?.title || 'Course',
        transactionId: payment?.transactionId || '',
        status: payment?.status || 'pending'
      });

      setPaymentStatus('pending');
      setShowPaymentForm(false);
      setWaitingAcknowledged(false);
      showSuccess('Payment Successful', 'Payment');
    } catch (err) {
      const status = err.response?.status;
      if (status === 401 || status === 403) {
        setError('Unauthorized action.');
        showError('Unauthorized action.', 'Access');
      } else {
        setError(err.response?.data?.message || 'Payment submission failed');
        showError(err.response?.data?.message || 'Payment submission failed', 'Payment');
      }
    } finally {
      setBusy(false);
      setBusyAction('');
      await fetchCourseDetails({ withLoading: false });
    }
  };

  if (loading) {
    return (
      <div className="courses-page">
        <div className="course-panel course-loading-state">
          <div className="spinner" aria-hidden="true" />
          <p>Loading course data...</p>
        </div>
      </div>
    );
  }

  if (!course) {
    return (
      <div className="courses-page">
        <div className="course-panel">Course not found.</div>
      </div>
    );
  }

  const thumbnailSrc = course.thumbnailUrl ? `${API_BASE_URL}${course.thumbnailUrl}` : '';
  const isStudent = user?.role === 'student';
  const isEnrolled = Boolean(course.isEnrolled);
  const isPaid = Number(course.price) > 0;
  const derivedPaymentStatus = normalizePaymentStatus(
    paymentStatus || course.paymentStatus || (course.isPurchased ? 'confirmed' : 'none')
  );
  const isConfirmed = !isPaid || derivedPaymentStatus === 'confirmed';
  const isPaidButPending = isPaid && derivedPaymentStatus === 'pending';
  const isPaymentFailed = isPaid && derivedPaymentStatus === 'failed';
  const paymentEntry = course.paymentEntry || null;
  const hasConfirmedAccess = !isPaid ? isEnrolled : derivedPaymentStatus === 'confirmed';

  const showBuy = isStudent && isPaid && (derivedPaymentStatus === 'none' || derivedPaymentStatus === 'failed');
  const showWaiting = isStudent && isPaidButPending;
  // Free courses still require enrollment.
  const showEnrollNow = isStudent && !isEnrolled && !isPaid;
  // Paid courses auto-enroll after mentor confirmation.
  const showStartLearning = isStudent && hasConfirmedAccess;

  return (
    <div className="courses-page">
      <div className="courses-page-header">
        <div>
          <h1>{course.title}</h1>
          <div className="course-header-badges">
            <span className={isPaid ? 'course-badge-paid' : 'course-badge-free'}>
              {isPaid ? 'PAID COURSE' : 'FREE COURSE'}
            </span>
          </div>
          <p>{course.category} • {course.level} • {Number(course.price) > 0 ? `PKR ${course.price}` : 'Free'}</p>
          <div className="course-flow" aria-label="Course flow">
            <span className="course-flow-step is-active">Learning</span>
            <span className="course-flow-sep">→</span>
            <span className="course-flow-step">Testing</span>
            <span className="course-flow-sep">→</span>
            <span className="course-flow-step">Earning</span>
          </div>
        </div>
        <div className="course-actions">
          <Link className="btn-secondary-soft" to="/courses">Back to Courses</Link>
          {!token ? (
            <>
              <Link className="btn-primary-soft" to="/register">Sign up to access</Link>
              <Link className="btn-secondary-soft" to="/login">Log in</Link>
            </>
          ) : null}
          {showBuy ? (
            <button className="btn-primary-soft" onClick={() => { setShowPaymentForm(true); setReceipt(null); }} disabled={busy}>
              Enroll in Paid Course
            </button>
          ) : null}
          {showWaiting ? (
            <>
              <div className="helper-text">Payment successful. Waiting for mentor approval</div>
              <button className="btn-primary-soft" type="button" disabled>
                Payment successful. Waiting for mentor approval
              </button>
              <button className="btn-secondary-soft" type="button" onClick={() => setChatOpen(true)}>
                Message Mentor
              </button>
            </>
          ) : null}
          {isPaymentFailed && !showBuy ? (
            <button className="btn-secondary-soft" type="button" disabled>
              Payment failed
            </button>
          ) : null}
          {showEnrollNow ? (
            <button className="btn-primary-soft" onClick={onEnroll} disabled={busy}>
              {busy && busyAction === 'enroll' ? 'Enrolling…' : 'Enroll Now'}
            </button>
          ) : null}
          {showStartLearning ? (
            <>
              <Link className="btn-primary-soft" to={`/courses/${course._id}/learn`}>Start Learning</Link>
              <button className="btn-secondary-soft" type="button" onClick={() => setChatOpen(true)}>
                Message Mentor
              </button>
            </>
          ) : null}
        </div>
      </div>

      {error ? <div className="course-panel">{error}</div> : null}

      {receipt ? (
        <PaymentReceipt
          courseTitle={receipt.courseTitle}
          transactionId={receipt.transactionId}
          status={receipt.status}
          onOk={() => {
            setReceipt(null);
            setWaitingAcknowledged(true);
            setShowPaymentForm(false);
          }}
        />
      ) : null}

      {waitingAcknowledged && isStudent && isPaid && derivedPaymentStatus === 'pending' ? (
        <div className="course-panel" role="status" aria-label="Waiting for approval">
          Waiting for approval from mentor
        </div>
      ) : null}

      {showPaymentForm && showBuy && !receipt ? (
        <PaymentForm
          courseTitle={course.title}
          busy={busy && busyAction === 'pay'}
          error={error}
          onSubmit={submitPayment}
          onCancel={() => setShowPaymentForm(false)}
        />
      ) : null}

      {!token ? (
        <div className="course-panel" role="status" aria-label="Guest access notice">
          Please sign up as a student to access this course.
        </div>
      ) : null}

      <div className="course-details-layout">
        <section className="course-panel course-overview" aria-label="Course overview">
          {thumbnailSrc ? (
            <img className="course-card-thumb" src={thumbnailSrc} alt={`${course.title} thumbnail`} />
          ) : null}
          <h2>Overview</h2>
          <p>{course.description}</p>
          <div className="helper-text" style={{ marginTop: '0.75rem' }}>
            Instructor: {course.createdBy?.name || 'Mentor'}
          </div>

          {isStudent ? <StudentCourseStatus course={{ ...course, paymentStatus: derivedPaymentStatus }} /> : null}
          {isStudent && isPaidButPending && paymentEntry ? (
            <div className="course-panel" style={{ marginTop: '1rem' }}>
              <h3 style={{ marginTop: 0 }}>Payment Successful</h3>
              <div className="helper-text">Transaction ID: {paymentEntry.transactionId || 'Pending'}</div>
              <div className="helper-text">
                Date: {paymentEntry.paidAt ? new Date(paymentEntry.paidAt).toLocaleString() : 'Pending'}
              </div>
              <div className="helper-text">Status: Waiting for approval</div>
            </div>
          ) : null}
          {isStudent && isPaidButPending ? (
            <div className="helper-text" style={{ marginTop: '0.75rem' }}>
              Payment successful. Waiting for mentor approval
            </div>
          ) : null}
          {isStudent && isPaymentFailed ? (
            <div className="helper-text" style={{ marginTop: '0.75rem' }}>
              Payment failed. Please try again.
            </div>
          ) : null}
        </section>

        <aside className="course-panel" aria-label="Lectures">
          <h2>Lectures</h2>
          <ul className="lectures-list">
            {(course.lectures || [])
              .slice()
              .sort((a, b) => (a.order ?? 0) - (b.order ?? 0))
              .map((l) => (
              <li key={l._id} className="lecture-item">
                <strong>{l.order}. {l.title}</strong>
                <span>{l.duration || '—'}</span>
              </li>
            ))}
          </ul>
          {isStudent && isPaid && derivedPaymentStatus === 'none' ? (
            <div className="helper-text" style={{ marginTop: '0.75rem' }}>
              Buy the course to enroll and unlock content.
            </div>
          ) : null}
          {isStudent && isPaid && derivedPaymentStatus === 'failed' ? (
            <div className="helper-text" style={{ marginTop: '0.75rem' }}>
              Payment failed. Please try again.
            </div>
          ) : null}
          {!isEnrolled && isStudent && !isPaid && isConfirmed ? (
            <div className="helper-text" style={{ marginTop: '0.75rem' }}>
              Enroll to unlock video and notes.
            </div>
          ) : null}
        </aside>
      </div>

      {chatOpen && isStudent && (isEnrolled || isPaidButPending) ? (
        <PrivateChat
          courseId={course._id}
          otherId={course.createdBy?._id || course.createdBy}
          otherName={course.createdBy?.name || 'Mentor'}
          token={token}
          onClose={() => setChatOpen(false)}
        />
      ) : null}
    </div>
  );
};

export default CourseDetails;
