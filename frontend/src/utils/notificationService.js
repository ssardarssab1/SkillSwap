/**
 * Notification utility functions
 * Usage: showNotification({ type: 'success', message: 'Action completed!' })
 */

export const showNotification = (options) => {
  const {
    type = 'info',
    title,
    message,
    duration = 5000
  } = options;

  const event = new CustomEvent('showNotification', {
    detail: { type, title, message, duration }
  });

  window.dispatchEvent(event);
};

export const showSuccess = (message, title = 'Success') => {
  showNotification({ type: 'success', title, message });
};

export const showError = (message, title = 'Error') => {
  showNotification({ type: 'error', title, message });
};

export const showWarning = (message, title = 'Warning') => {
  showNotification({ type: 'warning', title, message });
};

export const showInfo = (message, title = 'Info') => {
  showNotification({ type: 'info', title, message });
};
