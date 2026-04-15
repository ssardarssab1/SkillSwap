const crypto = require('crypto');

const formatDateTime = (date = new Date()) => {
  const pad = (val) => String(val).padStart(2, '0');
  const yyyy = date.getFullYear();
  const MM = pad(date.getMonth() + 1);
  const dd = pad(date.getDate());
  const HH = pad(date.getHours());
  const mm = pad(date.getMinutes());
  const ss = pad(date.getSeconds());
  return `${yyyy}${MM}${dd}${HH}${mm}${ss}`;
};

const buildSecureHash = (fields, hashKey) => {
  const orderedKeys = Object.keys(fields)
    .filter((key) => (key.startsWith('pp_') || key.startsWith('ppmpf_')) && fields[key] !== undefined && fields[key] !== '')
    .sort();

  const message = [
    hashKey,
    ...orderedKeys.map((key) => String(fields[key]).trim())
  ].join('&');

  const hash = crypto
    .createHmac('sha256', hashKey)
    .update(Buffer.from(message, 'utf8'))
    .digest('hex')
    .toUpperCase();

  return hash;
};

const verifySecureHash = (fields, hashKey) => {
  const provided = fields.pp_SecureHash;
  if (!provided) return false;
  const cloned = { ...fields };
  delete cloned.pp_SecureHash;
  const expected = buildSecureHash(cloned, hashKey);
  return expected === provided;
};

module.exports = {
  formatDateTime,
  buildSecureHash,
  verifySecureHash
};
