import './ActionPanels.css';
import { normalizeStatus } from '../utils/statusUtils';

const StudentActions = ({ project, onOpenPrivateChat, mentorId, mentorName }) => {
  const normalizedStatus = normalizeStatus(project?.status);
  const canSubmit = ['in progress', 'revision requested', 'revision_requested', 'rejected'].includes(normalizedStatus);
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

