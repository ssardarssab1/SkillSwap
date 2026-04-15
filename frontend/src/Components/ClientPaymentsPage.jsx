import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import api from '../lib/api';

const ClientPaymentsPage = () => {
  const [projects, setProjects] = useState([]);
  const [loading, setLoading] = useState(true);
  const token = localStorage.getItem('token');

  useEffect(() => {
    const fetchProjects = async () => {
      try {
        const res = await api.get('/api/projects/client', {
          headers: { Authorization: `Bearer ${token}` },
        });
        setProjects(res.data || []);
      } catch (err) {
        console.error(err);
      } finally {
        setLoading(false);
      }
    };

    if (token) {
      fetchProjects();
    }
  }, [token]);

  const paymentRelated = projects.filter((project) =>
    project.mentorReview?.status === 'Approved' ||
    ['pending', 'paid', 'confirmed', 'failed'].includes(project.paymentStatus) ||
    ['Awaiting Payment', 'Approved - Awaiting Payment', 'Completed'].includes(project.status)
  );

  return (
    <div>
      <h2>Payments</h2>
      {loading ? (
        <p>Loading payment items...</p>
      ) : paymentRelated.length === 0 ? (
        <p>No payment-related projects yet.</p>
      ) : (
        paymentRelated.map((project) => (
          <div key={project._id} style={{ padding: '12px 0', borderBottom: '1px solid #ddd' }}>
            <div style={{ fontWeight: 600 }}>{project.title}</div>
            <div style={{ margin: '4px 0' }}>Status: {project.status}</div>
            <Link to={`/projects/${project._id}`}>Open Payment Details</Link>
          </div>
        ))
      )}
    </div>
  );
};

export default ClientPaymentsPage;

