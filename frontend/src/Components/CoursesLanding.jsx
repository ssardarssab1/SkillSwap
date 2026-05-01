import { useEffect, useMemo, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import api, { API_BASE_URL } from '../lib/api';
import './CoursesPlatform.css';

const getThumbnailSrc = (thumbnailUrl) => {
  if (!thumbnailUrl) return '';
  return `${API_BASE_URL}${thumbnailUrl}`;
};

const CoursesLanding = () => {
  const [searchParams, setSearchParams] = useSearchParams();
  const [courses, setCourses] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [searchInput, setSearchInput] = useState('');

  const type = searchParams.get('type') || 'all';
  const category = searchParams.get('category') || 'all';
  const q = searchParams.get('q') || '';

  useEffect(() => {
    setSearchInput(q);
  }, [q]);

  useEffect(() => {
    const nextValue = String(searchInput || '');
    if (nextValue === q) return;

    const t = setTimeout(() => {
      const next = new URLSearchParams(searchParams);
      if (!nextValue.trim()) next.delete('q');
      else next.set('q', nextValue);
      setSearchParams(next, { replace: true });
    }, 600);

    return () => clearTimeout(t);
  }, [searchInput, q, searchParams, setSearchParams]);

  useEffect(() => {
    let cancelled = false;

    const load = async () => {
      setLoading(true);
      setError('');
      try {
        const params = {};
        if (type !== 'all') params.type = type;
        if (category !== 'all') params.category = category;
        if (q.trim()) params.q = q.trim();

        const res = await api.get('/api/courses', { params });
        if (cancelled) return;
        setCourses(Array.isArray(res.data) ? res.data : []);
      } catch (err) {
        if (cancelled) return;
        setError(err.response?.data?.message || 'Failed to load courses');
      } finally {
        if (!cancelled) setLoading(false);
      }
    };

    load();
    return () => {
      cancelled = true;
    };
  }, [type, category, q]);

  const categories = useMemo(() => {
    const set = new Set();
    courses.forEach((c) => {
      if (c?.category) set.add(c.category);
    });
    return Array.from(set).sort((a, b) => a.localeCompare(b));
  }, [courses]);

  const onChangeParam = (key, value) => {
    const next = new URLSearchParams(searchParams);
    if (!value || value === 'all') next.delete(key);
    else next.set(key, value);
    setSearchParams(next, { replace: true });
  };

  return (
    <div className="courses-page">
      <div className="courses-page-header">
        <div>
          <h1>Courses</h1>
          <p>Learn through structured lectures with video and notes.</p>
        </div>

        <div className="courses-filters" aria-label="Course filters">
          <div className="courses-filter">
            <label htmlFor="courseType">Pricing</label>
            <select
              id="courseType"
              value={type}
              onChange={(e) => onChangeParam('type', e.target.value)}
            >
              <option value="all">All</option>
              <option value="free">Free</option>
              <option value="paid">Paid</option>
            </select>
          </div>

          <div className="courses-filter">
            <label htmlFor="courseCategory">Category</label>
            <select
              id="courseCategory"
              value={category}
              onChange={(e) => onChangeParam('category', e.target.value)}
            >
              <option value="all">All</option>
              {categories.map((c) => (
                <option key={c} value={c}>
                  {c}
                </option>
              ))}
            </select>
          </div>

          <div className="courses-filter">
            <label htmlFor="courseSearch">Search</label>
            <input
              id="courseSearch"
              value={searchInput}
              onChange={(e) => setSearchInput(e.target.value)}
              placeholder="Search by title or description"
            />
          </div>
        </div>
      </div>

      {error ? <div className="course-panel">{error}</div> : null}

      {loading ? (
        <div className="course-panel course-loading-state">
          <div className="spinner" aria-hidden="true" />
          <p>Loading course data...</p>
        </div>
      ) : courses.length === 0 ? (
        <div className="course-panel course-empty-state">
          <strong>No courses available</strong>
          <span>Try changing your filters or search to explore more learning paths.</span>
        </div>
      ) : (
        <div className="courses-grid-modern">
          {courses.map((course) => (
            <Link
              key={course._id}
              to={`/courses/${course._id}`}
              className="course-card-link"
            >
              <article className="course-card-modern">
                {course.thumbnailUrl ? (
                  <img
                    className="course-card-thumb"
                    src={getThumbnailSrc(course.thumbnailUrl)}
                    alt={`${course.title} thumbnail`}
                    loading="lazy"
                  />
                ) : (
                  <div className="course-card-thumb" aria-hidden="true" />
                )}

                <div className="course-card-body">
                  <h3 className="course-card-title">{course.title}</h3>
                  <div className="course-card-meta">
                    <span>{course.createdBy?.name ? `By ${course.createdBy.name}` : 'Instructor'}</span>
                    <span>•</span>
                    <span>{course.level}</span>
                  </div>
                  <div className="course-badges">
                    <span className="course-pill">{course.category}</span>
                    <span className="course-price">{Number(course.price) > 0 ? `PKR ${course.price}` : 'Free'}</span>
                  </div>
                </div>
              </article>
            </Link>
          ))}
        </div>
      )}
    </div>
  );
};

export default CoursesLanding;
