const fs = require('fs');
const path = require('path');
const Project = require('../models/Project');
const { env } = require('../config/env');
const { PAYMENT_STATUS, syncPaymentSnapshot } = require('./paymentService');

const createHttpError = (status, message) => {
  const error = new Error(message);
  error.status = status;
  return error;
};

const toComparableId = (value) => {
  if (!value) return '';
  if (typeof value === 'string') return value;
  if (value._id) return String(value._id);
  return String(value);
};

const iterateProjectFiles = (project) =>
  (project.submissions || []).flatMap((submission) =>
    (submission.submissionFiles || []).map((file) => ({ submission, file }))
  );

const resolveLegacyFilePath = (originalFileName) => {
  if (!originalFileName || !fs.existsSync(env.uploadsDir)) {
    return '';
  }

  const parsed = path.parse(originalFileName);
  const escapedBase = parsed.name.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  const escapedExt = parsed.ext.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  const legacyPattern = new RegExp(`^${escapedBase}-\\d+-\\d+${escapedExt}$`, 'i');

  const candidates = fs
    .readdirSync(env.uploadsDir, { withFileTypes: true })
    .filter((dirent) => dirent.isFile() && legacyPattern.test(dirent.name))
    .map((dirent) => {
      const absolutePath = path.join(env.uploadsDir, dirent.name);
      const stat = fs.statSync(absolutePath);
      return { absolutePath, mtimeMs: stat.mtimeMs };
    })
    .sort((a, b) => b.mtimeMs - a.mtimeMs);

  return candidates[0]?.absolutePath || '';
};

const resolveAbsoluteFilePath = (file) => {
  const candidatePaths = [];

  if (file.filePath) {
    if (path.isAbsolute(file.filePath)) {
      candidatePaths.push(file.filePath);
    }
    candidatePaths.push(path.join(env.uploadsDir, path.basename(file.filePath)));
  }

  if (file.storedFileName) {
    candidatePaths.push(path.join(env.uploadsDir, file.storedFileName));
  }

  if (file.fileUrl) {
    candidatePaths.push(path.join(env.uploadsDir, path.basename(file.fileUrl)));
  }

  const resolvedPath = candidatePaths.find((candidatePath) => fs.existsSync(candidatePath));
  if (resolvedPath) {
    return resolvedPath;
  }

  return resolveLegacyFilePath(file.fileName);
};

const authorizeProjectFileAccess = (project, user) => {
  const userId = user?.id || user?._id;
  const isClient = toComparableId(project.createdBy) === userId;
  const isMentor = (project.assignedMentors || []).some(
    (mentorId) => toComparableId(mentorId) === userId
  );
  const isStudent = (project.assignedStudents || []).some(
    (studentId) => toComparableId(studentId) === userId
  );

  if (!isClient && !isMentor && !isStudent) {
    throw createHttpError(403, 'Access denied');
  }

  if (isClient && project.paymentStatus !== PAYMENT_STATUS.CONFIRMED) {
    throw createHttpError(403, 'Payment confirmation is required to unlock final files');
  }

  return { isClient, isMentor, isStudent };
};

const findProjectFileById = async (fileId) => {
  const project = await Project.findOne({ 'submissions.submissionFiles._id': fileId });
  if (!project) {
    throw createHttpError(404, 'File not found');
  }

  syncPaymentSnapshot(project);

  const match = iterateProjectFiles(project).find(
    ({ file }) => toComparableId(file._id) === fileId
  );

  if (!match) {
    throw createHttpError(404, 'File not found');
  }

  const absolutePath = resolveAbsoluteFilePath(match.file);
  if (!absolutePath || !fs.existsSync(absolutePath)) {
    throw createHttpError(404, 'File not found');
  }

  return {
    project,
    submission: match.submission,
    file: match.file,
    absolutePath
  };
};

const findProjectFileByName = (project, requestedFilename) => {
  const match = iterateProjectFiles(project).find(({ file }) => {
    const knownStoredFileName =
      file.storedFileName ||
      (file.filePath ? path.basename(file.filePath) : null) ||
      (file.fileUrl ? path.basename(file.fileUrl) : null);

    return knownStoredFileName === requestedFilename || file.fileName === requestedFilename;
  });

  if (!match) {
    throw createHttpError(404, 'File not found');
  }

  const absolutePath = resolveAbsoluteFilePath(match.file);
  if (!absolutePath || !fs.existsSync(absolutePath)) {
    throw createHttpError(404, 'File not found');
  }

  return {
    project,
    submission: match.submission,
    file: match.file,
    absolutePath
  };
};

module.exports = {
  authorizeProjectFileAccess,
  createHttpError,
  findProjectFileById,
  findProjectFileByName,
  resolveAbsoluteFilePath
};
