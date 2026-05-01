import { useEffect, useMemo, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import api from '../lib/api';
import { showError, showSuccess } from '../utils/notificationService';
import TestResult from './TestResult';
import './CoursesPlatform.css';

const getAuth = () => {
  const token = localStorage.getItem('token');
  const user = JSON.parse(localStorage.getItem('user') || 'null');
  return { token, user };
};

const toAnswerText = (value) => String(value ?? '').trim();

const isMcq = (question) => Array.isArray(question?.options) && question.options.length > 0;

const TestPage = () => {
  const { id: courseId } = useParams();
  const navigate = useNavigate();
  const { token, user } = useMemo(getAuth, []);

  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [test, setTest] = useState(null);
  const [progress, setProgress] = useState(null);
  const [answers, setAnswers] = useState({});
  const [submitting, setSubmitting] = useState(false);
  const [result, setResult] = useState(null);

  const [timeLeft, setTimeLeft] = useState(null);

  const load = async () => {
    if (!token) return navigate('/login');
    setLoading(true);
    setError('');
    try {
      const [testRes, progRes] = await Promise.allSettled([
        api.get(`/api/tests/${courseId}`, { headers: { Authorization: `Bearer ${token}` } }),
        api.get(`/api/courses/${courseId}/progress`, { headers: { Authorization: `Bearer ${token}` } })
      ]);

      if (progRes.status === 'fulfilled') {
        setProgress(progRes.value.data);
      }

      if (testRes.status === 'fulfilled') {
        setTest(testRes.value.data?.test || null);
      } else {
        const status = testRes.reason?.response?.status;
        if (status === 404) {
          setError('No test has been created for this course yet. Please contact your mentor.');
        } else {
          setError(testRes.reason?.response?.data?.message || 'Failed to load test');
        }
      }
    } catch (err) {
      setError(err.response?.data?.message || 'Failed to load test');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    load();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [courseId]);

  const percent = Number(progress?.percent ?? 0);
  const totalLectures = Number(progress?.totalLectures ?? 0);
  const courseCompleted = totalLectures === 0 ? true : percent >= 100;

  useEffect(() => {
    if (!test?.timeLimitSeconds || Number(test.timeLimitSeconds) <= 0) {
      setTimeLeft(null);
      return;
    }

    setTimeLeft(Number(test.timeLimitSeconds));
  }, [test?._id, test?.timeLimitSeconds]);

  useEffect(() => {
    if (timeLeft == null) return undefined;
    if (timeLeft <= 0) return undefined;
    if (submitting || result) return undefined;

    const t = setInterval(() => {
      setTimeLeft((prev) => {
        if (prev == null) return prev;
        return Math.max(0, prev - 1);
      });
    }, 1000);

    return () => clearInterval(t);
  }, [timeLeft, submitting, result]);

  useEffect(() => {
    if (timeLeft === 0 && test && !submitting && !result) {
      onSubmit();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [timeLeft]);

  const setAnswer = (questionId, value) => {
    setAnswers((prev) => ({ ...prev, [questionId]: toAnswerText(value) }));
  };

  const onSubmit = async () => {
    if (!token || !test) return;

    setSubmitting(true);
    setError('');
    try {
      const payloadAnswers = (test.questions || []).map((q) => ({
        questionId: q._id,
        answer: toAnswerText(answers[q._id])
      }));

      const res = await api.post(
        '/api/tests/submit',
        { courseId, answers: payloadAnswers },
        { headers: { Authorization: `Bearer ${token}` } }
      );

      setResult(res.data?.result || null);
      showSuccess('Test submitted', 'Submitted');
    } catch (err) {
      const msg = err.response?.data?.message || 'Failed to submit test';
      setError(msg);
      showError(msg, 'Submit Failed');
    } finally {
      setSubmitting(false);
    }
  };

  const onRetake = () => {
    setResult(null);
    setAnswers({});
    if (test?.timeLimitSeconds && Number(test.timeLimitSeconds) > 0) {
      setTimeLeft(Number(test.timeLimitSeconds));
    }
  };

  if (loading) {
    return (
      <div className="courses-page">
        <div className="course-panel course-loading-state">
          <div className="spinner" aria-hidden="true" />
          <p>Loading test…</p>
        </div>
      </div>
    );
  }

  if (error) {
    return (
      <div className="courses-page">
        <div className="course-panel">
          <h1 style={{ marginTop: 0 }}>Course Test</h1>
          <p className="helper-text">{error}</p>
          <div className="course-actions" style={{ marginTop: '0.75rem' }}>
            <Link className="btn-secondary-soft" to={`/courses/${courseId}/learn`}>
              Back to Learning
            </Link>
          </div>
        </div>
      </div>
    );
  }

  if (result) {
    return (
      <div className="courses-page">
        <TestResult result={result} onRetake={onRetake} courseId={courseId} test={test} />
      </div>
    );
  }

  if (user?.role !== 'student') {
    return (
      <div className="courses-page">
        <div className="course-panel">
          <h1 style={{ marginTop: 0 }}>Course Test</h1>
          <p className="helper-text">Only students can take this test.</p>
        </div>
      </div>
    );
  }

  if (!courseCompleted) {
    return (
      <div className="courses-page">
        <div className="course-panel">
          <h1 style={{ marginTop: 0 }}>Course Test</h1>
          <p className="helper-text">
            Complete the course first. Current progress: <strong>{percent}%</strong>.
          </p>
          <div className="course-actions" style={{ marginTop: '0.75rem' }}>
            <Link className="btn-primary-soft" to={`/courses/${courseId}/learn`}>
              Continue Learning
            </Link>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="courses-page">
      <div className="course-panel">
        <div style={{ display: 'flex', alignItems: 'flex-end', justifyContent: 'space-between', gap: '1rem', flexWrap: 'wrap' }}>
          <div>
            <h1 style={{ marginTop: 0 }}>{test?.title || 'Course Test'}</h1>
            <p className="helper-text">
              Passing marks: <strong>{test?.passingMarks ?? 60}%</strong>
              {test?.timeLimitSeconds ? ` • Time limit: ${Math.ceil(test.timeLimitSeconds / 60)} min` : ''}
            </p>
          </div>

          {timeLeft != null ? (
            <div className="course-flow-step is-active" aria-label="Timer">
              Time left: {Math.floor(timeLeft / 60)}:{String(timeLeft % 60).padStart(2, '0')}
            </div>
          ) : null}
        </div>

        <div style={{ marginTop: '1rem', display: 'grid', gap: '0.9rem' }}>
          {(test?.questions || []).map((q, idx) => (
            <div key={q._id} style={{ border: '1px solid var(--border-color)', borderRadius: '14px', padding: '1rem', background: 'rgba(248,250,252,0.8)' }}>
              <div style={{ fontWeight: 900, color: 'var(--text-primary)' }}>
                {idx + 1}. {q.question}
              </div>

              {isMcq(q) ? (
                <div style={{ marginTop: '0.7rem', display: 'grid', gap: '0.5rem' }}>
                  {(q.options || []).map((opt) => (
                    <label key={opt} style={{ display: 'flex', gap: '0.55rem', alignItems: 'center', fontWeight: 700, color: 'var(--text-primary)' }}>
                      <input
                        type="radio"
                        name={`q-${q._id}`}
                        value={opt}
                        checked={toAnswerText(answers[q._id]) === opt}
                        onChange={(e) => setAnswer(q._id, e.target.value)}
                      />
                      <span>{opt}</span>
                    </label>
                  ))}
                </div>
              ) : (
                <div style={{ marginTop: '0.7rem' }}>
                  <input
                    type="text"
                    value={answers[q._id] || ''}
                    onChange={(e) => setAnswer(q._id, e.target.value)}
                    placeholder="Type your answer"
                    style={{
                      width: '100%',
                      border: '1px solid var(--border-color)',
                      borderRadius: '12px',
                      padding: '0.75rem 0.9rem',
                      background: 'rgba(255,255,255,0.95)'
                    }}
                  />
                </div>
              )}
            </div>
          ))}
        </div>

        <div className="course-actions" style={{ marginTop: '1.2rem' }}>
          <Link className="btn-secondary-soft" to={`/courses/${courseId}/learn`}>
            Back
          </Link>
          <button
            type="button"
            className="btn-primary-soft"
            onClick={onSubmit}
            disabled={submitting}
          >
            {submitting ? 'Submitting…' : 'Submit Test'}
          </button>
        </div>
      </div>
    </div>
  );
};

export default TestPage;
