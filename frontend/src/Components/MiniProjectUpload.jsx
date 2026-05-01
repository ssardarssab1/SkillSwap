import { useMemo, useState } from 'react';
import api from '../lib/api';
import { showError, showSuccess } from '../utils/notificationService';

const getAuth = () => {
  const token = localStorage.getItem('token');
  const user = JSON.parse(localStorage.getItem('user') || 'null');
  return { token, user };
};

const MiniProjectUpload = ({ courseId, onUploaded, disabled }) => {
  const { token } = useMemo(getAuth, []);
  const [file, setFile] = useState(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  const onSubmit = async () => {
    if (!token) return;
    if (!courseId) return;
    if (!file) {
      setError('Please select a file to upload.');
      return;
    }

    setBusy(true);
    setError('');
    try {
      const form = new FormData();
      form.append('courseId', courseId);
      form.append('file', file);

      const res = await api.post('/api/mini-projects/submit', form, {
        headers: {
          Authorization: `Bearer ${token}`,
          'Content-Type': 'multipart/form-data'
        }
      });

      console.log('Mini project submit response:', res.data);
      showSuccess('Submission sent', 'Uploaded');
      setFile(null);
      if (onUploaded) onUploaded(res.data?.submission || null);
    } catch (err) {
      const msg = err.response?.data?.message || 'Failed to upload mini project';
      setError(msg);
      showError(msg, 'Upload Failed');
    } finally {
      setBusy(false);
    }
  };

  return (
    <div style={{ display: 'grid', gap: '0.6rem' }}>
      {error ? <div className="error-banner">{error}</div> : null}

      <input
        type="file"
        onChange={(e) => setFile(e.target.files?.[0] || null)}
        disabled={busy || disabled}
      />

      <button
        type="button"
        className="btn-primary-soft"
        onClick={onSubmit}
        disabled={busy || disabled}
      >
        {busy ? 'Uploading…' : 'Upload Submission'}
      </button>

      <div className="helper-text">
        Upload a zip/pdf/code file as instructed by your mentor.
      </div>
    </div>
  );
};

export default MiniProjectUpload;
