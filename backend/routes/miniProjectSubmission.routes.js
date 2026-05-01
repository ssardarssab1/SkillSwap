const express = require('express');
const upload = require('../config/multer');
const { protect } = require('../middleware/authMiddleware');
const { requireRole } = require('../middleware/roleMiddleware');
const {
  submitMiniProject,
  getMyMiniProjectStatus,
  listSubmissionsForMentor,
  approveSubmission,
  rejectSubmission
} = require('../controllers/miniProjectSubmission.controller');

const router = express.Router();

// Student: check status + submit
router.get('/my/:courseId', protect, requireRole('student'), getMyMiniProjectStatus);
router.post('/submit', protect, requireRole('student'), upload.single('file'), submitMiniProject);

// Mentor: list + review
router.get('/submissions', protect, requireRole('mentor'), listSubmissionsForMentor);
router.put('/:id/approve', protect, requireRole('mentor'), approveSubmission);
router.put('/:id/reject', protect, requireRole('mentor'), rejectSubmission);

module.exports = router;
