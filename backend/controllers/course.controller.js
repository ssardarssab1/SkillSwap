
const fs = require('fs');
const path = require('path');
const Course = require('../models/Course');
const CourseProgress = require('../models/CourseProgress');
const Message = require('../models/Message');
const User = require('../models/User');
const Payment = require('../models/Payment');
const { env } = require('../config/env');

const normalizeUserId = (value) => {
	if (!value) return '';
	if (typeof value === 'string') return value;
	if (typeof value === 'object') {
		if (value._id) return String(value._id);
		if (value.studentId) return String(value.studentId);
	}
	return String(value);
};

const findEnrollmentEntry = (course, userId) => {
	const target = String(userId);
	return (course?.enrolledStudents || []).find((entry) => {
		if (!entry) return false;
		if (typeof entry === 'object' && entry.studentId) {
			return String(entry.studentId) === target;
		}
		return String(entry) === target;
	});
};

const isEnrolled = (course, userId) => Boolean(findEnrollmentEntry(course, userId));

const ensureSingleEnrollmentEntry = (course, userId) => {
	if (!course || !userId) return null;
	const target = String(userId);
	const enrolledStudents = Array.isArray(course.enrolledStudents) ? course.enrolledStudents : [];
	const matches = enrolledStudents.filter((entry) => {
		if (!entry) return false;
		if (typeof entry === 'object' && entry.studentId) return String(entry.studentId) === target;
		return String(entry) === target;
	});
	if (matches.length === 0) return null;
	if (matches.length === 1) return { entry: matches[0], changed: false };

	const datedMatches = matches
		.map((entry) => {
			if (typeof entry === 'object' && entry.studentId) {
				return {
					studentId: entry.studentId,
					enrolledAt: entry.enrolledAt || null
				};
			}
			return { studentId: entry, enrolledAt: null };
		})
		.sort((a, b) => {
			const aTime = a.enrolledAt ? new Date(a.enrolledAt).getTime() : 0;
			const bTime = b.enrolledAt ? new Date(b.enrolledAt).getTime() : 0;
			if (aTime !== bTime) return aTime - bTime;
			return 0;
		});

	const primary = datedMatches[0];
	course.enrolledStudents = enrolledStudents.filter((entry) => {
		if (!entry) return true;
		if (typeof entry === 'object' && entry.studentId) return String(entry.studentId) !== target;
		return String(entry) !== target;
	});
	course.enrolledStudents.push(primary);
	return { entry: primary, changed: true };
};

const findPaymentEntry = (course, userId) => {
	if (!userId) return null;
	const target = String(userId);
	return (course?.payments || []).find((p) => String(p?.studentId) === target) || null;
};

const normalizePaymentEntryStatus = (value) => {
	const normalized = String(value || 'pending').trim().toLowerCase();
	if (normalized === 'paid') return 'pending';
	return ['pending', 'confirmed', 'failed'].includes(normalized) ? normalized : 'pending';
};

const ensureSinglePaymentEntry = (course, userId) => {
	if (!course || !userId) return null;
	const target = String(userId);
	const payments = Array.isArray(course.payments) ? course.payments : [];
	const matches = payments.filter((p) => String(p?.studentId) === target);
	if (matches.length === 0) return null;
	if (matches.length === 1) return { entry: matches[0], changed: false };

	// Merge duplicates into the first entry and remove the rest.
	const primary = matches[0];
	const statusPriority = { failed: 0, pending: 1, paid: 2, confirmed: 3 };
	const bestStatus = matches
		.map((m) => normalizePaymentEntryStatus(m?.status))
		.reduce((best, cur) => (statusPriority[cur] > statusPriority[best] ? cur : best), 'pending');

	primary.status = bestStatus;
	primary.transactionId = primary.transactionId || matches.find((m) => m?.transactionId)?.transactionId || '';
	primary.paidAt = primary.paidAt || matches.find((m) => m?.paidAt)?.paidAt || null;
	primary.confirmedAt = primary.confirmedAt || matches.find((m) => m?.confirmedAt)?.confirmedAt || null;

	// Keep only one entry.
	course.payments = payments.filter((p) => String(p?.studentId) !== target);
	course.payments.push(primary);
	return { entry: primary, changed: true };
};

