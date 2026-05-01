const mongoose = require('mongoose');

const answerSchema = new mongoose.Schema(
  {
    questionId: { type: mongoose.Schema.Types.ObjectId, required: true },
    answer: { type: String, default: '', trim: true }
  },
  { _id: false }
);

const testResultSchema = new mongoose.Schema(
  {
    studentId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    courseId: { type: mongoose.Schema.Types.ObjectId, ref: 'Course', required: true, index: true },
    testId: { type: mongoose.Schema.Types.ObjectId, ref: 'Test', required: true, index: true },
    attempt: { type: Number, required: true, min: 1, default: 1 },
    score: { type: Number, required: true, min: 0, default: 0 },
    totalQuestions: { type: Number, required: true, min: 0, default: 0 },
    percent: { type: Number, required: true, min: 0, max: 100, default: 0 },
    passed: { type: Boolean, required: true, default: false },
    answers: { type: [answerSchema], default: [] },
    submittedAt: { type: Date, required: true, default: Date.now }
  },
  { timestamps: true }
);

testResultSchema.index({ studentId: 1, testId: 1, attempt: 1 }, { unique: true });
testResultSchema.index({ studentId: 1, courseId: 1, passed: 1, submittedAt: -1 });

module.exports = mongoose.model('TestResult', testResultSchema);
