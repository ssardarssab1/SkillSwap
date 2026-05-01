
const express = require('express');
const mongoose = require('mongoose');
const { protect, optionalProtect, protectFlexible } = require('../middleware/authMiddleware');
const { requireRole } = require('../middleware/roleMiddleware');
const { loadCourse, requireCourseContentAccess } = require('../middleware/courseAccessMiddleware');
const { courseUpload } = require('../config/courseMulter');
const {
	createCourse,
	listCourses,
	listMyCourses,
	getCourseById,
	enrollCourse,
	buyCourse,
	confirmCoursePayment,
	getCourseNotifications,
	getCourseEnrollmentsForMentor,
	getProgress,
	completeLecture,
	addLecture,
	updateCourse,
	deleteCourse,
	getCourseThumbnail,
	streamLectureVideo,
	downloadLectureNotes
} = require('../controllers/course.controller');

const router = express.Router();

const attachCourseId = (req, _res, next) => {
	req.courseId = new mongoose.Types.ObjectId();
	return next();
};

const attachLectureId = (req, _res, next) => {
	req.lectureId = new mongoose.Types.ObjectId();
	return next();
};

router.get('/', optionalProtect, listCourses);
router.get('/my', protect, requireRole('student'), listMyCourses);
router.get('/notifications', protect, getCourseNotifications);
router.get('/:id', optionalProtect, getCourseById);

router.get('/:id/thumbnail', getCourseThumbnail);
router.get(
	'/:id/lectures/:lectureId/video',
	protectFlexible,
	loadCourse({ paramName: 'id' }),
	requireCourseContentAccess(),
	streamLectureVideo
);
router.get(
	'/:id/lectures/:lectureId/notes',
	protectFlexible,
	loadCourse({ paramName: 'id' }),
	requireCourseContentAccess(),
	downloadLectureNotes
);

router.post('/', protect, requireRole('mentor'), attachCourseId, courseUpload.single('thumbnail'), createCourse);

router.post(
	'/:id/lecture',
	protect,
	requireRole('mentor'),
	attachLectureId,
	courseUpload.fields([
		{ name: 'videoFile', maxCount: 1 },
		{ name: 'notesFile', maxCount: 1 }
	]),
	addLecture
);

router.post('/:id/enroll', protect, requireRole('student'), enrollCourse);

router.post('/:id/buy', protect, requireRole('student'), buyCourse);

// Mentor: confirm a student's demo course payment
router.post('/:id/confirm-payment', protect, requireRole('mentor'), confirmCoursePayment);

// Mentor: list enrolled students with enrollment date + progress + payment status
router.get('/:id/enrollments', protect, requireRole('mentor'), getCourseEnrollmentsForMentor);

router.get(
	'/:id/progress',
	protect,
	requireRole('student'),
	loadCourse({ paramName: 'id', select: 'lectures price createdBy enrolledStudents payments purchasedStudents' }),
	requireCourseContentAccess(),
	getProgress
);
router.post(
	'/:id/progress/complete',
	protect,
	requireRole('student'),
	loadCourse({ paramName: 'id', select: 'lectures price createdBy enrolledStudents payments purchasedStudents' }),
	requireCourseContentAccess(),
	completeLecture
);

router.put('/:id', protect, requireRole('mentor'), courseUpload.single('thumbnail'), updateCourse);
router.delete('/:id', protect, requireRole('mentor'), deleteCourse);

module.exports = router;
