import { useState, useEffect } from 'react';
import { Link } from 'react-router-dom';
import api from '../lib/api';
import { CLIENT_WORKFLOW_STEPS, getStatusClass, getStatusStepIndex } from '../utils/statusUtils';
import './ClientDashboard.css';

const ClientDashboard = () => {
  const [projects, setProjects] = useState([]);
  const [stats, setStats] = useState(null);
  const [loading, setLoading] = useState(true);
  const token = localStorage.getItem('token');

  useEffect(() => {
    if (!token) {
      return;
    }

    Promise.all([
      api.get('/api/projects/client', {
        headers: { Authorization: `Bearer ${token}` },
      }),
      api.get('/api/projects/stats/client', {
        headers: { Authorization: `Bearer ${token}` },
      }),
    ])
      .then(([projectsRes, statsRes]) => {
        setProjects(projectsRes.data);
        setStats(statsRes.data);
      })
      .catch((err) => {
        console.error(err);
      })
      .finally(() => {
        setLoading(false);
      });
  }, [token]);

  const workflowSteps = CLIENT_WORKFLOW_STEPS;

  const statsData = stats
    ? [
        {
          label: 'Total Projects',
          value: stats.totalProjects,
          icon: 'TOT',
          color: 'stat-primary',
        },
        {
          label: 'In Progress',
          value: stats.inProgressProjects,
          icon: 'IP',
          color: 'stat-orange',
        },
        {
          label: 'Awaiting Payment',
          value: stats.awaitingPayment,
          icon: 'PAY',
          color: 'stat-warning',
        },
        {
          label: 'Completed',
          value: stats.completedProjects,
          icon: 'OK',
          color: 'stat-green',
        },
      ]
    : [];

  return (
    <div className="client-dashboard">
      <div className="dashboard-header">
        <div className="header-content">
          <h1>Client Dashboard</h1>
          <p>Manage your projects and track mentor assignments</p>
        </div>
        <Link to="/projects/upload" className="btn-primary-upload">
          <span>+</span> Post New Project
        </Link>
      </div>

      <div className="stats-container">
        {statsData.map((stat, idx) => (
          <div key={idx} className={`stat-card ${stat.color}`}>
            <div className="stat-icon">{stat.icon}</div>
            <div className="stat-content">
              <div className="stat-value">{stat.value}</div>
              <div className="stat-label">{stat.label}</div>
            </div>
          </div>
        ))}
      </div>

      <div className="projects-container">
        <div className="section-header">
          <h2>Your Projects</h2>
          <span className="project-count">{projects.length} projects</span>
        </div>

        {loading ? (
          <div className="loading-state">
            <div className="loader"></div>
            <p>Loading your projects...</p>
          </div>
        ) : projects.length === 0 ? (
          <div className="empty-state">
            <div className="empty-icon">No Data</div>
            <h3>No Projects Yet</h3>
            <p>Start by posting your first project to get mentors and students involved</p>
            <Link to="/projects/upload" className="btn-empty-action">
              Post Your First Project
            </Link>
          </div>
        ) : (
          <div className="projects-grid">
            {projects.map((project) => (
              <div key={project._id} className="project-card">
                <div className="card-header">
                  <h3>{project.title}</h3>
                  <span className={`status-badge ${getStatusClass(project.status)}`}>
                    {project.status || 'N/A'}
                  </span>
                </div>

                <div className="card-body">
                  <div className="project-meta">
                    <div className="meta-item">
                      <span className="meta-icon">M</span>
                      <div>
                        <span className="meta-label">Mentors Assigned</span>
                        <span className="meta-value">{project.assignedMentors?.length || 0}</span>
                      </div>
                    </div>
                    <div className="meta-item">
                      <span className="meta-icon">D</span>
                      <div>
                        <span className="meta-label">Deadline</span>
                        <span className="meta-value">
                          {project.deadline ? new Date(project.deadline).toLocaleDateString() : 'N/A'}
                        </span>
                      </div>
                    </div>
                  </div>
                  <div className="status-timeline" aria-label="Project workflow">
                    {workflowSteps.map((step, idx) => {
                      const currentIndex = getStatusStepIndex(project);
                      const state =
                        idx < currentIndex ? 'is-complete' : idx === currentIndex ? 'is-current' : 'is-upcoming';
                      return (
                        <div key={step} className={`timeline-step ${state}`}>
                          <span className="step-dot"></span>
                          <span className="step-label">{step}</span>
                        </div>
                      );
                    })}
                  </div>
                </div>

                <div className="card-footer">
                  <Link to={`/projects/${project._id}`} className="btn-view">
                    View Details
                  </Link>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
};

export default ClientDashboard;

