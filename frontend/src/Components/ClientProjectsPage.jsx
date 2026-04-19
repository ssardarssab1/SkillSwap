import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import api from '../lib/api';
import { getStatusClass } from '../utils/statusUtils';
import './ClientProjectsPage.css';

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
    <div className="client-projects-page">
      <div className="client-projects-header">
        <div>
          <h2>Projects</h2>
          <p className="client-projects-subtitle">Track status, deadlines, and next actions.</p>
        </div>
        <Link to="/projects/upload" className="btn btn-gradient">
          <i className="fa-solid fa-plus" aria-hidden="true"></i>
          Post Project
        </Link>
      </div>

      {loading ? (
        <div className="client-projects-state">
          <div className="spinner" aria-hidden="true" />
          <p>Loading your projects...</p>
        </div>
      ) : projects.length === 0 ? (
        <div className="client-projects-state">
          <div className="empty-icon" aria-hidden="true">📭</div>
          <h3>No projects yet</h3>
          <p>Post your first project to start working with mentors and students.</p>
          <Link to="/projects/upload" className="btn btn-primary">Post a project</Link>
        </div>
      ) : (
        <div className="client-projects-grid">
          {projects.map((project) => (
            <div key={project._id} className="client-project-card">
              <div className="card-top">
                <div className="card-title">{project.title}</div>
                <span className={`status-badge ${getStatusClass(project.status)}`}>{project.status || 'N/A'}</span>
              </div>
              <div className="card-meta">
                <div className="meta-row">
                  <span className="meta-label">Deadline</span>
                  <span className="meta-value">
                    {project.deadline ? new Date(project.deadline).toLocaleDateString() : 'No deadline'}
                  </span>
                </div>
                <div className="meta-row">
                  <span className="meta-label">Budget</span>
                  <span className="meta-value">{project.budget || 'N/A'}</span>
                </div>
              </div>
              <div className="card-actions">
                <Link to={`/projects/${project._id}`} className="btn btn-outline btn-sm">
                  View details
                </Link>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
};

export default ClientProjectsPage;

