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

const profileStorage = multer.diskStorage({
  destination: (req, _file, cb) => {
    const userId = req.user?.id;
    const dir = path.join(env.uploadsDir, 'profile-images', String(userId));
    ensureDir(dir);
    cb(null, dir);
  },
  filename: (_req, file, cb) => {
    const ext = path.extname(file.originalname || '').toLowerCase();
    cb(null, `profile${ext}`);
  }
});

const profileFileFilter = (_req, file, cb) => {
  const ext = path.extname(file.originalname || '').toLowerCase();
  if (!allowedImageExt.has(ext)) {
    const error = new Error('Profile image must be png/jpg/webp');
    error.status = 400;
    return cb(error, false);
  }

  if (!String(file.mimetype || '').startsWith('image/')) {
    const error = new Error('Invalid image upload');
    error.status = 400;
    return cb(error, false);
  }

  return cb(null, true);
};

const profileImageUpload = multer({
  storage: profileStorage,
  fileFilter: profileFileFilter,
  limits: {
    fileSize: 5 * 1024 * 1024 // 5MB
  }
});

module.exports = { profileImageUpload };
