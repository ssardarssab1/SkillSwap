const mongoose = require('mongoose');
const Course = require('../models/Course');
const CourseProgress = require('../models/CourseProgress');
const Payment = require('../models/Payment');
const Test = require('../models/Test');
const TestResult = require('../models/TestResult');
const User = require('../models/User');

const sanitizeTestQuestions = (questions) => {
  if (!Array.isArray(questions)) return [];
  return questions.map((q) => {
    const question = String(q?.question ?? '').trim();
    const options = Array.isArray(q?.options)
      ? q.options.map((o) => String(o ?? '').trim()).filter(Boolean)
      : [];
    const correctAnswer = String(q?.correctAnswer ?? '').trim();
    return { question, options, correctAnswer };
  });
};

const validateTestPayload = (body) => {
  const issues = [];
  const { courseId, title, passingMarks, timeLimitSeconds, miniProject } = body || {};

  if (!courseId) {
    issues.push('courseId is required');
  } else if (!mongoose.Types.ObjectId.isValid(courseId)) {
    issues.push('Invalid course id');
  }

  if (typeof title !== 'string' || !title.trim()) {
    issues.push('title is required');
  }

  const passing = Number(passingMarks);
  if (!Number.isFinite(passing)) {
    issues.push('passingMarks must be a number');
  } else if (passing < 0 || passing > 100) {
    issues.push('passingMarks must be between 0 and 100');
  }

  if (timeLimitSeconds !== undefined && timeLimitSeconds !== null && timeLimitSeconds !== '') {
    const limit = Number(timeLimitSeconds);
    if (!Number.isFinite(limit) || limit < 0) {
      issues.push('timeLimitSeconds must be a number greater than or equal to 0');
    }
  }

  if (!body || body.questions === undefined) {
    issues.push('questions is required and must be an array');
  } else if (!Array.isArray(body.questions)) {
    issues.push('questions must be an array');
  }

  let normalizedMiniProject = null;
  if (miniProject !== undefined && miniProject !== null) {
    const mpTitle = String(miniProject?.title ?? '').trim();
    const mpDescription = String(miniProject?.description ?? '').trim();
    const mpDuration = miniProject?.durationHours;
    const durationHours =
      mpDuration === '' || mpDuration === undefined || mpDuration === null ? undefined : Number(mpDuration);

    const configured = Boolean(mpTitle || mpDescription || durationHours);
    if (configured) {
      if (!mpTitle) issues.push('miniProject.title is required');
      if (!mpDescription) issues.push('miniProject.description is required');
      if (!Number.isFinite(durationHours) || durationHours <= 0) {
        issues.push('miniProject.durationHours must be a number greater than 0');
      }
      normalizedMiniProject = { title: mpTitle, description: mpDescription, durationHours };
    }
  }

  const questions = sanitizeTestQuestions(body?.questions);
  if (Array.isArray(body?.questions) && questions.length === 0) {
    issues.push('questions must be a non-empty array');
  }

  questions.forEach((q, idx) => {
    const prefix = `questions[${idx}]`;
    if (!q.question) issues.push(`${prefix}.question is required`);

    if (!Array.isArray(q.options)) {
      issues.push(`${prefix}.options must be an array`);
    } else if (q.options.length === 0) {
      issues.push(`${prefix}.options must be a non-empty array`);
    }

    if (!q.correctAnswer) {
      issues.push(`${prefix}.correctAnswer is required`);
    } else if (Array.isArray(q.options) && q.options.length > 0 && !q.options.includes(q.correctAnswer)) {
      issues.push(`${prefix}.correctAnswer must match one of the options`);
    }
  });

  return {
    issues,
    sanitized: {
      courseId: String(courseId || ''),
      title: String(title || '').trim(),
      miniProject: normalizedMiniProject,
      passingMarks: Number.isFinite(Number(passingMarks)) ? Number(passingMarks) : undefined,
      timeLimitSeconds:
        timeLimitSeconds === undefined || timeLimitSeconds === null || timeLimitSeconds === ''
          ? undefined
          : Number(timeLimitSeconds),
      questions
    }
  };
};

const toIdString = (value) => {
  if (!value) return '';
  if (typeof value === 'string') return value;
  if (value._id) return String(value._id);
  return String(value);
};

const normalizeAnswer = (value) => String(value ?? '').trim();
const normalizeCompare = (value) => normalizeAnswer(value).toLowerCase();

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
    if (typeof e === 'object' && e.studentId) {
      return (
        String(e.studentId) === target &&
        String(e.paymentStatus || '').trim().toLowerCase() === 'confirmed'
      );
    }
    return String(e) === target;
  });
};

