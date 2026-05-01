const Course = require('../models/Course');
const Message = require('../models/Message');
const Payment = require('../models/Payment');

const generateTransactionId = () => {
  const rnd = Math.random().toString(16).slice(2, 8).toUpperCase();
  return `TXN-COURSE-${Date.now()}-${rnd}`;
};

const normalizePaymentStatusForCourse = (value) => {
  const normalized = String(value || 'pending').trim().toLowerCase();
  if (normalized === 'paid') return 'pending'; // legacy
  return ['pending', 'confirmed', 'failed'].includes(normalized) ? normalized : 'pending';
};

const upsertCoursePaymentEntry = (course, studentId, nextStatus, overrides = {}) => {
  if (!course || !studentId) return null;
  if (!Array.isArray(course.payments)) course.payments = [];

  const target = String(studentId);
  let entry = course.payments.find((p) => String(p?.studentId) === target) || null;

  if (!entry) {
    entry = {
      studentId,
      status: 'pending',
      transactionId: '',
      paidAt: null,
      confirmedAt: null
    };
    course.payments.push(entry);
  }

  entry.status = normalizePaymentStatusForCourse(nextStatus);

  if (Object.prototype.hasOwnProperty.call(overrides, 'transactionId')) {
    entry.transactionId = overrides.transactionId;
  } else if (!entry.transactionId) {
    entry.transactionId = generateTransactionId();
  }

  if (Object.prototype.hasOwnProperty.call(overrides, 'paidAt')) {
    entry.paidAt = overrides.paidAt;
  } else if (!entry.paidAt) {
    entry.paidAt = new Date();
  }

  if (Object.prototype.hasOwnProperty.call(overrides, 'confirmedAt')) {
    entry.confirmedAt = overrides.confirmedAt;
  } else if (entry.status === 'confirmed') {
    entry.confirmedAt = entry.confirmedAt || new Date();
  } else {
    entry.confirmedAt = null;
  }

  // Dedupe: keep a single payment entry per student.
  const deduped = [];
  const seen = new Set();
  for (const p of course.payments) {
    const sid = p?.studentId ? String(p.studentId) : '';
    if (!sid) continue;
    if (seen.has(sid)) continue;
    seen.add(sid);
    deduped.push(p);
  }
  course.payments = deduped;

  return entry;
};

const normalizeEnrolledStudentId = (entry) => {
  if (!entry) return '';
  if (typeof entry === 'object' && entry.studentId) return String(entry.studentId);
  return String(entry);
};

const ensureEnrollmentEntry = async (course, studentId) => {
  if (!course || !studentId) return false;
  if (!Array.isArray(course.enrolledStudents)) course.enrolledStudents = [];

  const target = String(studentId);
  const existing = course.enrolledStudents.some((entry) => normalizeEnrolledStudentId(entry) === target);
  if (existing) return false;

  course.enrolledStudents.push({ studentId, enrolledAt: new Date() });
  await course.save();

  // Ensure a private chat exists between student and mentor (existing platform behavior).
  const mentorId = course.createdBy;
  if (mentorId) {
    const found = await Message.findOne({
      chatType: 'private',
      courseId: course._id,
      participants: { $all: [studentId, mentorId] }
    }).select('_id');

    if (!found) {
      await Message.create({
        chatType: 'private',
        courseId: course._id,
        participants: [studentId, mentorId],
        messages: []
      });
    }
  }

  return true;
};

