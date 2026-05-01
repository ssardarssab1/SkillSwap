import { useState, useEffect } from 'react';
import { Link } from 'react-router-dom';
import api, { API_BASE_URL } from '../lib/api';
import { showSuccess, showError } from '../utils/notificationService';
import { CLIENT_WORKFLOW_STEPS, getStatusClass } from '../utils/statusUtils';
import MentorPayments from './MentorPayments';
import CreateTest from './CreateTest';
import MentorSubmissions from './MentorSubmissions';
import './MentorDashboard.css';

const normalizeImageSrc = (value) => {
  const src = String(value || '').trim();
  if (!src) return '';
  if (src.startsWith('http://') || src.startsWith('https://') || src.startsWith('blob:')) return src;
  if (src.startsWith('/')) return `${API_BASE_URL}${src}`;
  return src;
};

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

  const [profileLoading, setProfileLoading] = useState(true);
  const [profileBusy, setProfileBusy] = useState(false);
  const [profileError, setProfileError] = useState('');
  const [profileForm, setProfileForm] = useState({
    bio: '',
    profileImage: '',
    experience: ''
  });

  const [profileImageFile, setProfileImageFile] = useState(null);
  const [profileImagePreview, setProfileImagePreview] = useState('');

  const token = localStorage.getItem('token');

  useEffect(() => {
    if (!token) return;

    // Load mentor profile details
    api.get('/api/users/profile', {
      headers: { Authorization: `Bearer ${token}` }
    })
    .then(res => {
      const data = res.data || {};
      setProfileForm({
        bio: data.bio || '',
        profileImage: data.profileImage || '',
        experience: data.experience || ''
      });
      setProfileImagePreview(normalizeImageSrc(data.profileImage || ''));
      setProfileError('');
      setProfileLoading(false);
    })
    .catch(err => {
      console.error(err);
      setProfileError(err.response?.data?.message || 'Failed to load mentor profile');
      setProfileLoading(false);
    });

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

    return undefined;
  }, [token]);

  const onProfileChange = (key, value) => {
    setProfileForm(prev => ({ ...prev, [key]: value }));
  };

  const onPickProfileImage = (file) => {
    setProfileImageFile(file || null);

    if (!file) {
      setProfileImagePreview(normalizeImageSrc(profileForm.profileImage));
      return;
    }

    const objectUrl = URL.createObjectURL(file);
    setProfileImagePreview(objectUrl);
  };

  useEffect(() => {
    return () => {
      if (profileImagePreview && profileImagePreview.startsWith('blob:')) {
        try {
          URL.revokeObjectURL(profileImagePreview);
        } catch {
          // ignore
        }
      }
    };
  }, [profileImagePreview]);

  const onSaveProfile = async () => {
    if (!token) return;

    setProfileBusy(true);
    setProfileError('');
    try {
      // Upload image first (optional)
      if (profileImageFile) {
        const fd = new FormData();
        fd.append('image', profileImageFile);
        const imageRes = await api.post('/api/users/profile/image', fd, {
          headers: { Authorization: `Bearer ${token}` }
        });

        const updatedImageUser = imageRes.data || {};
        if (updatedImageUser.profileImage) {
          setProfileForm((prev) => ({ ...prev, profileImage: updatedImageUser.profileImage }));
          setProfileImagePreview(normalizeImageSrc(updatedImageUser.profileImage));
        }

        setProfileImageFile(null);
      }

      const res = await api.put(
        '/api/users/profile',
        {
          bio: profileForm.bio,
          experience: profileForm.experience
        },
        { headers: { Authorization: `Bearer ${token}` } }
      );

      const updated = res.data || {};
      setProfileForm({
        bio: updated.bio || '',
        profileImage: updated.profileImage || '',
        experience: updated.experience || ''
      });

      setProfileImagePreview(normalizeImageSrc(updated.profileImage || ''));

      // Keep localStorage user in sync (non-breaking)
      try {
        const stored = JSON.parse(localStorage.getItem('user') || 'null');
        if (stored && typeof stored === 'object') {
          localStorage.setItem('user', JSON.stringify({ ...stored, ...updated }));
        }
      } catch {
        // ignore
      }

      showSuccess('Profile updated successfully', 'Saved');
    } catch (err) {
      const msg = err.response?.data?.message || 'Failed to update profile';
      setProfileError(msg);
      showError(msg, 'Update Failed');
    } finally {
      setProfileBusy(false);
    }
  };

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

        <Link to="/courses/mentor#course-create" className="btn-post-new">
          <span>📚</span> Create Course
        </Link>

        <Link to="/courses/mentor" className="btn-post-new">
          <span>🛠️</span> Courses Panel
        </Link>

        <Link to="/courses/mentor#lecture-add" className="btn-post-new">
          <span>🎬</span> Add Lecture
        </Link>
      </div>

      {/* Mentor Profile Editor */}
      <section className="mentor-profile-editor" aria-label="Edit mentor profile">
        <div className="mentor-profile-editor-header">
          <div>
            <h2>My Mentor Profile</h2>
            <p className="mentor-profile-editor-sub">Update what students see on your public profile.</p>
          </div>
          <button
            type="button"
            className="btn-primary"
            onClick={onSaveProfile}
            disabled={profileBusy || profileLoading}
          >
            {profileBusy ? 'Saving…' : 'Save Profile'}
          </button>
        </div>

        {profileError ? <div className="mentor-profile-editor-error">{profileError}</div> : null}

        {profileLoading ? (
          <div className="mentor-profile-editor-loading">Loading profile…</div>
        ) : (
          <div className="mentor-profile-editor-form">
            <div className="mentor-profile-field">
              <label htmlFor="mentorBio">Bio</label>
              <textarea
                id="mentorBio"
                value={profileForm.bio}
                onChange={(e) => onProfileChange('bio', e.target.value)}
                placeholder="Write a short bio for students (2–4 sentences)"
              />
            </div>

            <div className="mentor-profile-field">
              <label htmlFor="mentorExperience">Experience</label>
              <input
                id="mentorExperience"
                value={profileForm.experience}
                onChange={(e) => onProfileChange('experience', e.target.value)}
                placeholder="e.g., 5+ years in React, ex-Company, Freelance"
              />
            </div>

            <div className="mentor-profile-field">
              <label htmlFor="mentorProfileImage">Profile Image</label>
              <input
                id="mentorProfileImage"
                type="file"
                accept="image/png,image/jpeg,image/webp"
                onChange={(e) => onPickProfileImage(e.target.files?.[0] || null)}
              />

              {profileImagePreview ? (
                <div className="mentor-profile-image-preview" aria-label="Profile image preview">
                  <img src={profileImagePreview} alt="Profile preview" />
                </div>
              ) : (
                <div className="mentor-profile-editor-help">No profile image uploaded yet.</div>
              )}

              <div className="mentor-profile-editor-help">
                Choose an image from your device. It will be uploaded when you click Save Profile.
              </div>
            </div>
          </div>
        )}
      </section>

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

      <MentorPayments />

      <CreateTest />

      <MentorSubmissions />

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


