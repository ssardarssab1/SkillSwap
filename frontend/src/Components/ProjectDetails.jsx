import { useState, useEffect } from 'react';
import { useParams, useNavigate, Link, useLocation } from 'react-router-dom';
import api from '../lib/api';
import { showSuccess, showError, showWarning } from '../utils/notificationService';
import StudentSubmission from './StudentSubmission';
import MentorReview from './MentorReview';
import ClientPayment from './ClientPayment';
import ProjectMessaging from './ProjectMessaging';
import PrivateChat from './PrivateChat';
import ProjectProgressTracker from './ProjectProgressTracker';
import StudentActions from './StudentActions';
import ClientActions from './ClientActions';
import MentorActions from './MentorActions';
import { getStatusClass } from '../utils/statusUtils';
import './ProjectDetails.css';

const ProjectDetails = () => {
  const { id } = useParams();
  const navigate = useNavigate();
  const location = useLocation();
  const [project, setProject] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [userRole, setUserRole] = useState('');
  const [userId, setUserId] = useState('');
  const [canDelete, setCanDelete] = useState(false);
  const [actionLoading, setActionLoading] = useState(false);
  const [privateChatOpen, setPrivateChatOpen] = useState(false);
  const [selectedChatUser, setSelectedChatUser] = useState(null);
  const [lastNotificationCount, setLastNotificationCount] = useState(0);

  const token = localStorage.getItem('token');
  const fetchProjectDetails = async () => {
    const res = await api.get(`/api/projects/${id}`, {
      headers: { Authorization: `Bearer ${token}` }
    });

    setProject(res.data);
    setError('');

    const decodedToken = JSON.parse(atob(token.split('.')[1]));
    setUserRole(decodedToken.role);
    setUserId(decodedToken.id);

    setCanDelete(
      decodedToken.role === 'mentor' &&
      res.data.assignedStudents.length === 0
    );

    return res.data;
  };

  useEffect(() => {
    const loadInitialData = async () => {
      try {
        await fetchProjectDetails();
      } catch (err) {
        setError(err.response?.data?.message || 'Failed to load project details');
      } finally {
        setLoading(false);
      }
    };
    if (token && id) {
      loadInitialData();
    }
  }, [id, token]);

  useEffect(() => {
    const params = new URLSearchParams(location.search);
    const paymentResult = params.get('payment');
    if (paymentResult === 'success') {
      showSuccess('Payment completed successfully.', 'Payment Success');
    }
    if (paymentResult === 'failed') {
      showError('Payment failed or was cancelled. Please try again.', 'Payment Failed');
    }
  }, [location.search]);

  useEffect(() => {
    if (!token || !id) return;

    // Keep project details fresh so mentor sees resubmissions without manual reload.
    const intervalId = setInterval(async () => {
      try {
        await fetchProjectDetails();
      } catch (err) {
        // Silent polling failure; page-level error handling already exists.
      }
    }, 8000);

    return () => clearInterval(intervalId);
  }, [id, token]);

  useEffect(() => {
    if (!project?.notifications) return;

    const notificationCount = project.notifications.length;
    if (!lastNotificationCount) {
      setLastNotificationCount(notificationCount);
      return;
    }

    if (notificationCount > lastNotificationCount) {
      const latest = project.notifications[notificationCount - 1];
      if (latest && (latest.role === 'all' || latest.role === userRole)) {
        showSuccess(latest.message, latest.title || 'Project Update');
      }
      setLastNotificationCount(notificationCount);
    }
  }, [project?.notifications, lastNotificationCount, userRole]);

  const handleDelete = async () => {
    if (!window.confirm('Are you sure you want to delete this project?')) return;

    setActionLoading(true);
    try {
      await api.delete(`/api/projects/${id}`, {
        headers: { Authorization: `Bearer ${token}` }
      });
      showSuccess('Project deleted successfully!', 'Success');
      setTimeout(() => navigate('/mentor-dashboard'), 1500);
    } catch (err) {
      showError(err.response?.data?.message || 'Failed to delete project', 'Error');
    } finally {
      setActionLoading(false);
    }
  };

  const handleArchive = async () => {
    if (!window.confirm('Archive this project? It will be hidden from active projects.')) return;

    setActionLoading(true);
    try {
      const res = await api.put(
        `/api/projects/${id}/archive`,
        {},
        { headers: { Authorization: `Bearer ${token}` } }
      );
      setProject(res.data);
      showSuccess('Project archived successfully!', 'Success');
    } catch (err) {
      showError(err.response?.data?.message || 'Failed to archive project', 'Error');
    } finally {
      setActionLoading(false);
    }
  };

  const handlePin = async () => {
    setActionLoading(true);
    try {
      const res = await api.put(
        `/api/projects/${id}/pin`,
        { pinned: !project.pinned },
        { headers: { Authorization: `Bearer ${token}` } }
      );
      setProject(res.data);
      showSuccess(
        res.data.pinned ? 'Project pinned!' : 'Project unpinned!',
        'Success'
      );
    } catch (err) {
      showError(err.response?.data?.message || 'Failed to update pin status', 'Error');
    } finally {
      setActionLoading(false);
    }
  };

  const handleOpenPrivateChat = (otherId, otherName) => {
    setSelectedChatUser({ id: otherId, name: otherName });
    setPrivateChatOpen(true);
  };

  const resolveStoredFilename = (file) => {
    if (file.storedFileName) return file.storedFileName;
    if (file.fileUrl) return file.fileUrl.split('/').pop();
    if (file.filePath) return file.filePath.split(/[\\/]/).pop();
    return '';
  };

  const getFileAccessUrl = (file, mode = 'attachment') => {
    if (file._id) {
      return `/api/files/${file._id}?mode=${mode}`;
    }

    if (file.fileUrl && file.fileUrl.startsWith('/api/files/')) {
      return `${file.fileUrl}?mode=${mode}`;
    }

    const storedFileName = resolveStoredFilename(file);
    return `/api/projects/${project._id}/download/${encodeURIComponent(storedFileName)}?mode=${mode}`;
  };

  const handleDownloadFile = async (file) => {
    try {
      const storedFileName = resolveStoredFilename(file);
      if (!storedFileName) {
        showError('Cannot determine file path', 'Download Error');
        return;
      }

      const downloadUrl = getFileAccessUrl(file, 'attachment');
      const response = await api.get(downloadUrl, {
        responseType: 'blob',
        headers: { Authorization: `Bearer ${token}` },
      });

      const url = window.URL.createObjectURL(new Blob([response.data]));
      const link = document.createElement('a');
      link.href = url;
      link.download = file.fileName || storedFileName;
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
      window.URL.revokeObjectURL(url);

      showSuccess(`Downloaded ${file.fileName || storedFileName}`, 'Download Complete');
    } catch (err) {
      showError(
        err.response?.data?.message || 'Failed to download file. Please try again.',
        'Download Error'
      );
    }
  };

  const handleOpenFile = async (file, mode = 'attachment') => {
    try {
      const storedFileName = resolveStoredFilename(file);
      if (!storedFileName) {
        showError('Cannot determine file path', 'File Error');
        return;
      }

      const fileUrl = getFileAccessUrl(file, mode);
      const response = await api.get(fileUrl, {
        responseType: 'blob',
        headers: { Authorization: `Bearer ${token}` },
      });

      const blobUrl = window.URL.createObjectURL(new Blob([response.data], { type: response.headers['content-type'] }));

      if (mode === 'inline') {
        window.open(blobUrl, '_blank', 'noopener,noreferrer');
        setTimeout(() => window.URL.revokeObjectURL(blobUrl), 60000);
        return;
      }

      const link = document.createElement('a');
      link.href = blobUrl;
      link.download = file.fileName || storedFileName;
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
      window.URL.revokeObjectURL(blobUrl);
    } catch (err) {
      showError(
        err.response?.data?.message || 'Failed to open file. Please try again.',
        mode === 'inline' ? 'View Error' : 'Download Error'
      );
    }
  };

  const handleViewFile = (file) => {
    handleOpenFile(file, 'inline');
  };

  const resolveEntityId = (value) => {
    if (!value) return '';
    return typeof value === 'object' ? value._id || '' : value;
  };

  const resolveEntityName = (value, fallback = '') => {
    if (!value || typeof value !== 'object') return fallback;
    return value.name || fallback;
  };

  if (loading) {
    return (
      <div className="project-details-page">
        <div className="loading-container">
          <div className="spinner"></div>
          <p>Loading project details...</p>
        </div>
      </div>
    );
  }

  if (error && !project) {
    return (
      <div className="project-details-page">
        <div className="error-container">
          <h2>Error Loading Project</h2>
          <p>{error}</p>
          <Link to="/" className="btn-back">← Go Back</Link>
        </div>
      </div>
    );
  }

  if (!project) {
    return (
      <div className="project-details-page">
        <div className="empty-container">
          <h2>No details available</h2>
          <p>This project could not be found or you don't have access to it.</p>
          <Link to="/" className="btn-back">← Go Back</Link>
        </div>
      </div>
    );
  }

  const isClient = userRole === 'client' && resolveEntityId(project.createdBy) === userId;
  const isMentor = userRole === 'mentor';
  const isStudent = userRole === 'student';
  const normalizedPaymentStatus = (project.paymentStatus || '').toString().trim().toLowerCase();
  const paymentPaid = ['paid', 'confirmed'].includes(
    normalizedPaymentStatus
  );
  const paymentConfirmed = normalizedPaymentStatus === 'confirmed';
  const clientFilesUnlocked = paymentConfirmed;
  const latestSubmission = project.submissions?.[project.submissions.length - 1];
  const relevantNotifications = (project.notifications || []).filter(
    (notification) => notification.role === 'all' || notification.role === userRole
  );

  const getStatusColor = (status) => getStatusClass(status);
  const paymentStatusClass =
    paymentConfirmed
      ? getStatusClass('Payment Confirmed')
      : paymentPaid
        ? getStatusClass('Awaiting Payment')
        : getStatusClass('Approved - Awaiting Payment');

  return (
    <div className="project-details-page">
      <div className="project-details-container">
        {/* Header */}
        <div className="details-header">
          <div className="header-top">
            <Link to="/" className="btn-back">← Back</Link>
            {project.pinned && (
              <span className="pinned-badge">📌 Pinned</span>
            )}
            <span className={`status-badge ${getStatusColor(project.status)}`}>
              {project.status}
            </span>
          </div>

          <h1>{project.title}</h1>
          <p className="company-name">By: {project.companyName || 'Unknown'}</p>
        </div>

        {error && <div className="alert-error">{error}</div>}

        {/* Main Content Grid */}
        <div className="details-grid">
          {/* Left Column */}
          <div className="details-left">
            {/* Description */}
            <section className="details-section">
              <h2>Description</h2>
              <div className="section-content">
                <p>{project.description || 'No description provided'}</p>
              </div>
            </section>

            {/* Project Info */}
            <section className="details-section">
              <h2>Project Information</h2>
              <div className="info-grid">
                <div className="info-item">
                  <span className="info-label">Budget</span>
                  <span className="info-value">{project.budget || 'N/A'}</span>
                </div>
                <div className="info-item">
                  <span className="info-label">Deadline</span>
                  <span className="info-value">
                    {project.deadline 
                      ? new Date(project.deadline).toLocaleDateString() 
                      : 'No deadline'}
                  </span>
                </div>
                <div className="info-item">
                  <span className="info-label">Skills Required</span>
                  <div className="skills-list">
                    {project.skills && project.skills.length > 0 ? (
                      project.skills.map((skill, idx) => (
                        <span key={idx} className="skill-tag">{skill}</span>
                      ))
                    ) : (
                      <span className="none-text">No specific skills mentioned</span>
                    )}
                  </div>
                </div>
              </div>
            </section>

            <ProjectProgressTracker project={project} />

            {isClient && project.mentorReview?.status === 'Approved' && project.submissions?.length > 0 && (
              <section className="details-section">
                <h2>Final Project Files</h2>
                <div className="section-content">
                    <p>
                      {clientFilesUnlocked
                        ? 'Payment completed. You can now view and download the final files.'
                        : paymentPaid
                          ? 'Payment was received successfully. Final files will unlock after mentor confirmation.'
                          : 'Mentor approval is complete. Final files unlock after payment and mentor confirmation.'}
                    </p>
                  <div className="files-list">
                    {latestSubmission.submissionFiles.map((file, idx) => (
                      <div key={idx} className="file-download-item">
                        <div className="file-info-download">
                          <span className="file-icon-download">File</span>
                          <div className="file-details-download">
                            <div className="file-name-download">{file.fileName}</div>
                            <div className="file-size-download">{(file.fileSize / 1024 / 1024).toFixed(2)} MB</div>
                          </div>
                        </div>
                        {clientFilesUnlocked ? (
                          <>
                            <button className="btn-download" onClick={() => handleViewFile(file)} title="View file">
                              View
                            </button>
                            <button className="btn-download" onClick={() => handleDownloadFile(file)} title="Download file">
                              Download
                            </button>
                          </>
                        ) : (
                          <span className="file-locked-pill">Locked until payment is completed</span>
                        )}
                      </div>
                    ))}
                  </div>
                </div>
              </section>
            )}

            {relevantNotifications.length > 0 && (
              <section className="details-section">
                <h2>Notifications</h2>
                <div className="project-notification-list">
                  {relevantNotifications.slice().reverse().map((notification, idx) => (
                    <div key={`${notification.createdAt}-${idx}`} className="project-notification-item">
                      <div className="project-notification-title">{notification.title}</div>
                      <p className="project-notification-message">{notification.message}</p>
                      <span className="project-notification-date">
                        {new Date(notification.createdAt).toLocaleString()}
                      </span>
                    </div>
                  ))}
                </div>
              </section>
            )}

            {/* Assigned Users */}
            <section className="details-section">
              <h2>Assignments</h2>
              <div className="assignments">
                <div className="assignment-block">
                  <h3>Assigned Mentor</h3>
                  {project.assignedMentors && project.assignedMentors.length > 0 ? (
                    <ul className="user-list">
                      {project.assignedMentors.map(mentor => (
                        <li key={mentor._id} className="user-item">
                          👨‍🏫 {mentor.name} 
                          <span className="user-email">{mentor.email}</span>
                        </li>
                      ))}
                    </ul>
                  ) : (
                    <p className="none-text">Not assigned yet</p>
                  )}
                </div>

                <div className="assignment-block">
                  <h3>Assigned Students</h3>
                  {project.assignedStudents && project.assignedStudents.length > 0 ? (
                    <ul className="user-list">
                      {project.assignedStudents.map(student => (
                        <li key={student._id} className="user-item">
                          👨‍💼 {student.name}
                          <span className="user-email">{student.email}</span>
                        </li>
                      ))}
                    </ul>
                  ) : (
                    <p className="none-text">Not assigned yet</p>
                  )}
                </div>
              </div>
            </section>

            {/* Timeline */}
            {project.timeline && project.timeline.length > 0 && (
              <section className="details-section">
                <h2>Timeline</h2>
                <div className="timeline">
                  {project.timeline.map((event, idx) => (
                    <div key={idx} className="timeline-item">
                      <span className="timeline-date">
                        {new Date(event.date).toLocaleDateString()}
                      </span>
                      <span className="timeline-event">{event.event}</span>
                    </div>
                  ))}
                </div>
              </section>
            )}

            {/* Activity Log */}
            {project.activityLog && project.activityLog.length > 0 && (
              <section className="details-section">
                <h2>Activity Log</h2>
                <div className="activity-log">
                  {project.activityLog.map((activity, idx) => (
                    <div key={idx} className="activity-item">
                      <span className="activity-time">
                        {new Date(activity.timestamp).toLocaleTimeString()}
                      </span>
                      <span className="activity-action">{activity.action}</span>
                      <p className="activity-desc">{activity.description}</p>
                    </div>
                  ))}
                </div>
              </section>
            )}
          </div>

          {/* Right Column - Actions */}
          <div className="details-right">
            {/* Student Actions */}
            {isStudent && (
              <StudentActions
                project={project}
                onOpenPrivateChat={handleOpenPrivateChat}
                mentorId={resolveEntityId(project.assignedMentors && project.assignedMentors[0])}
                mentorName={resolveEntityName(project.assignedMentors && project.assignedMentors[0], 'Mentor')}
              />
            )}

            {/* Client Actions */}
            {isClient && (
              <ClientActions
                project={project}
                onOpenPrivateChat={handleOpenPrivateChat}
                mentorId={resolveEntityId(project.assignedMentors && project.assignedMentors[0])}
                mentorName={resolveEntityName(project.assignedMentors && project.assignedMentors[0], 'Mentor')}
              />
            )}

            {/* Mentor Actions */}
            {isMentor && (
              <MentorActions
                project={project}
                onOpenPrivateChat={handleOpenPrivateChat}
                studentId={resolveEntityId(project.assignedStudents && project.assignedStudents[0])}
                studentName={resolveEntityName(project.assignedStudents && project.assignedStudents[0], 'Student')}
                clientId={resolveEntityId(project.createdBy)}
                clientName={resolveEntityName(project.createdBy, 'Client')}
              />
            )}

            {/* Status Info */}
            <div className="status-info-panel">
              <h3>Status Details</h3>
              <div className="status-detail">
                <span className="detail-label">Current Status:</span>
                <span className={`detail-value ${getStatusColor(project.status)}`}>
                  {project.status}
                </span>
              </div>
              {project.deadline && (
                <div className="status-detail">
                  <span className="detail-label">Deadline:</span>
                  <span className="detail-value">
                    {new Date(project.deadline).toLocaleDateString()}
                  </span>
                </div>
              )}
              <div className="status-detail">
                <span className="detail-label">Created:</span>
                <span className="detail-value">
                  {new Date(project.createdAt).toLocaleDateString()}
                </span>
              </div>
              {project.payment && (
                <>
                  <div className="status-detail">
                    <span className="detail-label">Payment Status:</span>
                      <span className={`detail-value ${paymentStatusClass}`}>
                      {paymentConfirmed
                        ? 'Confirmed'
                        : paymentPaid
                          ? 'Awaiting Confirmation'
                        : project.paymentStatus === 'failed'
                          ? 'Failed'
                          : 'Pending'}
                    </span>
                  </div>
                  {project.payment.transactionId && (
                    <div className="status-detail">
                      <span className="detail-label">Transaction ID:</span>
                      <span className="detail-value">{project.payment.transactionId}</span>
                    </div>
                  )}
                  {project.payment.paidAt && (
                    <div className="status-detail">
                      <span className="detail-label">Payment Date:</span>
                      <span className="detail-value">
                        {new Date(project.paymentDate || project.payment.paidAt).toLocaleDateString()}
                      </span>
                    </div>
                  )}
                </>
              )}
            </div>
          </div>
        </div>

        {/* Student Submission Section */}
        {isStudent && (
          <StudentSubmission
            project={project}
            onSubmit={setProject}
            userRole={userRole}
            token={token}
          />
        )}

        {/* Mentor Review Section */}
        {isMentor && (
          <MentorReview
            project={project}
            onReviewSubmit={setProject}
            userRole={userRole}
            token={token}
            onRefreshProject={fetchProjectDetails}
          />
        )}

        {/* Client Payment Section */}
        {isClient && (
          <ClientPayment
            project={project}
            onPaymentSubmit={setProject}
            userRole={userRole}
            token={token}
          />
        )}

        {/* Project Messaging */}
        <ProjectMessaging
          project={project}
          userRole={userRole}
          token={token}
          userId={userId}
        />

        {/* Private Chat Modal */}
        {privateChatOpen && selectedChatUser && (
          <PrivateChat
            projectId={id}
            otherId={selectedChatUser.id}
            otherName={selectedChatUser.name}
            userRole={userRole}
            token={token}
            onClose={() => setPrivateChatOpen(false)}
          />
        )}
      </div>
    </div>
  );
};

export default ProjectDetails;

