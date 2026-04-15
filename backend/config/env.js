const path = require('path');
require('dotenv').config();

const normalizeUrl = (value) => {
  if (!value) return '';
  return String(value).trim().replace(/\/+$/, '');
};

const parseInteger = (value, fallback) => {
  const parsed = Number.parseInt(String(value ?? ''), 10);
  return Number.isFinite(parsed) ? parsed : fallback;
};

const parseCsv = (value) =>
  String(value || '')
    .split(',')
    .map((entry) => normalizeUrl(entry))
    .filter(Boolean);

const buildAbsoluteUrl = (baseUrl, pathname) => {
  if (!baseUrl) return pathname;
  return new URL(pathname, `${normalizeUrl(baseUrl)}/`).toString();
};

const getRequestBaseUrl = (req) => {
  const forwardedProto = req.headers['x-forwarded-proto'];
  const protocol = (forwardedProto || req.protocol || 'https').split(',')[0].trim();
  const host = req.get('host');

  if (!host) {
    return '';
  }

  return `${protocol}://${host}`;
};

const env = {
  nodeEnv: process.env.NODE_ENV || 'development',
  isProduction: process.env.NODE_ENV === 'production',
  port: parseInteger(process.env.PORT, 5000),
  mongoUri: process.env.MONGO_URI || process.env.MONGODB_URI || '',
  jwtSecret: process.env.JWT_SECRET || '',
  baseUrl: normalizeUrl(process.env.BASE_URL),
  frontendUrl: normalizeUrl(process.env.FRONTEND_URL || process.env.FRONTEND_BASE_URL),
  corsOrigins: Array.from(
    new Set([
      normalizeUrl(process.env.FRONTEND_URL || process.env.FRONTEND_BASE_URL),
      ...parseCsv(process.env.CORS_ORIGINS)
    ].filter(Boolean))
  ),
  rateLimitWindowMs: parseInteger(process.env.RATE_LIMIT_WINDOW_MS, 15 * 60 * 1000),
  rateLimitMaxRequests: parseInteger(process.env.RATE_LIMIT_MAX_REQUESTS, 200),
  authRateLimitMaxRequests: parseInteger(process.env.AUTH_RATE_LIMIT_MAX_REQUESTS, 20),
  uploadsDir: path.join(__dirname, '..', 'uploads'),
  enablePublicUploads: process.env.ENABLE_PUBLIC_UPLOADS === 'true',
  jazzcash: {
    merchantId: process.env.MERCHANT_ID || process.env.JAZZCASH_MERCHANT_ID || '',
    password: process.env.JAZZCASH_PASSWORD || '',
    hashKey: process.env.JAZZCASH_HASH_KEY || '',
    portalUrl: normalizeUrl(process.env.JAZZCASH_PORTAL_URL),
    returnUrl: normalizeUrl(process.env.JAZZCASH_RETURN_URL),
    version: process.env.JAZZCASH_VERSION || '2.0',
    language: process.env.JAZZCASH_LANGUAGE || 'EN'
  }
};

const getMongoUri = () => process.env.MONGO_URI || process.env.MONGODB_URI || env.mongoUri;

const getJwtSecret = () => process.env.JWT_SECRET || env.jwtSecret;

const getJazzcashConfig = () => ({
  merchantId: process.env.MERCHANT_ID || process.env.JAZZCASH_MERCHANT_ID || env.jazzcash.merchantId,
  password: process.env.JAZZCASH_PASSWORD || env.jazzcash.password,
  hashKey: process.env.JAZZCASH_HASH_KEY || env.jazzcash.hashKey,
  portalUrl: normalizeUrl(process.env.JAZZCASH_PORTAL_URL) || env.jazzcash.portalUrl,
  returnUrl: normalizeUrl(process.env.JAZZCASH_RETURN_URL) || env.jazzcash.returnUrl,
  version: process.env.JAZZCASH_VERSION || env.jazzcash.version,
  language: process.env.JAZZCASH_LANGUAGE || env.jazzcash.language
});

const assertRequiredEnv = (entries) => {
  const missing = entries.filter(({ value }) => !value).map(({ name }) => name);

  if (missing.length > 0) {
    const error = new Error(`Missing required environment variables: ${missing.join(', ')}`);
    error.status = 500;
    throw error;
  }
};

const resolveBackendBaseUrl = (req) => normalizeUrl(process.env.BASE_URL) || env.baseUrl || getRequestBaseUrl(req);

const resolveFrontendBaseUrl = (req) =>
  normalizeUrl(process.env.FRONTEND_URL || process.env.FRONTEND_BASE_URL) ||
  env.frontendUrl ||
  req.headers.origin ||
  resolveBackendBaseUrl(req);

const resolveJazzCashReturnUrl = (req) =>
  getJazzcashConfig().returnUrl ||
  buildAbsoluteUrl(resolveBackendBaseUrl(req), '/api/projects/payments/jazzcash/return');

module.exports = {
  assertRequiredEnv,
  buildAbsoluteUrl,
  env,
  getJazzcashConfig,
  getJwtSecret,
  getMongoUri,
  getRequestBaseUrl,
  resolveBackendBaseUrl,
  resolveFrontendBaseUrl,
  resolveJazzCashReturnUrl
};