const createPayment = async (req, res) => {
  if (!req.user || req.user.role !== 'student') {
    return res.status(403).json({ message: 'Forbidden' });
  }

  const courseId = String(req.body?.courseId || '').trim();
  if (!courseId) return res.status(400).json({ message: 'courseId is required' });

  const course = await Course.findById(courseId).select('title price createdBy payments');
  if (!course) return res.status(404).json({ message: 'Course not found' });

  if (Number(course.price || 0) <= 0) {
    return res.status(400).json({ message: 'This course is free and does not require payment' });
  }

  const studentId = req.user.id;

  const confirmed = await Payment.findOne({ courseId, studentId, status: 'confirmed' }).select('_id status transactionId createdAt confirmedAt');
  if (confirmed) {
    return res.json({
      message: 'Payment already confirmed',
      payment: {
        _id: String(confirmed._id),
        studentId: String(studentId),
        courseId: String(courseId),
        transactionId: confirmed.transactionId,
        status: 'confirmed',
        createdAt: confirmed.createdAt,
        confirmedAt: confirmed.confirmedAt
      },
      course: { _id: String(course._id), title: course.title }
    });
  }

  const existingPending = await Payment.findOne({ courseId, studentId, status: 'pending' })
    .sort({ createdAt: -1 })
    .select('_id status transactionId createdAt confirmedAt');

  if (existingPending) {
    return res.status(200).json({
      message: 'Payment already submitted',
      payment: {
        _id: String(existingPending._id),
        studentId: String(studentId),
        courseId: String(courseId),
        transactionId: existingPending.transactionId,
        status: 'pending',
        createdAt: existingPending.createdAt,
        confirmedAt: null
      },
      course: { _id: String(course._id), title: course.title }
    });
  }

  const transactionId = generateTransactionId();
  const createdAt = new Date();

  const payment = await Payment.create({
    studentId,
    courseId,
    transactionId,
    status: 'pending',
    createdAt,
    confirmedAt: null
  });

  // Mirror into the course document for existing UI/backend guards.
  upsertCoursePaymentEntry(course, studentId, 'pending', { transactionId, paidAt: createdAt, confirmedAt: null });
  await course.save();

  return res.status(201).json({
    message: 'Payment created',
    payment: {
      _id: String(payment._id),
      studentId: String(studentId),
      courseId: String(courseId),
      transactionId: payment.transactionId,
      status: payment.status,
      createdAt: payment.createdAt,
      confirmedAt: payment.confirmedAt
    },
    course: { _id: String(course._id), title: course.title }
  });
};

const getPendingPayments = async (req, res) => {
  if (!req.user || req.user.role !== 'mentor') {
    return res.status(403).json({ message: 'Forbidden' });
  }

  const mentorId = req.user.id;

  // Fetch latest pending payments for courses owned by this mentor.
  // We keep it simple: pending payments are individual rows.
  const payments = await Payment.find({ status: 'pending' })
    .sort({ createdAt: -1 })
    .populate('studentId', 'name role')
    .populate('courseId', 'title createdBy price');

  const filtered = payments.filter((p) => String(p.courseId?.createdBy || '') === String(mentorId));

  return res.json(
    filtered.map((p) => ({
      _id: String(p._id),
      student: {
        _id: String(p.studentId?._id || ''),
        name: p.studentId?.name || 'Student'
      },
      course: {
        _id: String(p.courseId?._id || ''),
        title: p.courseId?.title || 'Course'
      },
      transactionId: p.transactionId,
      status: p.status,
      createdAt: p.createdAt
    }))
  );
};

const approvePayment = async (req, res) => {
  if (!req.user || req.user.role !== 'mentor') {
    return res.status(403).json({ message: 'Forbidden' });
  }

  const paymentId = String(req.params?.id || '').trim();
  if (!paymentId) return res.status(400).json({ message: 'Payment id is required' });

  const payment = await Payment.findById(paymentId);
  if (!payment) return res.status(404).json({ message: 'Payment not found' });

  const course = await Course.findById(payment.courseId);
  if (!course) return res.status(404).json({ message: 'Course not found' });

  if (String(course.createdBy) !== String(req.user.id)) {
    return res.status(403).json({ message: 'Forbidden' });
  }

  if (String(payment.status) === 'confirmed') {
    return res.json({ message: 'Payment already confirmed', payment: { _id: String(payment._id), status: 'confirmed' } });
  }

  const confirmedAt = new Date();
  payment.status = 'confirmed';
  payment.confirmedAt = confirmedAt;
  await payment.save();

  upsertCoursePaymentEntry(course, payment.studentId, 'confirmed', {
    transactionId: payment.transactionId,
    paidAt: payment.createdAt || new Date(),
    confirmedAt
  });
  await course.save();

  await ensureEnrollmentEntry(course, payment.studentId);

  return res.json({
    message: 'Payment confirmed',
    payment: {
      _id: String(payment._id),
      studentId: String(payment.studentId),
      courseId: String(payment.courseId),
      transactionId: payment.transactionId,
      status: 'confirmed',
      createdAt: payment.createdAt,
      confirmedAt: payment.confirmedAt
    }
  });
};

module.exports = {
  createPayment,
  getPendingPayments,
  approvePayment
};
