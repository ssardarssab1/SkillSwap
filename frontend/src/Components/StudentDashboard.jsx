import { useMemo, useState, useEffect, useCallback, useRef } from 'react';
import { Link } from 'react-router-dom';
import api from '../lib/api';
import { getStatusClass, normalizeStatus } from '../utils/statusUtils';
import CourseCard from './CourseCard';
import './StudentDashboard.css';

const StudentDashboard = () => {
  const [projects, setProjects] = useState([]);
  const [stats, setStats] = useState(null);
  const [loading, setLoading] = useState(true);
  const [learningCourses, setLearningCourses] = useState([]);
  const [learningLoading, setLearningLoading] = useState(true);
  const [learningError, setLearningError] = useState('');
  const [testResultsByCourseId, setTestResultsByCourseId] = useState({});
  const [testResultsLoading, setTestResultsLoading] = useState(false);
  const token = localStorage.getItem('token');
  const earningPhaseRef = useRef(null);

  // Fetch assigned projects and statistics for the logged-in student
  useEffect(() => {
    const fetchProjectsAndStats = async () => {
      try {
        const [projectsRes, statsRes] = await Promise.all([
          api.get('/api/projects/student', {
            headers: { Authorization: `Bearer ${token}` }
          }),
          api.get('/api/projects/stats/student', {
            headers: { Authorization: `Bearer ${token}` }
          })
        ]);
        setProjects(projectsRes.data);
        setStats(statsRes.data);
      } catch (error) {
        console.log(error);
      } finally {
        setLoading(false);
      }
    };
    fetchProjectsAndStats();
  }, [token]);

  useEffect(() => {
    if (!token) return;

    let cancelled = false;
    const loadLearning = async () => {
      setLearningLoading(true);
      setLearningError('');
      setTestResultsLoading(true);
      try {
        const coursesRes = await api.get('/api/courses/my', {
          headers: { Authorization: `Bearer ${token}` }
        });
        const mine = Array.isArray(coursesRes.data) ? coursesRes.data : [];

        const normalized = mine.map((course) => {
          const paymentStatus = String(course?.paymentStatus || 'none').trim().toLowerCase();
          const price = Number(course?.price) || 0;
          return {
            ...course,
            paymentStatus,
            price,
            isEnrolled: Boolean(course?.isEnrolled)
          };
        });

        const canFetchProgress = normalized.filter(
          (c) => c.isEnrolled && (c.price === 0 || c.paymentStatus === 'confirmed')
        );

        const progressResults = await Promise.allSettled(
          canFetchProgress.map((c) =>
            api.get(`/api/courses/${c._id}/progress`, {
              headers: { Authorization: `Bearer ${token}` }
            })
          )
        );

        const resultsRes = await api.get('/api/results/me', {
          headers: { Authorization: `Bearer ${token}` }
        });

        const results = Array.isArray(resultsRes.data?.results) ? resultsRes.data.results : [];
        // Server sorts submittedAt desc; keep the first per course as the latest.
        const latestByCourseId = {};
        for (const row of results) {
          const key = String(row?.courseId || '');
          if (!key) continue;
          if (latestByCourseId[key]) continue;
          latestByCourseId[key] = row;
        }

        const progressByCourseId = new Map();
        canFetchProgress.forEach((course, idx) => {
          const result = progressResults[idx];
          const progress = result.status === 'fulfilled' ? result.value?.data : null;
          progressByCourseId.set(String(course._id), progress);
        });

        const withProgress = normalized.map((course) => {
          const progress = progressByCourseId.get(String(course._id)) || null;
          const percent = Number(progress?.percent);
          return {
            ...course,
            progressPercent: Number.isFinite(percent) ? percent : 0,
            completedCount: Number(progress?.completedCount) || 0,
            totalLectures: Number(progress?.totalLectures) || 0
          };
        });

        if (cancelled) return;
        setLearningCourses(withProgress);
        setTestResultsByCourseId(latestByCourseId);
      } catch (error) {
        if (cancelled) return;
        setLearningError(error.response?.data?.message || 'Failed to load your learning');
        setTestResultsByCourseId({});
      } finally {
        if (!cancelled) {
          setLearningLoading(false);
          setTestResultsLoading(false);
        }
      }
    };

    loadLearning();
    return () => {
      cancelled = true;
    };
  }, [token]);

  const scrollToEarningPhase = useCallback(() => {
    const el = earningPhaseRef.current;
    if (!el) return;
    el.scrollIntoView({ block: 'start' });
  }, []);

  const getStatusColor = (status) => getStatusClass(status);

  const getStatusIcon = (status) => {
    const normalized = normalizeStatus(status);
    switch (normalized) {
      case 'uploaded':
        return '↑';
      case 'assigned':
        return '↔';
      case 'in progress':
        return '⚡';
      case 'under review':
        return '↻';
      case 'revision requested':
        return '✏';
      case 'approved':
        return '✓';
      case 'awaiting payment':
        return '$';
      case 'completed':
        return '✔';
      case 'pending':
        return '⏳';
      default:
        return '•';
    }
  };

  const statsData = stats ? [
    {
      label: 'Assigned Projects',
      value: stats.assignedProjects,
      icon: '📚',
      color: 'stat-primary'
    },
    {
      label: 'Submitted',
      value: stats.submittedProjects,
      icon: '📤',
      color: 'stat-blue'
    },
    {
      label: 'Completed',
      value: stats.completedProjects,
      icon: '✅',
      color: 'stat-green'
    },
    {
      label: 'Revisions Requested',
      value: stats.revisionRequested,
      icon: '🔄',
      color: 'stat-orange'
    }
  ] : [
    {
      label: 'Assigned Projects',
      value: projects.length,
      icon: '📚',
      color: 'stat-primary'
    },
    {
      label: 'Submitted',
      value: projects.filter(p => p.status?.toLowerCase() === 'submitted').length,
      icon: '📤',
      color: 'stat-blue'
    },
    {
      label: 'Completed',
      value: projects.filter(p => p.status?.toLowerCase() === 'completed').length,
      icon: '✅',
      color: 'stat-green'
    },
    {
      label: 'Revisions Requested',
      value: projects.filter(p => p.status?.toLowerCase() === 'revision requested').length,
      icon: '🔄',
      color: 'stat-orange'
    }
  ];

  const learningCards = useMemo(() => {
    return (learningCourses || []).map((course) => {
      const mentorName = course?.createdBy?.name || 'Mentor';
      const percent = Number(course?.progressPercent);

      const price = Number(course?.price) || 0;
      const paymentStatus = String(course?.paymentStatus || 'none').trim().toLowerCase();
      const isEnrolled = Boolean(course?.isEnrolled);
      const canContinue = price === 0 ? isEnrolled : isEnrolled && paymentStatus === 'confirmed';

      const paymentLabel = (() => {
        if (price === 0) return 'Free course';
        if (paymentStatus === 'confirmed') return 'Payment confirmed';
        if (paymentStatus === 'paid' || paymentStatus === 'pending') return 'Waiting for mentor approval';
        if (paymentStatus === 'failed') return 'Payment failed';
        return 'Payment required';
      })();

      return {
        id: course._id,
        title: course.title,
        mentorName,
        percent: Number.isFinite(percent) ? Math.max(0, Math.min(100, percent)) : 0,
        completedCount: Number(course?.completedCount) || 0,
        totalLectures: Number(course?.totalLectures) || 0,
        price,
        paymentStatus,
        paymentLabel,
        canContinue,
        testResult: testResultsByCourseId?.[String(course._id)] || null
      };
    });
  }, [learningCourses, testResultsByCourseId]);

  return (
    <div className="student-dashboard">
      {/* Hero Header */}
      <div className="dashboard-hero">
        <div className="hero-overlay"></div>
        <div className="hero-content">
          <h1>Welcome to Your Learning Journey</h1>
          <p>Track your assigned projects and learn from expert mentors</p>
        </div>
      </div>

      {/* Stats Section */}
      <div className="dashboard-stats-container">
        {statsData.map((stat, idx) => (
          <div key={idx} className={`dashboard-stat-card ${stat.color}`}>
            <div className="stat-icon-circle">{stat.icon}</div>
            <div className="stat-info">
              <div className="stat-value">{stat.value}</div>
              <div className="stat-text">{stat.label}</div>
            </div>
          </div>
        ))}
      </div>

      {/* Projects Section */}
      <div className="projects-section" ref={earningPhaseRef}>
        <div className="section-header">
          <h2>My Assigned Projects</h2>
          <span className="projects-count">{projects.length} projects</span>
        </div>

        {loading ? (
          <div className="loading-state">
            <div className="spinner"></div>
            <p>Loading your projects...</p>
          </div>
        ) : projects.length === 0 ? (
          <div className="empty-state">
            <div className="empty-icon">📭</div>
            <h3>No Projects Assigned Yet</h3>
            <p>Your mentor will assign projects soon. Check back regularly!</p>
          </div>
        ) : (
          <div className="projects-list-container">
            {projects.map(project => (
              <Link key={project._id} to={`/projects/${project._id}`} className="student-project-link">
                <div className="student-project-item">
                  <div className="project-left">
                    <div className={`status-indicator ${getStatusColor(project.status)}`}>
                      <span className="status-icon">{getStatusIcon(project.status)}</span>
                    </div>
                    <div className="project-details">
                      <h3 className="project-title">{project.title}</h3>
                      <div className="project-meta-info">
                        <div className="meta">
                          <span className="meta-icon">👨‍🏫</span>
                          <span className="meta-text">Mentor: {project.assignedMentors?.[0]?.name || 'TBD'}</span>
                        </div>
                        <div className="meta">
                          <span className="meta-icon">📅</span>
                          <span className="meta-text">Due: {project.deadline ? new Date(project.deadline).toLocaleDateString() : 'N/A'}</span>
                        </div>
                      </div>
                    </div>
                  </div>
                  <div className="project-right">
                    <span className={`status-badge ${getStatusColor(project.status)}`}>
                      {project.status || 'N/A'}
                    </span>
                  </div>
                </div>
              </Link>
            ))}
          </div>
        )}
      </div>

      {/* My Learning Section */}
      <div className="enrollments-section" aria-label="My Learning">
        <div className="section-header">
          <h2>My Learning</h2>
          <span className="projects-count">{learningCards.length} course{learningCards.length === 1 ? '' : 's'}</span>
        </div>

        {learningError ? <div className="empty-state" style={{ background: 'var(--white)' }}>{learningError}</div> : null}

        {learningLoading ? (
          <div className="loading-state" style={{ background: 'var(--white)', borderRadius: 12, padding: '1.5rem' }}>
            <div className="spinner"></div>
            <p>Loading your courses...</p>
          </div>
        ) : learningCards.length === 0 ? (
          <div className="empty-state" style={{ background: 'var(--white)' }}>
            <div className="empty-icon">🎓</div>
            <h3>No enrolled courses yet</h3>
            <p>Browse courses and enroll to start learning.</p>
            <div className="dashboard-actions">
              <Link to="/courses" className="dashboard-action-btn">
                Explore Courses
              </Link>
            </div>
          </div>
        ) : (
          <div className="enrolled-courses-grid">
            {learningCards.map((course) => (
              <CourseCard
                key={course.id}
                course={course}
                testResult={course.testResult}
                testStatusLoading={testResultsLoading}
                onGoToEarningPhase={scrollToEarningPhase}
              />
            ))}
          </div>
        )}
      </div>
    </div>
  );
};

export default StudentDashboard;

