const Project = require('../models/Project');
const {
  appendPaymentLog,
  completeManualPayment,
  finalizeProjectCompletion,
  getPaymentDetails,
  getPaymentErrorStatus,
  initiatePayment,
  normalizeMoneyNumber,
  PAYMENT_LOG_STATUS,
  verifyJazzCashPayment
} = require('../services/paymentService');
const {
  env,
  getJazzcashConfig,
  resolveFrontendBaseUrl,
  resolveJazzCashReturnUrl
} = require('../config/env');
const { buildSecureHash, formatDateTime } = require('../utils/jazzcash');

const hasPlaceholderJazzCashConfig = (configValues) =>
  configValues.some((value) => !value || /^YOUR_/i.test(String(value).trim()));

const fetchPaymentResponseProject = async (projectId) =>
  Project.findById(projectId)
    .populate('createdBy', 'name email')
    .populate('assignedMentors', 'name email expertise')
    .populate('assignedStudents', 'name email');

const normalizeDemoPaymentMethod = (paymentMethod) =>
  paymentMethod === 'jazzcash_easypaisa' ? 'digital_wallet' : paymentMethod;

const sendPaymentError = (res, error) => {
  const status = getPaymentErrorStatus(error);

  console.error('[payment] request failed', {
    status,
    message: error.message
  });

  return res.status(status).json({
    success: false,
    message: status >= 500 ? 'Server error' : error.message
  });
};

const getProjectPayment = async (req, res) => {
  try {
    const paymentDetails = getPaymentDetails(req.project);
    console.log('[payment] details requested', {
      projectId: req.project._id.toString(),
      paymentStatus: paymentDetails.paymentStatus,
      status: paymentDetails.status,
      filesUnlocked: paymentDetails.filesUnlocked
    });
    res.json(paymentDetails);
  } catch (error) {
    sendPaymentError(res, error);
  }
};

const payProjectManually = async (req, res) => {
  try {
    const {
      paymentMethod: requestedPaymentMethod,
      billingEmail,
      cardLast4,
      paymentProvider,
      paymentReference
    } = req.body;
    const paymentMethod = normalizeDemoPaymentMethod(requestedPaymentMethod);

    console.log('[payment] demo payment request received', {
      projectId: req.project._id.toString(),
      userId: req.user.id,
      projectStatus: req.project.status,
      paymentStatus: req.project.paymentStatus,
      paymentMethod,
      billingEmail: billingEmail || '',
      paymentReference: paymentReference || ''
    });

    if (!paymentMethod) {
      await appendPaymentLog(req.project._id, {
        txnId: req.project.payment?.transactionId,
        amount: req.project.budget,
        status: PAYMENT_LOG_STATUS.BLOCKED,
        message: `Manual payment blocked because no payment method was provided by ${req.user.id}`
      });
      return res.status(400).json({ success: false, message: 'Payment method is required' });
    }

    const { project, alreadyPaid } = await completeManualPayment({
      projectId: req.project._id,
      paymentMethod,
      paymentProvider,
      billingEmail,
      cardLast4,
      paymentReference,
      actor: req.user.id
    });

    if (alreadyPaid) {
      return res.status(400).json({ success: false, message: 'Payment already completed' });
    }

    const responseProject = await fetchPaymentResponseProject(project._id);
    const paymentDetails = getPaymentDetails(responseProject);

    console.log('[payment] demo payment completed', {
      projectId: responseProject._id.toString(),
      status: responseProject.status,
      paymentStatus: responseProject.paymentStatus,
      transactionId: responseProject.transactionId || responseProject.payment?.transactionId || ''
    });

    res.json({
      success: true,
      message: 'Payment completed successfully',
      project: responseProject,
      payment: paymentDetails
    });
  } catch (error) {
    sendPaymentError(res, error);
  }
};

const confirmProjectPayment = async (req, res) => {
  try {
    const isAssignedMentor = (req.project.assignedMentors || []).some(
      (mentorId) => String(mentorId) === req.user.id
    );

    if (!isAssignedMentor) {
      return res.status(403).json({ success: false, message: 'Not assigned to this project' });
    }

    console.log('[payment] mentor confirmation request received', {
      projectId: req.project._id.toString(),
      userId: req.user.id,
      paymentStatus: req.project.paymentStatus,
      projectStatus: req.project.status
    });

    const project = await finalizeProjectCompletion({
      projectId: req.project._id,
      updatedBy: req.user.id
    });

    const responseProject = await fetchPaymentResponseProject(project._id);
    const paymentDetails = getPaymentDetails(responseProject);

    console.log('[payment] mentor confirmation completed', {
      projectId: responseProject._id.toString(),
      paymentStatus: responseProject.paymentStatus,
      projectStatus: responseProject.status
    });

    return res.json({
      success: true,
      message: 'Payment confirmed successfully',
      project: responseProject,
      payment: paymentDetails
    });
  } catch (error) {
    return sendPaymentError(res, error);
  }
};

