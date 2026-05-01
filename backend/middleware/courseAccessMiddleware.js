const Course = require('../models/Course');
const Payment = require('../models/Payment');

const normalizeEnrolledStudentId = (entry) => {
  if (!entry) return '';
  if (typeof entry === 'object' && entry.studentId) return String(entry.studentId);
  return String(entry);
};

const isStudentEnrolled = (course, userId) => {
  if (!course || !userId) return false;
  const target = String(userId);
  return (course.enrolledStudents || []).some((entry) => normalizeEnrolledStudentId(entry) === target);
};

const getEmbeddedPaymentStatus = (course, userId) => {
  if (!course || !userId) return 'none';
  const target = String(userId);
  const payment = (course.payments || []).find((p) => String(p?.studentId) === target);
  if (!payment) return 'none';
  const raw = String(payment.status || 'pending').trim().toLowerCase();
  return raw === 'paid' ? 'pending' : raw;
};

const hasLegacyConfirmedPurchase = (course, userId) => {
  if (!course || !userId) return false;
  const target = String(userId);
  return (course.purchasedStudents || []).some((e) => {
    if (!e) return false;
    if (typeof e === 'object' && e.studentId) return String(e.studentId) === target && String(e.paymentStatus || '').toLowerCase() === 'confirmed';
    return String(e) === target;
  });
};

const loadCourse = (options = {}) => {
  const { paramName = 'id', select = null } = options;

  return async (req, res, next) => {
    try {
      const courseId = req.params?.[paramName];
      if (!courseId) return res.status(400).json({ message: 'Course id is required' });

      const query = Course.findById(courseId);
      if (select) query.select(select);
      const course = await query;

      if (!course) return res.status(404).json({ message: 'Course not found' });

      req.course = course;
      return next();
    } catch (error) {
      return next(error);
    }
  };
};

const requireCourseContentAccess = () => {
  return async (req, res, next) => {
    try {
      const user = req.user;
      const course = req.course;

      if (!user) return res.status(401).json({ message: 'Unauthorized' });
      if (!course) return res.status(500).json({ message: 'Course not loaded before access check' });

      const isPaidCourse = Number(course.price || 0) > 0;

      // Mentor that owns the course has access.
      if (user.role === 'mentor' && String(course.createdBy) === String(user.id)) {
        return next();
      }

      if (user.role !== 'student') {
        return res.status(403).json({ message: 'Forbidden' });
      }

      const enrolled = isStudentEnrolled(course, user.id);
      if (!enrolled) {
        if (isPaidCourse) {
          const embeddedStatus = getEmbeddedPaymentStatus(course, user.id);
          if (embeddedStatus === 'pending') return res.status(403).json({ message: 'Waiting for mentor approval' });
          if (embeddedStatus === 'failed') return res.status(402).json({ message: 'Payment failed or was cancelled. Please buy the course again.' });
          return res.status(402).json({ message: 'Please buy this course to access its content.' });
        }

        return res.status(403).json({ message: 'Please enroll to access this course.' });
      }

      if (!isPaidCourse) return next();

      // Prefer the Payment collection as the source of truth.
      const confirmed = await Payment.exists({
        courseId: course._id,
        studentId: user.id,
        status: 'confirmed'
      });

      if (confirmed) return next();

      // Backward-compat fallback: embedded payment entries or legacy purchase array.
      const embeddedStatus = getEmbeddedPaymentStatus(course, user.id);
      if (embeddedStatus === 'confirmed' || hasLegacyConfirmedPurchase(course, user.id)) return next();

      if (embeddedStatus === 'pending') return res.status(403).json({ message: 'Waiting for mentor approval' });
      if (embeddedStatus === 'failed') return res.status(402).json({ message: 'Payment failed or was cancelled. Please buy the course again.' });
      return res.status(402).json({ message: 'Please buy this course to access its content.' });
    } catch (error) {
      return next(error);
    }
  };
};

module.exports = {
  loadCourse,
  requireCourseContentAccess
};
