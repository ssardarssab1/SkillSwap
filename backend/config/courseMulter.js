const multer = require('multer');
const path = require('path');
const fs = require('fs');
const { env } = require('./env');

const ensureDir = (dirPath) => {
  if (!fs.existsSync(dirPath)) {
    fs.mkdirSync(dirPath, { recursive: true });
  }
};

const allowedImageExt = new Set(['.png', '.jpg', '.jpeg', '.webp']);
const allowedPdfExt = new Set(['.pdf']);
const allowedVideoExt = new Set(['.mp4', '.webm', '.mov', '.m4v']);

const courseStorage = multer.diskStorage({
  destination: (req, file, cb) => {
    const courseId = req.courseId || req.params.id;
    const courseDir = path.join(env.uploadsDir, 'courses', String(courseId));
    ensureDir(courseDir);
    cb(null, courseDir);
  },
  filename: (req, file, cb) => {
    const ext = path.extname(file.originalname || '').toLowerCase();
    const lectureId = req.lectureId;

    if (file.fieldname === 'thumbnail') {
      return cb(null, `thumbnail${ext}`);
    }

    if (file.fieldname === 'videoFile') {
      return cb(null, `lecture-${lectureId}-video${ext}`);
    }

    if (file.fieldname === 'notesFile') {
      return cb(null, `lecture-${lectureId}-notes${ext}`);
    }

    return cb(new Error('Unexpected file field'));
  }
});

const courseFileFilter = (req, file, cb) => {
  const ext = path.extname(file.originalname || '').toLowerCase();

  if (file.fieldname === 'thumbnail') {
    if (allowedImageExt.has(ext)) return cb(null, true);
    const error = new Error('Thumbnail must be an image (png/jpg/webp)');
    error.status = 400;
    return cb(error, false);
  }

  if (file.fieldname === 'videoFile') {
    if (allowedVideoExt.has(ext)) return cb(null, true);
    const error = new Error('Video must be mp4/webm/mov/m4v');
    error.status = 400;
    return cb(error, false);
  }

  if (file.fieldname === 'notesFile') {
    if (allowedPdfExt.has(ext)) return cb(null, true);
    const error = new Error('Notes must be a PDF');
    error.status = 400;
    return cb(error, false);
  }

  const error = new Error('Unsupported file');
  error.status = 400;
  return cb(error, false);
};

const courseUpload = multer({
  storage: courseStorage,
  fileFilter: courseFileFilter,
  limits: {
    // Increased to better support real lecture video/PDF uploads.
    // Note: this is per-file.
    fileSize: 500 * 1024 * 1024 // 500MB
  }
});

module.exports = { courseUpload };