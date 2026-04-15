const mongoose = require('mongoose');
const Project = require('../models/Project');
const { getJazzcashConfig } = require('../config/env');
const { verifySecureHash } = require('../utils/jazzcash');

const PAYMENT_STATUS = {
  PENDING: 'pending',
  PAID: 'paid',
  CONFIRMED: 'confirmed',
  FAILED: 'failed'
};

const PAYMENT_LOG_STATUS = {
  INITIATED: 'initiated',
  SUCCESS: 'success',
  FAILED: 'failed',
  BLOCKED: 'blocked'
};

const AWAITING_PAYMENT_STATUSES = [
  'Approved',
  'Awaiting Payment',
  'Approved - Awaiting Payment',
  'Payment Confirmed'
];

const createHttpError = (status, message, details = {}) => {
  const error = new Error(message);
  error.status = status;
  Object.assign(error, details);
  return error;
};

const isObjectIdLike = (value) =>
  typeof value === 'string' && mongoose.Types.ObjectId.isValid(value);

const normalizeTransactionId = (value) => {
  if (value === null || value === undefined) {
    return undefined;
  }

  const normalized = String(value).trim();
  return normalized ? normalized : undefined;
};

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

const normalizePaymentStatus = (value) => {
  const normalized = (value || '').toString().trim().toLowerCase();
  if (normalized === 'completed') return PAYMENT_STATUS.CONFIRMED;
  if (Object.values(PAYMENT_STATUS).includes(normalized)) return normalized;
  return '';
};

const buildPaymentLog = ({
  txnId = '',
  amount,
  status,
  message
}) => ({
  txnId: normalizeTransactionId(txnId) || '',
  amount: normalizeMoneyNumber(amount) ?? 0,
  status,
  message,
  date: new Date()
});

const buildTimelineEntry = (event, updatedBy) => ({
  event,
  date: new Date(),
  updatedBy
});

const buildActivityLog = (action, description, user) => ({
  action,
  description,
  user,
  timestamp: new Date()
});

const buildPaymentNotifications = (projectTitle, source) => ([
  {
    role: 'client',
    title: 'Payment Successful',
    message: `Payment for "${projectTitle}" was recorded successfully and is waiting for mentor confirmation.`,
    createdAt: new Date()
  },
  {
    role: 'mentor',
    title: 'Client Paid',
    message: `${source} recorded client payment for "${projectTitle}". Please confirm receipt to unlock the final files.`,
    createdAt: new Date()
  }
]);

const buildConfirmationNotifications = (projectTitle, source) => ([
  {
    role: 'client',
    title: 'Payment Confirmed',
    message: `Your payment for "${projectTitle}" was confirmed by the mentor and the final files are now unlocked.`,
    createdAt: new Date()
  },
  {
    role: 'student',
    title: 'Project Completed',
    message: `${source} confirmed the payment for "${projectTitle}" and marked the project as completed.`,
    createdAt: new Date()
  }
]);

const createTransactionId = () => {
  const timestamp = Date.now().toString(36).toUpperCase();
  const random = Math.random().toString(36).slice(2, 8).toUpperCase();
  return `TXN-${timestamp}-${random}`;
};

const getBudgetAmount = (project) =>
  normalizeMoneyNumber(project?.budget ?? project?.payment?.amount);

const getEffectivePaymentStatus = (project) => {
  const stored = normalizePaymentStatus(project?.paymentStatus);
  if (stored) {
    return stored;
  }

  if (project?.paymentConfirmedByMentor === true) {
    return PAYMENT_STATUS.CONFIRMED;
  }

  if (project?.status === 'Completed' || project?.paymentVerified === true) {
    return PAYMENT_STATUS.CONFIRMED;
  }

  if (project?.payment?.status === 'Completed') {
    return PAYMENT_STATUS.PAID;
  }

  if (['Failed', 'Refunded'].includes(project?.payment?.status)) {
    return PAYMENT_STATUS.FAILED;
  }

  return PAYMENT_STATUS.PENDING;
};