const upsertPaymentEntry = (course, userId, nextStatus, overrides = {}) => {
	if (!course || !userId) return null;
	const targetStatus = normalizePaymentEntryStatus(nextStatus);
	const dedupe = ensureSinglePaymentEntry(course, userId);
	const entry =
		dedupe?.entry ||
		(() => {
			const created = {
				studentId: userId,
				status: 'pending',
				transactionId: '',
				paidAt: null,
				confirmedAt: null
			};
			course.payments.push(created);
			return created;
		})();

	entry.status = targetStatus;
	if (Object.prototype.hasOwnProperty.call(overrides, 'transactionId')) {
		entry.transactionId = overrides.transactionId;
	} else if ((targetStatus === 'paid' || targetStatus === 'confirmed') && !entry.transactionId) {
		entry.transactionId = generateCourseTxnId();
	}

	if (Object.prototype.hasOwnProperty.call(overrides, 'paidAt')) {
		entry.paidAt = overrides.paidAt;
	} else if ((targetStatus === 'paid' || targetStatus === 'confirmed') && !entry.paidAt) {
		entry.paidAt = new Date();
	}

	if (Object.prototype.hasOwnProperty.call(overrides, 'confirmedAt')) {
		entry.confirmedAt = overrides.confirmedAt;
	} else if (targetStatus === 'confirmed') {
		entry.confirmedAt = entry.confirmedAt || new Date();
	} else {
		entry.confirmedAt = null;
	}

	return entry;
};

// Backward-compat: older documents stored purchase state in purchasedStudents.
// - ObjectId entry means "confirmed".
// - { studentId, paymentStatus } means "paid" or "confirmed".
const getLegacyPaymentStatus = (course, userId) => {
	if (!userId) return 'none';
	const target = String(userId);
	const entry = (course?.purchasedStudents || []).find((e) => {
		if (!e) return false;
		if (typeof e === 'object' && e.studentId) return String(e.studentId) === target;
		return String(e) === target;
	});

	if (!entry) return 'none';
	if (typeof entry === 'object' && entry.studentId) {
		const raw = String(entry.paymentStatus || '').trim().toLowerCase();
		return raw === 'confirmed' ? 'confirmed' : 'pending';
	}
	return 'confirmed';
};

// Public-facing status for current student.
// We keep returning 'none' when no record exists to avoid breaking existing UI logic.
const getPaymentStatus = (course, userId) => {
	if (!userId) return 'none';
	const entry = findPaymentEntry(course, userId);
	if (entry) {
		const status = String(entry.status || 'pending').trim().toLowerCase();
		return status === 'paid' ? 'pending' : status;
	}
	return getLegacyPaymentStatus(course, userId);
};

const isPaymentConfirmed = (course, userId) => getPaymentStatus(course, userId) === 'confirmed';

const isPaymentPaidOrConfirmed = (course, userId) => {
	const status = getPaymentStatus(course, userId);
	return status === 'pending' || status === 'confirmed';
};

const generateCourseTxnId = () => {
	const rnd = Math.random().toString(16).slice(2, 8).toUpperCase();
	return `TXN-COURSE-${Date.now()}-${rnd}`;
};

const addCourseNotification = (course, notification) => {
	if (!course || !notification?.userId || !notification?.message) return;
	if (!Array.isArray(course.notifications)) {
		course.notifications = [];
	}

	course.notifications.push({
		userId: notification.userId,
		title: notification.title || '',
		message: notification.message,
		type: notification.type || 'info',
		createdAt: notification.createdAt || new Date()
	});
};

const requiresPurchase = (course) => Number(course?.price || 0) > 0;

const canAccessLectureContent = (course, user) => {
	if (!user) return false;
	if (user.role === 'mentor' && String(course.createdBy) === String(user.id)) return true;
	if (user.role === 'student') {
		if (!isEnrolled(course, user.id)) return false;
		if (requiresPurchase(course) && !isPaymentConfirmed(course, user.id)) return false;
		return true;
	}
	return false;
};

const getStudentAccessErrorMessage = (course, user) => {
	if (!user || user.role !== 'student') return 'Forbidden';
	if (!isEnrolled(course, user.id)) {
		if (requiresPurchase(course)) {
			const paymentStatus = getPaymentStatus(course, user.id);
			if (paymentStatus === 'pending') return 'Waiting for mentor approval';
			if (paymentStatus === 'failed') return 'Payment failed or was cancelled. Please buy the course again.';
			return 'Please buy this course to access its content.';
		}
		return 'Please enroll to access this course.';
	}

	if (requiresPurchase(course) && !isPaymentConfirmed(course, user.id)) {
		const paymentStatus = getPaymentStatus(course, user.id);
		if (paymentStatus === 'pending') return 'Waiting for mentor approval';
		if (paymentStatus === 'failed') return 'Payment failed or was cancelled. Please buy the course again.';
		return 'Please buy this course to access its content.';
	}

	return 'Forbidden';
};

const ensureCoursePrivateChat = async ({ courseId, studentId, mentorId }) => {
	if (!courseId || !studentId || !mentorId) return;

	const existing = await Message.findOne({
		chatType: 'private',
		courseId,
		participants: { $all: [studentId, mentorId] }
	}).select('_id');

	if (existing) return;
	await Message.create({
		chatType: 'private',
		courseId,
		participants: [studentId, mentorId],
		messages: []
	});
};

