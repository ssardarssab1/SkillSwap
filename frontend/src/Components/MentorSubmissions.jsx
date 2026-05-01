import { useEffect, useMemo, useState } from 'react';
import api from '../lib/api';
import { showError, showSuccess } from '../utils/notificationService';
import './CoursesPlatform.css';

const getAuth = () => {
  const token = localStorage.getItem('token');
  const user = JSON.parse(localStorage.getItem('user') || 'null');
  return { token, user };
};

const badgeStyle = (status) => {
  if (status === 'approved') {
    return {
      color: 'var(--success-color)',
      background: 'rgba(22,163,74,0.16)',
      borderColor: 'rgba(22,163,74,0.32)'
    };
  }
  if (status === 'rejected') {
    return {
      color: 'var(--danger-color)',
      background: 'rgba(185,28,28,0.12)',
      borderColor: 'rgba(185,28,28,0.25)'
    };
  }
  return {
    color: 'var(--warning-color)',
    background: 'rgba(217,119,6,0.14)',
    borderColor: 'rgba(217,119,6,0.28)'
  };
};

const MentorSubmissions = () => {
  const { token, user } = useMemo(getAuth, []);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [submissions, setSubmissions] = useState([]);
  const [busyId, setBusyId] = useState('');

  const load = async () => {
    if (!token) return;
    setLoading(true);
    setError('');
    try {
      const res = await api.get('/api/mini-projects/submissions', {
        headers: { Authorization: `Bearer ${token}` }
      });
      setSubmissions(Array.isArray(res.data?.submissions) ? res.data.submissions : []);
    } catch (err) {
      const msg = err.response?.data?.message || 'Failed to load submissions';
      setError(msg);
      showError(msg, 'Submissions');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (user?.role !== 'mentor') return;
    load();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const review = async (id, action) => {
    if (!token) return;
    setBusyId(id);
    setError('');
    try {
      await api.put(`/api/mini-projects/${id}/${action}`, {}, {
        headers: { Authorization: `Bearer ${token}` }
      });
      showSuccess(`Submission ${action}d`, 'Updated');
      await load();
    } catch (err) {
      const msg = err.response?.data?.message || 'Failed to update submission';
      setError(msg);
      showError(msg, 'Review Failed');
    } finally {
      setBusyId('');
    }
  };

  if (user?.role !== 'mentor') return null;

  return (
    <section className="course-panel" aria-label="Project submissions" style={{ marginTop: '1rem' }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', gap: '1rem', flexWrap: 'wrap', alignItems: 'center' }}>
        <div>
          <h2 style={{ marginTop: 0 }}>Project Submissions</h2>
          <div className="helper-text">Review mini project submissions from students.</div>
        </div>
      </div>

      {error ? <div className="error-banner" style={{ marginTop: '0.75rem' }}>{error}</div> : null}
      {loading ? <div className="helper-text" style={{ marginTop: '0.75rem' }}>Loading submissions…</div> : null}

      {!loading && submissions.length === 0 ? (
        <div className="helper-text" style={{ marginTop: '0.75rem' }}>No submissions yet.</div>
      ) : null}

      {!loading && submissions.length > 0 ? (
        <div style={{ overflowX: 'auto', marginTop: '0.75rem' }}>
          <table style={{ width: '100%', borderCollapse: 'collapse' }}>
            <thead>
              <tr>
                <th style={{ textAlign: 'left', padding: '0.6rem 0.35rem' }}>Student</th>
                <th style={{ textAlign: 'left', padding: '0.6rem 0.35rem' }}>Course</th>
                <th style={{ textAlign: 'left', padding: '0.6rem 0.35rem' }}>File</th>
                <th style={{ textAlign: 'left', padding: '0.6rem 0.35rem' }}>Status</th>
                <th style={{ textAlign: 'left', padding: '0.6rem 0.35rem' }}>Submitted</th>
                <th style={{ textAlign: 'left', padding: '0.6rem 0.35rem' }}>Actions</th>
              </tr>
            </thead>
            <tbody>
              {submissions.map((s) => (
                <tr key={s._id} style={{ borderTop: '1px solid var(--border-color)' }}>
                  <td style={{ padding: '0.6rem 0.35rem', fontWeight: 900 }}>
                    {s.studentId?.name || 'Student'}
                    <div className="helper-text">{s.studentId?.email || '—'}</div>
                  </td>
                  <td style={{ padding: '0.6rem 0.35rem' }}>{s.courseId?.title || '—'}</td>
                  <td style={{ padding: '0.6rem 0.35rem' }}>
                    {s.file?.url ? (
                      <a href={s.file.url} target="_blank" rel="noreferrer">
                        {s.file.originalName || 'Download'}
                      </a>
                    ) : (
                      '—'
                    )}
                  </td>
                  <td style={{ padding: '0.6rem 0.35rem' }}>
                    <span
                      className="course-status-badge"
                      style={{
                        ...badgeStyle(s.status),
                        borderWidth: '1px',
                        borderStyle: 'solid'
                      }}
                    >
                      {String(s.status || 'pending').toUpperCase()}
                    </span>
                  </td>
                  <td style={{ padding: '0.6rem 0.35rem', color: 'var(--text-secondary)' }}>
                    {s.submittedAt ? new Date(s.submittedAt).toLocaleString() : '—'}
                  </td>
                  <td style={{ padding: '0.6rem 0.35rem' }}>
                    <div style={{ display: 'flex', gap: '0.5rem', flexWrap: 'wrap' }}>
                      <button
                        type="button"
                        className="btn-primary-soft"
                        onClick={() => review(s._id, 'approve')}
                        disabled={busyId === s._id || s.status === 'approved'}
                      >
                        Approve ✅
                      </button>
                      <button
                        type="button"
                        className="btn-secondary-soft"
                        onClick={() => review(s._id, 'reject')}
                        disabled={busyId === s._id || s.status === 'rejected'}
                      >
                        Reject ❌
                      </button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ) : null}
    </section>
  );
};

export default MentorSubmissions;
