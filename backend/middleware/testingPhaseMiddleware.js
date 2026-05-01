const Course = require('../models/Course');
const CourseProgress = require('../models/CourseProgress');
const TestResult = require('../models/TestResult');
const Test = require('../models/Test');
const MiniProjectSubmission = require('../models/MiniProjectSubmission');
const { isMiniProjectConfigured } = require('../utils/miniProject');

const computePercent = ({ totalLectures, completedCount }) => {
  if (!totalLectures || totalLectures <= 0) return 0;
  return Math.round((completedCount / totalLectures) * 100);
};

const requireEarningEligibility = () => async (req, res, next) => {
  try {
    if (!req.user || req.user.role !== 'student') {
      return res.status(403).json({ message: 'Access denied' });
    }

    // Find the most recent passed test attempt.
    const passed = await TestResult.findOne({ studentId: req.user.id, passed: true })
      .sort({ submittedAt: -1 })
      .select('courseId submittedAt');

    if (!passed) {
      return res.status(403).json({ message: 'Testing phase required before entering earning phase' });
    }

    const course = await Course.findById(passed.courseId).select('lectures');
    if (!course) {
      return res.status(403).json({ message: 'Testing phase required before entering earning phase' });
    }

    const totalLectures = Array.isArray(course.lectures) ? course.lectures.length : 0;
    const progress = await CourseProgress.findOne({ course: passed.courseId, student: req.user.id }).select(
      'completedLectureIds'
    );

    const completedCount = Array.isArray(progress?.completedLectureIds)
      ? progress.completedLectureIds.length
      : 0;

    const percent = computePercent({ totalLectures, completedCount });
    if (totalLectures > 0 && percent < 100) {
      return res.status(403).json({ message: 'Complete the course and pass its test before entering earning phase' });
    }

    // Phase-2 gate: if a mini project is configured for this course's test,
    // require an approved submission before entering earning phase.
    const test = await Test.findOne({ courseId: passed.courseId }).select('_id miniProject');
    if (test && isMiniProjectConfigured(test.miniProject)) {
      const approved = await MiniProjectSubmission.exists({
        studentId: req.user.id,
        testId: test._id,
        courseId: passed.courseId,
        status: 'approved'
      });

      if (!approved) {
        return res.status(403).json({ message: 'Mini project approval required before entering earning phase' });
      }
    }

    req.earningEligibility = { courseId: passed.courseId, passedAt: passed.submittedAt, percent };
    return next();
  } catch (error) {
    return next(error);
  }
};

module.exports = {
  requireEarningEligibility
};