const ensureEnrollmentEntry = async (course, studentId) => {
	if (!course || !studentId) return false;
	const dedupe = ensureSingleEnrollmentEntry(course, studentId);
	if (dedupe?.changed) await course.save();
	const already = isEnrolled(course, studentId);
	if (already) return false;
	course.enrolledStudents.push({ studentId, enrolledAt: new Date() });
	await course.save();
	await ensureCoursePrivateChat({ courseId: course._id, studentId, mentorId: course.createdBy });
	return true;
};

const getCourseDir = (courseId) => path.join(env.uploadsDir, 'courses', String(courseId));

const safeUnlink = (filePath) => {
	try {
		if (filePath && fs.existsSync(filePath)) {
			fs.unlinkSync(filePath);
		}
	} catch (_e) {
		// best-effort cleanup
	}
};

const findCourseFileByPrefix = (courseId, prefix) => {
	const dir = getCourseDir(courseId);
	if (!fs.existsSync(dir)) return null;
	const files = fs.readdirSync(dir);
	const match = files.find((name) => name.startsWith(prefix));
	return match ? path.join(dir, match) : null;
};

const parseNumber = (value, fallback) => {
	if (value === undefined || value === null || value === '') return fallback;
	const n = Number(value);
	return Number.isFinite(n) ? n : fallback;
};

const guessVideoContentType = (filePath) => {
	const ext = path.extname(filePath).toLowerCase();
	if (ext === '.webm') return 'video/webm';
	if (ext === '.mov') return 'video/quicktime';
	if (ext === '.m4v') return 'video/x-m4v';
	return 'video/mp4';
};

const sendVideoWithRangeSupport = (req, res, filePath) => {
	const stat = fs.statSync(filePath);
	const fileSize = stat.size;
	const range = req.headers.range;
	const contentType = guessVideoContentType(filePath);

	if (!range) {
		res.setHeader('Content-Length', fileSize);
		res.setHeader('Content-Type', contentType);
		res.setHeader('Accept-Ranges', 'bytes');
		return fs.createReadStream(filePath).pipe(res);
	}

	const parts = String(range).replace(/bytes=/, '').split('-');
	const start = parseInt(parts[0], 10);
	const end = parts[1] ? parseInt(parts[1], 10) : fileSize - 1;

	if (Number.isNaN(start) || Number.isNaN(end) || start > end || end >= fileSize) {
		return res.status(416).send('Requested range not satisfiable');
	}

	const chunkSize = end - start + 1;
	res.writeHead(206, {
		'Content-Range': `bytes ${start}-${end}/${fileSize}`,
		'Accept-Ranges': 'bytes',
		'Content-Length': chunkSize,
		'Content-Type': contentType
	});

	return fs.createReadStream(filePath, { start, end }).pipe(res);
};

const createCourse = async (req, res) => {
	const { title, description, category, level } = req.body;
	const price = parseNumber(req.body.price, 0);

	if (!title || !description || !category || !level) {
		return res.status(400).json({ message: 'Missing required fields' });
	}

	const thumbnailFile = req.file?.filename || '';

	const course = await Course.create({
		_id: req.courseId,
		title,
		description,
		category,
		level,
		price,
		thumbnail: thumbnailFile,
		createdBy: req.user.id
	});

	return res.status(201).json(course);
};

const listCourses = async (req, res) => {
	const { type, category, level, q } = req.query;

	const filter = {};
	if (type === 'free') filter.price = 0;
	if (type === 'paid') filter.price = { $gt: 0 };
	if (category) filter.category = String(category);
	if (level) filter.level = String(level);
	if (q) filter.$text = { $search: String(q) };

	const courses = await Course.find(filter)
		.sort({ createdAt: -1 })
		.select('title description category level price thumbnail createdBy createdAt updatedAt')
		.populate('createdBy', 'name');

	let enrolledSet = null;
	if (req.user?.role === 'student' && req.user?.id) {
		const enrolledIds = await Course.find({
			$or: [{ enrolledStudents: req.user.id }, { 'enrolledStudents.studentId': req.user.id }]
		}).select('_id');
		enrolledSet = new Set(enrolledIds.map((c) => String(c._id)));
	}

	const mapped = courses.map((course) => {
		const obj = course.toObject({ virtuals: false });

		const base = {
			...obj,
			thumbnailUrl: obj.thumbnail ? `/api/courses/${obj._id}/thumbnail` : ''
		};

		if (enrolledSet) {
			base.isEnrolled = enrolledSet.has(String(obj._id));
		}

		return base;
	});

	return res.json(mapped);
};