const requireStudentCourseAccess = async ({ courseId, studentId }) => {
  const course = await Course.findById(courseId).select(
    'price createdBy enrolledStudents payments purchasedStudents'
  );
  if (!course) {
    const err = new Error('Course not found');
    err.status = 404;
    throw err;
  }

  const paid = Number(course.price || 0) > 0;
  const enrolled = isStudentEnrolled(course, studentId);

  if (!enrolled) {
    const err = new Error(paid ? 'Please buy this course to access its content.' : 'Please enroll to access this course.');
    err.status = paid ? 402 : 403;
    throw err;
  }

  if (!paid) return course;

  const confirmed = await Payment.exists({ courseId: course._id, studentId, status: 'confirmed' });
  if (confirmed) return course;

  const embeddedStatus = getEmbeddedPaymentStatus(course, studentId);
  if (embeddedStatus === 'confirmed' || hasLegacyConfirmedPurchase(course, studentId)) return course;

  if (embeddedStatus === 'pending') {
    const err = new Error('Waiting for mentor approval');
    err.status = 403;
    throw err;
  }
  if (embeddedStatus === 'failed') {
    const err = new Error('Payment failed or was cancelled. Please buy the course again.');
    err.status = 402;
    throw err;
  }

  const err = new Error('Please buy this course to access its content.');
  err.status = 402;
  throw err;
};

const calculateCourseCompletion = async ({ courseId, studentId }) => {
  const course = await Course.findById(courseId).select('lectures');
  if (!course) return { totalLectures: 0, completedCount: 0, percent: 0 };

  const totalLectures = Array.isArray(course.lectures) ? course.lectures.length : 0;
  const progress = await CourseProgress.findOne({ course: courseId, student: studentId }).select(
    'completedLectureIds'
  );

  const completedCount = Array.isArray(progress?.completedLectureIds)
    ? progress.completedLectureIds.length
    : 0;

  const percent = totalLectures > 0 ? Math.round((completedCount / totalLectures) * 100) : 0;
  return { totalLectures, completedCount, percent };
};

const sanitizeTestForStudent = (test) => {
  if (!test) return null;
  return {
    _id: test._id,
    courseId: test.courseId,
    title: test.title,
    miniProject: test.miniProject || null,
    passingMarks: test.passingMarks,
    timeLimitSeconds: test.timeLimitSeconds || 0,
    questions: (test.questions || []).map((q) => ({
      _id: q._id,
      question: q.question,
      options: Array.isArray(q.options) ? q.options : []
    })),
    createdAt: test.createdAt,
    updatedAt: test.updatedAt
  };
};

const sanitizeTestForMentor = (test) => {
  if (!test) return null;
  return {
    _id: test._id,
    courseId: test.courseId,
    title: test.title,
    miniProject: test.miniProject || null,
    passingMarks: test.passingMarks,
    timeLimitSeconds: test.timeLimitSeconds || 0,
    questions: (test.questions || []).map((q) => ({
      _id: q._id,
      question: q.question,
      options: Array.isArray(q.options) ? q.options : [],
      correctAnswer: q.correctAnswer
    })),
    createdAt: test.createdAt,
    updatedAt: test.updatedAt
  };
};

const ensureMentorOwnsCourse = async ({ courseId, mentorId }) => {
  const course = await Course.findById(courseId).select('createdBy title');
  if (!course) {
    const err = new Error('Course not found');
    err.status = 404;
    throw err;
  }

  if (toIdString(course.createdBy) !== String(mentorId)) {
    const err = new Error('Access denied');
    err.status = 403;
    throw err;
  }

  return course;
};

const createTest = async (req, res, next) => {
  try {
    const { issues, sanitized } = validateTestPayload(req.body || {});
    if (issues.length) {
      return res.status(400).json({ message: issues[0], issues });
    }

    await ensureMentorOwnsCourse({ courseId: sanitized.courseId, mentorId: req.user.id });

    const existing = await Test.findOne({ courseId: sanitized.courseId }).select('_id');
    if (existing) {
      return res.status(409).json({ message: 'A test already exists for this course' });
    }

    const test = await Test.create({
      courseId: sanitized.courseId,
      title: sanitized.title,
      miniProject: sanitized.miniProject || undefined,
      questions: sanitized.questions,
      passingMarks: Number.isFinite(Number(sanitized.passingMarks)) ? Number(sanitized.passingMarks) : 60,
      timeLimitSeconds: Number.isFinite(Number(sanitized.timeLimitSeconds)) ? Number(sanitized.timeLimitSeconds) : 0,
      createdBy: req.user.id
    });

    res.status(201).json({ test: sanitizeTestForMentor(test) });
  } catch (error) {
    console.error('createTest failed:', error);

    if (error?.name === 'ValidationError') {
      const details = Object.values(error.errors || {}).map((e) => e.message);
      return res.status(400).json({ message: error.message, issues: details });
    }

    if (error?.name === 'CastError') {
      return res.status(400).json({ message: 'Invalid course id' });
    }

    if (error?.code === 11000) {
      return res.status(409).json({ message: 'A test already exists for this course' });
    }

    return res.status(500).json({ message: error?.message || 'Server error' });
  }
};

