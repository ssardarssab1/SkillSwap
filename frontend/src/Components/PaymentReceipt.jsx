import { useMemo, useRef, useState } from 'react';
import './PaymentReceipt.css';

const resolveStudentName = (fallback) => {
  if (fallback) return String(fallback);
  try {
    const user = JSON.parse(localStorage.getItem('user') || '{}');
    return String(user?.name || user?.fullName || user?.username || 'Student');
  } catch {
    return 'Student';
  }
};

const safeDate = (value) => {
  if (!value) return new Date();
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? new Date() : date;
};

const PaymentReceipt = ({
  courseTitle,
  studentName,
  transactionId,
  status,
  createdAt,
  onOk
}) => {
  const receiptRef = useRef(null);
  const [exportBusy, setExportBusy] = useState(false);

  const normalizedStatus = String(status || 'pending').trim().toLowerCase();
  const isConfirmed = normalizedStatus === 'confirmed';
  const badgeLabel = isConfirmed ? 'Confirmed' : 'Pending Approval';
  const badgeKind = isConfirmed ? 'confirmed' : 'pending';

  const displayStudentName = useMemo(() => resolveStudentName(studentName), [studentName]);
  const displayCourseName = String(courseTitle || 'Course');
  const displayTxn = String(transactionId || '—');

  const paymentDate = useMemo(() => safeDate(createdAt), [createdAt]);
  const displayDateTime = useMemo(
    () => paymentDate.toLocaleString(undefined, { year: 'numeric', month: 'short', day: '2-digit', hour: '2-digit', minute: '2-digit' }),
    [paymentDate]
  );

  const onDownloadImage = async () => {
    if (!receiptRef.current) return;
    setExportBusy(true);
    try {
      const html2canvas = (await import('html2canvas')).default;
      const canvas = await html2canvas(receiptRef.current, {
        backgroundColor: null,
        scale: 2,
        useCORS: true
      });

      const url = canvas.toDataURL('image/png');
      const a = document.createElement('a');
      a.href = url;
      a.download = `payment-receipt-${displayTxn === '—' ? 'transaction' : displayTxn}.png`;
      document.body.appendChild(a);
      a.click();
      a.remove();
    } finally {
      setExportBusy(false);
    }
  };

  const onPrint = () => {
    window.print();
  };

  return (
    <div className="payment-receipt-overlay" role="dialog" aria-modal="true" aria-label="Payment receipt">
      <div className="payment-receipt-print-area" style={{ width: '100%' }}>
        <section className="payment-receipt-card" ref={receiptRef}>
          <div className="payment-receipt-topbar" aria-hidden="true" />

          <div className="payment-receipt-content">
            <header className="payment-receipt-header">
              <div className="payment-receipt-icon" aria-hidden="true">
                <svg width="26" height="26" viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg">
                  <path
                    d="M9.00016 16.2L4.80016 12L3.40016 13.4L9.00016 19L21.0002 7.00001L19.6002 5.60001L9.00016 16.2Z"
                    fill="var(--success-color)"
                  />
                </svg>
              </div>

              <div style={{ flex: 1 }}>
                <h2 className="payment-receipt-title">Payment Successful</h2>
                <div className="payment-receipt-subtitle">Your payment request has been recorded.</div>
              </div>
            </header>

            <div className="payment-receipt-status-row">
              <div>
                <div className="payment-receipt-status-label">Receipt</div>
                <div className="payment-receipt-help">Show this to your mentor if needed.</div>
              </div>
              <span className={`payment-receipt-badge ${badgeKind}`}>
                <span aria-hidden="true">●</span>
                {badgeLabel}
              </span>
            </div>

            <div className="payment-receipt-details" aria-label="Payment details">
              <div className="payment-receipt-row">
                <div className="payment-receipt-k">Course Name</div>
                <div className="payment-receipt-v">{displayCourseName}</div>
              </div>
              <div className="payment-receipt-row">
                <div className="payment-receipt-k">Student Name</div>
                <div className="payment-receipt-v">{displayStudentName}</div>
              </div>
              <div className="payment-receipt-row">
                <div className="payment-receipt-k">Transaction ID</div>
                <div className="payment-receipt-v payment-receipt-mono">{displayTxn}</div>
              </div>
              <div className="payment-receipt-row">
                <div className="payment-receipt-k">Date &amp; Time</div>
                <div className="payment-receipt-v">{displayDateTime}</div>
              </div>
            </div>

            <footer className="payment-receipt-footer">
              <div className="payment-receipt-actions">
                <button
                  type="button"
                  className="payment-receipt-btn-secondary"
                  onClick={onDownloadImage}
                  disabled={exportBusy}
                >
                  {exportBusy ? 'Preparing…' : 'Download Image'}
                </button>
                <button type="button" className="payment-receipt-btn-secondary" onClick={onPrint}>
                  Print
                </button>
              </div>

              <button type="button" className="payment-receipt-btn-primary" onClick={onOk}>
                OK
              </button>
            </footer>
          </div>
        </section>
      </div>
    </div>
  );
};

export default PaymentReceipt;