// Student: list courses where the student is enrolled or has any payment relationship.
// Returns student-specific status fields without exposing other students' payments.
const listMyCourses = async (req, res) => {
	if (!req.user?.id || req.user.role !== 'student') {
		return res.status(403).json({ message: 'Forbidden' });
	}

	const userId = String(req.user.id);
	const filter = {
		$or: [
			{ enrolledStudents: userId },
			{ 'enrolledStudents.studentId': userId },
			{ 'payments.studentId': userId },
			{ purchasedStudents: userId },
			{ 'purchasedStudents.studentId': userId }
		]
	};

	const courses = await Course.find(filter)
		.sort({ updatedAt: -1, createdAt: -1 })
		.select(
			'title description category level price thumbnail createdBy createdAt updatedAt enrolledStudents payments purchasedStudents'
		)
		.populate('createdBy', 'name role');

	const mapped = courses.map((course) => {
		const obj = course.toObject({ virtuals: false });
		const enrollmentEntry = findEnrollmentEntry(course, userId);
		const paymentEntry = findPaymentEntry(course, userId);
		const enrolledAt =
			enrollmentEntry && typeof enrollmentEntry === 'object' && enrollmentEntry.enrolledAt
				? enrollmentEntry.enrolledAt
				: null;

		return {
			_id: String(obj._id),
			title: obj.title,
			description: obj.description,
			category: obj.category,
			level: obj.level,
			price: obj.price,
			createdBy: obj.createdBy,
			createdAt: obj.createdAt,
			updatedAt: obj.updatedAt,
			thumbnailUrl: obj.thumbnail ? `/api/courses/${obj._id}/thumbnail` : '',
			isEnrolled: isEnrolled(course, userId),
			enrolledAt,
			paymentStatus: getPaymentStatus(course, userId),
			paymentEntry: paymentEntry
				? {
						status: String(paymentEntry.status || 'pending'),
						transactionId: paymentEntry.transactionId || '',
						paidAt: paymentEntry.paidAt || null,
						confirmedAt: paymentEntry.confirmedAt || null
				  }
				: null
		};
	});

	return res.json(mapped);
};

const getCourseById = async (req, res) => {
	const course = await Course.findById(req.params.id).populate('createdBy', 'name role');
	if (!course) return res.status(404).json({ message: 'Course not found' });

	const user = req.user;
	const hasContentAccess = canAccessLectureContent(course, user);
	const enrolled = user?.role === 'student' ? isEnrolled(course, user.id) : false;
	const paymentStatus = user?.role === 'student' ? getPaymentStatus(course, user.id) : 'none';
	const purchased = user?.role === 'student' ? paymentStatus === 'confirmed' : false;
	const enrollmentEntry = user?.role === 'student' ? findEnrollmentEntry(course, user.id) : null;
	const paymentEntry = user?.role === 'student' ? findPaymentEntry(course, user.id) : null;
	const enrolledAt =
		enrollmentEntry && typeof enrollmentEntry === 'object' && enrollmentEntry.enrolledAt
			? enrollmentEntry.enrolledAt
			: null;

	const obj = course.toObject({ virtuals: false });
	const lectures = (obj.lectures || [])
		.slice()
		.sort((a, b) => (a.order ?? 0) - (b.order ?? 0))
		.map((lecture) => {
			const base = {
				_id: lecture._id,
				title: lecture.title,
				description: lecture.description,
				duration: lecture.duration,
				order: lecture.order,
				createdAt: lecture.createdAt
			};

			if (!hasContentAccess) {
				return { ...base, videoUrl: '', notesUrl: '' };
			}

			const videoUrl = lecture.videoUrl || '';
			const notesUrl = lecture.notesUrl || '';
			return { ...base, videoUrl, notesUrl };
		});

	return res.json({
		...obj,
		lectures,
		isEnrolled: enrolled,
		isPurchased: purchased,
		paymentStatus,
		paymentEntry: paymentEntry
			? {
					status: String(paymentEntry.status || 'pending'),
					transactionId: paymentEntry.transactionId || '',
					paidAt: paymentEntry.paidAt || null,
					confirmedAt: paymentEntry.confirmedAt || null
			  }
			: null,
		enrolledAt,
		thumbnailUrl: obj.thumbnail ? `/api/courses/${obj._id}/thumbnail` : ''
	});
};

const enrollCourse = async (req, res) => {
	if (!req.user || req.user.role !== 'student') {
		return res.status(403).json({ message: 'Forbidden' });
	}

	const course = await Course.findById(req.params.id);
	if (!course) return res.status(404).json({ message: 'Course not found' });

	if (requiresPurchase(course) && !isPaymentConfirmed(course, req.user.id)) {
		const status = getPaymentStatus(course, req.user.id);
		if (status === 'pending') {
			return res.status(403).json({ message: 'Waiting for mentor approval' });
		}
		if (status === 'failed') {
			return res.status(402).json({ message: 'Payment failed or was cancelled. Please try buying the course again.' });
		}
		return res.status(402).json({ message: 'Please buy this course before enrolling' });
	}

	const enrolled = await ensureEnrollmentEntry(course, req.user.id);
	return res.json({ message: enrolled ? 'Enrolled' : 'Already enrolled', courseId: course._id });
};