const syncPaymentSnapshot = (project) => {
  if (!project) return project;

  const paymentStatus = getEffectivePaymentStatus(project);
  project.paymentStatus = paymentStatus;
  project.paymentVerified = paymentStatus === PAYMENT_STATUS.CONFIRMED;
  project.paymentConfirmedByMentor =
    paymentStatus === PAYMENT_STATUS.CONFIRMED
      ? true
      : Boolean(project.paymentConfirmedByMentor);
  project.paymentDate =
    [PAYMENT_STATUS.PAID, PAYMENT_STATUS.CONFIRMED].includes(paymentStatus)
      ? project.payment?.paidAt || project.paymentDate || null
      : null;
  project.transactionId =
    normalizeTransactionId(project.payment?.transactionId) ||
    normalizeTransactionId(project.transactionId);

  if (project.payment) {
    project.payment.amount = normalizeMoneyNumber(project.payment.amount ?? project.budget);
    project.payment.transactionId = normalizeTransactionId(project.payment.transactionId);
  }

  return project;
};

const hasVerifiedPayment = (project) =>
  getEffectivePaymentStatus(project) === PAYMENT_STATUS.CONFIRMED;

const isAwaitingClientPayment = (status) => AWAITING_PAYMENT_STATUSES.includes(status);

const resolvePaymentProvider = (paymentMethod, explicitProvider) => {
  const providerMap = {
    credit_card: 'Demo Card Gateway',
    debit_card: 'Demo Card Gateway',
    bank_transfer: 'Demo Bank Transfer',
    digital_wallet: 'Demo Wallet',
    jazzcash_easypaisa: 'Demo Wallet'
  };

  return explicitProvider || providerMap[paymentMethod] || 'Gateway';
};

const appendPaymentLog = async (projectId, logOptions) =>
  Project.findByIdAndUpdate(
    projectId,
    { $push: { paymentLogs: buildPaymentLog(logOptions) } },
    { new: true }
  );

const logPaymentAttempt = (project, logOptions) => {
  if (!project.paymentLogs) {
    project.paymentLogs = [];
  }

  project.paymentLogs.push(buildPaymentLog(logOptions));
  return project;
};

const ensureUniqueTransactionId = async (txnId, excludeProjectId) => {
  if (!txnId) return;

  const duplicate = await Project.findOne({
    _id: { $ne: excludeProjectId },
    $or: [
      { 'payment.transactionId': txnId },
      { transactionId: txnId }
    ]
  }).select('_id');

  if (duplicate) {
    throw createHttpError(409, 'Duplicate transaction id detected', {
      code: 'DUPLICATE_TRANSACTION_ID'
    });
  }
};

const createUniqueTransactionId = async () => {
  for (let attempt = 0; attempt < 5; attempt += 1) {
    const txnId = createTransactionId();
    const exists = await Project.exists({
      $or: [
        { 'payment.transactionId': txnId },
        { transactionId: txnId }
      ]
    });
    if (!exists) {
      return txnId;
    }
  }

  throw createHttpError(500, 'Could not generate a unique transaction id');
};

const getPaymentDetails = (project) => {
  syncPaymentSnapshot(project);

  return {
    projectId: project._id,
    amount: getBudgetAmount(project) ?? null,
    currency: project.payment?.currency || 'PKR',
    paymentStatus: project.paymentStatus || PAYMENT_STATUS.PENDING,
    paymentDate: project.paymentDate || null,
    transactionId: normalizeTransactionId(project.transactionId) || '',
    paymentMethod: project.payment?.paymentMethod || '',
    provider: project.payment?.provider || '',
    status: project.status,
    mentorApproved: project.mentorReview?.status === 'Approved',
    paymentConfirmedByMentor: Boolean(project.paymentConfirmedByMentor),
    filesUnlocked: project.paymentStatus === PAYMENT_STATUS.CONFIRMED
  };
};

const getPaymentErrorStatus = (error) => error?.status || 500;

