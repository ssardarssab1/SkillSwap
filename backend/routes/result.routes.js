const express = require('express');
const { protect } = require('../middleware/authMiddleware');
const { getResultsByStudent, getMyResults, getResultsForCourse } = require('../controllers/test.controller');

const router = express.Router();

router.get('/me', protect, getMyResults);
router.get('/course/:courseId', protect, getResultsForCourse);
router.get('/:studentId', protect, getResultsByStudent);

module.exports = router;
