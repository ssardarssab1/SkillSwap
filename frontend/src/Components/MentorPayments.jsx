import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import api from '../lib/api';
import { showError, showSuccess } from '../utils/notificationService';

const MentorPayments = () => {
  const [items, setItems] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [busyId, setBusyId] = useState('');

  const token = localStorage.getItem('token');

  const load = async () => {
    if (!token) return;
    setLoading(true);
    setError('');
    try {
      const res = await api.get('/api/payments/pending', {
        headers: { Authorization: `Bearer ${token}` }
      });
      setItems(Array.isArray(res.data) ? res.data : []);
    } catch (err) {
      setError(err.response?.data?.message || 'Failed to load pending payments');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    load();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const approve = async (paymentId) => {
    if (!token) return;
    setBusyId(paymentId);
    setError('');
    try {
      await api.put(`/api/payments/${paymentId}/approve`, {}, {
        headers: { Authorization: `Bearer ${token}` }
      });
      showSuccess('Payment approved and student enrolled.', 'Approved');
      setItems((prev) => prev.filter((p) => p._id !== paymentId));
    } catch (err) {
      const msg = err.response?.data?.message || 'Failed to approve payment';
      setError(msg);
      showError(msg, 'Approve Failed');
    } finally {
      setBusyId('');
    }
  };

  return (
    <section className="projects-section" aria-label="Pending payments">
      <div className="section-title-bar">
        <h2>Pending Payments</h2>
        <span className="count-badge">{items.length}</span>
      </div>

      {error ? <div className="error-banner">{error}</div> : null}

      {loading ? (
        <div className="loading-state">
          <div className="spinner"></div>
          <p>Loading pending payments...</p>
        </div>
      ) : items.length === 0 ? (
        <div className="empty-state">
          <div className="empty-icon">✅</div>
          <h3>No Pending Payments</h3>
          <p>Student payments will appear here when submitted.</p>
        </div>
      ) : (
        <div className="available-projects-grid">
          {items.map((item) => {
            const busy = busyId === item._id;
            return (
              <div key={item._id} className="available-project-card">
                <div className="card-header">
                  <h3>{item.course?.title || 'Course'}</h3>
                  <span className="course-status-badge is-pending">Pending</span>
                </div>
                <div className="card-body">
                  <p className="project-description">Student: {item.student?.name || 'Student'}</p>
                  <p className="project-description">Transaction ID: {item.transactionId}</p>
                </div>
                <div className="card-footer">
                  <button
                    type="button"
                    onClick={() => approve(item._id)}
                    className="btn-pick-project"
                    disabled={busy}
                    aria-disabled={busy}
                  >
                    {busy ? 'Approving…' : 'Approve'}
                  </button>
                  <Link
                    to={`/courses/${item.course?._id}`}
                    className="btn-pick-project"
                    style={{ textDecoration: 'none' }}
                  >
                    View Course
                  </Link>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </section>
  );
};

export default MentorPayments;