const initiateJazzCashCheckout = async (req, res) => {
  try {
    const { billingEmail } = req.body;
    const jazzcash = getJazzcashConfig();

    if (
      hasPlaceholderJazzCashConfig([
        jazzcash.merchantId,
        jazzcash.password,
        jazzcash.hashKey
      ])
    ) {
      await appendPaymentLog(req.project._id, {
        txnId: req.project.payment?.transactionId,
        amount: req.project.budget,
        status: PAYMENT_LOG_STATUS.BLOCKED,
        message: `JazzCash initiate blocked for ${req.user.id} because gateway credentials are missing`
      });
      return res.status(500).json({
        message: 'JazzCash sandbox credentials are missing or still set to placeholder values'
      });
    }

    const txnDateTime = formatDateTime();
    const expiryDate = new Date();
    expiryDate.setMinutes(expiryDate.getMinutes() + 30);
    const transactionId = `T${Date.now()}`;
    const paymentReference = `Project-${req.project._id}`;

    const { amount, alreadyPaid } = await initiatePayment({
      projectId: req.project._id,
      paymentMethod: 'jazzcash_easypaisa',
      paymentProvider: 'JazzCash',
      billingEmail,
      paymentReference,
      expiresAt: expiryDate,
      transactionId,
      actor: req.user.id,
      source: 'JazzCash initiate'
    });

    if (alreadyPaid) {
      return res.status(400).json({ message: 'Payment already verified' });
    }

    const normalizedAmount = normalizeMoneyNumber(amount);
    if (normalizedAmount === undefined) {
      return res.status(400).json({ message: 'Project amount is not set' });
    }

    const payload = {
      pp_Version: jazzcash.version,
      pp_TxnType: 'MWALLET',
      pp_Language: jazzcash.language,
      pp_MerchantID: jazzcash.merchantId,
      pp_Password: jazzcash.password,
      pp_TxnRefNo: transactionId,
      pp_Amount: Math.round(normalizedAmount * 100),
      pp_TxnCurrency: 'PKR',
      pp_TxnDateTime: txnDateTime,
      pp_TxnExpiryDateTime: formatDateTime(expiryDate),
      pp_IsRegisteredCustomer: 'No',
      pp_BillReference: paymentReference,
      pp_Description: req.project.title || 'SkillSwap Project Payment',
      pp_ReturnURL: resolveJazzCashReturnUrl(req),
      ppmpf_1: req.project._id.toString(),
      ppmpf_2: req.user.id.toString()
    };

    if (billingEmail) {
      payload.pp_CustomerEmail = billingEmail;
    }

    payload.pp_SecureHash = buildSecureHash(payload, jazzcash.hashKey);

    res.json({
      postUrl:
        jazzcash.portalUrl ||
        'https://sandbox.jazzcash.com.pk/CustomerPortal/transactionmanagement/merchantform',
      fields: payload
    });
  } catch (error) {
    sendPaymentError(res, error);
  }
};

const handleJazzCashReturn = async (req, res) => {
  try {
    const projectId = req.body.ppmpf_1;
    if (!projectId) {
      return res.status(400).send('Project not found');
    }

    const { project } = await verifyJazzCashPayment({
      projectId,
      payload: req.body
    });

    const frontendBase = resolveFrontendBaseUrl(req);
    const result = project.paymentStatus === 'failed' ? 'failed' : 'success';
    const redirectTarget = frontendBase
      ? `${frontendBase}/projects/${project._id}?payment=${result}`
      : `/projects/${project._id}?payment=${result}`;
    return res.redirect(303, redirectTarget);
  } catch (error) {
    const status = getPaymentErrorStatus(error);
    return res.status(status).send(status >= 500 ? 'Server error' : error.message);
  }
};

module.exports = {
  confirmProjectPayment,
  getProjectPayment,
  handleJazzCashReturn,
  initiateJazzCashCheckout,
  payProjectManually
};