const markProjectAwaitingPayment = (project, updatedBy) => {
  if (!project.payment) {
    project.payment = {};
  }

  project.status = 'Approved - Awaiting Payment';
  project.paymentStatus = PAYMENT_STATUS.PENDING;
  project.paymentVerified = false;
  project.paymentConfirmedByMentor = false;
  project.payment.amount = getBudgetAmount(project);
  project.payment.currency = project.payment.currency || 'PKR';
  project.payment.status = 'Pending';
  project.payment.paidAt = null;
  project.payment.paymentMethod = '';
  project.payment.provider = '';
  project.payment.transactionId = undefined;
  project.payment.billingEmail = '';
  project.payment.cardLast4 = '';
  project.payment.cardToken = '';
  project.payment.reference = '';
  project.payment.expiresAt = null;
  project.payment.responseCode = '';
  project.payment.failureReason = '';
  project.payment.escrowStatus = 'Held';
  project.payment.escrowReleasedAt = null;
  project.payment.refundedAt = null;
  project.paymentConfirmedAt = null;
  project.paymentConfirmedBy = null;
  project.paymentDate = null;
  project.transactionId = undefined;

  logPaymentAttempt(project, {
    txnId: '',
    amount: getBudgetAmount(project),
    status: PAYMENT_LOG_STATUS.BLOCKED,
    message: `Payment is now required for project delivery after mentor approval by ${updatedBy || 'system'}`
  });

  return syncPaymentSnapshot(project);
};

const initiatePayment = async ({
  projectId,
  paymentMethod,
  paymentProvider,
  billingEmail,
  paymentReference,
  expiresAt,
  transactionId,
  actor = 'System',
  source = 'payment initiation'
}) => {
  const project = await Project.findById(projectId);
  if (!project) {
    throw createHttpError(404, 'Project not found');
  }

  syncPaymentSnapshot(project);

  const amount = getBudgetAmount(project);
  if (amount === undefined) {
    await appendPaymentLog(projectId, {
      txnId: transactionId,
      amount: 0,
      status: PAYMENT_LOG_STATUS.BLOCKED,
      message: `${source} blocked because the project amount is missing`
    });
    throw createHttpError(400, 'Project amount is not set');
  }

  if ([PAYMENT_STATUS.PAID, PAYMENT_STATUS.CONFIRMED].includes(project.paymentStatus)) {
    const current = await appendPaymentLog(projectId, {
      txnId: transactionId || project.payment?.transactionId,
      amount,
      status: PAYMENT_LOG_STATUS.BLOCKED,
      message: `${source} ignored because payment is already recorded`
    });
    return { project: syncPaymentSnapshot(current), alreadyPaid: true };
  }

  if (!isAwaitingClientPayment(project.status)) {
    await appendPaymentLog(projectId, {
      txnId: transactionId || project.payment?.transactionId,
      amount,
      status: PAYMENT_LOG_STATUS.BLOCKED,
      message: `${source} blocked because payment is not available in the current workflow state`
    });
    throw createHttpError(400, 'Project must be approved before payment can be completed');
  }

  const txnId = normalizeTransactionId(transactionId) || await createUniqueTransactionId();
  await ensureUniqueTransactionId(txnId, projectId);

  const update = {
    $set: {
      paymentStatus: PAYMENT_STATUS.PENDING,
      paymentVerified: false,
      paymentDate: null,
      transactionId: txnId,
      status: 'Approved - Awaiting Payment',
      'payment.amount': amount,
      'payment.currency': project.payment?.currency || 'PKR',
      'payment.status': paymentMethod === 'jazzcash_easypaisa' ? 'Processing' : 'Pending',
      'payment.paidAt': null,
      'payment.paymentMethod': paymentMethod,
      'payment.provider': resolvePaymentProvider(paymentMethod, paymentProvider),
      'payment.transactionId': txnId,
      'payment.billingEmail': billingEmail || project.payment?.billingEmail || '',
      'payment.reference': paymentReference || '',
      'payment.expiresAt': expiresAt || null,
      'payment.responseCode': '',
      'payment.failureReason': '',
      'payment.escrowStatus': 'Held',
      'payment.escrowReleasedAt': null,
      paymentConfirmedByMentor: false,
      paymentConfirmedAt: null,
      paymentConfirmedBy: null
    },
    $push: {
      paymentLogs: buildPaymentLog({
        txnId,
        amount,
        status: PAYMENT_LOG_STATUS.INITIATED,
        message: `${source} initiated by ${actor}`
      })
    }
  };

  const updatedProject = await Project.findOneAndUpdate(
    { _id: projectId, paymentStatus: { $nin: [PAYMENT_STATUS.PAID, PAYMENT_STATUS.CONFIRMED] } },
    update,
    { new: true }
  );

  if (!updatedProject) {
    const currentProject = await Project.findById(projectId);
    if (
      currentProject &&
      [PAYMENT_STATUS.PAID, PAYMENT_STATUS.CONFIRMED].includes(currentProject.paymentStatus)
    ) {
      return { project: syncPaymentSnapshot(currentProject), alreadyPaid: true };
    }
    throw createHttpError(409, 'Payment state changed while the request was being processed');
  }

  return { project: syncPaymentSnapshot(updatedProject), transactionId: txnId, amount };
};

