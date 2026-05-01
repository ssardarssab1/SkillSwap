const express = require('express');
const { protect } = require('../middleware/authMiddleware');
const { requireRole } = require('../middleware/roleMiddleware');
const {
  createPayment,
  getPendingPayments,
  approvePayment
} = require('../controllers/coursePayments.controller');

const router = express.Router();

// Student: create a pending payment (dummy payment UI)
router.post('/', protect, requireRole('student'), createPayment);

// Mentor: list pending payments for mentor-owned courses
router.get('/pending', protect, requireRole('mentor'), getPendingPayments);

// Mentor: approve a pending payment (confirm + enroll)
router.put('/:id/approve', protect, requireRole('mentor'), approvePayment);

module.exports = router;
