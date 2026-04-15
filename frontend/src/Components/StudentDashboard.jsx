import { useState, useEffect } from 'react';
import { Link } from 'react-router-dom';
import api from '../lib/api';
import { getStatusClass, normalizeStatus } from '../utils/statusUtils';
import './StudentDashboard.css';

const StudentDashboard = () => {
  const [projects, setProjects] = useState([]);
  const [stats, setStats] = useState(null);
  const [loading, setLoading] = useState(true);
  const token = localStorage.getItem('token');

  // Fetch assigned projects and statistics for the logged-in student
  useEffect(() => {
    const fetchProjectsAndStats = async () => {
      try {
        const [projectsRes, statsRes] = await Promise.all([
          api.get('/api/projects/student', {
            headers: { Authorization: `Bearer ${token}` }
          }),
          api.get('/api/projects/stats/student', {
            headers: { Authorization: `Bearer ${token}` }
          })
        ]);
        setProjects(projectsRes.data);
        setStats(statsRes.data);
      } catch (error) {
        console.log(error);
      } finally {
        setLoading(false);
      }
    };
    fetchProjectsAndStats();
  }, [token]);

  const getStatusColor = (status) => getStatusClass(status);

  const getStatusIcon = (status) => {
    const normalized = normalizeStatus(status);
    switch (normalized) {
      case 'uploaded':
        return '↑';
      case 'assigned':
        return '↔';
      case 'in progress':
        return '⚡';
      case 'under review':
        return '↻';
      case 'revision requested':
        return '✏';
      case 'approved':
        return '✓';
      case 'awaiting payment':
        return '$';
      case 'completed':
        return '✔';
      case 'pending':
        return '⏳';
      default:
        return '•';
    }
  };

  const statsData = stats ? [
    {
      label: 'Assigned Projects',
      value: stats.assignedProjects,
      icon: '📚',
      color: 'stat-primary'
    },
    {
      label: 'Submitted',
      value: stats.submittedProjects,
      icon: '📤',
      color: 'stat-blue'
    },
    {
      label: 'Completed',
      value: stats.completedProjects,
      icon: '✅',
      color: 'stat-green'
    },
    {
      label: 'Revisions Requested',
      value: stats.revisionRequested,
      icon: '🔄',
      color: 'stat-orange'
    }
  ] : [
    {
      label: 'Assigned Projects',
      value: projects.length,
      icon: '📚',
      color: 'stat-primary'
    },
    {
      label: 'Submitted',
      value: projects.filter(p => p.status?.toLowerCase() === 'submitted').length,
      icon: '📤',
      color: 'stat-blue'
    },
    {
      label: 'Completed',
      value: projects.filter(p => p.status?.toLowerCase() === 'completed').length,
      icon: '✅',
      color: 'stat-green'
    },
    {
      label: 'Revisions Requested',
      value: projects.filter(p => p.status?.toLowerCase() === 'revision requested').length,
      icon: '🔄',
      color: 'stat-orange'
    }
  ];

  return (
    <div className="student-dashboard">
      {/* Hero Header */}
      <div className="dashboard-hero">
        <div className="hero-overlay"></div>
        <div className="hero-content">
          <h1>Welcome to Your Learning Journey</h1>
          <p>Track your assigned projects and learn from expert mentors</p>
        </div>
      </div>

      {/* Stats Section */}
      <div className="dashboard-stats-container">
        {statsData.map((stat, idx) => (
          <div key={idx} className={`dashboard-stat-card ${stat.color}`}>
            <div className="stat-icon-circle">{stat.icon}</div>
            <div className="stat-info">
              <div className="stat-value">{stat.value}</div>
              <div className="stat-text">{stat.label}</div>
            </div>
          </div>
        ))}
      </div>

      {/* Projects Section */}
      <div className="projects-section">
        <div className="section-header">
          <h2>My Assigned Projects</h2>
          <span className="projects-count">{projects.length} projects</span>
        </div>

        {loading ? (
          <div className="loading-state">
            <div className="spinner"></div>
            <p>Loading your projects...</p>
          </div>
        ) : projects.length === 0 ? (
          <div className="empty-state">
            <div className="empty-icon">📭</div>
            <h3>No Projects Assigned Yet</h3>
            <p>Your mentor will assign projects soon. Check back regularly!</p>
          </div>
        ) : (
          <div className="projects-list-container">
            {projects.map(project => (
              <Link key={project._id} to={`/projects/${project._id}`} className="student-project-link">
                <div className="student-project-item">
                  <div className="project-left">
                    <div className={`status-indicator ${getStatusColor(project.status)}`}>
                      <span className="status-icon">{getStatusIcon(project.status)}</span>
                    </div>
                    <div className="project-details">
                      <h3 className="project-title">{project.title}</h3>
                      <div className="project-meta-info">
                        <div className="meta">
                          <span className="meta-icon">👨‍🏫</span>
                          <span className="meta-text">Mentor: {project.assignedMentors?.[0]?.name || 'TBD'}</span>
                        </div>
                        <div className="meta">
                          <span className="meta-icon">📅</span>
                          <span className="meta-text">Due: {project.deadline ? new Date(project.deadline).toLocaleDateString() : 'N/A'}</span>
                        </div>
                      </div>
                    </div>
                  </div>
                  <div className="project-right">
                    <span className={`status-badge ${getStatusColor(project.status)}`}>
                      {project.status || 'N/A'}
                    </span>
                  </div>
                </div>
              </Link>
            ))}
          </div>
        )}
      </div>
    </div>
  );
};

export default StudentDashboard;

