const mongoose = require('mongoose');
const Course = require('../models/Course');
const CourseProgress = require('../models/CourseProgress');
const Test = require('../models/Test');
const TestResult = require('../models/TestResult');
const MiniProjectSubmission = require('../models/MiniProjectSubmission');
const { isMiniProjectConfigured } = require('../utils/miniProject');

const computePercent = ({ totalLectures, completedCount }) => {
  if (!totalLectures || totalLectures <= 0) return 0;
  return Math.round((completedCount / totalLectures) * 100);
};

const sanitizeSubmission = (s) => {
  if (!s) return null;
  return {
    _id: s._id,
    studentId: s.studentId,
    courseId: s.courseId,
    testId: s.testId,
    attempt: s.attempt,
    status: s.status,
    file: s.file,
    submittedAt: s.submittedAt,
    reviewedAt: s.reviewedAt,
    reviewedBy: s.reviewedBy,
    createdAt: s.createdAt,
    updatedAt: s.updatedAt
  };
};

const requirePassedMcq = async ({ courseId, studentId }) => {
  const passed = await TestResult.exists({ studentId, courseId, passed: true });
  if (!passed) {
    const err = new Error('Pass the MCQ test to unlock the mini project');
    err.status = 403;
    throw err;
  }
};

const requireCourseCompleted = async ({ courseId, studentId }) => {
  const course = await Course.findById(courseId).select('lectures');
  if (!course) {
    const err = new Error('Course not found');
    err.status = 404;
    throw err;
  }

  const totalLectures = Array.isArray(course.lectures) ? course.lectures.length : 0;
  if (totalLectures === 0) return { totalLectures: 0, percent: 100 };

  const progress = await CourseProgress.findOne({ course: courseId, student: studentId }).select(
    'completedLectureIds'
  );

  const completedCount = Array.isArray(progress?.completedLectureIds)
    ? progress.completedLectureIds.length
    : 0;

  const percent = computePercent({ totalLectures, completedCount });
  if (percent < 100) {
    const err = new Error('Complete the course before submitting the mini project');
    err.status = 403;
    throw err;
  }

  return { totalLectures, percent };
};

const submitMiniProject = async (req, res, next) => {
  try {
    const { courseId } = req.body || {};
    if (!courseId) return res.status(400).json({ message: 'courseId is required' });
    if (!mongoose.Types.ObjectId.isValid(courseId)) {
      return res.status(400).json({ message: 'Invalid course id' });
    }

    const test = await Test.findOne({ courseId }).select('courseId miniProject');
    if (!test) return res.status(404).json({ message: 'Test not found for this course' });

    if (!isMiniProjectConfigured(test.miniProject)) {
      return res.status(400).json({ message: 'Mini project is not configured for this course' });
    }

    await requirePassedMcq({ courseId, studentId: req.user.id });
    await requireCourseCompleted({ courseId, studentId: req.user.id });

    const latest = await MiniProjectSubmission.findOne({ studentId: req.user.id, testId: test._id })
      .sort({ attempt: -1 })
      .select('attempt status');

    if (latest?.status === 'pending') {
      return res.status(409).json({ message: 'Submission already sent. Waiting for mentor approval.' });
    }

    if (latest?.status === 'approved') {
      return res.status(409).json({ message: 'Mini project already approved' });
    }

    if (!req.file) {
      return res.status(400).json({ message: 'file is required' });
    }

    const attempt = latest?.attempt ? Number(latest.attempt) + 1 : 1;

    const storedName = req.file.filename;
    const fileUrl = `/uploads/${storedName}`;

    const submission = await MiniProjectSubmission.create({
      studentId: req.user.id,
      courseId,
      testId: test._id,
      attempt,
      file: {
        originalName: req.file.originalname,
        storedName,
        mimeType: req.file.mimetype,
        size: req.file.size,
        path: req.file.path,
        url: fileUrl
      },
      status: 'pending',
      submittedAt: new Date()
    });

    return res.status(201).json({ submission: sanitizeSubmission(submission) });
  } catch (error) {
    return next(error);
  }
};

const getMyMiniProjectStatus = async (req, res, next) => {
  try {
    const { courseId } = req.params;
    if (!courseId) return res.status(400).json({ message: 'courseId is required' });
    if (!mongoose.Types.ObjectId.isValid(courseId)) {
      return res.status(400).json({ message: 'Invalid course id' });
    }

    const test = await Test.findOne({ courseId }).select('_id miniProject');
    if (!test) return res.status(404).json({ message: 'Test not found for this course' });

    const submission = await MiniProjectSubmission.findOne({ studentId: req.user.id, testId: test._id })
      .sort({ attempt: -1 })
      .populate('reviewedBy', 'name email')
      .lean();

    return res.json({
      miniProject: test.miniProject || null,
      configured: isMiniProjectConfigured(test.miniProject),
      submission: submission ? sanitizeSubmission(submission) : null
    });
  } catch (error) {
    return next(error);
  }
};

const listSubmissionsForMentor = async (req, res, next) => {
  try {
    const myCourses = await Course.find({ createdBy: req.user.id }).select('_id').lean();
    const courseIds = myCourses.map((c) => c._id);

    const filter = { courseId: { $in: courseIds } };

    const status = String(req.query?.status || '').trim().toLowerCase();
    if (['pending', 'approved', 'rejected'].includes(status)) {
      filter.status = status;
    }

    if (req.query?.courseId && mongoose.Types.ObjectId.isValid(req.query.courseId)) {
      filter.courseId = req.query.courseId;
    }

    const rows = await MiniProjectSubmission.find(filter)
      .sort({ submittedAt: -1 })
      .populate('studentId', 'name email')
      .populate('courseId', 'title')
      .populate('testId', 'title')
      .lean();

    return res.json({ submissions: rows.map(sanitizeSubmission) });
  } catch (error) {
    return next(error);
  }
};

const setSubmissionStatus = async (req, res, next) => {
  try {
    const { id } = req.params;
    if (!mongoose.Types.ObjectId.isValid(id)) {
      return res.status(400).json({ message: 'Invalid submission id' });
    }

    const submission = await MiniProjectSubmission.findById(id);
    if (!submission) return res.status(404).json({ message: 'Submission not found' });

    const course = await Course.findById(submission.courseId).select('createdBy');
    if (!course) return res.status(404).json({ message: 'Course not found' });

    if (String(course.createdBy) !== String(req.user.id)) {
      return res.status(403).json({ message: 'Access denied' });
    }

    submission.status = req.reviewStatus;
    submission.reviewedAt = new Date();
    submission.reviewedBy = req.user.id;
    await submission.save();

    return res.json({ submission: sanitizeSubmission(submission) });
  } catch (error) {
    return next(error);
  }
};

const approveSubmission = async (req, res, next) => {
  req.reviewStatus = 'approved';
  return setSubmissionStatus(req, res, next);
};

const rejectSubmission = async (req, res, next) => {
  req.reviewStatus = 'rejected';
  return setSubmissionStatus(req, res, next);
};

module.exports = {
  submitMiniProject,
  getMyMiniProjectStatus,
  listSubmissionsForMentor,
  approveSubmission,
  rejectSubmission
};
