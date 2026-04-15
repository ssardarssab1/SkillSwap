import './ActionPanels.css';

const MentorActions = ({ project, onOpenPrivateChat, studentId, studentName, clientId, clientName }) => {
  return (
    <div className="actions-panel mentor-actions">
      <h4 className="actions-title">Your Actions</h4>
      
      <div className="action-group">
        <span className="action-group-label">💬 Message</span>
        
        <button
          className="action-btn btn-secondary"
          onClick={() => onOpenPrivateChat(studentId, studentName)}
          title={`Send a private message to student: ${studentName}`}
        >
          📱 Message Student ({studentName?.split(' ')[0]})
        </button>

        <button
          className="action-btn btn-secondary"
          onClick={() => onOpenPrivateChat(clientId, clientName)}
          title={`Send a private message to client: ${clientName}`}
        >
          📱 Message Client ({clientName?.split(' ')[0]})
        </button>
      </div>

      <div className="action-group">
        <span className="action-group-label">📋 Review</span>
        
        <button
          className="action-btn btn-primary"
          title="Review student's submitted work and provide feedback"
        >
          ✅ Review Submission
        </button>
      </div>

      {project.mentorReview?.status && (
        <div className="action-status">
          <span className="status-icon">📊</span>
          <span className="status-text">
            {project.mentorReview.status === 'Approved' ? '✓ Work Approved' : '⏳ Pending Review'}
          </span>
        </div>
      )}
    </div>
  );
};

export default MentorActions;