const buyCourse = async (req, res) => {
	if (!req.user || req.user.role !== 'student') {
		return res.status(403).json({ message: 'Forbidden' });
	}

	const course = await Course.findById(req.params.id);
	if (!course) return res.status(404).json({ message: 'Course not found' });

	if (!requiresPurchase(course)) {
		return res.status(400).json({ message: 'This course is free and does not require purchase' });
	}

	const enrollmentDedupe = ensureSingleEnrollmentEntry(course, req.user.id);
	const dedupe = ensureSinglePaymentEntry(course, req.user.id);
	if (enrollmentDedupe?.changed || dedupe?.changed) await course.save();
	const currentStatus = getPaymentStatus(course, req.user.id);
	if (currentStatus === 'confirmed') {
		return res.json({ message: 'Payment already confirmed', courseId: course._id, paymentStatus: 'confirmed' });
	}
	if (currentStatus === 'pending') {
		return res.json({
			message: 'Payment already submitted (awaiting mentor confirmation)',
			courseId: course._id,
			paymentStatus: 'pending'
		});
	}

	const transactionId = generateCourseTxnId();
	const createdAt = new Date();
	upsertPaymentEntry(course, req.user.id, 'pending', {
		transactionId,
		paidAt: createdAt,
		confirmedAt: null
	});
	addCourseNotification(course, {
		userId: course.createdBy,
		title: 'Course Payment Received',
		message: 'New course payment received',
		type: 'payment'
	});

	await course.save();
	// Sync into the Payment collection for the new payments API.
	const existingPayment = await Payment.findOne({ studentId: req.user.id, courseId: course._id, status: { $in: ['pending', 'confirmed'] } })
		.sort({ createdAt: -1 })
		.select('_id status');
	if (!existingPayment) {
		await Payment.create({
			studentId: req.user.id,
			courseId: course._id,
			transactionId,
			status: 'pending',
			createdAt,
			confirmedAt: null
		});
	}
	const updatedPayment = findPaymentEntry(course, req.user.id);
	return res.json({
		message: 'Payment submitted (demo)',
		courseId: course._id,
		paymentStatus: 'pending',
		paymentEntry: updatedPayment
			? {
					status: String(updatedPayment.status || 'pending'),
					transactionId: updatedPayment.transactionId || '',
					paidAt: updatedPayment.paidAt || null,
					confirmedAt: updatedPayment.confirmedAt || null
			  }
			: null
	});
};

const confirmCoursePayment = async (req, res) => {
	if (!req.user || req.user.role !== 'mentor') {
		return res.status(403).json({ message: 'Forbidden' });
	}

	const course = await Course.findById(req.params.id);
	if (!course) return res.status(404).json({ message: 'Course not found' });
	if (String(course.createdBy) !== String(req.user.id)) {
		return res.status(403).json({ message: 'Forbidden' });
	}

	const studentId = String(req.body?.studentId || '').trim();
	if (!studentId) return res.status(400).json({ message: 'studentId is required' });

	const enrollmentDedupe = ensureSingleEnrollmentEntry(course, studentId);
	const paymentDedupe = ensureSinglePaymentEntry(course, studentId);
	if (enrollmentDedupe?.changed || paymentDedupe?.changed) {
		await course.save();
	}
	const payment = findPaymentEntry(course, studentId);
	if (payment) {
		if (String(payment.status || '') === 'failed') {
			return res.status(400).json({ message: 'Cannot confirm a failed/cancelled payment. Student must pay again.' });
		}
		const rawStatus = String(payment.status || '').trim().toLowerCase();
		const normalizedStatus = rawStatus === 'paid' ? 'pending' : rawStatus;
		if (normalizedStatus !== 'pending' && normalizedStatus !== 'confirmed') {
			return res.status(400).json({ message: 'Payment must be pending before mentor confirmation.' });
		}
		upsertPaymentEntry(course, studentId, 'confirmed', { confirmedAt: new Date() });
		addCourseNotification(course, {
			userId: studentId,
			title: 'Course Payment Confirmed',
			message: 'Your payment has been confirmed',
			type: 'payment'
		});
		await course.save();
		// Sync the Payment collection.
		await Payment.findOneAndUpdate(
			{ studentId, courseId: course._id },
			{ $set: { status: 'confirmed', confirmedAt: new Date() }, $setOnInsert: { transactionId: payment.transactionId || generateCourseTxnId(), createdAt: payment.paidAt || new Date() } },
			{ upsert: true, new: true }
		);
		// Auto-enroll after confirmation
		await ensureEnrollmentEntry(course, studentId);
		return res.json({ message: 'Payment confirmed', courseId: course._id, studentId, paymentStatus: 'confirmed' });
	}

	// Legacy support: if they bought under the old structure, allow confirmation.
	const legacyStatus = getLegacyPaymentStatus(course, studentId);
	if (legacyStatus === 'none') {
		return res.status(404).json({ message: 'No payment found for this student' });
	}

	upsertPaymentEntry(course, studentId, 'confirmed', { confirmedAt: new Date() });
	addCourseNotification(course, {
		userId: studentId,
		title: 'Course Payment Confirmed',
		message: 'Your payment has been confirmed',
		type: 'payment'
	});
	await course.save();
	await ensureEnrollmentEntry(course, studentId);
	return res.json({ message: 'Payment confirmed', courseId: course._id, studentId, paymentStatus: 'confirmed' });
};

