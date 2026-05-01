import { useEffect, useMemo, useState } from 'react';
import api from '../lib/api';
import { showError, showSuccess } from '../utils/notificationService';
import './CoursesPlatform.css';

const getAuth = () => {
  const token = localStorage.getItem('token');
  const user = JSON.parse(localStorage.getItem('user') || 'null');
  return { token, user };
};

const toId = (value) => {
  if (!value) return '';
  if (typeof value === 'string') return value;
  if (value._id) return String(value._id);
  return String(value);
};

const cleanString = (v) => String(v ?? '').trim();

const emptyQuestion = () => ({ question: '', options: [''], correctAnswer: '' });

const CreateTest = () => {
  const { token, user } = useMemo(getAuth, []);

  const [courses, setCourses] = useState([]);
  const [courseId, setCourseId] = useState('');
  const [loadingCourses, setLoadingCourses] = useState(true);

  const [loadingTest, setLoadingTest] = useState(false);
  const [testId, setTestId] = useState('');

  const [title, setTitle] = useState('');
  const [passingMarks, setPassingMarks] = useState(60);
  const [timeLimitSeconds, setTimeLimitSeconds] = useState(0);
  const [miniProjectTitle, setMiniProjectTitle] = useState('');
  const [miniProjectDescription, setMiniProjectDescription] = useState('');
  const [miniProjectDurationHours, setMiniProjectDurationHours] = useState(24);
  const [questions, setQuestions] = useState([emptyQuestion()]);

  const [results, setResults] = useState([]);
  const [loadingResults, setLoadingResults] = useState(false);

  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  const loadCourses = async () => {
    if (!token) return;
    setLoadingCourses(true);
    try {
      const res = await api.get('/api/courses', { headers: { Authorization: `Bearer ${token}` } });
      const all = Array.isArray(res.data) ? res.data : [];
      const mine = all.filter((c) => toId(c?.createdBy) === String(user?._id || user?.id || ''));
      setCourses(mine);
      if (!courseId && mine[0]?._id) setCourseId(String(mine[0]._id));
    } catch (err) {
      setError(err.response?.data?.message || 'Failed to load courses');
    } finally {
      setLoadingCourses(false);
    }
  };

  const resetForm = () => {
    setTestId('');
    setTitle('');
    setPassingMarks(60);
    setTimeLimitSeconds(0);
    setMiniProjectTitle('');
    setMiniProjectDescription('');
    setMiniProjectDurationHours(24);
    setQuestions([emptyQuestion()]);
    setResults([]);
  };

  const loadTest = async (nextCourseId) => {
    if (!token || !nextCourseId) return;
    setLoadingTest(true);
    setError('');
    setResults([]);
    try {
      const res = await api.get(`/api/tests/${nextCourseId}`, {
        headers: { Authorization: `Bearer ${token}` }
      });

      const t = res.data?.test;
      setTestId(t?._id || '');
      setTitle(t?.title || '');
      setPassingMarks(Number(t?.passingMarks ?? 60));
      setTimeLimitSeconds(Number(t?.timeLimitSeconds ?? 0));
      setMiniProjectTitle(t?.miniProject?.title || '');
      setMiniProjectDescription(t?.miniProject?.description || '');
      setMiniProjectDurationHours(Number(t?.miniProject?.durationHours ?? 24));
      setQuestions(
        Array.isArray(t?.questions) && t.questions.length
          ? t.questions.map((q) => ({
              _id: q._id,
              question: q.question || '',
              options: Array.isArray(q.options) && q.options.length ? q.options : [''],
              correctAnswer: q.correctAnswer || ''
            }))
          : [emptyQuestion()]
      );
    } catch (err) {
      const status = err.response?.status;
      if (status === 404) {
        resetForm();
      } else {
        setError(err.response?.data?.message || 'Failed to load test');
      }
    } finally {
      setLoadingTest(false);
    }
  };

  const loadResults = async (nextCourseId) => {
    if (!token || !nextCourseId) return;
    setLoadingResults(true);
    try {
      const res = await api.get(`/api/results/course/${nextCourseId}`, {
        headers: { Authorization: `Bearer ${token}` }
      });
      setResults(Array.isArray(res.data?.results) ? res.data.results : []);
    } catch {
      setResults([]);
    } finally {
      setLoadingResults(false);
    }
  };

  useEffect(() => {
    loadCourses();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    if (!courseId) return;
    loadTest(courseId);
    loadResults(courseId);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [courseId]);

  const updateQuestion = (index, patch) => {
    setQuestions((prev) => prev.map((q, i) => (i === index ? { ...q, ...patch } : q)));
  };

  const addQuestion = () => setQuestions((prev) => [...prev, emptyQuestion()]);
  const removeQuestion = (index) => setQuestions((prev) => prev.filter((_, i) => i !== index));

  const addOption = (qIndex) => {
    setQuestions((prev) =>
      prev.map((q, i) => {
        if (i !== qIndex) return q;
        return { ...q, options: [...(q.options || []), ''] };
      })
    );
  };

  const removeOption = (qIndex, optIndex) => {
    setQuestions((prev) =>
      prev.map((q, i) => {
        if (i !== qIndex) return q;
        const next = (q.options || []).filter((_, j) => j !== optIndex);
        return { ...q, options: next.length ? next : [''] };
      })
    );
  };

  const updateOption = (qIndex, optIndex, value) => {
    setQuestions((prev) =>
      prev.map((q, i) => {
        if (i !== qIndex) return q;
        const options = (q.options || []).map((o, j) => (j === optIndex ? value : o));
        return { ...q, options };
      })
    );
  };

  const buildPayload = () => {
    const sanitizedQuestions = (questions || [])
      .map((q) => {
        const options = Array.isArray(q.options)
          ? q.options.map((o) => cleanString(o)).filter(Boolean)
          : [];
        return {
          question: cleanString(q.question),
          options,
          correctAnswer: cleanString(q.correctAnswer)
        };
      })
      .filter((q) => q.question && q.correctAnswer);

    const mpTitle = cleanString(miniProjectTitle);
    const mpDescription = cleanString(miniProjectDescription);
    const mpDuration = Number(miniProjectDurationHours);
    const miniProjectConfigured = Boolean(mpTitle || mpDescription || (Number.isFinite(mpDuration) && mpDuration > 0));

    return {
      courseId,
      title: cleanString(title) || 'Course Test',
      passingMarks: Number.isFinite(Number(passingMarks)) ? Number(passingMarks) : 60,
      timeLimitSeconds: Number.isFinite(Number(timeLimitSeconds)) ? Number(timeLimitSeconds) : 0,
      miniProject: miniProjectConfigured
        ? {
            title: mpTitle,
            description: mpDescription,
            durationHours: Number.isFinite(mpDuration) ? mpDuration : 24
          }
        : null,
      questions: sanitizedQuestions
    };
  };

  const onSave = async () => {
    if (!token || !courseId) return;

    const payload = buildPayload();

    // Mandatory debug logging: helps verify payload format quickly.
    console.log('Create/Update Test payload:', JSON.stringify(payload, null, 2));

    if (!payload.questions.length) {
      setError('Add at least one valid question (with correct answer).');
      return;
    }

    for (let i = 0; i < payload.questions.length; i += 1) {
      const q = payload.questions[i];
      if (!Array.isArray(q.options) || q.options.length === 0) {
        setError(`Question ${i + 1}: options must be a non-empty array.`);
        return;
      }
      if (!q.options.includes(q.correctAnswer)) {
        setError(`Question ${i + 1}: correct answer must match one of the options.`);
        return;
      }
    }

    setBusy(true);
    setError('');
    try {
      if (testId) {
        const res = await api.put(`/api/tests/${testId}`, payload, {
          headers: { Authorization: `Bearer ${token}` }
        });
        setTestId(res.data?.test?._id || testId);
        showSuccess('Test updated', 'Saved');
      } else {
        const res = await api.post('/api/tests', payload, {
          headers: { Authorization: `Bearer ${token}` }
        });
        setTestId(res.data?.test?._id || '');
        showSuccess('Test created', 'Saved');
      }
      await loadTest(courseId);
    } catch (err) {
      const msg = err.response?.data?.message || 'Failed to save test';
      setError(msg);
      showError(msg, 'Save Failed');
    } finally {
      setBusy(false);
    }
  };

  const onDelete = async () => {
    if (!token || !testId) return;
    setBusy(true);
    setError('');
    try {
      await api.delete(`/api/tests/${testId}`, { headers: { Authorization: `Bearer ${token}` } });
      resetForm();
      showSuccess('Test deleted', 'Deleted');
    } catch (err) {
      const msg = err.response?.data?.message || 'Failed to delete test';
      setError(msg);
      showError(msg, 'Delete Failed');
    } finally {
      setBusy(false);
    }
  };

  if (user?.role !== 'mentor') {
    return (
      <section className="course-panel" aria-label="Course tests">
        <h2 style={{ marginTop: 0 }}>Course Tests</h2>
        <p className="helper-text">Only mentors can manage course tests.</p>
      </section>
    );
  }

  return (
    <section className="course-panel" aria-label="Course tests">
      <div style={{ display: 'flex', justifyContent: 'space-between', gap: '1rem', flexWrap: 'wrap' }}>
        <div>
          <h2 style={{ marginTop: 0 }}>Course Tests</h2>
          <p className="helper-text">Create a test for each course and review student results.</p>
        </div>
      </div>

      {error ? <div className="error-banner" style={{ marginTop: '0.75rem' }}>{error}</div> : null}

      <div style={{ display: 'grid', gap: '0.65rem', marginTop: '0.9rem' }}>
        <label style={{ fontWeight: 900, color: 'var(--text-primary)' }}>Course</label>
        <select
          value={courseId}
          onChange={(e) => setCourseId(e.target.value)}
          disabled={loadingCourses}
          style={{
            width: '100%',
            border: '1px solid var(--border-color)',
            borderRadius: '12px',
            padding: '0.75rem 0.9rem',
            background: 'rgba(255,255,255,0.95)'
          }}
        >
          {courses.map((c) => (
            <option key={c._id} value={c._id}>
              {c.title}
            </option>
          ))}
        </select>
        {loadingCourses ? <div className="helper-text">Loading courses…</div> : null}
      </div>

      {loadingTest ? <div className="helper-text" style={{ marginTop: '0.75rem' }}>Loading test…</div> : null}

      <div style={{ display: 'grid', gap: '0.85rem', marginTop: '1rem' }}>
        <div>
          <label style={{ fontWeight: 900, color: 'var(--text-primary)' }}>Test Title</label>
          <input
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            placeholder="e.g., Final Assessment"
            style={{
              width: '100%',
              border: '1px solid var(--border-color)',
              borderRadius: '12px',
              padding: '0.75rem 0.9rem',
              background: 'rgba(255,255,255,0.95)',
              marginTop: '0.4rem'
            }}
          />
        </div>

        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(2, minmax(0, 1fr))', gap: '0.75rem' }}>
          <div>
            <label style={{ fontWeight: 900, color: 'var(--text-primary)' }}>Passing Marks (%)</label>
            <input
              type="number"
              value={passingMarks}
              onChange={(e) => setPassingMarks(e.target.value)}
              min={0}
              max={100}
              style={{
                width: '100%',
                border: '1px solid var(--border-color)',
                borderRadius: '12px',
                padding: '0.75rem 0.9rem',
                background: 'rgba(255,255,255,0.95)',
                marginTop: '0.4rem'
              }}
            />
          </div>
          <div>
            <label style={{ fontWeight: 900, color: 'var(--text-primary)' }}>Time Limit (seconds)</label>
            <input
              type="number"
              value={timeLimitSeconds}
              onChange={(e) => setTimeLimitSeconds(e.target.value)}
              min={0}
              style={{
                width: '100%',
                border: '1px solid var(--border-color)',
                borderRadius: '12px',
                padding: '0.75rem 0.9rem',
                background: 'rgba(255,255,255,0.95)',
                marginTop: '0.4rem'
              }}
            />
          </div>
        </div>

        <div>
          <div style={{ display: 'flex', justifyContent: 'space-between', gap: '1rem', flexWrap: 'wrap', alignItems: 'center' }}>
            <h3 style={{ margin: 0 }}>Questions</h3>
            <button type="button" className="btn-secondary-soft" onClick={addQuestion}>
              Add Question
            </button>
          </div>

          <div style={{ marginTop: '0.75rem', display: 'grid', gap: '0.9rem' }}>
            {questions.map((q, idx) => (
              <div
                key={q._id || idx}
                style={{ border: '1px solid var(--border-color)', borderRadius: '14px', padding: '1rem', background: 'rgba(248,250,252,0.8)' }}
              >
                <div style={{ display: 'flex', justifyContent: 'space-between', gap: '1rem', flexWrap: 'wrap' }}>
                  <div style={{ fontWeight: 900 }}>{idx + 1}. Question</div>
                  {questions.length > 1 ? (
                    <button type="button" className="btn-secondary-soft" onClick={() => removeQuestion(idx)}>
                      Remove
                    </button>
                  ) : null}
                </div>

                <input
                  value={q.question}
                  onChange={(e) => updateQuestion(idx, { question: e.target.value })}
                  placeholder="Question text"
                  style={{
                    width: '100%',
                    border: '1px solid var(--border-color)',
                    borderRadius: '12px',
                    padding: '0.75rem 0.9rem',
                    background: 'rgba(255,255,255,0.95)',
                    marginTop: '0.6rem'
                  }}
                />

                <div style={{ marginTop: '0.75rem' }}>
                  <div style={{ display: 'flex', justifyContent: 'space-between', gap: '1rem', flexWrap: 'wrap', alignItems: 'center' }}>
                    <div style={{ fontWeight: 900 }}>Options (MCQ)</div>
                    <button type="button" className="btn-secondary-soft" onClick={() => addOption(idx)}>
                      Add Option
                    </button>
                  </div>

                  <div style={{ marginTop: '0.6rem', display: 'grid', gap: '0.55rem' }}>
                    {(q.options || ['']).map((opt, optIdx) => (
                      <div key={optIdx} style={{ display: 'grid', gridTemplateColumns: '1fr auto', gap: '0.6rem' }}>
                        <input
                          value={opt}
                          onChange={(e) => updateOption(idx, optIdx, e.target.value)}
                          placeholder={`Option ${optIdx + 1} (leave blank for short answer)`}
                          style={{
                            width: '100%',
                            border: '1px solid var(--border-color)',
                            borderRadius: '12px',
                            padding: '0.65rem 0.85rem',
                            background: 'rgba(255,255,255,0.95)'
                          }}
                        />
                        <button
                          type="button"
                          className="btn-secondary-soft"
                          onClick={() => removeOption(idx, optIdx)}
                          disabled={(q.options || []).length <= 1}
                        >
                          Remove
                        </button>
                      </div>
                    ))}
                  </div>

                  <div style={{ marginTop: '0.75rem' }}>
                    <div style={{ fontWeight: 900 }}>Correct Answer</div>
                    <input
                      value={q.correctAnswer}
                      onChange={(e) => updateQuestion(idx, { correctAnswer: e.target.value })}
                      placeholder="For MCQ: paste the exact option text. For short answer: expected text."
                      style={{
                        width: '100%',
                        border: '1px solid var(--border-color)',
                        borderRadius: '12px',
                        padding: '0.75rem 0.9rem',
                        background: 'rgba(255,255,255,0.95)',
                        marginTop: '0.4rem'
                      }}
                    />
                    <div className="helper-text" style={{ marginTop: '0.35rem' }}>
                      Student will never see this before submission.
                    </div>
                  </div>
                </div>
              </div>
            ))}
          </div>
        </div>

        <div style={{ marginTop: '0.2rem', border: '1px solid var(--border-color)', borderRadius: '14px', padding: '1rem', background: 'rgba(248,250,252,0.8)' }}>
          <h3 style={{ marginTop: 0, marginBottom: '0.5rem' }}>Mini Project (Phase 2)</h3>
          <div className="helper-text">
            Optional. If configured, students must pass MCQ + get this mini project approved before entering earning phase.
          </div>

          <div style={{ display: 'grid', gap: '0.75rem', marginTop: '0.75rem' }}>
            <div>
              <label style={{ fontWeight: 900, color: 'var(--text-primary)' }}>Project Title</label>
              <input
                value={miniProjectTitle}
                onChange={(e) => setMiniProjectTitle(e.target.value)}
                placeholder="e.g., Build a Todo App"
                style={{
                  width: '100%',
                  border: '1px solid var(--border-color)',
                  borderRadius: '12px',
                  padding: '0.75rem 0.9rem',
                  background: 'rgba(255,255,255,0.95)',
                  marginTop: '0.4rem'
                }}
              />
            </div>

            <div>
              <label style={{ fontWeight: 900, color: 'var(--text-primary)' }}>Description / Instructions</label>
              <textarea
                value={miniProjectDescription}
                onChange={(e) => setMiniProjectDescription(e.target.value)}
                placeholder="Describe what the student should build and what to submit."
                rows={4}
                style={{
                  width: '100%',
                  border: '1px solid var(--border-color)',
                  borderRadius: '12px',
                  padding: '0.75rem 0.9rem',
                  background: 'rgba(255,255,255,0.95)',
                  marginTop: '0.4rem',
                  resize: 'vertical'
                }}
              />
            </div>

            <div style={{ maxWidth: '340px' }}>
              <label style={{ fontWeight: 900, color: 'var(--text-primary)' }}>Time Duration (hours)</label>
              <input
                type="number"
                value={miniProjectDurationHours}
                onChange={(e) => setMiniProjectDurationHours(e.target.value)}
                min={1}
                style={{
                  width: '100%',
                  border: '1px solid var(--border-color)',
                  borderRadius: '12px',
                  padding: '0.75rem 0.9rem',
                  background: 'rgba(255,255,255,0.95)',
                  marginTop: '0.4rem'
                }}
              />
            </div>
          </div>
        </div>

        <div className="course-actions" style={{ marginTop: '0.5rem' }}>
          <button type="button" className="btn-primary-soft" onClick={onSave} disabled={busy}>
            {busy ? 'Saving…' : testId ? 'Update Test' : 'Create Test'}
          </button>
          {testId ? (
            <button type="button" className="btn-secondary-soft" onClick={onDelete} disabled={busy}>
              Delete Test
            </button>
          ) : null}
        </div>

        <div style={{ marginTop: '1rem' }}>
          <h3>Student Results</h3>
          {loadingResults ? <div className="helper-text">Loading results…</div> : null}
          {!loadingResults && results.length === 0 ? (
            <div className="helper-text">No submissions yet.</div>
          ) : null}

          {!loadingResults && results.length > 0 ? (
            <div style={{ overflowX: 'auto', marginTop: '0.6rem' }}>
              <table style={{ width: '100%', borderCollapse: 'collapse' }}>
                <thead>
                  <tr>
                    <th style={{ textAlign: 'left', padding: '0.6rem 0.35rem' }}>Student</th>
                    <th style={{ textAlign: 'left', padding: '0.6rem 0.35rem' }}>Email</th>
                    <th style={{ textAlign: 'left', padding: '0.6rem 0.35rem' }}>Attempt</th>
                    <th style={{ textAlign: 'left', padding: '0.6rem 0.35rem' }}>Percent</th>
                    <th style={{ textAlign: 'left', padding: '0.6rem 0.35rem' }}>Result</th>
                    <th style={{ textAlign: 'left', padding: '0.6rem 0.35rem' }}>Submitted</th>
                  </tr>
                </thead>
                <tbody>
                  {results.map((r) => (
                    <tr key={r._id} style={{ borderTop: '1px solid var(--border-color)' }}>
                      <td style={{ padding: '0.6rem 0.35rem', fontWeight: 900 }}>{r.student?.name || 'Student'}</td>
                      <td style={{ padding: '0.6rem 0.35rem', color: 'var(--text-secondary)' }}>{r.student?.email || '—'}</td>
                      <td style={{ padding: '0.6rem 0.35rem' }}>{r.attempt}</td>
                      <td style={{ padding: '0.6rem 0.35rem' }}>{r.percent}%</td>
                      <td style={{ padding: '0.6rem 0.35rem', fontWeight: 900, color: r.passed ? 'var(--success-color)' : 'var(--danger-color)' }}>
                        {r.passed ? 'PASS' : 'FAIL'}
                      </td>
                      <td style={{ padding: '0.6rem 0.35rem', color: 'var(--text-secondary)' }}>
                        {r.submittedAt ? new Date(r.submittedAt).toLocaleString() : '—'}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          ) : null}
        </div>
      </div>
    </section>
  );
};

export default CreateTest;