const updateTest = async (req, res, next) => {
  try {
    const { id } = req.params;
    if (!mongoose.Types.ObjectId.isValid(id)) {
      return res.status(400).json({ message: 'Invalid test id' });
    }

    const test = await Test.findById(id);
    if (!test) return res.status(404).json({ message: 'Test not found' });

    await ensureMentorOwnsCourse({ courseId: test.courseId, mentorId: req.user.id });

    const { title, questions, passingMarks, timeLimitSeconds, miniProject } = req.body || {};
    if (typeof title === 'string') test.title = title;
    if (Array.isArray(questions)) test.questions = questions;
    if (Number.isFinite(Number(passingMarks))) test.passingMarks = Number(passingMarks);
    if (Number.isFinite(Number(timeLimitSeconds))) test.timeLimitSeconds = Number(timeLimitSeconds);
    if (miniProject === null) test.miniProject = undefined;
    if (miniProject && typeof miniProject === 'object') {
      test.miniProject = {
        title: String(miniProject.title ?? '').trim(),
        description: String(miniProject.description ?? '').trim(),
        durationHours:
          miniProject.durationHours === '' || miniProject.durationHours === undefined || miniProject.durationHours === null
            ? undefined
            : Number(miniProject.durationHours)
      };
    }

    await test.save();
    res.json({ test: sanitizeTestForMentor(test) });
  } catch (error) {
    next(error);
  }
};

const deleteTest = async (req, res, next) => {
  try {
    const { id } = req.params;
    if (!mongoose.Types.ObjectId.isValid(id)) {
      return res.status(400).json({ message: 'Invalid test id' });
    }

    const test = await Test.findById(id);
    if (!test) return res.status(404).json({ message: 'Test not found' });

    await ensureMentorOwnsCourse({ courseId: test.courseId, mentorId: req.user.id });

    await Test.deleteOne({ _id: id });
    await TestResult.deleteMany({ testId: id });

    res.json({ message: 'Test deleted' });
  } catch (error) {
    next(error);
  }
};

const getTestForCourse = async (req, res, next) => {
  try {
    const { courseId } = req.params;
    if (!mongoose.Types.ObjectId.isValid(courseId)) {
      return res.status(400).json({ message: 'Invalid course id' });
    }

    const test = await Test.findOne({ courseId });
    if (!test) return res.status(404).json({ message: 'Test not found for this course' });

    if (req.user.role === 'mentor') {
      await ensureMentorOwnsCourse({ courseId, mentorId: req.user.id });
      return res.json({ test: sanitizeTestForMentor(test) });
    }

    // Student: require course access and never send correct answers.
    await requireStudentCourseAccess({ courseId, studentId: req.user.id });
    return res.json({ test: sanitizeTestForStudent(test) });
  } catch (error) {
    next(error);
  }
};

const submitTest = async (req, res, next) => {
  try {
    const { courseId, answers } = req.body || {};
    if (!courseId) return res.status(400).json({ message: 'courseId is required' });

    if (!mongoose.Types.ObjectId.isValid(courseId)) {
      return res.status(400).json({ message: 'Invalid course id' });
    }

    const test = await Test.findOne({ courseId });
    if (!test) return res.status(404).json({ message: 'Test not found for this course' });

    // Ensure the student had legitimate access to the course (enrolled + paid confirmed if needed).
    await requireStudentCourseAccess({ courseId, studentId: req.user.id });

    // Require course completion before allowing test submission.
    const completion = await calculateCourseCompletion({ courseId, studentId: req.user.id });
    if (completion.totalLectures > 0 && completion.percent < 100) {
      return res.status(403).json({ message: 'Complete the course before taking the test' });
    }

    const answerRows = Array.isArray(answers) ? answers : [];
    const answerById = new Map(
      answerRows
        .filter((a) => a && a.questionId)
        .map((a) => [String(a.questionId), normalizeAnswer(a.answer)])
    );

    const totalQuestions = Array.isArray(test.questions) ? test.questions.length : 0;

    let score = 0;
    const savedAnswers = [];

    for (const q of test.questions || []) {
      const provided = answerById.get(String(q._id)) ?? '';
      const isCorrect = normalizeCompare(provided) === normalizeCompare(q.correctAnswer);
      if (isCorrect) score += 1;
      savedAnswers.push({ questionId: q._id, answer: provided });
    }

    const percent = totalQuestions > 0 ? Math.round((score / totalQuestions) * 100) : 0;
    const passingMarks = Number.isFinite(Number(test.passingMarks)) ? Number(test.passingMarks) : 60;
    const passed = percent >= passingMarks;

    const latestAttempt = await TestResult.findOne({ studentId: req.user.id, testId: test._id })
      .sort({ attempt: -1 })
      .select('attempt');

    const attempt = latestAttempt?.attempt ? Number(latestAttempt.attempt) + 1 : 1;

    const result = await TestResult.create({
      studentId: req.user.id,
      courseId,
      testId: test._id,
      attempt,
      score,
      totalQuestions,
      percent,
      passed,
      answers: savedAnswers,
      submittedAt: new Date()
    });

    return res.status(201).json({
      result: {
        _id: result._id,
        studentId: result.studentId,
        courseId: result.courseId,
        testId: result.testId,
        attempt: result.attempt,
        score: result.score,
        totalQuestions: result.totalQuestions,
        percent: result.percent,
        passed: result.passed,
        submittedAt: result.submittedAt,
        passingMarks,
        courseCompletion: completion
      }
    });
  } catch (error) {
    next(error);
  }
};

