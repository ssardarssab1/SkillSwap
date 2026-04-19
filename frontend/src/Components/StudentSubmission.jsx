import { useState } from 'react';
import api from '../lib/api';
import { showSuccess, showError } from '../utils/notificationService';
import { getStatusClass, normalizeStatus } from '../utils/statusUtils';
import './StudentSubmission.css';

const StudentSubmission = ({ project, onSubmit, userRole, token }) => {
  const [submissionText, setSubmissionText] = useState('');
  const [uploadedFiles, setUploadedFiles] = useState([]);
  const [isUploading, setIsUploading] = useState(false);
  const [uploadProgress, setUploadProgress] = useState(0);
  const [isSubmitting, setIsSubmitting] = useState(false);

  const allowedFormats = ['zip', 'rar', 'pdf', 'docx', 'doc', 'txt', 'png', 'jpg', 'jpeg', 'gif', 'md', 'js', 'py', 'java', 'cpp'];

  const handleFileChange = (e) => {
    const files = Array.from(e.target.files);

    files.forEach(file => {
      const fileExtension = file.name.split('.').pop().toLowerCase();

      if (!allowedFormats.includes(fileExtension)) {
        showError(`File format .${fileExtension} not allowed`, 'Invalid Format');
        return;
      }

      if (file.size > 50 * 1024 * 1024) { // 50MB limit
        showError('File size exceeds 50MB limit', 'File Too Large');
        return;
      }

      // Check if file already exists
      if (uploadedFiles.some(f => f.name === file.name)) {
        showError(`File "${file.name}" already uploaded`, 'Duplicate File');
        return;
      }

      setUploadedFiles(prev => [...prev, {
        name: file.name,
        size: file.size,
        type: file.type,
        file: file
      }]);
    });

    e.target.value = '';
  };

  const removeFile = (fileName) => {
    setUploadedFiles(prev => prev.filter(f => f.name !== fileName));
  };

  const handleSubmit = async (e) => {
    e.preventDefault();

    if (!submissionText.trim()) {
      showError('Please write a summary of your work', 'Empty Summary');
      return;
    }

    if (uploadedFiles.length === 0) {
      showError('Please upload at least one file', 'No Files');
      return;
    }

    setIsSubmitting(true);

    try {
      // Prepare FormData for file upload
      const formData = new FormData();
      formData.append('submissionText', submissionText);
      
      // Add all uploaded files
      uploadedFiles.forEach(f => {
        console.log('Adding file to submission:', f.name, f.file.type, f.file.size);
        formData.append('files', f.file);
      });

      console.log('Submitting to:', `/api/projects/${project._id}/submit`);

      const res = await api.post(
        `/api/projects/${project._id}/submit`,
        formData,
        { 
          headers: { 
            Authorization: `Bearer ${token}`
            // Don't set Content-Type header - axios will set it automatically with boundary
          },
          onUploadProgress: (event) => {
            if (!event.total) return;
            setUploadProgress(Math.round((event.loaded * 100) / event.total));
          }
        }
      );

      console.log('Submission successful:', res.data);

      setSubmissionText('');
      setUploadedFiles([]);
      setUploadProgress(0);

      showSuccess('Work submitted successfully! Mentor will review soon.', 'Submission Complete');
      onSubmit(res.data);
    } catch (err) {
      console.error('Submission error:', err);
      const errorMsg = err.response?.data?.message || 
                       err.message || 
                       'Failed to submit work. Please check your files and try again.';
      showError(errorMsg, 'Submission Failed');
    } finally {
      setIsSubmitting(false);
    }
  };

  // Check if student already submitted
  const hasSubmitted = project.submissions && project.submissions.length > 0;
  const normalizedProjectStatus = normalizeStatus(project?.status);
  const normalizedReviewStatus = normalizeStatus(project?.mentorReview?.status);

  const canResubmit = ['revision requested', 'revision_requested', 'rejected'].includes(normalizedProjectStatus);
  const isApprovedState =
    normalizedReviewStatus === 'approved' ||
    ['approved', 'awaiting payment', 'approved - awaiting payment', 'payment confirmed', 'completed'].includes(normalizedProjectStatus);
  const isUnderReviewState = ['submitted', 'resubmitted'].includes(normalizedProjectStatus);
  const isLocked = (isUnderReviewState || isApprovedState) && !canResubmit;

  const statusClass = getStatusClass(project.status);

  if (userRole !== 'student') {
    return null;
  }

  return (
    <div className="student-submission">
      {isLocked && (
        <div className="submission-locked-message">
          <span className="lock-icon">🔒</span>
          <p>Your work has been submitted. It's now under mentor review.</p>
        </div>
      )}

      {canResubmit && (
        <div className="revision-requested-message">
          <span className="icon">✏️</span>
          <p>The mentor has requested revisions. Please update your work and resubmit below.</p>
        </div>
      )}
      <div className="submission-status">
        <span className={`status-badge ${statusClass}`}>
          {project.status || 'Pending'}
        </span>
        <span className="status-note">Current project stage</span>
      </div>

      {normalizeStatus(project.mentorReview?.status) === 'revision requested' && project.mentorReview?.feedback && (
        <div className="mentor-feedback">
          <div className="feedback-header">Mentor Feedback</div>
          <p>{project.mentorReview.feedback}</p>
        </div>
      )}

      <form onSubmit={handleSubmit} className="submission-form">
        <div className="form-group">
          <label htmlFor="summary">Work Summary</label>
          <textarea
            id="summary"
            className="submission-textarea"
            placeholder="Explain what you implemented, how it works, and any important notes..."
            value={submissionText}
            onChange={(e) => setSubmissionText(e.target.value)}
            disabled={isLocked}
            rows="6"
          />
          <div className="char-count">
            {submissionText.length} / 5000 characters
          </div>
        </div>

        <div className="form-group">
          <label>Project Files</label>
          <div className="file-upload-area">
            <input
              type="file"
              multiple
              onChange={handleFileChange}
              disabled={isLocked}
              id="file-input"
              className="file-input"
            />
            <label htmlFor="file-input" className="file-label">
              <span className="upload-icon">📁</span>
              <span className="upload-text">
                Click to upload or drag and drop
              </span>
              <span className="upload-hint">
                Supported: zip, rar, pdf, docx, images, code files (Max 50MB each)
              </span>
            </label>
          </div>

          {uploadProgress > 0 && uploadProgress < 100 && (
            <div className="upload-progress">
              <div className="progress-bar">
                <div className="progress-fill" style={{ width: `${uploadProgress}%` }}></div>
              </div>
              <span className="progress-text">{uploadProgress}%</span>
            </div>
          )}

          {uploadedFiles.length > 0 && (
            <div className="uploaded-files">
              <h4>Uploaded Files ({uploadedFiles.length})</h4>
              {uploadedFiles.map((file, idx) => (
                <div key={idx} className="file-item">
                  <div className="file-info">
                    <span className="file-icon">📄</span>
                    <div className="file-details">
                      <div className="file-name">{file.name}</div>
                      <div className="file-size">
                        {(file.size / 1024 / 1024).toFixed(2)} MB
                      </div>
                    </div>
                  </div>
                  <button
                    type="button"
                    className="btn-remove"
                    onClick={() => removeFile(file.name)}
                    disabled={isLocked}
                  >
                    ✕
                  </button>
                </div>
              ))}
            </div>
          )}
        </div>

        <button
          type="submit"
          className="btn-submit-work"
          disabled={isSubmitting || isLocked}
        >
          {isSubmitting ? 'Submitting...' : canResubmit ? 'Submit Revised Work' : 'Submit Work'}
        </button>
      </form>

      {hasSubmitted && (
        <div className="submission-history">
          <h4>Submission History</h4>
          {project.submissions.map((submission, idx) => (
            <div key={idx} className="submission-item">
              <div className="submission-header">
                <span className="submission-count">Submission #{idx + 1}</span>
                <span className={`submission-status ${submission.status.toLowerCase().replace(' ', '-')}`}>
                  {submission.status}
                </span>
              </div>
              <div className="submission-date">
                Submitted: {new Date(submission.submittedAt).toLocaleString()}
              </div>
              <div className="submission-text-preview">
                {submission.submissionText.substring(0, 200)}...
              </div>
              {submission.submissionFiles.length > 0 && (
                <div className="submission-files">
                  {submission.submissionFiles.map((file, fdx) => (
                    <div key={fdx} className="submission-file">
                      📄 {file.fileName} ({(file.fileSize / 1024 / 1024).toFixed(2)} MB)
                    </div>
                  ))}
                </div>
              )}
            </div>
          ))}
        </div>
      )}
    </div>
  );
};

export default StudentSubmission;