const getCourseNotifications = async (req, res) => {
	if (!req.user?.id) {
		return res.status(401).json({ message: 'Unauthorized' });
	}

	const userId = String(req.user.id);
	const role = String(req.user.role || '').trim().toLowerCase();
	const query =
		role === 'mentor'
			? { createdBy: userId, 'notifications.userId': userId }
			: role === 'student'
				? { 'payments.studentId': userId, 'notifications.userId': userId }
				: { 'notifications.userId': userId };

	const courses = await Course.find(query)
		.select('title createdBy notifications payments')
		.populate('createdBy', 'name');

	const items = courses
		.flatMap((course) =>
			(course.notifications || [])
				.filter((notification) => String(notification.userId) === userId)
				.map((notification, index) => ({
					id: `${course._id}:${notification.createdAt?.valueOf?.() || index}:${index}`,
					courseId: String(course._id),
					courseTitle: course.title,
					title: notification.title || 'Course Update',
					message: notification.message,
					type: notification.type || 'info',
					createdAt: notification.createdAt || course.updatedAt || course.createdAt,
					link:
						role === 'student' && notification.title === 'Course Payment Confirmed'
							? `/courses/${course._id}/learn`
							: `/courses/${course._id}`
				}))
		)
		.sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());

	return res.json(items.slice(0, 50));
};

const getCourseEnrollmentsForMentor = async (req, res) => {
	const course = await Course.findById(req.params.id).select('title createdBy enrolledStudents payments purchasedStudents lectures');
	if (!course) return res.status(404).json({ message: 'Course not found' });
	if (String(course.createdBy) !== String(req.user.id)) {
		return res.status(403).json({ message: 'Forbidden' });
	}

	const rawLimit = Number.parseInt(String(req.query?.limit || '100'), 10);
	const rawPage = Number.parseInt(String(req.query?.page || '1'), 10);
	const limit = Number.isFinite(rawLimit) ? Math.min(Math.max(rawLimit, 1), 200) : 100;
	const page = Number.isFinite(rawPage) ? Math.max(rawPage, 1) : 1;

	const enrollmentEntries = Array.isArray(course.enrolledStudents) ? course.enrolledStudents : [];
	const paymentEntries = Array.isArray(course.payments) ? course.payments : [];
	const legacyPurchaseEntries = Array.isArray(course.purchasedStudents) ? course.purchasedStudents : [];

	const enrolled = enrollmentEntries
		.map((entry) => {
			if (!entry) return null;
			if (typeof entry === 'object' && entry.studentId) {
				return { studentId: String(entry.studentId), enrolledAt: entry.enrolledAt || null };
			}
			return { studentId: String(entry), enrolledAt: null };
		})
		.filter(Boolean);

	const payers = paymentEntries
		.map((entry) => (entry?.studentId ? { studentId: String(entry.studentId) } : null))
		.filter(Boolean);

	const legacyPayers = legacyPurchaseEntries
		.map((entry) => {
			if (!entry) return null;
			if (typeof entry === 'object' && entry.studentId) return { studentId: String(entry.studentId) };
			return { studentId: String(entry) };
		})
		.filter(Boolean);

	const mergedMap = new Map();
	[...payers, ...legacyPayers, ...enrolled].forEach((row) => {
		if (!row?.studentId) return;
		if (!mergedMap.has(row.studentId)) {
			mergedMap.set(row.studentId, { studentId: row.studentId, enrolledAt: null });
		}
		const current = mergedMap.get(row.studentId);
		if (row.enrolledAt) current.enrolledAt = row.enrolledAt;
	});

	const sortedEntries = [...mergedMap.values()].sort((a, b) => {
		const ad = a.enrolledAt ? new Date(a.enrolledAt).getTime() : 0;
		const bd = b.enrolledAt ? new Date(b.enrolledAt).getTime() : 0;
		if (bd !== ad) return bd - ad;
		return String(a.studentId).localeCompare(String(b.studentId));
	});

	const total = sortedEntries.length;
	if (total === 0) {
		return res.json({ courseId: String(course._id), enrollments: [], total: 0, page, limit });
	}

	const start = (page - 1) * limit;
	const end = start + limit;
	const pageEntries = sortedEntries.slice(start, end);
	const studentIds = pageEntries.map((e) => String(e.studentId));

	const users = await User.find({ _id: { $in: studentIds } }).select('name role');
	const userMap = new Map(users.map((u) => [String(u._id), u]));

	const progresses = await CourseProgress.find({ course: course._id, student: { $in: studentIds } }).select(
		'student completedLectureIds updatedAt'
	);
	const progressMap = new Map(progresses.map((p) => [String(p.student), p]));

	const totalLectures = (course.lectures || []).length;

	const enrollments = pageEntries
		.map((e) => {
			const user = userMap.get(String(e.studentId));
			const progress = progressMap.get(String(e.studentId));
			const completedCount = (progress?.completedLectureIds || []).length;
			const percent = totalLectures > 0 ? Math.round((completedCount / totalLectures) * 100) : 0;
			return {
				studentId: String(e.studentId),
				studentName: user?.name || 'Student',
				enrolledAt: e.enrolledAt,
				paymentStatus: getPaymentStatus(course, e.studentId),
				progressPercent: percent,
				lastActivity: progress?.updatedAt || null
			};
		})
		.sort((a, b) => {
			const ad = a.enrolledAt ? new Date(a.enrolledAt).getTime() : 0;
			const bd = b.enrolledAt ? new Date(b.enrolledAt).getTime() : 0;
			if (bd !== ad) return bd - ad;
			return String(a.studentId).localeCompare(String(b.studentId));
		});

	return res.json({ courseId: String(course._id), enrollments, total, page, limit });
};

