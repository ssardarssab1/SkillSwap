import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import api from '../lib/api';

const ClientProjectsPage = () => {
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

  return (
    <div>
      <h2>Client Projects</h2>
      {loading ? (
        <p>Loading projects...</p>
      ) : projects.length === 0 ? (
        <p>No projects found.</p>
      ) : (
        <div>
          {projects.map((project) => (
            <div key={project._id} style={{ padding: '12px 0', borderBottom: '1px solid #ddd' }}>
              <div style={{ fontWeight: 600 }}>{project.title}</div>
              <div style={{ margin: '4px 0' }}>Status: {project.status}</div>
              <Link to={`/projects/${project._id}`}>Open Project</Link>
            </div>
          ))}
        </div>
      )}
    </div>
  );
};

export default ClientProjectsPage;

