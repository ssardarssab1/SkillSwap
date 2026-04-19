/**
 * Notification utility functions
 * Usage: showNotification({ type: 'success', message: 'Action completed!' })
 */

export const showNotification = (options) => {
  const {
    type = 'info',
    title,
    message,
    duration,
    category,
    link,
    meta
  } = options;

  const event = new CustomEvent('showNotification', {
    detail: { type, title, message, duration, category, link, meta }
  });

  window.dispatchEvent(event);
};

export const showSuccess = (message, title = 'Success', extra = {}) => {
  showNotification({ type: 'success', title, message, ...extra });
};

export const showError = (message, title = 'Error', extra = {}) => {
  showNotification({ type: 'error', title, message, ...extra });
};

export const showWarning = (message, title = 'Warning', extra = {}) => {
  showNotification({ type: 'warning', title, message, ...extra });
};

export const showInfo = (message, title = 'Info', extra = {}) => {
  showNotification({ type: 'info', title, message, ...extra });
};
