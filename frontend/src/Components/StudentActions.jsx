import './ActionPanels.css';

const StudentActions = ({ project, onOpenPrivateChat, mentorId, mentorName }) => {
  const canSubmit = ['In Progress', 'Revision Requested'].includes(project.status);
  const hasSubmitted = project.submissions && project.submissions.length > 0;

  return (
    <div className="actions-panel student-actions">
      <h4 className="actions-title">Your Actions</h4>
      
      <button
        className="action-btn btn-primary"
        disabled={!canSubmit}
        title={!canSubmit ? 'Not available for this project status' : 'Submit your work'}
      >
        📤 Submit Project
      </button>

      <button
        className="action-btn btn-secondary"
        onClick={() => onOpenPrivateChat(mentorId, mentorName)}
        title="Send a private message to your mentor"
      >
        💬 Message Mentor (Private)
      </button>

      {hasSubmitted && (
        <div className="action-status">
          <span className="status-icon">✓</span>
          <span className="status-text">Work submitted - {project.submissions.length} submission(s)</span>
        </div>
      )}
    </div>
  );
};

export default StudentActions;

