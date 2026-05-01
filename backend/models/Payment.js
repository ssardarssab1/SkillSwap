const mongoose = require('mongoose');

const paymentSchema = new mongoose.Schema(
  {
    studentId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
      index: true
    },
    courseId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Course',
      required: true,
      index: true
    },
    transactionId: {
      type: String,
      required: true,
      trim: true,
      index: true
    },
    status: {
      type: String,
      enum: ['pending', 'confirmed'],
      default: 'pending',
      index: true
    },
    createdAt: { type: Date, default: Date.now },
    confirmedAt: { type: Date, default: null }
  },
  {
    minimize: true
  }
);

paymentSchema.index({ studentId: 1, courseId: 1, status: 1 });
paymentSchema.index({ courseId: 1, status: 1, createdAt: -1 });

module.exports = mongoose.model('Payment', paymentSchema);
