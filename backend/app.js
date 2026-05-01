const express = require('express');
const fs = require('fs');
const path = require('path');
const cors = require('cors');
const helmet = require('helmet');
const rateLimit = require('express-rate-limit');
const authRoutes = require('./routes/auth.routes');
const fileRoutes = require('./routes/fileRoutes');
const paymentRoutes = require('./routes/paymentRoutes');
const coursePaymentsRoutes = require('./routes/coursePayments.routes');
const userRoutes = require('./routes/userRoutes');
const projectRoutes = require('./routes/projectRoutes');
const messageRoutes = require('./routes/messageRoutes');
const courseRoutes = require('./routes/course.routes');
const testRoutes = require('./routes/test.routes');
const resultRoutes = require('./routes/result.routes');
const miniProjectRoutes = require('./routes/miniProjectSubmission.routes');
const { env } = require('./config/env');
const mongoose = require('mongoose');

const app = express();

const uploadsDir = env.uploadsDir;
if (!fs.existsSync(uploadsDir)) {
  fs.mkdirSync(uploadsDir, { recursive: true });
}

const corsOptions = {
  origin(origin, callback) {
    if (!origin || env.corsOrigins.length === 0 || env.corsOrigins.includes(origin)) {
      return callback(null, true);
    }

    return callback(new Error('Origin not allowed by CORS'));
  },
  methods: ['GET', 'POST', 'PUT', 'PATCH', 'DELETE', 'OPTIONS'],
  allowedHeaders: ['Content-Type', 'Authorization'],
  maxAge: 86400
};

const apiLimiter = rateLimit({
  windowMs: env.rateLimitWindowMs,
  max: env.rateLimitMaxRequests,
  standardHeaders: 'draft-8',
  legacyHeaders: false,
  message: { message: 'Too many requests, please try again later.' }
});

const authLimiter = rateLimit({
  windowMs: env.rateLimitWindowMs,
  max: env.authRateLimitMaxRequests,
  standardHeaders: 'draft-8',
  legacyHeaders: false,
  message: { message: 'Too many authentication attempts, please try again later.' }
});

app.set('trust proxy', 1);

app.use(
  helmet({
    crossOriginResourcePolicy: { policy: 'cross-origin' }
  })
);
app.use(cors(corsOptions));
app.use(express.json({ limit: '2mb' }));
app.use(express.urlencoded({ extended: true, limit: '2mb' }));

if (env.enablePublicUploads) {
  app.use(
    '/uploads',
    express.static(path.resolve(uploadsDir), {
      dotfiles: 'ignore',
      etag: true,
      fallthrough: false,
      index: false,
      maxAge: env.isProduction ? '1d' : 0,
      redirect: false
    })
  );
}

app.get('/api/health', (_req, res) => {
  res.json({
    status: 'ok',
    environment: env.nodeEnv,
    mongo: mongoose.connection.readyState === 1 ? 'connected' : 'disconnected'
  });
});

app.use('/api/auth', authLimiter, authRoutes);
app.use('/api', apiLimiter);
app.use('/api/files', fileRoutes);
app.use('/api/payment', paymentRoutes);
app.use('/api/payments', coursePaymentsRoutes);
app.use('/api/users', userRoutes);
app.use('/api/projects', projectRoutes);
app.use('/api/messages', messageRoutes);
app.use('/api/courses', courseRoutes);
app.use('/api/tests', testRoutes);
app.use('/api/results', resultRoutes);
app.use('/api/mini-projects', miniProjectRoutes);

app.use((error, _req, res, next) => {
  if (!error) {
    return next();
  }

  // Always log server-side so debugging doesn't rely on client messages.
  console.error(error);

  if (error.name === 'MulterError') {
    const message =
      error.code === 'LIMIT_FILE_SIZE'
        ? 'File too large'
        : error.message || 'Upload failed';
    return res.status(400).json({ message });
  }

  if (error.message === 'Origin not allowed by CORS') {
    return res.status(403).json({ message: 'Request origin is not allowed' });
  }

  if (error.name === 'ValidationError') {
    const issues = Object.values(error.errors || {}).map((e) => e.message);
    return res.status(400).json({ message: error.message, issues });
  }

  if (error.name === 'CastError') {
    const field = error.path ? String(error.path) : 'id';
    return res.status(400).json({ message: `Invalid ${field}` });
  }

  if (error.code === 11000) {
    return res.status(409).json({ message: 'Duplicate key error' });
  }

  const status = error.status || 500;
  const message = error.message || (status >= 500 ? 'Server error' : 'Request failed');
  const payload = { message };

  if (!env.isProduction && error.stack) {
    payload.stack = error.stack;
  }

  return res.status(status).json(payload);
});

module.exports = app;
