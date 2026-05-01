
const mongoose = require('mongoose');

const lectureSchema = new mongoose.Schema(
	{
		title: { type: String, required: true, trim: true },
		description: { type: String, default: '', trim: true },
		videoUrl: { type: String, default: '' },
		notesUrl: { type: String, default: '' },
		duration: { type: String, default: '' },
		order: { type: Number, required: true },
		createdAt: { type: Date, default: Date.now }
	},
	{ _id: true }
);

const paymentSchema = new mongoose.Schema(
	{
		studentId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, index: true },
		status: {
			type: String,
			enum: ['pending', 'paid', 'confirmed', 'failed'],
			default: 'pending'
		},
		transactionId: { type: String, default: '' },
		paidAt: { type: Date, default: null },
		confirmedAt: { type: Date, default: null }
	},
	{ _id: false }
);

const notificationSchema = new mongoose.Schema(
	{
		userId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, index: true },
		title: { type: String, default: '' },
		message: { type: String, required: true, trim: true },
		type: { type: String, default: 'info', trim: true },
		createdAt: { type: Date, default: Date.now }
	},
	{ _id: false }
);

const courseSchema = new mongoose.Schema(
	{
		title: { type: String, required: true, trim: true },
		description: { type: String, required: true, trim: true },
		category: { type: String, required: true, trim: true },
		level: {
			type: String,
			required: true,
			enum: ['Beginner', 'Intermediate', 'Advanced']
		},
		price: { type: Number, required: true, min: 0, default: 0 },
		thumbnail: { type: String, default: '' },
		createdBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
		lectures: { type: [lectureSchema], default: [] },
		// Backward-compatible: historically this stored ObjectId[]. We now store entries like
		// { studentId, enrolledAt } but we still accept ObjectIds for older documents.
		enrolledStudents: { type: [mongoose.Schema.Types.Mixed], default: [] },
		// New payment structure: per-student payments with status tracking.
		payments: { type: [paymentSchema], default: [] },
		// Backward-compatible: historically this stored ObjectId[]. We now store entries like
		// { studentId, paymentStatus, paidAt, confirmedAt }.
		purchasedStudents: { type: [mongoose.Schema.Types.Mixed], default: [] },
		notifications: { type: [notificationSchema], default: [] }
	},
	{ timestamps: true }
);

courseSchema.index({ title: 'text', description: 'text', category: 1, level: 1, price: 1 });

courseSchema.pre('save', function dedupeEnrollments() {
	if (!Array.isArray(this.enrolledStudents) || this.enrolledStudents.length <= 1) return;

	const merged = new Map();
	for (const entry of this.enrolledStudents) {
		if (!entry) continue;
		const key =
			typeof entry === 'object' && entry.studentId ? String(entry.studentId) : String(entry);
		if (!key) continue;

		const normalized =
			typeof entry === 'object' && entry.studentId
				? { studentId: entry.studentId, enrolledAt: entry.enrolledAt || null }
				: { studentId: entry, enrolledAt: null };
		const existing = merged.get(key);
		if (!existing) {
			merged.set(key, normalized);
			continue;
		}

		const existingTime = existing.enrolledAt ? new Date(existing.enrolledAt).getTime() : 0;
		const nextTime = normalized.enrolledAt ? new Date(normalized.enrolledAt).getTime() : 0;
		if (!existing.enrolledAt || (nextTime > 0 && nextTime < existingTime)) {
			existing.enrolledAt = normalized.enrolledAt;
		}
	}

	if (merged.size !== this.enrolledStudents.length) {
		this.enrolledStudents = Array.from(merged.values());
	}

});

courseSchema.pre('save', function dedupePayments() {
	if (!Array.isArray(this.payments) || this.payments.length <= 1) return;

	const statusPriority = { failed: 0, pending: 1, paid: 2, confirmed: 3 };
	const toTime = (d) => (d instanceof Date ? d.getTime() : d ? new Date(d).getTime() : 0);
	const pickLatest = (a, b) => {
		if (!a) return b || null;
		if (!b) return a || null;
		return toTime(b) > toTime(a) ? b : a;
	};

	const merged = new Map();
	for (const p of this.payments) {
		if (!p || !p.studentId) continue;
		const key = String(p.studentId);
		const existing = merged.get(key);
		if (!existing) {
			merged.set(key, p);
			continue;
		}

		const currentStatus = String(p.status || 'pending').trim().toLowerCase();
		const existingStatus = String(existing.status || 'pending').trim().toLowerCase();
		if ((statusPriority[currentStatus] ?? 0) > (statusPriority[existingStatus] ?? 0)) {
			existing.status = currentStatus;
		}
		existing.transactionId = existing.transactionId || p.transactionId || '';
		existing.paidAt = pickLatest(existing.paidAt, p.paidAt);
		existing.confirmedAt = pickLatest(existing.confirmedAt, p.confirmedAt);
	}

	if (merged.size !== this.payments.length) {
		this.payments = Array.from(merged.values());
	}

});

module.exports = mongoose.model('Course', courseSchema);