const markPaymentPaid = async ({
  project,
  txnId,
  amount,
  paymentMethod,
  paymentProvider,
  paymentReference,
  billingEmail,
  cardLast4,
  responseCode,
  merchantId,
  cardToken,
  actor = 'System',
  source = 'payment',
  enforceUniqueTransactionId = true
}) => {
  if (enforceUniqueTransactionId) {
    await ensureUniqueTransactionId(txnId, project._id);
  }

  const paidAt = new Date();
  const update = {
    $set: {
      paymentStatus: PAYMENT_STATUS.PAID,
      paymentVerified: false,
      paymentConfirmedByMentor: false,
      paymentDate: paidAt,
      transactionId: txnId,
      status:
        project.status === 'Approved'
          ? 'Approved'
          : project.status === 'Awaiting Payment'
            ? 'Awaiting Payment'
            : 'Approved - Awaiting Payment',
      'payment.amount': amount,
      'payment.currency': project.payment?.currency || 'PKR',
      'payment.status': 'Completed',
      'payment.paidAt': paidAt,
      'payment.paymentMethod': paymentMethod || project.payment?.paymentMethod || '',
      'payment.provider': resolvePaymentProvider(paymentMethod, paymentProvider || project.payment?.provider),
      'payment.transactionId': txnId,
      'payment.billingEmail': billingEmail || project.payment?.billingEmail || '',
      'payment.cardLast4': cardLast4 || project.payment?.cardLast4 || '',
      'payment.reference': paymentReference || project.payment?.reference || '',
      'payment.expiresAt': null,
      'payment.responseCode': responseCode || '000',
      'payment.merchantId': merchantId || project.payment?.merchantId || '',
      'payment.cardToken': cardToken || project.payment?.cardToken || '',
      'payment.failureReason': '',
      'payment.escrowStatus': 'Held',
      'payment.escrowReleasedAt': null,
      paymentConfirmedAt: null,
      paymentConfirmedBy: null
    },
    $push: {
      paymentLogs: buildPaymentLog({
        txnId,
        amount,
        status: PAYMENT_LOG_STATUS.SUCCESS,
        message: `${source} marked the payment as paid`
      }),
      timeline: buildTimelineEntry('Client Paid', actor),
      activityLog: buildActivityLog(
        'Payment',
        `${source} completed payment processing and is waiting for mentor confirmation`,
        actor
      ),
      notifications: { $each: buildPaymentNotifications(project.title || 'Project', source) }
    }
  };

  const updatedProject = await Project.findOneAndUpdate(
    { _id: project._id, paymentStatus: { $nin: [PAYMENT_STATUS.PAID, PAYMENT_STATUS.CONFIRMED] } },
    update,
    { new: true }
  );

  if (!updatedProject) {
    const currentProject = await Project.findById(project._id);
    if (
      currentProject &&
      [PAYMENT_STATUS.PAID, PAYMENT_STATUS.CONFIRMED].includes(currentProject.paymentStatus)
    ) {
      await appendPaymentLog(project._id, {
        txnId,
        amount,
        status: PAYMENT_LOG_STATUS.BLOCKED,
        message: `${source} duplicate callback ignored because the project is already paid`
      });
      return { project: syncPaymentSnapshot(await Project.findById(project._id)), alreadyPaid: true };
    }

    throw createHttpError(409, 'Payment could not be completed atomically');
  }

  return { project: syncPaymentSnapshot(updatedProject), alreadyPaid: false };
};

