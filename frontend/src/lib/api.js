import axios from 'axios';

const normalizeBaseUrl = (value) => String(value || '').trim().replace(/\/+$/, '');

const API_BASE_URL =
  normalizeBaseUrl(import.meta.env.VITE_API_BASE_URL) ||
  (import.meta.env.DEV ? 'http://localhost:5000' : '');

if (!API_BASE_URL) {
  // eslint-disable-next-line no-console
  console.warn('VITE_API_BASE_URL is not set; API requests may fail in production.');
}

const api = axios.create({
  baseURL: API_BASE_URL,
  headers: {
    'Content-Type': 'application/json'
  }
});

api.interceptors.request.use((config) => {
  // If we send FormData with a forced JSON Content-Type, Multer will not parse files.
  if (typeof FormData !== 'undefined' && config?.data instanceof FormData) {
    if (config.headers && typeof config.headers.delete === 'function') {
      config.headers.delete('Content-Type');
    } else {
      config.headers = config.headers || {};
      delete config.headers['Content-Type'];
      delete config.headers['content-type'];
    }
  }

  return config;
});

export { API_BASE_URL };
export default api;
