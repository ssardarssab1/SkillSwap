const express = require('express');
const { protect } = require('../middleware/authMiddleware');
const { requireRole } = require('../middleware/roleMiddleware');
const {
  createTest,
  updateTest,
  deleteTest,
  getTestForCourse,
  submitTest
} = require('../controllers/test.controller');

const router = express.Router();

// Mentor CRUD
router.post('/', protect, requireRole('mentor'), createTest);
router.put('/:id', protect, requireRole('mentor'), updateTest);
router.delete('/:id', protect, requireRole('mentor'), deleteTest);

// Get test for a course (mentor gets full, student gets sanitized)
router.get('/:courseId', protect, (req, res, next) => {
  if (!['student', 'mentor'].includes(req.user?.role)) {
    return res.status(403).json({ message: 'Access denied' });
  }
  return getTestForCourse(req, res, next);
});

// Student submit
router.post('/submit', protect, requireRole('student'), submitTest);

module.exports = router;
