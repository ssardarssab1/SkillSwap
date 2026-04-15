const Project = require('../models/Project');
const { PAYMENT_STATUS, syncPaymentSnapshot } = require('../services/paymentService');

const extractProjectId = (req, preferredParam) =>
  req.params?.[preferredParam] ||
  req.params?.projectId ||
  req.params?.id ||
  req.body?.projectId;

const toComparableId = (value) => {
  if (!value) return '';
  if (typeof value === 'string') return value;
  if (value._id) return String(value._id);
  return String(value);
};

const loadProject = ({ paramName = 'id' } = {}) => async (req, res, next) => {
  try {
    const projectId = extractProjectId(req, paramName);
    if (!projectId) {
      return res.status(400).json({ message: 'Project id is required' });
    }

    if (req.project && toComparableId(req.project._id) === projectId) {
      return next();
    }

    const project = await Project.findById(projectId);
    if (!project) {
      return res.status(404).json({ message: 'Project not found' });
    }

    syncPaymentSnapshot(project);
    req.project = project;
    next();
  } catch (error) {
    next(error);
  }
};

const allowRoles = (...roles) => (req, res, next) => {
  if (!req.user || !roles.includes(req.user.role)) {
    return res.status(403).json({ message: 'Access denied' });
  }

  next();
};

const isProjectOwner = () => (req, res, next) => {
  if (!req.project) {
    return res.status(500).json({ message: 'Project was not loaded before ownership check' });
  }

  if (toComparableId(req.project.createdBy) !== req.user.id) {
    return res.status(403).json({ message: 'Not authorized' });
  }

  next();
};

const isProjectMember = () => (req, res, next) => {
  if (!req.project) {
    return res.status(500).json({ message: 'Project was not loaded before access check' });
  }

  const isClient = toComparableId(req.project.createdBy) === req.user.id;
  const isMentor = (req.project.assignedMentors || []).some(
    (mentorId) => toComparableId(mentorId) === req.user.id
  );
  const isStudent = (req.project.assignedStudents || []).some(
    (studentId) => toComparableId(studentId) === req.user.id
  );

  if (!isClient && !isMentor && !isStudent) {
    return res.status(403).json({ message: 'Access denied' });
  }

  req.projectAccess = { isClient, isMentor, isStudent };
  next();
};

const requirePaidAccess = ({ clientOnly = false } = {}) => (req, res, next) => {
  if (!req.project) {
    return res.status(500).json({ message: 'Project was not loaded before payment access check' });
  }

  syncPaymentSnapshot(req.project);

  const isClient =
    req.projectAccess?.isClient ?? toComparableId(req.project.createdBy) === req.user.id;

  if (clientOnly && !isClient) {
    return next();
  }

  if (req.project.paymentStatus !== PAYMENT_STATUS.CONFIRMED) {
    return res.status(403).json({ message: 'Payment confirmation is required to unlock final files' });
  }

  next();
};

module.exports = {
  allowRoles,
  isProjectMember,
  isProjectOwner,
  loadProject,
  requirePaidAccess
};
