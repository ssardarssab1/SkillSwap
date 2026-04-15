const multer = require('multer');
const path = require('path');
const fs = require('fs');
const { env } = require('./env');

// Create uploads directory if it doesn't exist
const uploadsDir = env.uploadsDir;
if (!fs.existsSync(uploadsDir)) {
  fs.mkdirSync(uploadsDir, { recursive: true });
}

// Configure storage
const storage = multer.diskStorage({
  destination: (req, file, cb) => {
    cb(null, uploadsDir);
  },
  filename: (req, file, cb) => {
    // Generate unique filename
    const uniqueSuffix = Date.now() + '-' + Math.round(Math.random() * 1e9);
    const ext = path.extname(file.originalname);
    const name = path.basename(file.originalname, ext);
    cb(null, `${name}-${uniqueSuffix}${ext}`);
  }
});

// File filter
const fileFilter = (req, file, cb) => {
  const allowedFormats = ['zip', 'rar', 'pdf', 'docx', 'doc', 'txt', 'png', 'jpg', 'jpeg', 'gif', 'md', 'js', 'py', 'java', 'cpp'];
  const ext = path.extname(file.originalname).toLowerCase().slice(1);

  if (allowedFormats.includes(ext)) {
    cb(null, true);
  } else {
    const error = new Error(`File format .${ext} not allowed`);
    error.status = 400;
    cb(error, false);
  }
};

const upload = multer({
  storage: storage,
  fileFilter: fileFilter,
  limits: {
    fileSize: 50 * 1024 * 1024 // 50MB
  }
});

module.exports = upload;
