import './ActionPanels.css';

const ClientActions = ({ project, onOpenPrivateChat, mentorId, mentorName }) => {
  const paymentPaid = ['paid', 'confirmed'].includes(
    (project.paymentStatus || '').toString().trim().toLowerCase()
  );
  const paymentConfirmed =
    (project.paymentStatus || '').toString().trim().toLowerCase() === 'confirmed';
  const canPay =
    ['Awaiting Payment', 'Approved', 'Approved - Awaiting Payment'].includes(project.status) &&
    !paymentPaid;

  const handlePaymentClick = () => {
    const paymentSection = document.querySelector(
      `[data-payment-project-id="${project._id}"]`
    );
    if (paymentSection) {
      paymentSection.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }

    window.dispatchEvent(
      new CustomEvent('openProjectPaymentForm', {
        detail: { projectId: project._id }
      })
    );
  };

  return (
    <div className="actions-panel client-actions">
      <h4 className="actions-title">Your Actions</h4>

      <button
        className="action-btn btn-secondary"
        title="View project progress and student submissions"
      >
        View Progress
      </button>

      <button
        className="action-btn btn-primary"
        disabled={!canPay}
        onClick={handlePaymentClick}
        title={
          paymentConfirmed
            ? 'Payment has already been confirmed and files are unlocked'
            : paymentPaid
              ? 'Payment was submitted and is waiting for mentor confirmation'
            : !canPay
              ? 'Available after mentor approval'
              : 'Complete payment for this project'
        }
      >
        Pay Now
      </button>

      <button
        className="action-btn btn-secondary"
        onClick={() => onOpenPrivateChat(mentorId, mentorName)}
        title="Send a private message to the mentor"
      >
        Message Mentor
      </button>

      {project.mentorReview?.status === 'Approved' && !paymentPaid && (
        <div className="action-status">
          <span className="status-icon">OK</span>
          <span className="status-text">Mentor approved - Payment ready</span>
        </div>
      )}

      {paymentPaid && (
        <div className="action-status">
          <span className="status-icon">OK</span>
          <span className="status-text">
            {paymentConfirmed
              ? 'Payment confirmed - Final files unlocked'
              : 'Payment successful - Waiting for mentor confirmation'}
          </span>
        </div>
      )}
    </div>
  );
};

export default ClientActions;

