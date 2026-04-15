import { useState, useEffect } from 'react';
import { Link } from 'react-router-dom';
import api from '../lib/api';
import { showSuccess, showError } from '../utils/notificationService';
import { CLIENT_WORKFLOW_STEPS, getStatusClass } from '../utils/statusUtils';
import './MentorDashboard.css';

const MentorDashboard = () => {
  const [availableProjects, setAvailableProjects] = useState([]);
  const [myProjects, setMyProjects] = useState([]);
  const [selectedProject, setSelectedProject] = useState(null);
  const [selectedStudents, setSelectedStudents] = useState([]);
  const [students, setStudents] = useState([]);
  const [stats, setStats] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [assignmentError, setAssignmentError] = useState('');

  const token = localStorage.getItem('token');

  useEffect(() => {
    if (!token) return;

    // Fetch available projects for mentor
    api.get('/api/projects/available', {
      headers: { Authorization: `Bearer ${token}` }
    })
    .then(res => setAvailableProjects(res.data))
    .catch(err => {
      console.error(err);
      setError('Failed to load available projects');
    });

    // Fetch my assigned projects
    api.get('/api/projects/my', {
      headers: { Authorization: `Bearer ${token}` }
    })
    .then(res => setMyProjects(res.data))
    .catch(err => {
      console.error(err);
      setError('Failed to load your projects');
    });

    // Fetch stats
    api.get('/api/projects/stats/mentor', {
      headers: { Authorization: `Bearer ${token}` }
    })
    .then(res => setStats(res.data))
    .catch(err => {
      console.error(err);
    });

    // Fetch all students
    api.get('/api/users/students', {
      headers: { Authorization: `Bearer ${token}` }
    })
    .then(res => {
      setStudents(res.data);
      setLoading(false);
    })
    .catch(err => {
      console.error(err);
      setLoading(false);
    });

  }, [token]);

  const handlePickProject = (project) => {
    setSelectedProject(project);
    setSelectedStudents([]);
    setAssignmentError('');
  };

  const toggleStudent = (studentId) => {
    setSelectedStudents(prev =>
      prev.includes(studentId)
        ? prev.filter(id => id !== studentId)
        : [...prev, studentId]
    );
  };

  const handleAssignToStudents = () => {
    if (selectedStudents.length === 0) {
      setAssignmentError('Please select at least one student');
      return;
    }

    api.post(`/api/projects/${selectedProject._id}/assign`, 
      { students: selectedStudents },
      { headers: { Authorization: `Bearer ${token}` } }
    )
    .then(res => {
      setMyProjects([...myProjects, res.data]);
      setAvailableProjects(prev => prev.filter(p => p._id !== selectedProject._id));
      setSelectedProject(null);
      setSelectedStudents([]);
      setAssignmentError('');
      showSuccess(
        `Project assigned to ${selectedStudents.length} student${selectedStudents.length !== 1 ? 's' : ''}!`,
        'Assignment Successful'
      );
    })
    .catch(err => {
      const errorMsg = err.response?.data?.message || 'Assignment failed';
      setAssignmentError(errorMsg);
      showError(errorMsg, 'Assignment Failed');
      console.error(err);
    });
  };

  const getTotalStudentsAssigned = () => {
    return myProjects.reduce((sum, project) => sum + (project.assignedStudents?.length || 0), 0);
  };

  const statsData = stats ? [
    {
      label: 'Assigned Projects',
      value: stats.assignedProjects,
      icon: '📊',
      color: 'stat-primary'
    },
    {
      label: 'Pending Review',
      value: stats.pendingReview,
      icon: '⏳',
      color: 'stat-warning'
    },
    {
      label: 'Revisions Requested',
      value: stats.requestedRevisions,
      icon: '📝',
      color: 'stat-orange'
    },
    {
      label: 'Completed',
      value: stats.completedProjects,
      icon: '✅',
      color: 'stat-green'
    }
  ] : [
    {
      label: 'Active Projects',
      value: myProjects.length,
      icon: '📊',
      color: 'stat-primary'
    },
    {
      label: 'Available Projects',
      value: availableProjects.length,
      icon: '📌',
      color: 'stat-blue'
    },
    {
      label: 'Students Guided',
      value: getTotalStudentsAssigned(),
      icon: '👥',
      color: 'stat-green'
    }
  ];
  const workflowSteps = CLIENT_WORKFLOW_STEPS;

  return (
    <div className="mentor-dashboard">
      {/* Hero Header */}
      <div className="dashboard-hero">
        <div className="hero-overlay"></div>
        <div className="hero-content">
          <h1>Mentor Dashboard</h1>
          <p>Guide students, manage projects, and shape the future</p>
        </div>
      </div>

      {/* Stats Section */}
      <div className="stats-wrap">
        {statsData.map((stat, idx) => (
          <div key={idx} className={`stat-card-mentor ${stat.color}`}>
            <div className="stat-icon">{stat.icon}</div>
            <div className="stat-info">
              <div className="stat-value">{stat.value}</div>
              <div className="stat-label">{stat.label}</div>
            </div>
          </div>
        ))}
      </div>

      {/* Action Button */}
      <div className="action-bar">
        <Link to="/projects/upload" className="btn-post-new">
          <span>➕</span> Post New Project
        </Link>
      </div>
      <div className="workflow-panel">
        <div className="workflow-header">
          <h3>Project Workflow</h3>
          <span className="workflow-note">Track each project from upload to completion</span>
        </div>
        <div className="workflow-steps">
          {workflowSteps.map((step) => (
            <span key={step} className={`status-badge ${getStatusClass(step)}`}>
              {step}
            </span>
          ))}
        </div>
      </div>

      {error && <div className="error-banner">{error}</div>}

      {/* My Active Projects */}
      <section className="projects-section">
        <div className="section-title-bar">
          <h2>My Active Projects</h2>
          <span className="count-badge">{myProjects.length}</span>
        </div>

        {loading ? (
          <div className="loading-state">
            <div className="spinner"></div>
            <p>Loading your projects...</p>
          </div>
        ) : myProjects.length === 0 ? (
          <div className="empty-state">
            <div className="empty-icon">📭</div>
            <h3>No Active Projects</h3>
            <p>Pick projects from available projects or post your own</p>
          </div>
        ) : (
          <div className="projects-grid">
            {myProjects.map(project => (
              <Link key={project._id} to={`/projects/${project._id}`} className="mentor-project-link">
                <div className="mentor-project-card">
                  <div className="card-header">
                    <h3>{project.title}</h3>
                    <span className={`status-badge ${getStatusClass(project.status || 'Assigned')}`}>
                      {project.status || 'Assigned'}
                    </span>
                  </div>
                  <div className="card-body">
                    <div className="project-stat">
                      <span className="stat-icon-small">👥</span>
                      <div>
                        <span className="stat-label-small">Students Assigned</span>
                        <span className="stat-value-small">{project.assignedStudents?.length || 0}</span>
                      </div>
                    </div>
                  </div>
                </div>
              </Link>
            ))}
          </div>
        )}
      </section>

      {/* Available Projects */}
      <section className="projects-section">
        <div className="section-title-bar">
          <h2>Available Projects</h2>
          <span className="count-badge">{availableProjects.length}</span>
        </div>

        {availableProjects.length === 0 ? (
          <div className="empty-state">
            <div className="empty-icon">✅</div>
            <h3>No Available Projects</h3>
            <p>All projects have been picked! You can post your own or wait for more projects.</p>
          </div>
        ) : (
          <div className="available-projects-grid">
            {availableProjects.map(project => (
              <div key={project._id} className="available-project-card">
                <div className="card-header">
                  <h3>{project.title}</h3>
                  <span className={`status-badge ${getStatusClass(project.status || 'Pending')}`}>
                    {project.status || 'Pending'}
                  </span>
                </div>
                <div className="card-body">
                  <p className="project-description">{project.description || 'No description provided'}</p>
                </div>
                <div className="card-footer">
                  <button 
                    onClick={() => handlePickProject(project)}
                    className="btn-pick-project"
                  >
                    Pick & Assign
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </section>

      {/* Assignment Modal */}
      {selectedProject && (
        <div className="modal-overlay" onClick={() => setSelectedProject(null)}>
          <div className="modal-box" onClick={(e) => e.stopPropagation()}>
            <div className="modal-header">
              <h2>Assign Students</h2>
              <button className="btn-close" onClick={() => setSelectedProject(null)}>✕</button>
            </div>

            <div className="modal-body">
              <div className="project-info">
                <h3>{selectedProject.title}</h3>
                <p>Select students to assign to this project</p>
              </div>

              <div className="students-list-modal">
                {students.length === 0 ? (
                  <p className="no-students">No students available</p>
                ) : (
                  students.map(student => (
                    <label key={student._id} className="student-checkbox-item">
                      <input
                        type="checkbox"
                        checked={selectedStudents.includes(student._id)}
                        onChange={() => toggleStudent(student._id)}
                      />
                      <span className="checkbox-label">{student.name}</span>
                      <span className="checkbox-email">{student.email}</span>
                    </label>
                  ))
                )}
              </div>

              {assignmentError && <div className="error-message">{assignmentError}</div>}

              <div className="selected-count">
                {selectedStudents.length} student{selectedStudents.length !== 1 ? 's' : ''} selected
              </div>
            </div>

            <div className="modal-footer">
              <button 
                onClick={() => setSelectedProject(null)}
                className="btn-cancel"
              >
                Cancel
              </button>
              <button 
                onClick={handleAssignToStudents}
                className="btn-assign"
                disabled={selectedStudents.length === 0}
              >
                Assign to {selectedStudents.length} Student{selectedStudents.length !== 1 ? 's' : ''}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default MentorDashboard;


