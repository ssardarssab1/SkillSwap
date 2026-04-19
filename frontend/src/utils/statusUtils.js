export const normalizeStatus = (status) =>
  (status || '').toString().trim().toLowerCase();

export const normalizePaymentStatus = (status) =>
  (status || '').toString().trim().toLowerCase();

const STATUS_ALIASES = {
  open: 'uploaded',
  uploaded: 'uploaded',
  pending: 'pending',
  assigned: 'assigned',
  active: 'in progress',
  'in progress': 'in progress',
  'under review': 'under review',
  submitted: 'under review',
  resubmitted: 'under review',
  revision_requested: 'revision requested',
  'revision requested': 'revision requested',
  rejected: 'revision requested',
  approved: 'approved',
  'awaiting payment': 'awaiting payment',
  'approved - awaiting payment': 'awaiting payment',
  'payment confirmed': 'payment confirmed',
  completed: 'completed',
  'not started': 'pending',
  archived: 'archived',
  expired: 'expired'
};

export const getStatusClass = (status) => {
  const normalized = normalizeStatus(status);
  const mapped = STATUS_ALIASES[normalized] || normalized;

  switch (mapped) {
    case 'uploaded':
      return 'status-uploaded';
    case 'pending':
      return 'status-pending';
    case 'assigned':
      return 'status-assigned';
    case 'in progress':
      return 'status-in-progress';
    case 'under review':
      return 'status-under-review';
    case 'revision requested':
      return 'status-revision-requested';
    case 'approved':
      return 'status-approved';
    case 'awaiting payment':
      return 'status-awaiting-payment';
    case 'payment confirmed':
      return 'status-payment-confirmed';
    case 'completed':
      return 'status-completed';
    case 'archived':
      return 'status-archived';
    case 'expired':
      return 'status-expired';
    default:
      return 'status-default';
  }
};

export const CLIENT_WORKFLOW_STEPS = [
  'Project Uploaded',
  'Mentor Assigned',
  'Student Working',
  'Submitted',
  'Approved',
  'Payment Done',
  'Payment Confirmed',
  'Completed'
];

const getProjectProgressFlags = (project) => {
  const normalizedStatus = normalizeStatus(project?.status);
  const normalizedPaymentStatus = normalizePaymentStatus(project?.paymentStatus);
  const mentorAssigned = (project?.assignedMentors?.length || 0) > 0;
  const studentAssigned = (project?.assignedStudents?.length || 0) > 0;
  const hasSubmission = (project?.submissions?.length || 0) > 0;
  const mentorApproved =
    project?.mentorReview?.status === 'Approved' ||
    ['approved', 'awaiting payment', 'approved - awaiting payment', 'payment confirmed', 'completed'].includes(normalizedStatus);
  const paymentDone =
    ['paid', 'confirmed'].includes(normalizedPaymentStatus) ||
    Boolean(project?.paymentDate || project?.transactionId || project?.payment?.transactionId);
  const paymentConfirmed =
    normalizedPaymentStatus === 'confirmed' ||
    project?.paymentConfirmedByMentor === true ||
    normalizedStatus === 'completed';

  return [
    true,
    mentorAssigned,
    studentAssigned || ['assigned', 'in progress', 'submitted', 'resubmitted', 'revision requested', 'approved', 'awaiting payment', 'approved - awaiting payment', 'payment confirmed', 'completed'].includes(normalizedStatus),
    hasSubmission || ['submitted', 'resubmitted', 'revision requested', 'approved', 'awaiting payment', 'approved - awaiting payment', 'payment confirmed', 'completed'].includes(normalizedStatus),
    mentorApproved,
    paymentDone,
    paymentConfirmed,
    normalizedStatus === 'completed'
  ];
};

export const getStatusStepIndex = (statusOrProject) => {
  if (statusOrProject && typeof statusOrProject === 'object') {
    const flags = getProjectProgressFlags(statusOrProject);
    const lastCompleteIndex = flags.reduce(
      (acc, isComplete, index) => (isComplete ? index : acc),
      0
    );

    return lastCompleteIndex;
  }

  const normalized = normalizeStatus(statusOrProject);
  const stepAliases = {
    open: 0,
    assigned: 2,
    'in progress': 2,
    submitted: 3,
    resubmitted: 3,
    'revision requested': 3,
    approved: 4,
    'awaiting payment': 4,
    'approved - awaiting payment': 4,
    'payment confirmed': 6,
    completed: 7
  };

  return stepAliases[normalized] ?? 0;
};