const getResultsByStudent = async (req, res, next) => {
  try {
    const { studentId } = req.params;
    if (!mongoose.Types.ObjectId.isValid(studentId)) {
      return res.status(400).json({ message: 'Invalid student id' });
    }

    const requestingUserId = String(req.user.id);
    const isSelf = requestingUserId === String(studentId);

    const courseId = req.query?.courseId;
    if (!isSelf && req.user.role !== 'mentor') {
      return res.status(403).json({ message: 'Access denied' });
    }

    const filter = { studentId };
    if (courseId && mongoose.Types.ObjectId.isValid(courseId)) {
      filter.courseId = courseId;
    }

    let results = await TestResult.find(filter)
      .sort({ submittedAt: -1 })
      .lean();

    if (req.user.role === 'mentor' && !isSelf) {
      // Mentor can only see results for their own courses.
      const courseIds = Array.from(new Set(results.map((r) => String(r.courseId))));
      const mentorCourses = await Course.find({ _id: { $in: courseIds }, createdBy: req.user.id }).select('_id');
      const allowed = new Set(mentorCourses.map((c) => String(c._id)));
      results = results.filter((r) => allowed.has(String(r.courseId)));
    }

    // Never include answers to avoid leaking data.
    const sanitized = results.map((r) => ({
      _id: r._id,
      studentId: r.studentId,
      courseId: r.courseId,
      testId: r.testId,
      attempt: r.attempt,
      score: r.score,
      totalQuestions: r.totalQuestions,
      percent: r.percent,
      passed: r.passed,
      submittedAt: r.submittedAt
    }));

    res.json({ results: sanitized });
  } catch (error) {
    next(error);
  }
};

const getMyResults = async (req, res, next) => {
  req.params.studentId = req.user.id;
  return getResultsByStudent(req, res, next);
};

const getResultsForCourse = async (req, res, next) => {
  try {
    const { courseId } = req.params;
    if (!mongoose.Types.ObjectId.isValid(courseId)) {
      return res.status(400).json({ message: 'Invalid course id' });
    }

    if (req.user.role !== 'mentor') {
      return res.status(403).json({ message: 'Access denied' });
    }

    await ensureMentorOwnsCourse({ courseId, mentorId: req.user.id });

    const latestOnly = String(req.query?.latest || '1') !== '0';

    const rows = await TestResult.find({ courseId })
      .sort({ submittedAt: -1 })
      .select('studentId testId attempt score totalQuestions percent passed submittedAt')
      .lean();

    const studentIds = Array.from(new Set(rows.map((r) => String(r.studentId))));
    const students = await User.find({ _id: { $in: studentIds } }).select('name email').lean();
    const studentById = new Map(students.map((s) => [String(s._id), s]));

    const decorate = (r) => ({
      ...r,
      student: studentById.get(String(r.studentId)) || null
    });

    if (!latestOnly) {
      return res.json({ results: rows.map(decorate) });
    }

    const seen = new Set();
    const latest = [];
    for (const r of rows) {
      const key = String(r.studentId);
      if (seen.has(key)) continue;
      seen.add(key);
      latest.push(decorate(r));
    }

    return res.json({ results: latest });
  } catch (error) {
    return next(error);
  }
};

module.exports = {
  createTest,
  updateTest,
  deleteTest,
  getTestForCourse,
  submitTest,
  getResultsByStudent,
  getMyResults,
  getResultsForCourse,
  calculateCourseCompletion
};
