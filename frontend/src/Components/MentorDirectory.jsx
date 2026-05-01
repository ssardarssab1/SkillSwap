import { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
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

const MentorDirectory = () => {
  const [mentors, setMentors] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [query, setQuery] = useState('');
  const [expertiseFilter, setExpertiseFilter] = useState('all');

  useEffect(() => {
    let cancelled = false;

    const load = async () => {
      setLoading(true);
      setError('');
      try {
        const res = await api.get('/api/users/mentors');
        if (cancelled) return;
        setMentors(Array.isArray(res.data) ? res.data : []);
      } catch (err) {
        if (cancelled) return;
        setError(err.response?.data?.message || 'Failed to load mentors');
      } finally {
        if (!cancelled) setLoading(false);
      }
    };

    load();
    return () => {
      cancelled = true;
    };
  }, []);

  const mentorCards = useMemo(() => {
    return (mentors || []).map((m) => {
      const name = m?.name || 'Mentor';
      const bio = String(m?.bio || '').trim();
      const expertise = Array.isArray(m?.expertise) ? m.expertise.filter(Boolean) : [];
      const imageSrc = normalizeImageSrc(m?.profileImage);
      const courseCount = Number(m?.courseCount || 0);

      return {
        id: m?._id,
        name,
        bio,
        expertise,
        imageSrc,
        courseCount,
        initials: getInitials(name)
      };
    });
  }, [mentors]);

  const expertiseOptions = useMemo(() => {
    const set = new Set();
    mentorCards.forEach((m) => {
      (m.expertise || []).forEach((s) => set.add(String(s)));
    });
    return Array.from(set)
      .filter(Boolean)
      .sort((a, b) => a.localeCompare(b));
  }, [mentorCards]);

  const filteredMentors = useMemo(() => {
    const q = String(query || '').trim().toLowerCase();
    const skill = String(expertiseFilter || 'all');

    return mentorCards.filter((m) => {
      const nameOk = !q || String(m.name || '').toLowerCase().includes(q);
      const skillOk = skill === 'all' || (m.expertise || []).some((s) => String(s) === skill);
      return nameOk && skillOk;
    });
  }, [mentorCards, query, expertiseFilter]);

  return (
    <div className="courses-page mentors-page">
      <div className="courses-page-header mentors-page-header">
        <div>
          <h1>Mentors</h1>
          <p>Browse instructors and explore their courses.</p>
        </div>
      </div>

      <div className="mentors-filters" aria-label="Mentor search and filters">
        <div className="courses-filter">
          <label htmlFor="mentorSearch">Search</label>
          <input
            id="mentorSearch"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search mentors by name"
          />
        </div>
        <div className="courses-filter">
          <label htmlFor="mentorExpertise">Expertise</label>
          <select
            id="mentorExpertise"
            value={expertiseFilter}
            onChange={(e) => setExpertiseFilter(e.target.value)}
          >
            <option value="all">All</option>
            {expertiseOptions.map((s) => (
              <option key={s} value={s}>
                {s}
              </option>
            ))}
          </select>
        </div>
      </div>

      {error ? <div className="course-panel">{error}</div> : null}

      {loading ? (
        <div className="course-panel">Loading mentors…</div>
      ) : filteredMentors.length === 0 ? (
        <div className="course-panel">No mentors found.</div>
      ) : (
        <div className="courses-grid-modern mentors-grid">
          {filteredMentors.map((mentor) => (
            <Link
              key={mentor.id}
              to={`/mentors/${mentor.id}`}
              className="mentor-card-link"
              aria-label={`Open mentor profile: ${mentor.name}`}
            >
              <article className="mentor-card">
                <header className="mentor-card-header">
                  {mentor.imageSrc ? (
                    <img
                      className="mentor-avatar"
                      src={mentor.imageSrc}
                      alt={`${mentor.name} profile`}
                      loading="lazy"
                    />
                  ) : (
                    <div className="mentor-avatar mentor-avatar-fallback" aria-hidden="true">
                      {mentor.initials}
                    </div>
                  )}

                  <div className="mentor-card-title">
                    <h3>{mentor.name}</h3>
                    <div className="mentor-card-subtitle">
                      {mentor.courseCount} course{mentor.courseCount === 1 ? '' : 's'}
                    </div>
                  </div>
                </header>

                <div className="mentor-card-body">
                  <p className="mentor-bio">
                    {mentor.bio || 'Mentor on SkillSwap. Explore courses and start learning.'}
                  </p>

                  <div className="mentor-skill-row" aria-label="Mentor expertise">
                    {(mentor.expertise.length ? mentor.expertise : ['General']).slice(0, 4).map((skill) => (
                      <span key={skill} className="mentor-skill-pill">{skill}</span>
                    ))}
                    {mentor.expertise.length > 4 ? (
                      <span className="mentor-skill-more">+{mentor.expertise.length - 4}</span>
                    ) : null}
                  </div>
                </div>

                <div className="mentor-card-footer">
                  <span className="mentor-view">View profile</span>
                </div>
              </article>
            </Link>
          ))}
        </div>
      )}
    </div>
  );
};

export default MentorDirectory;