const getProgress = async (req, res) => {
	if (!req.user || req.user.role !== 'student') {
		return res.status(403).json({ message: 'Forbidden' });
	}

	const course =
		req.course ||
		(await Course.findById(req.params.id).select(
			'lectures price createdBy enrolledStudents payments purchasedStudents'
		));
	if (!course) return res.status(404).json({ message: 'Course not found' });

	// When the route is wrapped by middleware, access is already checked.
	if (!req.course && !canAccessLectureContent(course, req.user)) {
		return res.status(403).json({ message: getStudentAccessErrorMessage(course, req.user) });
	}

	const progress = await CourseProgress.findOne({ course: course._id, student: req.user.id });
	const completedLectureIds = (progress?.completedLectureIds || []).map((id) => String(id));
	const totalLectures = (course.lectures || []).length;
	const completedCount = completedLectureIds.length;
	const percent = totalLectures > 0 ? Math.round((completedCount / totalLectures) * 100) : 0;

	return res.json({
		courseId: String(course._id),
		studentId: String(req.user.id),
		completedLectureIds,
		totalLectures,
		completedCount,
		percent
	});
};

const completeLecture = async (req, res) => {
	if (!req.user || req.user.role !== 'student') {
		return res.status(403).json({ message: 'Forbidden' });
	}

	const course =
		req.course ||
		(await Course.findById(req.params.id).select(
			'lectures price createdBy enrolledStudents payments purchasedStudents'
		));
	if (!course) return res.status(404).json({ message: 'Course not found' });

	// When the route is wrapped by middleware, access is already checked.
	if (!req.course && !canAccessLectureContent(course, req.user)) {
		return res.status(403).json({ message: getStudentAccessErrorMessage(course, req.user) });
	}

	const lectureId = String(req.body?.lectureId || '');
	if (!lectureId) return res.status(400).json({ message: 'lectureId is required' });

	const lectureExists = (course.lectures || []).some((l) => String(l._id) === lectureId);
	if (!lectureExists) return res.status(400).json({ message: 'Lecture not found on this course' });

	const updated = await CourseProgress.findOneAndUpdate(
		{ course: course._id, student: req.user.id },
		{ $addToSet: { completedLectureIds: lectureId } },
		{ upsert: true, new: true }
	);

	const totalLectures = (course.lectures || []).length;
	const completedCount = (updated.completedLectureIds || []).length;
	const percent = totalLectures > 0 ? Math.round((completedCount / totalLectures) * 100) : 0;

	return res.json({
		message: 'Lecture marked completed',
		completedLectureIds: (updated.completedLectureIds || []).map((id) => String(id)),
		totalLectures,
		completedCount,
		percent
	});
};