const failPayment = async ({
  projectId,
  txnId,
  amount,
  message,
  paymentMethod,
  paymentProvider,
  paymentReference,
  responseCode,
  actor = 'System',
  source = 'payment'
}) => {
  const project = await Project.findById(projectId);
  if (!project) {
    throw createHttpError(404, 'Project not found');
  }

  syncPaymentSnapshot(project);
  const normalizedAmount = normalizeMoneyNumber(amount) ?? getBudgetAmount(project) ?? 0;

  if ([PAYMENT_STATUS.PAID, PAYMENT_STATUS.CONFIRMED].includes(project.paymentStatus)) {
    const blockedProject = await appendPaymentLog(projectId, {
      txnId: txnId || project.payment?.transactionId,
      amount: normalizedAmount,
      status: PAYMENT_LOG_STATUS.BLOCKED,
      message: `${source} failure ignored because payment is already recorded`
    });
    return { project: syncPaymentSnapshot(blockedProject), alreadyPaid: true };
  }

  const updatedProject = await Project.findOneAndUpdate(
    { _id: projectId, paymentStatus: { $nin: [PAYMENT_STATUS.PAID, PAYMENT_STATUS.CONFIRMED] } },
    {
      $set: {
        paymentStatus: PAYMENT_STATUS.FAILED,
        paymentVerified: false,
        paymentConfirmedByMentor: false,
        paymentDate: null,
        transactionId:
          normalizeTransactionId(txnId) ||
          normalizeTransactionId(project.payment?.transactionId),
        status: 'Approved - Awaiting Payment',
        'payment.amount': normalizedAmount,
        'payment.status': 'Failed',
        'payment.paymentMethod': paymentMethod || project.payment?.paymentMethod || '',
        'payment.provider': resolvePaymentProvider(paymentMethod, paymentProvider || project.payment?.provider),
        'payment.transactionId':
          normalizeTransactionId(txnId) ||
          normalizeTransactionId(project.payment?.transactionId),
        'payment.reference': paymentReference || project.payment?.reference || '',
        'payment.responseCode': responseCode || project.payment?.responseCode || '',
        'payment.failureReason': message,
        'payment.escrowStatus': 'Held',
        'payment.escrowReleasedAt': null
      },
      $push: {
        paymentLogs: buildPaymentLog({
          txnId: txnId || project.payment?.transactionId,
          amount: normalizedAmount,
          status: PAYMENT_LOG_STATUS.FAILED,
          message: `${source} failed: ${message}`
        })
      }
    },
    { new: true }
  );

  return { project: syncPaymentSnapshot(updatedProject), alreadyPaid: false };
};

const verifyCallbackAmount = (payloadAmount, projectBudget) => {
  if (payloadAmount === null || payloadAmount === undefined || payloadAmount === '') {
    return false;
  }

  const parsedBudget = normalizeMoneyNumber(projectBudget);
  if (parsedBudget === undefined) {
    return false;
  }

  const numericPayload = Number.parseFloat(String(payloadAmount));
  if (!Number.isFinite(numericPayload)) {
    return false;
  }

  const normalizedPayload =
    Number.isInteger(numericPayload) && numericPayload > parsedBudget
      ? numericPayload / 100
      : numericPayload;

  return Math.abs(normalizedPayload - parsedBudget) < 0.0001;
};

