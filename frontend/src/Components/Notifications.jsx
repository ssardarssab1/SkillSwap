import { useEffect, useState } from 'react';
import './Notifications.css';

const Notifications = () => {
  const [toasts, setToasts] = useState([]);
  const [history, setHistory] = useState([]);
  const [panelOpen, setPanelOpen] = useState(false);

  // Listen for custom notification events
  useEffect(() => {
    const handleNotification = (event) => {
      const notification = event.detail;
      const id = Date.now();

      const entry = {
        ...notification,
        id,
        createdAt: new Date().toISOString(),
        read: false,
      };
      
      setToasts((prev) => [...prev, entry]);
      setHistory((prev) => [entry, ...prev].slice(0, 25));

      // Auto-remove notification after 5 seconds (or custom duration)
      const duration = notification.duration || 5000;
      const timeout = setTimeout(() => {
        removeToast(id);
      }, duration);

      // Store timeout to clear if needed
      entry.timeoutId = timeout;
    };

    window.addEventListener('showNotification', handleNotification);
    return () => window.removeEventListener('showNotification', handleNotification);
  }, []);

  const removeToast = (id) => {
    setToasts((prev) => {
      const notification = prev.find((n) => n.id === id);
      if (notification?.timeoutId) {
        clearTimeout(notification.timeoutId);
      }
      return prev.filter((n) => n.id !== id);
    });
  };

  const removeFromHistory = (id) => {
    setHistory((prev) => prev.filter((n) => n.id !== id));
  };

  const markAllRead = () => {
    setHistory((prev) => prev.map((n) => ({ ...n, read: true })));
  };

  const unreadCount = history.filter((n) => !n.read).length;

  const handleCloseToast = (id) => {
    removeToast(id);
  };

  const getNotificationClass = (type) => {
    switch (type) {
      case 'success':
        return 'notification-success';
      case 'error':
        return 'notification-error';
      case 'warning':
        return 'notification-warning';
      case 'info':
        return 'notification-info';
      default:
        return 'notification-info';
    }
  };

  const getIcon = (type) => {
    switch (type) {
      case 'success':
        return '✓';
      case 'error':
        return '✕';
      case 'warning':
        return '⚠';
      case 'info':
        return 'ℹ';
      default:
        return 'ℹ';
    }
  };

  useEffect(() => {
    if (panelOpen) {
      markAllRead();
    }
  }, [panelOpen]);

  return (
    <>
      {/* Dropdown entry-point */}
      <div className="notifications-bell">
        <button
          type="button"
          className="notifications-bell-btn"
          onClick={() => setPanelOpen((v) => !v)}
          aria-haspopup="true"
          aria-expanded={panelOpen}
          aria-label="Notifications"
        >
          <i className="fa-regular fa-bell" aria-hidden="true"></i>
          {unreadCount > 0 && <span className="notifications-badge">{unreadCount}</span>}
        </button>

        {panelOpen && (
          <div className="notifications-panel" role="menu">
            <div className="notifications-panel-header">
              <div>
                <div className="panel-title">Notifications</div>
                <div className="panel-subtitle">Recent updates across the app</div>
              </div>
              <button
                type="button"
                className="panel-close"
                onClick={() => setPanelOpen(false)}
                aria-label="Close notifications"
              >
                ✕
              </button>
            </div>

            {history.length === 0 ? (
              <div className="notifications-empty">
                <div className="empty-title">No notifications</div>
                <div className="empty-subtitle">You’re all caught up.</div>
              </div>
            ) : (
              <div className="notifications-list">
                {history.map((notification) => (
                  <button
                    key={notification.id}
                    type="button"
                    className={`notifications-item ${notification.read ? 'is-read' : 'is-unread'}`}
                    onClick={() => removeFromHistory(notification.id)}
                    role="menuitem"
                    title="Click to dismiss"
                  >
                    <div className={`item-icon ${getNotificationClass(notification.type)}`} aria-hidden="true">
                      {getIcon(notification.type)}
                    </div>
                    <div className="item-body">
                      <div className="item-row">
                        <div className="item-title">{notification.title || 'Notification'}</div>
                        <div className="item-time">
                          {notification.createdAt ? new Date(notification.createdAt).toLocaleTimeString() : ''}
                        </div>
                      </div>
                      <div className="item-message">{notification.message}</div>
                    </div>
                  </button>
                ))}
              </div>
            )}
          </div>
        )}
      </div>

      {/* Toasts (transient) */}
      <div className="notifications-container" aria-live="polite" aria-relevant="additions removals">
        {toasts.map((notification) => (
          <div
            key={notification.id}
            className={`notification-toast ${getNotificationClass(notification.type)}`}
          >
            <div className="notification-icon">{getIcon(notification.type)}</div>
            <div className="notification-content">
              {notification.title && <div className="notification-title">{notification.title}</div>}
              <div className="notification-message">{notification.message}</div>
            </div>
            <button
              className="notification-close"
              onClick={() => handleCloseToast(notification.id)}
              aria-label="Close notification"
            >
              ✕
            </button>
          </div>
        ))}
      </div>
    </>
  );
};

export default Notifications;

