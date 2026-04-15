const mongoose = require('mongoose');

const normalizeMoneyNumber = (value) => {
  if (value === null || value === undefined || value === '') {
    return undefined;
  }

  if (typeof value === 'number') {
    return Number.isFinite(value) ? value : undefined;
  }

  const normalized = Number.parseFloat(String(value).replace(/[^0-9.-]/g, ''));
  return Number.isFinite(normalized) ? normalized : undefined;
};

const normalizeTransactionId = (value) => {
  if (value === null || value === undefined) {
    return undefined;
  }

  const normalized = String(value).trim();
  return normalized ? normalized : undefined;
};

const projectSchema = new mongoose.Schema({
  title: { type: String, required: true },
  description: { type: String },
  companyName: { type: String },
  skills: { type: [String], default: [] },
  createdBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
  assignedMentors: [{ type: mongoose.Schema.Types.ObjectId, ref: 'User' }],
  assignedStudents: [{ type: mongoose.Schema.Types.ObjectId, ref: 'User' }],
  status: { 
    type: String, 
    enum: ['Open', 'Assigned', 'In Progress', 'Submitted', 'Resubmitted', 'Revision Requested', 'Approved', 'Awaiting Payment', 'Approved - Awaiting Payment', 'Payment Confirmed', 'Completed', 'Expired', 'Archived'],
    default: 'Open' 
  },
  deadline: { type: Date },
  budget: { type: Number, min: 0, set: normalizeMoneyNumber },
  pinned: { type: Boolean, default: false },
  archived: { type: Boolean, default: false },
  archivedAt: { type: Date },
  
  // Student submission
  submissions: [
    {
      submittedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
      submissionText: { type: String },
      submissionFiles: [
        {
          fileName: String,
          storedFileName: String,
          fileSize: Number,
          fileType: String,
          filePath: String,
          fileUrl: String,
          uploadedAt: { type: Date, default: Date.now }
        }
      ],
      submittedAt: { type: Date, default: Date.now },
      status: { 
        type: String, 
        enum: ['Pending Review', 'Revisions Required', 'Approved'],
        default: 'Pending Review'
      }
    }
  ],
  
  // Mentor review & feedback
  mentorReview: {
    reviewedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
    feedback: String,
    status: { 
      type: String, 
      enum: ['Pending', 'Approved', 'Revision Requested'],
      default: 'Pending'
    },
    reviewedAt: { type: Date }
  },
  
  // Client payment
  payment: {
    amount: { type: Number, min: 0, set: normalizeMoneyNumber },
    currency: { type: String, default: 'PKR' },
    status: {
      type: String,
      enum: ['Pending', 'Processing', 'Completed', 'Failed', 'Refunded'],
      default: 'Pending'
    },
    paidAt: { type: Date },
    paymentMethod: String,
    provider: String,
    merchantId: String,
    transactionId: {
      type: String,
      set: normalizeTransactionId,
      index: { unique: true, sparse: true }
    },
    billingEmail: String,
    cardLast4: String,
    cardToken: String,
    reference: String,
    expiresAt: { type: Date },
    responseCode: String,
    escrowStatus: {
      type: String,
      enum: ['Held', 'Released'],
      default: 'Held'
    },
    escrowReleasedAt: { type: Date },
    failureReason: String,
    refundedAt: { type: Date }
  },
  
  paymentConfirmedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
  paymentConfirmedAt: { type: Date },
  paymentVerified: { type: Boolean, default: false },
  paymentConfirmedByMentor: { type: Boolean, default: false },
  paymentStatus: {
    type: String,
    enum: ['pending', 'paid', 'confirmed', 'failed'],
    default: 'pending'
  },
  paymentDate: { type: Date },
  transactionId: { type: String, set: normalizeTransactionId },
  paymentLogs: [
    {
      txnId: String,
      amount: { type: Number, min: 0, set: normalizeMoneyNumber },
      status: {
        type: String,
        enum: ['initiated', 'success', 'failed', 'blocked'],
        required: true
      },
      message: { type: String, required: true },
      date: { type: Date, default: Date.now }
    }
  ],
  
  revisionCount: { type: Number, default: 0 },
  
  timeline: [
    {
      event: String,
      date: { type: Date, default: Date.now },
        updatedBy: { type: mongoose.Schema.Types.Mixed }
    }
  ],
  activityLog: [
    {
      action: String,
      description: String,
        user: { type: mongoose.Schema.Types.Mixed },
      timestamp: { type: Date, default: Date.now }
    }
  ],
  notifications: [
    {
      role: { type: String, enum: ['client', 'mentor', 'student', 'all'], default: 'all' },
      title: String,
      message: String,
      createdAt: { type: Date, default: Date.now }
    }
  ],
  
  // Messaging
  messages: [
    {
      sender: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
      senderRole: { type: String, enum: ['client', 'mentor', 'student'] },
      message: String,
      attachment: {
        fileName: String,
        fileSize: Number
      },
      seenBy: [{ type: mongoose.Schema.Types.ObjectId, ref: 'User' }],
      timestamp: { type: Date, default: Date.now }
    }
  ]
}, { timestamps: true });

projectSchema.index({ 'paymentLogs.txnId': 1, 'paymentLogs.date': -1 });
projectSchema.index({ 'paymentLogs.status': 1, 'paymentLogs.date': -1 });

projectSchema.pre('validate', function normalizePaymentFields() {
  this.payment = this.payment || {};

  const normalizedPaymentStatus = (() => {
    const rawStatus = (this.paymentStatus || '').toString().trim().toLowerCase();
    if (rawStatus === 'completed') return 'confirmed';
    if (['pending', 'paid', 'confirmed', 'failed'].includes(rawStatus)) return rawStatus;
    if (this.paymentConfirmedByMentor === true) return 'confirmed';
    if (this.status === 'Completed') return 'confirmed';
    if (this.paymentVerified === true) return 'confirmed';
    if (this.payment?.status === 'Completed') return 'paid';
    if (['Failed', 'Refunded'].includes(this.payment?.status)) return 'failed';
    return 'pending';
  })();

  this.paymentStatus = normalizedPaymentStatus;
  this.paymentVerified = normalizedPaymentStatus === 'confirmed';
  this.paymentConfirmedByMentor =
    normalizedPaymentStatus === 'confirmed' ? true : Boolean(this.paymentConfirmedByMentor);
  this.payment.transactionId = normalizeTransactionId(this.payment.transactionId);
  this.transactionId = this.payment.transactionId || normalizeTransactionId(this.transactionId);
  this.paymentDate =
    ['paid', 'confirmed'].includes(normalizedPaymentStatus)
      ? this.payment?.paidAt || this.paymentDate || null
      : null;
  this.budget = normalizeMoneyNumber(this.budget) ?? this.budget;
  this.payment.amount = normalizeMoneyNumber(this.payment?.amount ?? this.budget) ?? this.payment?.amount;

  if (this.status === 'Completed' && normalizedPaymentStatus !== 'confirmed') {
    throw new Error('Project status cannot be Completed unless paymentStatus is confirmed');
  }
});

module.exports = mongoose.model('Project', projectSchema);