const addLecture = async (req, res) => {
	const course = await Course.findById(req.params.id);
	if (!course) return res.status(404).json({ message: 'Course not found' });
	if (String(course.createdBy) !== String(req.user.id)) {
		return res.status(403).json({ message: 'Forbidden' });
	}

	const { title, description, duration } = req.body;
	const order = parseNumber(req.body.order, null);

	if (!title) return res.status(400).json({ message: 'Lecture title is required' });

	const hasVideoFile = Boolean(req.files?.videoFile?.[0]);
	const hasNotesFile = Boolean(req.files?.notesFile?.[0]);
	const videoUrlInput = String(req.body.videoUrl || '').trim();

	if (!hasVideoFile && !videoUrlInput) {
		return res.status(400).json({ message: 'Provide a video file or a video URL' });
	}

	const nextOrder =
		order !== null
			? order
			: (course.lectures || []).reduce((max, l) => Math.max(max, Number(l.order || 0)), 0) + 1;

	const lectureId = req.lectureId;
	const lecture = {
		_id: lectureId,
		title,
		description: description || '',
		duration: duration || '',
		order: nextOrder,
		createdAt: new Date()
	};

	if (hasVideoFile) {
		lecture.videoUrl = `/api/courses/${course._id}/lectures/${lectureId}/video`;
	} else {
		lecture.videoUrl = videoUrlInput;
	}

	if (hasNotesFile) {
		lecture.notesUrl = `/api/courses/${course._id}/lectures/${lectureId}/notes`;
	} else {
		lecture.notesUrl = '';
	}

	course.lectures.push(lecture);
	await course.save();

	return res.status(201).json({ message: 'Lecture added', lectureId });
};

const updateCourse = async (req, res) => {
	const course = await Course.findById(req.params.id);
	if (!course) return res.status(404).json({ message: 'Course not found' });
	if (String(course.createdBy) !== String(req.user.id)) {
		return res.status(403).json({ message: 'Forbidden' });
	}

	const { title, description, category, level } = req.body;
	const price = parseNumber(req.body.price, course.price);

	if (title !== undefined) course.title = title;
	if (description !== undefined) course.description = description;
	if (category !== undefined) course.category = category;
	if (level !== undefined) course.level = level;
	if (price !== undefined) course.price = price;

	if (req.file?.filename) {
		const oldThumbnail = course.thumbnail;
		course.thumbnail = req.file.filename;
		const oldPath = oldThumbnail ? path.join(getCourseDir(course._id), oldThumbnail) : null;
		if (oldPath && oldThumbnail !== req.file.filename) safeUnlink(oldPath);
	}

	await course.save();
	return res.json(course);
};

const deleteCourse = async (req, res) => {
	const course = await Course.findById(req.params.id);
	if (!course) return res.status(404).json({ message: 'Course not found' });
	if (String(course.createdBy) !== String(req.user.id)) {
		return res.status(403).json({ message: 'Forbidden' });
	}

	await course.deleteOne();

	const dir = getCourseDir(req.params.id);
	try {
		if (fs.existsSync(dir)) {
			fs.rmSync(dir, { recursive: true, force: true });
		}
	} catch (_e) {
		// best-effort cleanup
	}

	return res.json({ message: 'Course deleted' });
};

const getCourseThumbnail = async (req, res) => {
	const course = await Course.findById(req.params.id).select('thumbnail');
	if (!course) return res.status(404).json({ message: 'Course not found' });
	if (!course.thumbnail) return res.status(404).json({ message: 'Thumbnail not found' });

	const filePath = path.join(getCourseDir(course._id), course.thumbnail);
	if (!fs.existsSync(filePath)) return res.status(404).json({ message: 'Thumbnail not found' });
	return res.sendFile(path.resolve(filePath));
};

const streamLectureVideo = async (req, res) => {
	const { id, lectureId } = req.params;
	const course = req.course || (await Course.findById(id));
	if (!course) return res.status(404).json({ message: 'Course not found' });

	// When the route is wrapped by middleware, access is already checked.
	if (!req.course && !canAccessLectureContent(course, req.user)) {
		return res.status(403).json({ message: getStudentAccessErrorMessage(course, req.user) });
	}

	const lecture = (course.lectures || []).find((l) => String(l._id) === String(lectureId));
	if (!lecture) return res.status(404).json({ message: 'Lecture not found' });

	if (lecture.videoUrl?.startsWith('http')) {
		return res.status(400).json({ message: 'Lecture uses an external video URL' });
	}

	const filePath = findCourseFileByPrefix(id, `lecture-${lectureId}-video`);
	if (!filePath) return res.status(404).json({ message: 'Video not found' });
	return sendVideoWithRangeSupport(req, res, filePath);
};

const downloadLectureNotes = async (req, res) => {
	const { id, lectureId } = req.params;
	const course = req.course || (await Course.findById(id));
	if (!course) return res.status(404).json({ message: 'Course not found' });

	// When the route is wrapped by middleware, access is already checked.
	if (!req.course && !canAccessLectureContent(course, req.user)) {
		return res.status(403).json({ message: getStudentAccessErrorMessage(course, req.user) });
	}

	const lecture = (course.lectures || []).find((l) => String(l._id) === String(lectureId));
	if (!lecture) return res.status(404).json({ message: 'Lecture not found' });

	const filePath = findCourseFileByPrefix(id, `lecture-${lectureId}-notes`);
	if (!filePath) return res.status(404).json({ message: 'Notes not found' });

	return res.download(path.resolve(filePath));
};

module.exports = {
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
};
