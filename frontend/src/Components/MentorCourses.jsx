import { useEffect, useMemo, useState } from 'react';
import api, { API_BASE_URL } from '../lib/api';
import { showError, showSuccess } from '../utils/notificationService';
import './CoursesPlatform.css';
import { normalizeCourseLectures, isYouTubeUrl } from '../utils/lectureMedia';
import PrivateChat from './PrivateChat';

const getAuth = () => {
  const token = localStorage.getItem('token');
  const user = JSON.parse(localStorage.getItem('user') || 'null');
  return { token, user };
};

const nextPaint = () => new Promise((resolve) => requestAnimationFrame(() => resolve()));

const ENROLLMENTS_PAGE_LIMIT = 10;

const MentorCourses = () => {
  const { token, user } = useMemo(getAuth, []);

  const [courses, setCourses] = useState([]);
  const [selectedId, setSelectedId] = useState('');
  const [selectedCourse, setSelectedCourse] = useState(null);
  const [loading, setLoading] = useState(true);
  const [loadingSelected, setLoadingSelected] = useState(false);
  const [error, setError] = useState('');
  const [creatingCourse, setCreatingCourse] = useState(false);
  const [uploadingLecture, setUploadingLecture] = useState(false);

  const [enrollments, setEnrollments] = useState([]);
  const [loadingEnrollments, setLoadingEnrollments] = useState(false);
  const [enrollmentPage, setEnrollmentPage] = useState(1);
  const [enrollmentTotal, setEnrollmentTotal] = useState(0);
  const [confirming, setConfirming] = useState(false);
  const [confirmingStudentId, setConfirmingStudentId] = useState('');
  const [chatOpen, setChatOpen] = useState(false);
  const [chatTarget, setChatTarget] = useState(null);

  const courseId = selectedId;

  const [courseForm, setCourseForm] = useState({
    title: '',
    description: '',
    category: '',
    level: 'Beginner',
    price: 0,
    thumbnail: null
  });

  const [lectureForm, setLectureForm] = useState({
    title: '',
    order: '',
    videoUrl: '',
    videoFile: null,
    notesFile: null
  });

  const loadCourses = async () => {
    setLoading(true);
    setError('');
    try {
      const res = await api.get('/api/courses', {
        headers: token ? { Authorization: `Bearer ${token}` } : undefined
      });

      const all = Array.isArray(res.data) ? res.data : [];
      const myId = String(user?._id || user?.id || '');
      const mine = all.filter((c) => String(c.createdBy?._id || c.createdBy || '') === myId);
      setCourses(mine);
    } catch (err) {
      setError(err.response?.data?.message || 'Failed to load your courses');
    } finally {
      setLoading(false);
    }
  };

  const loadSelected = async (courseId) => {
    if (!courseId) {
      setSelectedCourse(null);
      return;
    }

    setLoadingSelected(true);
    try {
      const res = await api.get(`/api/courses/${courseId}`, {
        headers: { Authorization: `Bearer ${token}` }
      });
      setSelectedCourse(normalizeCourseLectures(res.data, { token, apiBaseUrl: API_BASE_URL }));
    } catch (err) {
      if ([401, 403].includes(err.response?.status)) {
        setError('Unauthorized action.');
        showError('Unauthorized action.', 'Access');
      } else {
        setError(err.response?.data?.message || 'Failed to load course details');
      }
      setSelectedCourse(null);
    } finally {
      setLoadingSelected(false);
    }
  };

  const loadEnrollments = async (courseId, { page = 1 } = {}) => {
    if (!courseId || !token) {
      setEnrollments([]);
      setEnrollmentTotal(0);
      return;
    }

    setLoadingEnrollments(true);
    setError('');
    try {
      const res = await api.get(`/api/courses/${courseId}/enrollments`, {
        params: { page, limit: ENROLLMENTS_PAGE_LIMIT },
        headers: { Authorization: `Bearer ${token}` }
      });
      console.log('Enrollments:', res.data);
      setEnrollments(Array.isArray(res.data?.enrollments) ? res.data.enrollments : []);
      setEnrollmentTotal(Number(res.data?.total || 0));
      setEnrollmentPage(Number(res.data?.page || page));
    } catch (err) {
      setEnrollments([]);
      setEnrollmentTotal(0);
      if ([401, 403].includes(err.response?.status)) {
        setError('Unauthorized action.');
        showError('Unauthorized action.', 'Access');
      } else setError(err.response?.data?.message || 'Failed to load enrollments');
    } finally {
      setLoadingEnrollments(false);
    }
  };

  const fetchEnrollmentsForCourse = async (targetCourseId, { page = 1 } = {}) => {
    console.log('Fetching enrollments for course:', targetCourseId);
    return loadEnrollments(targetCourseId, { page });
  };

  // Explicit helper per requirement: no-arg fetch that depends on `courseId`.
  const fetchEnrollments = async ({ page = 1 } = {}) => fetchEnrollmentsForCourse(courseId, { page });

  const onConfirmPayment = async (courseId, studentId) => {
    if (!courseId || !studentId || !token) return;
    setConfirming(true);
    setConfirmingStudentId(studentId);
    setError('');
    try {
      await api.post(
        `/api/courses/${courseId}/confirm-payment`,
        { studentId },
        { headers: { Authorization: `Bearer ${token}` } }
      );

      // Optimistic UI update (instant render), then sync from API.
      setEnrollments((prev) =>
        (Array.isArray(prev) ? prev : []).map((entry) =>
          String(entry?.studentId || '') === String(studentId)
            ? {
                ...entry,
                paymentStatus: 'confirmed'
              }
            : entry
        )
      );

      showSuccess('Payment confirmed successfully.', 'Payment');

      // MUST re-fetch enrollments after CONFIRM.
      await fetchEnrollments({ page: enrollmentPage });
      await loadSelected(courseId);
    } catch (err) {
      const status = err.response?.status;
      const serverMessage = String(err.response?.data?.message || '');
      if (status === 401 || status === 403) {
        setError('Unauthorized action.');
        showError('Unauthorized action.', 'Access');
      } else if (/failed|cancelled/i.test(serverMessage)) {
        setError('Payment failed. Please try again.');
        showError('Payment failed. Please try again.', 'Payment');
      }
      else setError(serverMessage || 'Failed to confirm payment');
    } finally {
      setConfirming(false);
      setConfirmingStudentId('');
    }
  };

  useEffect(() => {
    loadCourses();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    if (!courseId) return;
    loadSelected(courseId);
    setEnrollmentPage(1);
    fetchEnrollments({ page: 1 });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [courseId]);

  useEffect(() => {
    if (!courseId || !token) return undefined;

    const intervalId = setInterval(() => {
      fetchEnrollments({ page: enrollmentPage });
    }, 10000);

    return () => clearInterval(intervalId);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [courseId, token, enrollmentPage]);

  useEffect(() => {
    if (!user) return;
    console.log('User role:', user.role);
  }, [user]);

  const enrollmentGroups = useMemo(() => {
    const rows = Array.isArray(enrollments) ? enrollments : [];
    const enrolled = rows.filter((r) => Boolean(r?.enrolledAt));
    const pending = rows.filter(
      (r) => !r?.enrolledAt && ['paid', 'pending'].includes(String(r?.paymentStatus || 'none'))
    );
    const confirmed = rows.filter((r) => !r?.enrolledAt && String(r?.paymentStatus || 'none') === 'confirmed');
    const other = rows.filter(
      (r) => !r?.enrolledAt && !['paid', 'pending', 'confirmed'].includes(String(r?.paymentStatus || 'none'))
    );

    return { pending, confirmed, enrolled, other };
  }, [enrollments]);

  const renderEnrollmentTable = (rows) => (
    <div style={{ overflowX: 'auto' }}>
      <table style={{ width: '100%', borderCollapse: 'collapse' }}>
        <thead>
          <tr>
            <th style={{ textAlign: 'left', padding: '0.6rem 0.35rem' }}>Student</th>
            <th style={{ textAlign: 'left', padding: '0.6rem 0.35rem' }}>Enrolled</th>
            <th style={{ textAlign: 'left', padding: '0.6rem 0.35rem' }}>Payment</th>
            <th style={{ textAlign: 'left', padding: '0.6rem 0.35rem' }}>Progress</th>
            <th style={{ textAlign: 'left', padding: '0.6rem 0.35rem' }}>Last Activity</th>
            <th style={{ textAlign: 'left', padding: '0.6rem 0.35rem' }}>Actions</th>
          </tr>
        </thead>
        <tbody>
          {rows.map((row) => {
            const enrolledAt = row.enrolledAt ? new Date(row.enrolledAt).toLocaleDateString() : '—';
            const lastActivity = row.lastActivity ? new Date(row.lastActivity).toLocaleString() : '—';
            const payment = row.paymentStatus || 'none';
            const isEnrolledStudent = Boolean(row.enrolledAt);
            const statusLabel = isEnrolledStudent
              ? 'Enrolled'
              : payment === 'confirmed'
                ? 'Confirmed'
                : payment === 'paid' || payment === 'pending'
                  ? 'Pending'
                  : payment === 'failed'
                    ? 'Failed'
                  : '—';

            return (
              <tr key={row.studentId} style={{ borderTop: '1px solid var(--border-color)' }}>
                <td style={{ padding: '0.6rem 0.35rem', fontWeight: 900, color: 'var(--text-primary)' }}>
                  {row.studentName}
                </td>
                <td style={{ padding: '0.6rem 0.35rem', color: 'var(--text-secondary)' }}>{enrolledAt}</td>
                <td style={{ padding: '0.6rem 0.35rem', color: 'var(--text-secondary)', fontWeight: 800 }}>
                  {statusLabel}
                </td>
                <td style={{ padding: '0.6rem 0.35rem', color: 'var(--text-secondary)' }}>{row.progressPercent ?? 0}%</td>
                <td style={{ padding: '0.6rem 0.35rem', color: 'var(--text-secondary)' }}>{lastActivity}</td>
                <td style={{ padding: '0.6rem 0.35rem', display: 'flex', gap: '0.5rem', flexWrap: 'wrap' }}>
                  <button
                    type="button"
                    className="btn-secondary-soft"
                    onClick={() => {
                      setChatTarget({ studentId: row.studentId, studentName: row.studentName });
                      setChatOpen(true);
                    }}
                  >
                    Message
                  </button>

                  {payment === 'paid' || payment === 'pending' ? (
                    <button
                      type="button"
                      className="btn-primary-soft"
                      disabled={confirming}
                        onClick={() => onConfirmPayment(courseId, row.studentId)}
                    >
                      {confirming && confirmingStudentId === row.studentId ? (
                        <span className="button-loading-content">
                          <span className="spinner button-spinner" aria-hidden="true" />
                          <span>Processing payment...</span>
                        </span>
                      ) : 'Confirm Payment'}
                    </button>
                  ) : null}
                </td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );

  const onCreateCourse = async (e) => {
    e.preventDefault();
    if (!token) return;

    setCreatingCourse(true);
    setError('');
    try {
      const fd = new FormData();
      fd.append('title', courseForm.title);
      fd.append('description', courseForm.description);
      fd.append('category', courseForm.category);
      fd.append('level', courseForm.level);
      fd.append('price', String(courseForm.price || 0));
      if (courseForm.thumbnail) fd.append('thumbnail', courseForm.thumbnail);

      await nextPaint();

      const res = await api.post('/api/courses', fd, {
        headers: { Authorization: `Bearer ${token}` }
      });

      setCourseForm({ title: '', description: '', category: '', level: 'Beginner', price: 0, thumbnail: null });
      await loadCourses();
      setSelectedId(res.data?._id || '');
    } catch (err) {
      setError(err.response?.data?.message || 'Failed to create course');
    } finally {
      setCreatingCourse(false);
    }
  };

  const onAddLecture = async (e) => {
    e.preventDefault();
    if (!selectedId) return;

    if (!token) return;

    setUploadingLecture(true);
    setError('');
    try {
      const fd = new FormData();
      fd.append('title', lectureForm.title);
      if (lectureForm.order) fd.append('order', lectureForm.order);
      const trimmedUrl = String(lectureForm.videoUrl || '').trim();
      if (trimmedUrl) {
        fd.append('videoUrl', trimmedUrl);
      } else if (lectureForm.videoFile) {
        fd.append('videoFile', lectureForm.videoFile);
      }
      if (lectureForm.notesFile) fd.append('notesFile', lectureForm.notesFile);

      await nextPaint();

      await api.post(`/api/courses/${selectedId}/lecture`, fd, {
        headers: { Authorization: `Bearer ${token}` }
      });

      setLectureForm({ title: '', order: '', videoUrl: '', videoFile: null, notesFile: null });
      await loadSelected(selectedId);
    } catch (err) {
      setError(err.response?.data?.message || 'Failed to add lecture');
    } finally {
      setUploadingLecture(false);
    }
  };

  const onLectureChange = (key, value) => {
    setLectureForm((prev) => ({ ...prev, [key]: value }));
  };

  const onPickVideoFile = (file) => {
    setLectureForm((prev) => ({
      ...prev,
      videoFile: file || null,
      videoUrl: file ? '' : prev.videoUrl
    }));
  };

  const onChangeVideoUrl = (value) => {
    const next = String(value || '');
    setLectureForm((prev) => ({
      ...prev,
      videoUrl: next,
      videoFile: next.trim() ? null : prev.videoFile
    }));
  };

  return (
    <div className="courses-page">
      <div className="courses-page-header">
        <div>
          <h1>Mentor Courses</h1>
          <p>Step 1: Create Course. Step 2: Add Lectures.</p>
        </div>
      </div>

      {error ? <div className="course-panel">{error}</div> : null}

      {loading ? (
        <div className="course-panel course-loading-state">
          <div className="spinner" aria-hidden="true" />
          <p>Loading course data...</p>
        </div>
      ) : (
        <div className="mentor-simple-layout">
          <section className="course-panel" aria-label="Step 1 create course">
            <h2 id="course-create">Step 1 — Create Course</h2>
            <form className="mentor-form" onSubmit={onCreateCourse}>
              <input
                value={courseForm.title}
                onChange={(e) => setCourseForm((p) => ({ ...p, title: e.target.value }))}
                placeholder="Course title"
                required
                disabled={creatingCourse}
              />
              <textarea
                value={courseForm.description}
                onChange={(e) => setCourseForm((p) => ({ ...p, description: e.target.value }))}
                placeholder="Course description"
                required
                disabled={creatingCourse}
              />
              <input
                value={courseForm.category}
                onChange={(e) => setCourseForm((p) => ({ ...p, category: e.target.value }))}
                placeholder="Category (e.g., Web Development)"
                required
                disabled={creatingCourse}
              />
              <select
                value={courseForm.level}
                onChange={(e) => setCourseForm((p) => ({ ...p, level: e.target.value }))}
                disabled={creatingCourse}
              >
                <option value="Beginner">Beginner</option>
                <option value="Intermediate">Intermediate</option>
                <option value="Advanced">Advanced</option>
              </select>
              <input
                type="number"
                min="0"
                value={courseForm.price}
                onChange={(e) => setCourseForm((p) => ({ ...p, price: e.target.value }))}
                placeholder="Price (0 = Free)"
                disabled={creatingCourse}
              />
              <input
                type="file"
                accept="image/png,image/jpeg,image/webp"
                onChange={(e) => setCourseForm((p) => ({ ...p, thumbnail: e.target.files?.[0] || null }))}
                disabled={creatingCourse}
              />
              <button className="btn-primary-soft" disabled={creatingCourse} type="submit">
                {creatingCourse ? 'Creating…' : 'Create Course'}
              </button>
            </form>
          </section>

          <section className="course-panel" aria-label="Step 2 add lectures">
            <h2 id="lecture-add">Step 2 — Add Lectures</h2>
            <div className="helper-text">Pick a course, then add a lecture using ONE video source: YouTube link OR upload a video file. (No video previews.)</div>

            {courses.length === 0 ? (
              <div className="course-empty-state" style={{ marginTop: '0.75rem' }}>
                <strong>No courses available</strong>
                <span>Create a course first to start adding lectures and managing students.</span>
              </div>
            ) : (
              <div className="mentor-form" style={{ marginTop: '0.75rem' }}>
                <select
                  value={selectedId}
                  onChange={(e) => setSelectedId(e.target.value)}
                  aria-label="Select course"
                  disabled={uploadingLecture || loadingSelected}
                >
                  <option value="">Select a course…</option>
                  {courses.map((c) => (
                    <option key={c._id} value={c._id}>
                      {c.title}
                    </option>
                  ))}
                </select>
              </div>
            )}

            {selectedId ? (
              <>
                {loadingSelected ? (
                  <div className="course-inline-loading" style={{ marginTop: '0.75rem' }}>
                    <div className="spinner" aria-hidden="true" />
                    <span>Loading course data...</span>
                  </div>
                ) : null}

                <form className="mentor-form" onSubmit={onAddLecture}>
                  <input
                    value={lectureForm.title}
                    onChange={(e) => onLectureChange('title', e.target.value)}
                    placeholder="Lecture title"
                    required
                    disabled={uploadingLecture}
                  />
                  <input
                    value={lectureForm.order}
                    onChange={(e) => onLectureChange('order', e.target.value)}
                    placeholder="Order (e.g., 1, 2, 3)"
                    disabled={uploadingLecture}
                  />
                  <input
                    value={lectureForm.videoUrl}
                    onChange={(e) => onChangeVideoUrl(e.target.value)}
                    placeholder="YouTube link (optional)"
                    disabled={Boolean(lectureForm.videoFile) || uploadingLecture}
                  />
                  <input
                    type="file"
                    accept="video/mp4,video/webm,video/quicktime,video/x-m4v"
                    onChange={(e) => onPickVideoFile(e.target.files?.[0] || null)}
                    disabled={Boolean(String(lectureForm.videoUrl || '').trim()) || uploadingLecture}
                  />
                  <input
                    type="file"
                    accept="application/pdf"
                    onChange={(e) => onLectureChange('notesFile', e.target.files?.[0] || null)}
                    disabled={uploadingLecture}
                  />

                  <div className="helper-text">
                    {lectureForm.videoFile ? `Video selected: ${lectureForm.videoFile.name}` : null}
                    {!lectureForm.videoFile && lectureForm.videoUrl && !isYouTubeUrl(lectureForm.videoUrl)
                      ? 'Tip: paste a YouTube link (youtube.com or youtu.be).'
                      : null}
                    {lectureForm.notesFile ? `PDF selected: ${lectureForm.notesFile.name}` : null}
                    {uploadingLecture ? 'Uploading… please wait.' : null}
                  </div>

                  <button className="btn-primary-soft" disabled={uploadingLecture} type="submit">
                    {uploadingLecture ? 'Uploading…' : 'Add Lecture'}
                  </button>
                </form>

                {selectedCourse ? (
                  <div style={{ marginTop: '1rem' }}>
                    <h2>Lecture List</h2>
                    {(selectedCourse.lectures || []).length === 0 ? (
                      <div className="course-empty-state" style={{ marginTop: '0.75rem' }}>
                        <strong>No lectures added</strong>
                        <span>Add the first lecture to begin building this course.</span>
                      </div>
                    ) : (
                      <ol className="lectures-list lecture-playlist" style={{ marginTop: '0.75rem' }}>
                        {(selectedCourse.lectures || [])
                          .slice()
                          .sort((a, b) => (a.order ?? 0) - (b.order ?? 0))
                          .map((l, idx) => (
                            <li key={l._id} className="lecture-item">
                              <div className="lecture-main">
                                <strong>{(l.order ?? idx + 1)}. {l.title}</strong>
                                <div className="helper-text">
                                  Order: {(l.order ?? idx + 1)}
                                  {' • '}
                                  Video Type: {l.videoType || 'None'}
                                  {' • '}
                                  PDF: {l.notesUrl ? 'Yes' : 'No'}
                                </div>
                              </div>
                            </li>
                          ))}
                      </ol>
                    )}
                  </div>
                ) : null}
              </>
            ) : null}
          </section>

          <section className="course-panel" aria-label="Enrollments and progress">
            <h2>Students</h2>
            {!selectedId ? (
              <div className="helper-text">Select a course to view enrollments.</div>
            ) : loadingEnrollments ? (
              <div className="course-inline-loading">
                <div className="spinner" aria-hidden="true" />
                <span>Loading students...</span>
              </div>
            ) : enrollments.length === 0 ? (
              <div className="course-empty-state">
                <strong>No students enrolled yet</strong>
                <span>Student activity and payment confirmations will appear here.</span>
              </div>
            ) : (
              <div style={{ display: 'grid', gap: '1rem' }}>
                <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '0.75rem', flexWrap: 'wrap' }}>
                  <div className="helper-text">
                    Showing {enrollments.length} of {enrollmentTotal || enrollments.length}
                    {enrollmentTotal > ENROLLMENTS_PAGE_LIMIT ? ` (page ${enrollmentPage})` : ''}
                  </div>
                  {enrollmentTotal > ENROLLMENTS_PAGE_LIMIT ? (
                    <div style={{ display: 'flex', gap: '0.5rem', flexWrap: 'wrap' }}>
                      <button
                        type="button"
                        className="btn-secondary-soft"
                        disabled={loadingEnrollments || enrollmentPage <= 1}
                        onClick={() => loadEnrollments(selectedId, { page: Math.max(enrollmentPage - 1, 1) })}
                      >
                        Prev
                      </button>
                      <button
                        type="button"
                        className="btn-secondary-soft"
                        disabled={loadingEnrollments || enrollmentPage * ENROLLMENTS_PAGE_LIMIT >= (enrollmentTotal || 0)}
                        onClick={() => loadEnrollments(selectedId, { page: enrollmentPage + 1 })}
                      >
                        Next
                      </button>
                    </div>
                  ) : null}
                </div>

                <div>
                  <h3 style={{ marginBottom: '0.5rem' }}>Pending Confirmation ({enrollmentGroups.pending.length})</h3>
                  {enrollmentGroups.pending.length === 0 ? (
                    <div className="helper-text">No pending payments.</div>
                  ) : (
                    renderEnrollmentTable(enrollmentGroups.pending)
                  )}
                </div>

                <div>
                  <h3 style={{ marginBottom: '0.5rem' }}>Confirmed ({enrollmentGroups.confirmed.length})</h3>
                  {enrollmentGroups.confirmed.length === 0 ? (
                    <div className="helper-text">No confirmed-only entries.</div>
                  ) : (
                    renderEnrollmentTable(enrollmentGroups.confirmed)
                  )}
                </div>

                <div>
                  <h3 style={{ marginBottom: '0.5rem' }}>Enrolled ({enrollmentGroups.enrolled.length})</h3>
                  {enrollmentGroups.enrolled.length === 0 ? (
                    <div className="helper-text">No enrolled students yet.</div>
                  ) : (
                    renderEnrollmentTable(enrollmentGroups.enrolled)
                  )}
                </div>

                {enrollmentGroups.other.length ? (
                  <div>
                    <h3 style={{ marginBottom: '0.5rem' }}>Other ({enrollmentGroups.other.length})</h3>
                    {renderEnrollmentTable(enrollmentGroups.other)}
                  </div>
                ) : null}
              </div>
            )}
          </section>
        </div>
      )}

      {chatOpen && chatTarget && selectedCourse ? (
        <PrivateChat
          courseId={selectedCourse._id}
          otherId={chatTarget.studentId}
          otherName={chatTarget.studentName}
          token={token}
          onClose={() => {
            setChatOpen(false);
            setChatTarget(null);
          }}
        />
      ) : null}
    </div>
  );
};

export default MentorCourses;

