import { useEffect, useMemo, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import api, { API_BASE_URL } from '../lib/api';
import './CoursesPlatform.css';
import './MentorDiscovery.css';

const normalizeImageSrc = (value) => {
  const src = String(value || '').trim();
  if (!src) return '';
  if (src.startsWith('http://') || src.startsWith('https://')) return src;
  if (src.startsWith('/')) return `${API_BASE_URL}${src}`;
  return src;
};

const getInitials = (name) => {
  const safe = String(name || '').trim();
  if (!safe) return 'M';
  const parts = safe.split(/\s+/).filter(Boolean);
  const letters = parts.slice(0, 2).map((p) => p[0]?.toUpperCase()).filter(Boolean);
  return letters.join('') || safe[0].toUpperCase();
};

const getThumbnailSrc = (thumbnailUrl) => {
  if (!thumbnailUrl) return '';
  return `${API_BASE_URL}${thumbnailUrl}`;
};

const MentorProfile = () => {
  const { id } = useParams();
  const navigate = useNavigate();

  const [mentor, setMentor] = useState(null);
  const [courses, setCourses] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    let cancelled = false;

    const load = async () => {
      setLoading(true);
      setError('');
      try {
        const res = await api.get(`/api/users/mentor/${id}`);
        if (cancelled) return;
        setMentor(res.data?.mentor || null);
        setCourses(Array.isArray(res.data?.courses) ? res.data.courses : []);
      } catch (err) {
        if (cancelled) return;
        setError(err.response?.data?.message || 'Failed to load mentor profile');
      } finally {
        if (!cancelled) setLoading(false);
      }
    };

    if (id) load();
    return () => {
      cancelled = true;
    };
  }, [id]);

  const viewModel = useMemo(() => {
    const name = mentor?.name || 'Mentor';
    const bio = String(mentor?.bio || '').trim();
    const experience = String(mentor?.experience || '').trim();
    const expertise = Array.isArray(mentor?.expertise) ? mentor.expertise.filter(Boolean) : [];
    const imageSrc = normalizeImageSrc(mentor?.profileImage);

    return {
      name,
      bio,
      experience,
      expertise,
      imageSrc,
      initials: getInitials(name)
    };
  }, [mentor]);

  if (loading) {
    return (
      <div className="courses-page mentors-page">
        <div className="course-panel">Loading mentor…</div>
      </div>
    );
  }

  if (error) {
    return (
      <div className="courses-page mentors-page">
        <div className="course-panel">{error}</div>
      </div>
    );
  }

  if (!mentor) {
    return (
      <div className="courses-page mentors-page">
        <div className="course-panel">Mentor not found.</div>
      </div>
    );
  }

  return (
    <div className="courses-page mentors-page">
      <div className="courses-page-header mentors-page-header">
        <div>
          <h1>{viewModel.name}</h1>
          <p>
            <span className="mentor-count-badge">
              {courses.length} course{courses.length === 1 ? '' : 's'}
            </span>
            <span className="mentor-count-sub">published</span>
          </p>
        </div>
        <div className="course-actions">
          <button className="btn-secondary-soft" onClick={() => navigate(-1)}>
            Back
          </button>
          <Link className="btn-secondary-soft" to="/mentors">
            Browse Mentors
          </Link>
        </div>
      </div>

      <section className="course-panel mentor-profile-panel" aria-label="Mentor profile">
        <div className="mentor-profile-header">
          {viewModel.imageSrc ? (
            <img className="mentor-avatar mentor-avatar-lg" src={viewModel.imageSrc} alt={`${viewModel.name} profile`} />
          ) : (
            <div className="mentor-avatar mentor-avatar-lg mentor-avatar-fallback" aria-hidden="true">
              {viewModel.initials}
            </div>
          )}

          <div className="mentor-profile-meta">
            <h2 className="mentor-profile-name">About</h2>
            <p className="mentor-profile-bio">
              {viewModel.bio || 'This mentor has not added a bio yet.'}
            </p>

            {viewModel.expertise.length ? (
              <div className="mentor-skill-row" aria-label="Skills and expertise">
                {viewModel.expertise.map((skill) => (
                  <span key={skill} className="mentor-skill-pill">{skill}</span>
                ))}
              </div>
            ) : null}

            {viewModel.experience ? (
              <div className="mentor-experience">
                <strong>Experience:</strong> {viewModel.experience}
              </div>
            ) : null}
          </div>
        </div>
      </section>

      <div className="mentor-courses-header">
        <h2 className="mentor-courses-title">Courses by {viewModel.name}</h2>
        <div className="helper-text">
          Free courses are viewable. Paid courses show as locked until purchased.
        </div>
      </div>

      {courses.length === 0 ? (
        <div className="course-panel">No courses from this mentor yet.</div>
      ) : (
        <div className="courses-grid-modern mentors-grid">
          {courses.map((course) => {
            const paid = Number(course?.price || 0) > 0;
            const thumb = course?.thumbnailUrl ? getThumbnailSrc(course.thumbnailUrl) : '';

            if (!paid) {
              return (
                <Link
                  key={course._id}
                  to={`/courses/${course._id}`}
                  className="course-card-link mentor-course-link"
                  aria-label={`Open course: ${course.title}`}
                >
                  <article className="course-card-modern mentor-course-card">
                    {thumb ? (
                      <img className="course-card-thumb" src={thumb} alt={`${course.title} thumbnail`} loading="lazy" />
                    ) : (
                      <div className="course-card-thumb" aria-hidden="true" />
                    )}
                    <div className="course-card-body">
                      <h3 className="course-card-title">{course.title}</h3>
                      <div className="course-card-meta">
                        <span>{course.level}</span>
                        <span>•</span>
                        <span>{course.category}</span>
                      </div>
                      <div className="course-badges">
                        <span className="course-pill">Free</span>
                        <span className="course-price">Free</span>
                      </div>
                    </div>
                  </article>
                </Link>
              );
            }

            return (
              <article key={course._id} className="course-card-modern mentor-course-card mentor-course-locked" aria-label={`Locked course: ${course.title}`}>
                {thumb ? (
                  <img className="course-card-thumb" src={thumb} alt={`${course.title} thumbnail`} loading="lazy" />
                ) : (
                  <div className="course-card-thumb" aria-hidden="true" />
                )}

                <div className="mentor-locked-overlay" aria-hidden="true">
                  <div className="mentor-locked-badge">Locked</div>
                  <div className="mentor-locked-sub">Buy required</div>
                </div>

                <div className="course-card-body">
                  <h3 className="course-card-title">{course.title}</h3>
                  <div className="course-card-meta">
                    <span>{course.level}</span>
                    <span>•</span>
                    <span>{course.category}</span>
                  </div>

                  <div className="course-badges">
                    <span className="course-pill">Paid</span>
                    <span className="course-price">PKR {Number(course.price || 0)}</span>
                  </div>

                  <div className="mentor-locked-actions">
                    <Link className="btn-primary-soft" to={`/courses/${course._id}`}>
                      View & Buy
                    </Link>
                  </div>
                </div>
              </article>
            );
          })}
        </div>
      )}
    </div>
  );
};

export default MentorProfile;
