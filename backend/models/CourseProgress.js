const mongoose = require('mongoose');

const courseProgressSchema = new mongoose.Schema(
	{
		course: { type: mongoose.Schema.Types.ObjectId, ref: 'Course', required: true, index: true },
		student: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, index: true },
		completedLectureIds: { type: [mongoose.Schema.Types.ObjectId], default: [] }
	},
	{ timestamps: true }
);

courseProgressSchema.index({ course: 1, student: 1 }, { unique: true });

module.exports = mongoose.model('CourseProgress', courseProgressSchema);