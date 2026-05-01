import { useEffect, useMemo, useState } from 'react';
import { Link, useNavigate, useParams, useSearchParams } from 'react-router-dom';
import api, { API_BASE_URL } from '../lib/api';
import { showError } from '../utils/notificationService';
import './CoursesPlatform.css';
import { normalizeCourseLectures, toYouTubeEmbedUrl } from '../utils/lectureMedia';
import StudentProgress from './StudentProgress';

const getAuth = () => {
  const token = localStorage.getItem('token');
  const user = JSON.parse(localStorage.getItem('user') || 'null');
  return { token, user };
};

const CourseLearning = () => {
  const { id } = useParams();
  const navigate = useNavigate();
  const [searchParams, setSearchParams] = useSearchParams();
  const { token, user } = useMemo(getAuth, []);

  const [course, setCourse] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [progress, setProgress] = useState(null);
  const [progressBusy, setProgressBusy] = useState(false);
  const [switchingLecture, setSwitchingLecture] = useState(false);
  const [paymentStatusState, setPaymentStatusState] = useState('none');
  const [testLoading, setTestLoading] = useState(false);
  const [testPassed, setTestPassed] = useState(false);

  const normalizePaymentStatus = (value) => {
    const normalized = String(value || 'none').trim().toLowerCase();
    if (normalized === 'paid') return 'pending';
    if (['none', 'pending', 'confirmed', 'failed'].includes(normalized)) return normalized;
    return 'none';
  };

  const load = async ({ withLoading = true } = {}) => {
    if (!token) return navigate('/login');

    if (withLoading) setLoading(true);
    setError('');
    try {
      const res = await api.get(`/api/courses/${id}`, {
        headers: { Authorization: `Bearer ${token}` }
      });
      setCourse(normalizeCourseLectures(res.data, { token, apiBaseUrl: API_BASE_URL }));
      setPaymentStatusState(normalizePaymentStatus(res.data?.paymentStatus || (res.data?.isPurchased ? 'confirmed' : 'none')));
    } catch (err) {
      const status = err.response?.status;
      const serverMessage = String(err.response?.data?.message || '');
      if (status === 401 || status === 403) {
        if (/failed|cancelled/i.test(serverMessage)) {
          setError('Payment failed. Please try again.');
          showError('Payment failed. Please try again.', 'Payment');
        } else if (/waiting for mentor approval|pending mentor confirmation|pending mentor approval/i.test(serverMessage)) {
          setError('Waiting for mentor approval');
        } else {
          setError('Unauthorized action.');
          showError('Unauthorized action.', 'Access');
        }
      } else {
        setError(serverMessage || 'Failed to load course');
      }
    } finally {
      if (withLoading) setLoading(false);
    }
  };

  const loadProgress = async () => {
    if (!token) return;
    try {
      const res = await api.get(`/api/courses/${id}/progress`, {
        headers: { Authorization: `Bearer ${token}` }
      });
      setProgress(res.data);
    } catch {
      // If blocked, the main view handles access messaging.
    }
  };

  const loadTestStatus = async () => {
    if (!token) return;
    setTestLoading(true);
    try {
      const res = await api.get(`/api/results/me?courseId=${encodeURIComponent(id)}`, {
        headers: { Authorization: `Bearer ${token}` }
      });
      const rows = Array.isArray(res.data?.results) ? res.data.results : [];
      setTestPassed(rows.some((r) => r && r.passed));
    } catch {
      setTestPassed(false);
    } finally {
      setTestLoading(false);
    }
  };

  useEffect(() => {
    load();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [id]);

  useEffect(() => {
    if (!user) return;
    console.log('Payment status:', paymentStatusState);
    console.log('User role:', user.role);
  }, [paymentStatusState, user]);

  useEffect(() => {
    if (!token || user?.role !== 'student' || paymentStatusState !== 'pending') return undefined;

    const intervalId = setInterval(() => {
      load({ withLoading: false });
    }, 10000);

    return () => clearInterval(intervalId);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [token, user?.role, paymentStatusState, id]);

  useEffect(() => {
    if (!course) return;
    const isStudent = user?.role === 'student';
    const isEnrolled = Boolean(course.isEnrolled);
    const isPaid = Number(course.price) > 0;
    const currentPaymentStatus = paymentStatusState || normalizePaymentStatus(course.paymentStatus || (course.isPurchased ? 'confirmed' : 'none'));
    const isConfirmed = !isPaid || currentPaymentStatus === 'confirmed';
    const canAccess = !isStudent || (isEnrolled && isConfirmed);
    if (canAccess && isStudent) loadProgress();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [course?._id, paymentStatusState]);

  useEffect(() => {
    const percent = Number(progress?.percent ?? 0);
    const totalLectures = Number(progress?.totalLectures ?? 0);
    const completed = totalLectures === 0 ? true : percent >= 100;
    if (!completed || user?.role !== 'student') return;
    loadTestStatus();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [progress?.percent, progress?.totalLectures, id, user?.role]);

  const lectures = (course?.lectures || []).slice().sort((a, b) => (a.order ?? 0) - (b.order ?? 0));
  const selectedId = searchParams.get('lecture') || lectures[0]?._id;
  const selected = lectures.find((l) => String(l._id) === String(selectedId)) || lectures[0];

  const selectLecture = (lectureId) => {
    setSwitchingLecture(true);
    const next = new URLSearchParams(searchParams);
    next.set('lecture', lectureId);
    setSearchParams(next, { replace: true });
    load({ withLoading: false });
  };

  useEffect(() => {
    if (!switchingLecture) return undefined;
    const frame = requestAnimationFrame(() => setSwitchingLecture(false));
    return () => cancelAnimationFrame(frame);
  }, [switchingLecture, selectedId]);

  const hasYouTube = Boolean(selected?.videoUrl);
  const hasUpload = Boolean(selected?.videoFileUrl);

  const notesHref = selected?.notesUrl
    ? `${API_BASE_URL}${selected.notesUrl}?token=${encodeURIComponent(token)}`
    : '';

  const onMarkCompleted = async () => {
    if (!token || !selected?._id) return;
    setProgressBusy(true);
    try {
      const res = await api.post(
        `/api/courses/${id}/progress/complete`,
        { lectureId: selected._id },
        { headers: { Authorization: `Bearer ${token}` } }
      );
      setProgress((prev) => ({
        ...(prev || {}),
        completedLectureIds: res.data.completedLectureIds,
        totalLectures: res.data.totalLectures,
        completedCount: res.data.completedCount,
        percent: res.data.percent
      }));
    } catch (err) {
      const status = err.response?.status;
      const serverMessage = String(err.response?.data?.message || '');
      if (status === 401 || status === 403) {
        if (/failed|cancelled/i.test(serverMessage)) {
          setError('Payment failed. Please try again.');
          showError('Payment failed. Please try again.', 'Payment');
        } else if (/waiting for mentor approval|pending mentor confirmation|pending mentor approval/i.test(serverMessage)) {
          setError('Waiting for mentor approval');
        } else {
          setError('Unauthorized action.');
          showError('Unauthorized action.', 'Access');
        }
      } else {
        setError(serverMessage || 'Failed to update progress');
      }
    } finally {
      setProgressBusy(false);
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

  if (error) {
    return (
      <div className="courses-page">
        <div className="course-panel">{error}</div>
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

  const isStudent = user?.role === 'student';
  const isEnrolled = Boolean(course.isEnrolled);
  const isPaid = Number(course.price) > 0;
  const paymentStatus = paymentStatusState || normalizePaymentStatus(course.paymentStatus || (course.isPurchased ? 'confirmed' : 'none'));
  const isConfirmed = !isPaid || paymentStatus === 'confirmed';

  if (isStudent && isPaid && paymentStatus !== 'confirmed') {
    const message = paymentStatus === 'pending'
      ? 'Waiting for mentor approval'
      : paymentStatus === 'failed'
        ? 'Payment failed. Please try again.'
        : 'Please buy this course to access its content.';

    return (
      <div className="courses-page">
        <div className="course-panel">
          <h1 style={{ marginTop: 0 }}>{course.title}</h1>
          <p className="helper-text">{message}</p>
          <div className="course-actions" style={{ marginTop: '0.75rem' }}>
            <Link className="btn-primary-soft" to={`/courses/${course._id}`}>Go to Course Details</Link>
          </div>
        </div>
      </div>
    );
  }

  if (isStudent && !isEnrolled) {
    const message = !isPaid
      ? 'Please enroll to access this course.'
      : paymentStatus === 'pending'
        ? 'Waiting for mentor approval'
        : paymentStatus === 'failed'
          ? 'Payment failed or was cancelled. Please buy the course again.'
        : paymentStatus === 'confirmed'
          ? 'Payment confirmed. Enrollment may still be processing — refresh in a moment.'
          : 'Please buy this course to access its content.';

    return (
      <div className="courses-page">
        <div className="course-panel">
          <h1 style={{ marginTop: 0 }}>{course.title}</h1>
          <p className="helper-text">
            {!isPaid
              ? message
              : paymentStatus === 'pending'
                ? 'Waiting for mentor approval'
                : paymentStatus === 'failed'
                  ? 'Payment failed. Please try again.'
                  : message}
          </p>
          <div className="course-actions" style={{ marginTop: '0.75rem' }}>
            <Link className="btn-primary-soft" to={`/courses/${course._id}`}>Go to Course Details</Link>
          </div>
        </div>
      </div>
    );
  }

  if (isStudent && isPaid && !isConfirmed) {
    return (
      <div className="courses-page">
        <div className="course-panel">
          <h1 style={{ marginTop: 0 }}>{course.title}</h1>
          <p className="helper-text">
            {paymentStatus === 'pending'
              ? 'Waiting for mentor approval'
              : paymentStatus === 'failed'
                ? 'Payment failed. Please try again.'
               : 'Please buy this course to access its content.'}
          </p>
          <div className="course-actions" style={{ marginTop: '0.75rem' }}>
            <Link className="btn-primary-soft" to={`/courses/${course._id}`}>Go to Course Details</Link>
          </div>
        </div>
      </div>
    );
  }

  const completedIds = new Set((progress?.completedLectureIds || []).map(String));
  const isCompleted = selected?._id ? completedIds.has(String(selected._id)) : false;

  return (
    <div className="courses-page">
      <div className="courses-page-header">
        <div>
          <h1>{course.title}</h1>
          <p>
            {selected ? `Lecture ${lectures.findIndex((l) => l._id === selected._id) + 1} of ${lectures.length}` : 'Lecture'}
            {user?.role ? ` • Signed in as ${user.role}` : ''}
          </p>
          <div className="course-flow" aria-label="Course flow">
            <span className="course-flow-step is-active">Learning</span>
            <span className="course-flow-sep">→</span>
            <span className="course-flow-step">Testing</span>
            <span className="course-flow-sep">→</span>
            <span className="course-flow-step">Earning</span>
          </div>
        </div>
        <div className="course-actions">
          <Link className="btn-secondary-soft" to={`/courses/${course._id}`}>Course Details</Link>
          {notesHref ? (
            <a className="btn-secondary-soft" href={notesHref} target="_blank" rel="noreferrer">
              Download Notes
            </a>
          ) : null}
          {isStudent ? (
            <button
              className="btn-primary-soft"
              onClick={onMarkCompleted}
              type="button"
              disabled={progressBusy || !selected?._id || isCompleted}
            >
              {progressBusy ? 'Processing...' : isCompleted ? 'Completed' : 'Mark Completed'}
            </button>
          ) : null}
        </div>
      </div>

      <div className="learning-layout">
        <aside className="course-panel lecture-nav" aria-label="Lecture list">
          <h2>Lectures</h2>
          <div style={{ display: 'grid', gap: '0.6rem' }}>
            {lectures.map((l) => (
              <button
                key={l._id}
                className={String(l._id) === String(selected?._id) ? 'is-active' : ''}
                onClick={() => selectLecture(l._id)}
                type="button"
                disabled={switchingLecture}
              >
                <div style={{ fontWeight: 900, color: 'var(--text-primary)' }}>{l.order}. {l.title}</div>
                <div className="helper-text">Video: {l.videoType || 'None'}</div>
              </button>
            ))}
          </div>
        </aside>

        <main className="course-panel" aria-label="Learning content">
          <h2>{selected?.title || 'Lecture'}</h2>
          <div className="helper-text">Video Type: {selected?.videoType || 'None'}</div>
          {selected?.description ? <p>{selected.description}</p> : null}

          <div className={`video-shell ${switchingLecture ? 'is-loading' : ''}`} style={{ marginTop: '0.75rem' }}>
            {switchingLecture ? (
              <div className="video-shell-loading" aria-live="polite">
                <div className="spinner" aria-hidden="true" />
                <span>Loading lecture...</span>
              </div>
            ) : null}
            {hasYouTube ? (
              <iframe
                key={String(selected?._id || 'lecture')}
                title="Lecture video"
                src={toYouTubeEmbedUrl(selected.videoUrl)}
                loading="lazy"
                allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
                allowFullScreen
              />
            ) : hasUpload ? (
              <video key={String(selected?._id || 'lecture')} controls preload="none" src={selected.videoFileUrl} />
            ) : (
              <div style={{ padding: '2rem', color: 'var(--white)' }}>Video not available.</div>
            )}
          </div>

          <div className="learning-notes" aria-label="Notes" style={{ marginTop: '0.9rem' }}>
            <div className="learning-notes-header">
              <h3 className="learning-notes-title">Notes</h3>
              {notesHref ? (
                <a className="btn-secondary-soft" href={notesHref} target="_blank" rel="noreferrer">
                  Download
                </a>
              ) : (
                <span className="helper-text">No notes for this lecture.</span>
              )}
            </div>
          </div>

          <div className="helper-text" style={{ marginTop: '0.85rem' }}>
            Progress: {progress ? `${progress.completedCount}/${progress.totalLectures} (${progress.percent}%)` : '—'}
          </div>

          {isStudent ? (
            <StudentProgress
              courseId={id}
              progress={progress}
              testPassed={testPassed}
              testLoading={testLoading}
            />
          ) : null}
        </main>
      </div>
    </div>
  );
};

export default CourseLearning;
