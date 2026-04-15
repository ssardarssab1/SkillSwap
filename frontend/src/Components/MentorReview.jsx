import { useEffect, useState } from 'react';
import api from '../lib/api';
import { showSuccess, showError } from '../utils/notificationService';
import './MentorReview.css';

const MentorReview = ({ project, onReviewSubmit, userRole, token, onRefreshProject }) => {
  const [feedback, setFeedback] = useState(project.mentorReview?.feedback || '');
  const [reviewStatus, setReviewStatus] = useState(project.mentorReview?.status || 'Pending');
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [isRefreshing, setIsRefreshing] = useState(false);
  const [isConfirmingPayment, setIsConfirmingPayment] = useState(false);

  useEffect(() => {
    setFeedback(project.mentorReview?.feedback || '');
    setReviewStatus(project.mentorReview?.status || 'Pending');
  }, [project._id, project.mentorReview?.status, project.mentorReview?.feedback, project.updatedAt]);

  if (userRole !== 'mentor') {
    return null;
  }

  if (!project.submissions || project.submissions.length === 0) {
    return (
      <div className="mentor-review">
        <div className="no-submission-message">
          <span className="icon">Pending</span>
          <p>Waiting for student to submit their work...</p>
        </div>
      </div>
    );
  }

  const latestSubmission = project.submissions[project.submissions.length - 1];

  const handleSubmitReview = async (e) => {
    e.preventDefault();

    if (!feedback.trim()) {
      showError('Please write feedback for the student', 'Empty Feedback');
      return;
    }

    setIsSubmitting(true);

    try {
      const res = await api.put(
        `/api/projects/${project._id}/review`,
        {
          status: reviewStatus,
          feedback,
        },
        { headers: { Authorization: `Bearer ${token}` } }
      );

      setFeedback('');
      const message =
        reviewStatus === 'Approved'
          ? 'Work approved! Awaiting client payment.'
          : 'Revision feedback sent to student.';

      showSuccess(message, 'Review Complete');
      onReviewSubmit(res.data);
    } catch (err) {
      showError(err.response?.data?.message || 'Failed to submit review', 'Review Failed');
    } finally {
      setIsSubmitting(false);
    }
  };

  const resolveStoredFilename = (file) => {
    if (file.storedFileName) {
      return file.storedFileName;
    }
    if (file.fileUrl) {
      return file.fileUrl.split('/').pop();
    }
    if (file.filePath) {
      return file.filePath.split(/[\\/]/).pop();
    }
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
      console.error('Download error:', err);
      showError(
        err.response?.data?.message || 'Failed to download file. Please try again.',
        'Download Error'
      );
    }
  };

  const handleViewFile = async (file) => {
    try {
      const storedFileName = resolveStoredFilename(file);
      if (!storedFileName) {
        showError('Cannot determine file path', 'View Error');
        return;
      }

      const fileUrl = getFileAccessUrl(file, 'inline');
      const response = await api.get(fileUrl, {
        responseType: 'blob',
        headers: { Authorization: `Bearer ${token}` },
      });

      const blobUrl = window.URL.createObjectURL(new Blob([response.data], { type: response.headers['content-type'] }));
      window.open(blobUrl, '_blank', 'noopener,noreferrer');
      setTimeout(() => window.URL.revokeObjectURL(blobUrl), 60000);
    } catch (err) {
      showError(err.response?.data?.message || 'Failed to open file', 'View Error');
    }
  };

  const latestSubmissionReviewed = latestSubmission.status !== 'Pending Review';
  const normalizedPaymentStatus = (project.paymentStatus || '').toString().trim().toLowerCase();
  const paymentPaid = ['paid', 'confirmed'].includes(normalizedPaymentStatus);
  const paymentConfirmed = normalizedPaymentStatus === 'confirmed';
  const projectCompleted = project.status === 'Completed';
  const handleConfirmPayment = async () => {
    setIsConfirmingPayment(true);
    try {
      const res = await api.post(
        `/api/payment/confirm/${project._id}`,
        {},
        { headers: { Authorization: `Bearer ${token}` } }
      );

      showSuccess('Payment confirmed and project completed.', 'Payment Confirmed');
      onReviewSubmit(res.data?.project || res.data);
    } catch (err) {
      showError(err.response?.data?.message || 'Failed to confirm payment', 'Confirmation Failed');
    } finally {
      setIsConfirmingPayment(false);
    }
  };

  const handleManualRefresh = async () => {
    if (!onRefreshProject) return;

    setIsRefreshing(true);
    try {
      const refreshedProject = await onRefreshProject();
      if (refreshedProject) {
        onReviewSubmit(refreshedProject);
      }
      showSuccess('Submission data refreshed', 'Refreshed');
    } catch (err) {
      showError(err.response?.data?.message || 'Failed to refresh project', 'Refresh Failed');
    } finally {
      setIsRefreshing(false);
    }
  };

  return (
    <div className="mentor-review">
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '12px' }}>
        <h3 className="review-title" style={{ margin: 0 }}>Student Submission Review</h3>
        <button
          type="button"
          className="btn-download"
          onClick={handleManualRefresh}
          disabled={isRefreshing}
          title="Refresh latest submission"
        >
          {isRefreshing ? 'Refreshing...' : 'Refresh now'}
        </button>
      </div>

      <div className="submission-details">
        <div className="submission-meta">
          <div className="meta-item">
            <span className="meta-label">Submitted By</span>
            <span className="meta-value">{latestSubmission.submittedBy?.name || 'Student'}</span>
          </div>
          <div className="meta-item">
            <span className="meta-label">Submitted At</span>
            <span className="meta-value">{new Date(latestSubmission.submittedAt).toLocaleString()}</span>
          </div>
          <div className="meta-item">
            <span className="meta-label">Current Status</span>
            <span className={`meta-status ${latestSubmission.status.toLowerCase().replace(' ', '-')}`}>
              {latestSubmission.status}
            </span>
          </div>
        </div>

        <div className="student-summary">
          <h4>Student Summary</h4>
          <div className="summary-content">{latestSubmission.submissionText}</div>
        </div>

        {latestSubmission.submissionFiles.length > 0 && (
          <div className="student-files">
            <h4>Submitted Files</h4>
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
                  <button className="btn-download" onClick={() => handleViewFile(file)} title="View file">
                    View
                  </button>
                  <button className="btn-download" onClick={() => handleDownloadFile(file)} title="Download file">
                    Download
                  </button>
                </div>
              ))}
            </div>
          </div>
        )}
      </div>

      <div className="submission-history">
        <h4>Submission Timeline</h4>
        {project.submissions.slice().reverse().map((submission, idx) => (
          <div key={submission._id || idx} className="submission-item">
            <div className="submission-header">
              <span className="submission-count">
                {idx === 0 ? 'Latest Submission' : `Previous Submission #${project.submissions.length - idx}`}
              </span>
              <span className={`submission-status ${submission.status.toLowerCase().replace(/\s+/g, '-')}`}>
                {submission.status}
              </span>
            </div>
            <div className="submission-date">{new Date(submission.submittedAt).toLocaleString()}</div>
          </div>
        ))}
      </div>

      {!latestSubmissionReviewed ? (
        <form onSubmit={handleSubmitReview} className="review-form">
          <div className="form-group">
            <label htmlFor="review-status">Review Decision</label>
            <div className="status-options">
              <label className="status-option">
                <input
                  type="radio"
                  name="reviewStatus"
                  value="Approved"
                  checked={reviewStatus === 'Approved'}
                  onChange={(e) => setReviewStatus(e.target.value)}
                />
                <span className="option-label">Approve</span>
                <span className="option-hint">Work meets requirements</span>
              </label>
              <label className="status-option">
                <input
                  type="radio"
                  name="reviewStatus"
                  value="Revision Requested"
                  checked={reviewStatus === 'Revision Requested'}
                  onChange={(e) => setReviewStatus(e.target.value)}
                />
                <span className="option-label">Request Revisions</span>
                <span className="option-hint">Changes needed</span>
              </label>
            </div>
          </div>

          <div className="form-group">
            <label htmlFor="feedback">Feedback</label>
            <textarea
              id="feedback"
              className="feedback-textarea"
              placeholder="Write your feedback for the student..."
              value={feedback}
              onChange={(e) => setFeedback(e.target.value)}
              rows="6"
            />
            <div className="char-count">{feedback.length} / 2000 characters</div>
          </div>

          <button type="submit" className="btn-submit-review" disabled={isSubmitting}>
            {isSubmitting ? 'Submitting...' : 'Submit Review'}
          </button>
        </form>
      ) : (
        <div className="review-complete-message">
          <div className={`completion-badge ${project.mentorReview.status.toLowerCase().replace(' ', '-')}`}>
            {project.mentorReview.status === 'Approved' ? 'Approved' : 'Revision Requested'}
          </div>
          <h4>Review Already Submitted</h4>
          <p className="review-status-text">
            {project.mentorReview.status === 'Approved'
              ? paymentPaid
                ? projectCompleted
                  ? 'Work has been approved and payment is completed. The project is finished.'
                  : paymentConfirmed
                    ? 'Work has been approved and payment is confirmed. Final files are unlocked and the project is completed.'
                    : 'Work has been approved and the client has paid. Confirm the payment to unlock final file access.'
                : 'Work has been approved. The client can now complete payment.'
              : 'Revision feedback has been sent to student.'}
          </p>
          <div className="review-feedback-display">
            <h5>Your Feedback</h5>
            <div className="feedback-display-content">{project.mentorReview.feedback}</div>
          </div>
          <div className="review-date">
            Reviewed on: {new Date(project.mentorReview.reviewedAt).toLocaleString()}
          </div>

          {project.mentorReview.status === 'Approved' && paymentPaid && (
            <div className="payment-confirmation-section">
              <div className="payment-status-alert">
                <span className="alert-icon">Done</span>
                <div>
                  <h5>{paymentConfirmed ? 'Payment Confirmed' : 'Client Payment Received'}</h5>
                  <p>
                    {paymentConfirmed
                      ? 'The payment has already been confirmed and the project is completed.'
                      : 'The client payment was recorded successfully. Confirm receipt to unlock the final files.'}
                  </p>
                </div>
              </div>
              {!paymentConfirmed && (
                <button
                  type="button"
                  className="btn-confirm-payment"
                  onClick={handleConfirmPayment}
                  disabled={isConfirmingPayment}
                >
                  {isConfirmingPayment ? 'Confirming Payment...' : 'Confirm Payment Received'}
                </button>
              )}
            </div>
          )}
        </div>
      )}

      {project.revisionCount > 0 && (
        <div className="revision-history">
          <div className="revision-badge">
            {project.revisionCount} revision{project.revisionCount !== 1 ? 's' : ''} requested
          </div>
        </div>
      )}
    </div>
  );
};

export default MentorReview;

