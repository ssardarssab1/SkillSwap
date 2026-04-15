import { useEffect, useState } from 'react';
import api from '../lib/api';
import { showSuccess, showError } from '../utils/notificationService';
import { getStatusClass } from '../utils/statusUtils';
import './ClientPayment.css';

const ClientPayment = ({ project, onPaymentSubmit, userRole, token }) => {
  const [paymentMethod, setPaymentMethod] = useState('credit_card');
  const [isProcessing, setIsProcessing] = useState(false);
  const [showPaymentForm, setShowPaymentForm] = useState(false);
  const [paymentDetails, setPaymentDetails] = useState(null);
  const [paymentFeedback, setPaymentFeedback] = useState({ type: '', message: '' });
  const [formData, setFormData] = useState({
    cardholderName: '',
    cardNumber: '',
    expiry: '',
    cvv: '',
    billingEmail: '',
    bankName: '',
    bankReference: '',
    walletProvider: 'Demo Wallet',
    walletNumber: ''
  });

  if (userRole !== 'client') {
    return null;
  }

  useEffect(() => {
    const loadPaymentDetails = async () => {
      try {
        console.log('[ClientPayment] loading payment details', {
          projectId: project._id
        });
        const res = await api.get(`/api/payment/${project._id}`, {
          headers: { Authorization: `Bearer ${token}` }
        });
        console.log('[ClientPayment] payment details response', res.data);
        setPaymentDetails(res.data);
      } catch (err) {
        console.error('[ClientPayment] failed to load payment details', err);
        setPaymentDetails(null);
      }
    };

    if (project?._id && token) {
      loadPaymentDetails();
    }
  }, [project?._id, project?.paymentStatus, project?.payment?.status, project?.status, token]);

  const visibleStatuses = ['Approved', 'Awaiting Payment', 'Approved - Awaiting Payment', 'Payment Confirmed', 'Completed'];
  if (!visibleStatuses.includes(project.status)) {
    return null;
  }

  const resolvedPaymentStatus =
    paymentDetails?.paymentStatus ||
    project.paymentStatus ||
    'pending';
  const normalizedPaymentStatus = (resolvedPaymentStatus || '').toString().trim().toLowerCase();
  const isPaymentPaid = ['paid', 'confirmed'].includes(
    normalizedPaymentStatus
  );
  const isPaymentConfirmed = normalizedPaymentStatus === 'confirmed';
  const isPaymentComplete = isPaymentConfirmed;
  const isAwaitingConfirmation = normalizedPaymentStatus === 'paid';
  const isPaymentFailed = normalizedPaymentStatus === 'failed';
  const projectAmount = paymentDetails?.amount || project.budget || 'TBD';
  const paymentStatusClass = getStatusClass(
    isPaymentConfirmed
      ? 'Payment Confirmed'
      : isAwaitingConfirmation
        ? 'Awaiting Payment'
        : 'Approved - Awaiting Payment'
  );
  const paymentStatusLabel = isPaymentConfirmed
    ? 'Confirmed'
    : isAwaitingConfirmation
      ? 'Awaiting Confirmation'
      : isPaymentFailed
        ? 'Failed'
        : 'Pending';
  const filesUnlocked = Boolean(paymentDetails?.filesUnlocked || isPaymentConfirmed);
  const paymentStatusSummary = isPaymentConfirmed
    ? 'Project Completed'
    : isAwaitingConfirmation
      ? 'Waiting for mentor confirmation'
      : 'Payment pending';

  useEffect(() => {
    const handleOpenPaymentForm = (event) => {
      if (event.detail?.projectId !== project._id || isPaymentPaid) {
        return;
      }

      setPaymentFeedback({ type: '', message: '' });
      setShowPaymentForm(true);
    };

    window.addEventListener('openProjectPaymentForm', handleOpenPaymentForm);
    return () => window.removeEventListener('openProjectPaymentForm', handleOpenPaymentForm);
  }, [isPaymentPaid, project._id]);

  const updateField = (field, value) => {
    setFormData((prev) => ({ ...prev, [field]: value }));
  };

  const sanitizeDigits = (value) => (value || '').replace(/\D/g, '');

  const formatCardNumber = (value) => {
    const digits = sanitizeDigits(value).slice(0, 16);
    return digits.replace(/(\d{4})(?=\d)/g, '$1 ');
  };

  const formatExpiry = (value) => {
    const digits = sanitizeDigits(value).slice(0, 4);
    if (digits.length <= 2) return digits;
    return `${digits.slice(0, 2)}/${digits.slice(2)}`;
  };

  const validatePayment = () => {
    if (!formData.billingEmail.trim()) {
      showError('Billing email is required', 'Payment Details');
      return false;
    }

    if (paymentMethod === 'credit_card' || paymentMethod === 'debit_card') {
      const cardDigits = sanitizeDigits(formData.cardNumber);
      if (!formData.cardholderName.trim()) {
        showError('Cardholder name is required', 'Payment Details');
        return false;
      }
      if (cardDigits.length < 12) {
        showError('Enter a valid card number', 'Payment Details');
        return false;
      }
      if (sanitizeDigits(formData.expiry).length !== 4) {
        showError('Expiry must be in MM/YY format', 'Payment Details');
        return false;
      }
      if (!/^\d{3,4}$/.test(formData.cvv)) {
        showError('CVV must be 3-4 digits', 'Payment Details');
        return false;
      }
    }

    if (paymentMethod === 'bank_transfer') {
      if (!formData.bankName.trim()) {
        showError('Bank name is required', 'Payment Details');
        return false;
      }
      if (!formData.bankReference.trim()) {
        showError('Bank reference is required', 'Payment Details');
        return false;
      }
    }

    if (paymentMethod === 'digital_wallet') {
      if (!formData.walletNumber.trim()) {
        showError('Wallet number is required', 'Payment Details');
        return false;
      }
    }

    return true;
  };

  const buildPaymentPayload = () => {
    const payload = {
      paymentMethod,
      billingEmail: formData.billingEmail.trim()
    };

    if (paymentMethod === 'credit_card' || paymentMethod === 'debit_card') {
      const cardDigits = sanitizeDigits(formData.cardNumber);
      payload.cardLast4 = cardDigits.slice(-4);
      payload.paymentProvider = 'Demo Card Gateway';
    }

    if (paymentMethod === 'bank_transfer') {
      payload.paymentProvider = 'Demo Bank Transfer';
      payload.paymentReference = formData.bankReference.trim();
    }

    if (paymentMethod === 'digital_wallet') {
      payload.paymentProvider = formData.walletProvider;
      payload.paymentReference = formData.walletNumber.trim();
    }

    return payload;
  };

  const resetForm = () => {
    setFormData({
      cardholderName: '',
      cardNumber: '',
      expiry: '',
      cvv: '',
      billingEmail: '',
      bankName: '',
      bankReference: '',
      walletProvider: 'Demo Wallet',
      walletNumber: ''
    });
  };

  const handlePayment = async (e) => {
    e.preventDefault();
    if (!validatePayment()) return;

    setIsProcessing(true);
    setPaymentFeedback({ type: 'info', message: 'Processing payment...' });

    try {
      const payload = buildPaymentPayload();
      console.log('[ClientPayment] submitting payment request', {
        projectId: project._id,
        paymentMethod: payload.paymentMethod,
        paymentProvider: payload.paymentProvider || '',
        paymentReference: payload.paymentReference || ''
      });
      const res = await api.post(
        `/api/payment/pay/${project._id}`,
        payload,
        { headers: { Authorization: `Bearer ${token}` } }
      );

      console.log('[ClientPayment] payment response received', res.data);
      const updatedProject = res.data?.project || null;
      const updatedPayment = res.data?.payment || null;
      const successMessage = res.data?.message || 'Payment completed successfully';

      setShowPaymentForm(false);
      setPaymentMethod('credit_card');
      resetForm();
      setPaymentDetails(updatedPayment);
      setPaymentFeedback({ type: 'success', message: successMessage });

      showSuccess('Payment Successful. Waiting for mentor confirmation.', 'Payment Successful');
      if (typeof onPaymentSubmit === 'function') {
        onPaymentSubmit(updatedProject || res.data);
      }
    } catch (err) {
      console.error('[ClientPayment] payment request failed', err);
      const errorMessage = err.response?.data?.message || 'Failed to process payment';
      setPaymentFeedback({ type: 'error', message: errorMessage });
      showError(errorMessage, 'Payment Failed');
    } finally {
      setIsProcessing(false);
    }
  };

  return (
    <div className="client-payment" data-payment-project-id={project._id}>
      <div className="payment-container">
        <div className="payment-header">
          <h3>Payment Information</h3>
          <div className="status-indicator">
            <span className={`status-badge ${paymentStatusClass}`}>
              {paymentStatusLabel}
            </span>
          </div>
        </div>

        <div className="demo-banner">
          <span className="demo-pill">Demo</span>
          <div>
            This is a fully simulated payment flow. All card, bank transfer, and wallet payments
            are processed through the demo backend and never touch a real payment gateway.
          </div>
        </div>

        {paymentFeedback.message && (
          <div className={`payment-feedback payment-feedback-${paymentFeedback.type || 'info'}`}>
            {paymentFeedback.message}
          </div>
        )}

        {project.mentorReview?.status === 'Approved' && !isPaymentPaid && (
          <div className="approval-message">
            <span className="approval-icon">Approved</span>
            <p>The mentor has approved this project. Complete payment to unlock the final files.</p>
          </div>
        )}

        <div className="completed-work-section">
          <h4>Completed Work</h4>
          <div className="work-items">
            {project.submissions && project.submissions.length > 0 && (
              <div className="submission-summary">
                <div className="summary-header">
                  <span className="summary-count">
                    {project.submissions.length} submission{project.submissions.length !== 1 ? 's' : ''}
                  </span>
                  <span className="summary-status">Mentor Approved</span>
                </div>

                {project.submissions.length > 0 && (
                  <div className="latest-submission">
                    <div className="submission-info">
                      <span className="info-label">Latest Submission:</span>
                      <span className="info-date">
                        {new Date(project.submissions[project.submissions.length - 1].submittedAt).toLocaleDateString()}
                      </span>
                    </div>
                    <div className="submission-files-summary">
                      <strong>Files ({project.submissions[project.submissions.length - 1].submissionFiles.length}):</strong>
                      <ul className="files-list">
                        {project.submissions[project.submissions.length - 1].submissionFiles.map((file, idx) => (
                          <li key={idx}>{file.fileName}</li>
                        ))}
                      </ul>
                    </div>
                  </div>
                )}
              </div>
            )}
          </div>
        </div>

        <div className="approval-section">
          <div className="approval-badge">
            <span className="badge-icon">Mentor</span>
            <div className="badge-content">
              <span className="badge-title">Mentor Approval</span>
              <span className="badge-message">Approved by {project.mentorReview?.reviewedBy?.name || 'Mentor'}</span>
            </div>
          </div>
        </div>

        <div className="payment-details">
          <div className="detail-row">
            <span className="detail-label">Project Price</span>
            <span className="detail-value">PKR {projectAmount}</span>
          </div>
          <div className="detail-row highlight">
            <span className="detail-label">Total Amount Due</span>
            <span className="detail-value">PKR {projectAmount}</span>
          </div>
          {(paymentDetails?.transactionId || project.payment?.transactionId) && (
            <div className="detail-row">
              <span className="detail-label">Transaction ID</span>
              <span className="detail-value">{paymentDetails?.transactionId || project.payment?.transactionId}</span>
            </div>
          )}
          {isPaymentPaid && (
            <div className="detail-row">
              <span className="detail-label">Payment Progress</span>
              <span className="detail-value">{paymentStatusSummary}</span>
            </div>
          )}
        </div>

        {!isPaymentPaid ? (
          <>
            {!showPaymentForm ? (
              <button
                className="btn-initiate-payment"
                onClick={() => {
                  setPaymentFeedback({ type: '', message: '' });
                  setShowPaymentForm(true);
                }}
                disabled={
                  isPaymentPaid ||
                  !['Awaiting Payment', 'Approved', 'Approved - Awaiting Payment'].includes(project.status)
                }
              >
                Pay Now
              </button>
            ) : (
              <form onSubmit={handlePayment} className="payment-form">
                <div className="form-group">
                  <label>Select Payment Method</label>
                  <div className="payment-methods">
                    <label className="payment-method-option">
                      <input
                        type="radio"
                        name="paymentMethod"
                        value="credit_card"
                        checked={paymentMethod === 'credit_card'}
                        onChange={(e) => setPaymentMethod(e.target.value)}
                      />
                      <span className="method-label">Credit Card</span>
                    </label>
                    <label className="payment-method-option">
                      <input
                        type="radio"
                        name="paymentMethod"
                        value="debit_card"
                        checked={paymentMethod === 'debit_card'}
                        onChange={(e) => setPaymentMethod(e.target.value)}
                      />
                      <span className="method-label">Debit Card</span>
                    </label>
                    <label className="payment-method-option">
                      <input
                        type="radio"
                        name="paymentMethod"
                        value="bank_transfer"
                        checked={paymentMethod === 'bank_transfer'}
                        onChange={(e) => setPaymentMethod(e.target.value)}
                      />
                      <span className="method-label">Bank Transfer</span>
                    </label>
                    <label className="payment-method-option">
                      <input
                        type="radio"
                        name="paymentMethod"
                        value="digital_wallet"
                        checked={paymentMethod === 'digital_wallet'}
                        onChange={(e) => setPaymentMethod(e.target.value)}
                      />
                      <span className="method-label">Digital Wallet</span>
                    </label>
                  </div>
                </div>

                <div className="payment-fields">
                  {(paymentMethod === 'credit_card' || paymentMethod === 'debit_card') && (
                    <>
                      <div className="field-grid">
                        <div className="input-group">
                          <label>Cardholder Name</label>
                          <input
                            type="text"
                            value={formData.cardholderName}
                            onChange={(e) => updateField('cardholderName', e.target.value)}
                            placeholder="As shown on card"
                            required
                          />
                        </div>
                        <div className="input-group">
                          <label>Card Number</label>
                          <input
                            type="password"
                            inputMode="numeric"
                            autoComplete="cc-number"
                            value={formatCardNumber(formData.cardNumber)}
                            onChange={(e) => updateField('cardNumber', sanitizeDigits(e.target.value))}
                            placeholder="1234 5678 9012 3456"
                            required
                          />
                          <small>Card numbers are masked and never stored.</small>
                        </div>
                      </div>
                      <div className="field-grid">
                        <div className="input-group">
                          <label>Expiry Date</label>
                          <input
                            type="text"
                            inputMode="numeric"
                            autoComplete="cc-exp"
                            value={formatExpiry(formData.expiry)}
                            onChange={(e) => updateField('expiry', sanitizeDigits(e.target.value))}
                            placeholder="MM/YY"
                            required
                          />
                        </div>
                        <div className="input-group">
                          <label>CVV</label>
                          <input
                            type="password"
                            inputMode="numeric"
                            autoComplete="cc-csc"
                            value={formData.cvv}
                            onChange={(e) => updateField('cvv', sanitizeDigits(e.target.value).slice(0, 4))}
                            placeholder="***"
                            required
                          />
                        </div>
                      </div>
                    </>
                  )}

                  {paymentMethod === 'bank_transfer' && (
                    <>
                      <div className="field-grid">
                        <div className="input-group">
                          <label>Bank Name</label>
                          <input
                            type="text"
                            value={formData.bankName}
                            onChange={(e) => updateField('bankName', e.target.value)}
                            placeholder="Your bank name"
                            required
                          />
                        </div>
                        <div className="input-group">
                          <label>Bank Reference</label>
                          <input
                            type="text"
                            value={formData.bankReference}
                            onChange={(e) => updateField('bankReference', e.target.value)}
                            placeholder="Transfer reference ID"
                            required
                          />
                        </div>
                      </div>
                    </>
                  )}

                  {paymentMethod === 'digital_wallet' && (
                    <>
                      <div className="field-grid">
                        <div className="input-group">
                          <label>Wallet Provider</label>
                          <select
                            value={formData.walletProvider}
                            onChange={(e) => updateField('walletProvider', e.target.value)}
                          >
                            <option value="Demo Wallet">Demo Wallet</option>
                            <option value="Mobile Wallet">Mobile Wallet</option>
                          </select>
                        </div>
                        <div className="input-group">
                          <label>Wallet Number</label>
                          <input
                            type="text"
                            inputMode="numeric"
                            value={formData.walletNumber}
                            onChange={(e) => updateField('walletNumber', e.target.value)}
                            placeholder="03xx-xxxxxxx"
                            required
                          />
                        </div>
                      </div>
                    </>
                  )}

                  <div className="input-group">
                    <label>Billing Email</label>
                    <input
                      type="email"
                      autoComplete="email"
                      value={formData.billingEmail}
                      onChange={(e) => updateField('billingEmail', e.target.value)}
                      placeholder="billing@email.com"
                      required
                    />
                  </div>
                </div>

                <div className="payment-confirmation">
                  <p>You will pay <strong>PKR {projectAmount}</strong> to complete this project.</p>
                </div>

                <div className="form-buttons">
                  <button
                    type="button"
                    className="btn-cancel-payment"
                    onClick={() => {
                      setShowPaymentForm(false);
                      setPaymentMethod('credit_card');
                      setPaymentFeedback({ type: '', message: '' });
                      resetForm();
                    }}
                    disabled={isProcessing}
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    className="btn-confirm-payment"
                    disabled={isProcessing}
                  >
                    {isProcessing ? 'Processing Payment...' : 'Submit Payment'}
                  </button>
                </div>
              </form>
            )}
          </>
        ) : (
          <div className="payment-complete-message">
            <span className="complete-icon">OK</span>
            <h4>{isPaymentConfirmed ? 'Payment Confirmed' : 'Payment Successful'}</h4>
            <p>
              {isPaymentConfirmed
                ? 'The mentor confirmed your payment. The project is completed and the final files are now available.'
                : 'Your payment was recorded successfully. The project is now waiting for mentor confirmation before files unlock.'}
            </p>
            <div className="payment-receipt">
              <div className="receipt-row">
                <span className="receipt-label">Amount Paid</span>
                <span className="receipt-value">PKR {projectAmount}</span>
              </div>
              <div className="receipt-row">
                <span className="receipt-label">Payment Date</span>
                <span className="receipt-value">
                  {paymentDetails?.paymentDate || project.payment?.paidAt ? new Date(paymentDetails?.paymentDate || project.payment?.paidAt).toLocaleDateString() : 'N/A'}
                </span>
              </div>
              <div className="receipt-row">
                <span className="receipt-label">Method</span>
                <span className="receipt-value">
                  {(paymentDetails?.paymentMethod || project.payment?.paymentMethod || '').replace(/_/g, ' ').toUpperCase()}
                </span>
              </div>
              <div className="receipt-row">
                <span className="receipt-label">Provider</span>
                <span className="receipt-value">{paymentDetails?.provider || project.payment?.provider || 'Gateway'}</span>
              </div>
              {(paymentDetails?.transactionId || project.payment?.transactionId) && (
                <div className="receipt-row">
                  <span className="receipt-label">Transaction ID</span>
                  <span className="receipt-value">{paymentDetails?.transactionId || project.payment?.transactionId}</span>
                </div>
              )}
              {resolvedPaymentStatus && (
                <div className="receipt-row">
                  <span className="receipt-label">Payment Status</span>
                  <span className="receipt-value">
                    {isPaymentConfirmed
                      ? 'Completed'
                      : isAwaitingConfirmation
                        ? 'Awaiting Confirmation'
                      : isPaymentFailed
                        ? 'Failed'
                        : 'Pending'}
                  </span>
                </div>
              )}
              <div className="receipt-row">
                <span className="receipt-label">Files</span>
                <span className="receipt-value">
                  {filesUnlocked ? 'Unlocked' : 'Locked until mentor confirmation'}
                </span>
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};

export default ClientPayment;