const verifyJazzCashPayment = async ({
  projectId,
  payload,
  hashKey = getJazzcashConfig().hashKey,
  merchantId = getJazzcashConfig().merchantId
}) => {
  const project = await Project.findById(projectId);
  if (!project) {
    throw createHttpError(404, 'Project not found');
  }

  syncPaymentSnapshot(project);

  if (!merchantId) {
    await appendPaymentLog(projectId, {
      txnId: payload.pp_TxnRefNo,
      amount: getBudgetAmount(project) ?? 0,
      status: PAYMENT_LOG_STATUS.BLOCKED,
      message: 'JazzCash callback blocked because merchant id is not configured on the server'
    });
    throw createHttpError(500, 'JazzCash merchant id is not configured');
  }

  const txnId = normalizeTransactionId(payload.pp_TxnRefNo);
  const callbackAmount = payload.pp_Amount;
  const budgetAmount = getBudgetAmount(project) ?? 0;

  if ([PAYMENT_STATUS.PAID, PAYMENT_STATUS.CONFIRMED].includes(project.paymentStatus)) {
    const updatedProject = await appendPaymentLog(projectId, {
      txnId: txnId || project.payment?.transactionId,
      amount: budgetAmount,
      status: PAYMENT_LOG_STATUS.BLOCKED,
      message: 'Duplicate paid JazzCash callback ignored'
    });
    return { project: syncPaymentSnapshot(updatedProject), alreadyPaid: true };
  }

  if (!txnId) {
    return failPayment({
      projectId,
      amount: budgetAmount,
      message: 'JazzCash callback missing transaction id',
      paymentMethod: 'jazzcash_easypaisa',
      paymentProvider: 'JazzCash',
      actor: 'JazzCash',
      source: 'JazzCash callback'
    });
  }

  if (project.payment?.transactionId && project.payment.transactionId !== txnId) {
    return failPayment({
      projectId,
      txnId,
      amount: budgetAmount,
      message: 'JazzCash transaction id did not match the initiated payment',
      paymentMethod: 'jazzcash_easypaisa',
      paymentProvider: 'JazzCash',
      paymentReference: payload.pp_BillReference,
      responseCode: payload.pp_ResponseCode,
      actor: 'JazzCash',
      source: 'JazzCash callback'
    });
  }

  if (merchantId && payload.pp_MerchantID !== merchantId) {
    return failPayment({
      projectId,
      txnId,
      amount: budgetAmount,
      message: 'JazzCash merchant id verification failed',
      paymentMethod: 'jazzcash_easypaisa',
      paymentProvider: 'JazzCash',
      paymentReference: payload.pp_BillReference,
      responseCode: payload.pp_ResponseCode,
      actor: 'JazzCash',
      source: 'JazzCash callback'
    });
  }

  if (payload.pp_ResponseCode !== '000') {
    return failPayment({
      projectId,
      txnId,
      amount: budgetAmount,
      message: payload.pp_ResponseMessage || 'JazzCash reported a failed payment',
      paymentMethod: 'jazzcash_easypaisa',
      paymentProvider: 'JazzCash',
      paymentReference: payload.pp_BillReference,
      responseCode: payload.pp_ResponseCode,
      actor: 'JazzCash',
      source: 'JazzCash callback'
    });
  }

  if (!verifyCallbackAmount(callbackAmount, budgetAmount)) {
    return failPayment({
      projectId,
      txnId,
      amount: budgetAmount,
      message: 'JazzCash amount verification failed',
      paymentMethod: 'jazzcash_easypaisa',
      paymentProvider: 'JazzCash',
      paymentReference: payload.pp_BillReference,
      responseCode: payload.pp_ResponseCode,
      actor: 'JazzCash',
      source: 'JazzCash callback'
    });
  }

  if (project.payment?.expiresAt && new Date(project.payment.expiresAt) < new Date()) {
    return failPayment({
      projectId,
      txnId,
      amount: budgetAmount,
      message: 'JazzCash payment expired before callback completion',
      paymentMethod: 'jazzcash_easypaisa',
      paymentProvider: 'JazzCash',
      paymentReference: payload.pp_BillReference,
      responseCode: payload.pp_ResponseCode,
      actor: 'JazzCash',
      source: 'JazzCash callback'
    });
  }

  if (payload.pp_SecureHash) {
    if (!hashKey || !verifySecureHash(payload, hashKey)) {
      return failPayment({
        projectId,
        txnId,
        amount: budgetAmount,
        message: 'JazzCash secure hash verification failed',
        paymentMethod: 'jazzcash_easypaisa',
        paymentProvider: 'JazzCash',
        paymentReference: payload.pp_BillReference,
        responseCode: payload.pp_ResponseCode,
        actor: 'JazzCash',
        source: 'JazzCash callback'
      });
    }
  }

  try {
    await ensureUniqueTransactionId(txnId, project._id);
  } catch (error) {
    return failPayment({
      projectId,
      txnId,
      amount: budgetAmount,
      message: error.message,
      paymentMethod: 'jazzcash_easypaisa',
      paymentProvider: 'JazzCash',
      paymentReference: payload.pp_BillReference,
      responseCode: payload.pp_ResponseCode,
      actor: 'JazzCash',
      source: 'JazzCash callback'
    });
  }

  return markPaymentPaid({
    project,
    txnId,
    amount: budgetAmount,
    paymentMethod: 'jazzcash_easypaisa',
    paymentProvider: 'JazzCash',
    paymentReference: payload.pp_BillReference,
    responseCode: payload.pp_ResponseCode,
    merchantId: payload.pp_MerchantID,
    cardToken: payload.pp_TokenizedCardNumber,
    actor: 'JazzCash',
    source: 'JazzCash callback',
    enforceUniqueTransactionId: false
  });
};

