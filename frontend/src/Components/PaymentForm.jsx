import { useMemo, useState } from 'react';

const initialState = {
  billingEmail: '',
  paymentReference: ''
};

const PaymentForm = ({ courseTitle, busy, error, onSubmit, onCancel }) => {
  const [form, setForm] = useState(initialState);

  const canSubmit = useMemo(() => {
    const emailOk = String(form.billingEmail || '').trim().length > 3;
    const refOk = String(form.paymentReference || '').trim().length > 1;
    return emailOk && refOk && !busy;
  }, [form.billingEmail, form.paymentReference, busy]);

  const submit = async (e) => {
    e.preventDefault();
    if (!canSubmit) return;
    await onSubmit({
      billingEmail: String(form.billingEmail || '').trim(),
      paymentReference: String(form.paymentReference || '').trim()
    });
  };

  return (
    <section className="course-panel course-payment-panel" aria-label="Payment form">
      <h2>Payment Form (Dummy)</h2>
      <p className="helper-text">You are enrolling in: <strong>{courseTitle || 'Course'}</strong></p>

      {error ? <div className="course-panel" style={{ marginTop: '0.75rem' }}>{error}</div> : null}

      <form className="mentor-form" onSubmit={submit}>
        <input
          type="email"
          value={form.billingEmail}
          onChange={(e) => setForm((prev) => ({ ...prev, billingEmail: e.target.value }))}
          placeholder="Billing email"
          disabled={busy}
          required
        />

        <input
          type="text"
          value={form.paymentReference}
          onChange={(e) => setForm((prev) => ({ ...prev, paymentReference: e.target.value }))}
          placeholder="Payment reference (dummy)"
          disabled={busy}
          required
        />

        <div className="course-actions" style={{ marginTop: 0 }}>
          <button className="btn-primary-soft" type="submit" disabled={!canSubmit}>
            {busy ? (
              <span className="button-loading-content">
                <span className="spinner button-spinner" aria-hidden="true" />
                <span>Submitting…</span>
              </span>
            ) : (
              'Submit Payment'
            )}
          </button>
          <button className="btn-secondary-soft" type="button" onClick={onCancel} disabled={busy}>
            Cancel
          </button>
        </div>
      </form>
    </section>
  );
};

export default PaymentForm;
