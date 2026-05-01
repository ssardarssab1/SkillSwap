const mongoose = require('mongoose');

const fileSchema = new mongoose.Schema(
  {
    originalName: { type: String, required: true },
    storedName: { type: String, required: true },
    mimeType: { type: String },
    size: { type: Number, min: 0 },
    path: { type: String, required: true },
    url: { type: String, required: true }
  },
  { _id: false }
);

const miniProjectSubmissionSchema = new mongoose.Schema(
  {
    studentId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    courseId: { type: mongoose.Schema.Types.ObjectId, ref: 'Course', required: true, index: true },
    testId: { type: mongoose.Schema.Types.ObjectId, ref: 'Test', required: true, index: true },
    attempt: { type: Number, required: true, min: 1 },
    file: { type: fileSchema, required: true },
    status: {
      type: String,
      enum: ['pending', 'approved', 'rejected'],
      default: 'pending',
      index: true
    },
    submittedAt: { type: Date, default: Date.now, index: true },
    reviewedAt: { type: Date },
    reviewedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User' }
  },
  { timestamps: true }
);

miniProjectSubmissionSchema.index({ studentId: 1, testId: 1, attempt: 1 }, { unique: true });
miniProjectSubmissionSchema.index({ studentId: 1, testId: 1, submittedAt: -1 });

module.exports = mongoose.model('MiniProjectSubmission', miniProjectSubmissionSchema);