const completeManualPayment = async ({
  projectId,
  paymentMethod,
  paymentProvider,
  billingEmail,
  cardLast4,
  paymentReference,
  actor
}) => {
  const { project, alreadyPaid, amount } = await initiatePayment({
    projectId,
    paymentMethod,
    paymentProvider,
    billingEmail,
    paymentReference,
    actor,
    source: 'Manual payment'
  });

  if (alreadyPaid) {
    return { project, alreadyPaid: true };
  }

  return markPaymentPaid({
    project,
    txnId: project.payment?.transactionId,
    amount,
    paymentMethod,
    paymentProvider,
    paymentReference,
    billingEmail,
    cardLast4,
    actor,
    source: 'Manual payment'
  });
};

const finalizeProjectCompletion = async ({ projectId, updatedBy }) => {
  const project = await Project.findById(projectId);
  if (!project) {
    throw createHttpError(404, 'Project not found');
  }

  syncPaymentSnapshot(project);
  if (project.paymentStatus === PAYMENT_STATUS.CONFIRMED || project.status === 'Completed') {
    return syncPaymentSnapshot(project);
  }

  if (project.paymentStatus !== PAYMENT_STATUS.PAID) {
    throw createHttpError(400, 'paymentStatus must be paid before the mentor can confirm it');
  }

  const finalizedAt = new Date();
  const update = {
    $set: {
      paymentStatus: PAYMENT_STATUS.CONFIRMED,
      status: 'Completed',
      paymentVerified: true,
      paymentConfirmedByMentor: true,
      paymentConfirmedAt: finalizedAt,
      'payment.escrowStatus': 'Released',
      'payment.escrowReleasedAt': finalizedAt
    },
    $push: {
      paymentLogs: buildPaymentLog({
        txnId: normalizeTransactionId(project.transactionId) || project.payment?.transactionId,
        amount: getBudgetAmount(project) ?? 0,
        status: PAYMENT_LOG_STATUS.SUCCESS,
        message: 'Mentor confirmed payment and completed the project'
      }),
      timeline: buildTimelineEntry('Mentor Confirmed Payment', updatedBy),
      activityLog: buildActivityLog(
        'Payment Confirmation',
        'The mentor confirmed the payment and marked the project as completed',
        updatedBy
      ),
      notifications: { $each: buildConfirmationNotifications(project.title || 'Project', 'Mentor confirmation') }
    }
  };

  if (isObjectIdLike(updatedBy)) {
    update.$set.paymentConfirmedBy = updatedBy;
  }

  const updatedProject = await Project.findByIdAndUpdate(projectId, update, { new: true });
  return syncPaymentSnapshot(updatedProject);
};

module.exports = {
  PAYMENT_LOG_STATUS,
  PAYMENT_STATUS,
  appendPaymentLog,
  completeManualPayment,
  createTransactionId,
  createUniqueTransactionId,
  failPayment,
  finalizeProjectCompletion,
  getBudgetAmount,
  getPaymentErrorStatus,
  getEffectivePaymentStatus,
  getPaymentDetails,
  hasVerifiedPayment,
  initiatePayment,
  isAwaitingClientPayment,
  logPaymentAttempt,
  markProjectAwaitingPayment,
  normalizeMoneyNumber,
  normalizeTransactionId,
  resolvePaymentProvider,
  syncPaymentSnapshot,
  verifyJazzCashPayment
};
