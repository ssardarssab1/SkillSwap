import { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import api from '../lib/api';
import { showError } from '../utils/notificationService';
import MiniProjectUpload from './MiniProjectUpload';

const getAuth = () => {
  const token = localStorage.getItem('token');
  const user = JSON.parse(localStorage.getItem('user') || 'null');
  return { token, user };
};

const statusStyle = (status) => {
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

const MiniProjectSection = ({ courseId }) => {
  const { token } = useMemo(getAuth, []);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [configured, setConfigured] = useState(false);
  const [miniProject, setMiniProject] = useState(null);
  const [submission, setSubmission] = useState(null);
  const [showDetails, setShowDetails] = useState(false);

  const load = async () => {
    if (!token || !courseId) return;
    setLoading(true);
    setError('');
    try {
      const res = await api.get(`/api/mini-projects/my/${courseId}`, {
        headers: { Authorization: `Bearer ${token}` }
      });
      setConfigured(Boolean(res.data?.configured));
      setMiniProject(res.data?.miniProject || null);
      setSubmission(res.data?.submission || null);
    } catch (err) {
      const msg = err.response?.data?.message || 'Failed to load mini project status';
      setError(msg);
      showError(msg, 'Mini Project');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    load();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [courseId]);

  const status = submission?.status || (submission ? 'pending' : 'not_submitted');

  return (
    <section
      className="course-panel"
      aria-label="Mini project"
      style={{ marginTop: '1rem' }}
    >
      <div style={{ display: 'flex', justifyContent: 'space-between', gap: '1rem', flexWrap: 'wrap', alignItems: 'center' }}>
        <div>
          <h2 style={{ marginTop: 0, marginBottom: '0.35rem' }}>Mini Project</h2>
          <div className="helper-text">Phase 2 (manual mentor review)</div>
        </div>

        {submission ? (
          <span
            className="course-status-badge"
            style={{
              ...statusStyle(submission.status),
              borderWidth: '1px',
              borderStyle: 'solid'
            }}
          >
            {String(submission.status || 'pending').toUpperCase()}
          </span>
        ) : configured ? (
          <span
            className="course-status-badge"
            style={{
              ...statusStyle('pending'),
              borderWidth: '1px',
              borderStyle: 'solid'
            }}
          >
            NOT SUBMITTED
          </span>
        ) : null}
      </div>

      {error ? <div className="error-banner" style={{ marginTop: '0.75rem' }}>{error}</div> : null}
      {loading ? <div className="helper-text" style={{ marginTop: '0.75rem' }}>Loading mini project…</div> : null}

      {!loading && !configured ? (
        <div className="helper-text" style={{ marginTop: '0.75rem' }}>
          No mini project is configured for this course.
        </div>
      ) : null}

      {!loading && configured ? (
        <div style={{ marginTop: '0.9rem', display: 'grid', gap: '0.75rem' }}>
          <button
            type="button"
            className="btn-secondary-soft"
            onClick={() => setShowDetails((v) => !v)}
          >
            {showDetails ? 'Hide Project' : 'View Project'}
          </button>

          {showDetails ? (
            <div style={{ border: '1px solid var(--border-color)', borderRadius: '14px', padding: '1rem', background: 'rgba(248,250,252,0.8)' }}>
              <div style={{ fontWeight: 900 }}>{miniProject?.title || 'Mini Project'}</div>
              <div className="helper-text" style={{ marginTop: '0.35rem', whiteSpace: 'pre-wrap' }}>
                {miniProject?.description || 'No description provided.'}
              </div>
              {miniProject?.durationHours ? (
                <div className="helper-text" style={{ marginTop: '0.5rem' }}>
                  Time duration: <strong>{miniProject.durationHours} hours</strong>
                </div>
              ) : null}
            </div>
          ) : null}

          {submission?.status === 'pending' ? (
            <div className="helper-text">
              Submission sent. Waiting for mentor approval.
            </div>
          ) : null}

          {submission?.status === 'approved' ? (
            <div className="helper-text">
              Approved. Earning phase unlocked.
            </div>
          ) : null}

          {submission?.status === 'rejected' ? (
            <div className="helper-text" style={{ color: 'var(--danger-color)' }}>
              Rejected – please resubmit.
            </div>
          ) : null}

          {submission?.file?.url ? (
            <div className="helper-text">
              Submitted file: <a href={submission.file.url} target="_blank" rel="noreferrer">{submission.file.originalName || 'Download'}</a>
            </div>
          ) : null}

          {(!submission || submission.status === 'rejected') ? (
            <MiniProjectUpload courseId={courseId} onUploaded={() => load()} />
          ) : null}

          {submission?.status === 'approved' ? (
            <div className="course-actions" style={{ marginTop: '0.25rem' }}>
              <Link className="btn-primary-soft" to="/student-dashboard">
                Go to Earning Phase
              </Link>
            </div>
          ) : null}
        </div>
      ) : null}
    </section>
  );
};

export default MiniProjectSection;
