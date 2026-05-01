import { useEffect, useMemo, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import api from '../lib/api';
import { showNotification } from '../utils/notificationService';
import './Notifications.css';

const Notifications = () => {
  const [history, setHistory] = useState([]);
  const [panelOpen, setPanelOpen] = useState(false);
  const navigate = useNavigate();

  const inboxSnapshotRef = useRef({
    // key: `${projectId}:${otherId}` -> { lastMessageAt, unreadCount }
    chats: {},
    initialized: false,
  });

  const projectInboxSnapshotRef = useRef({
    // key: `${projectId}` -> { lastMessageAt, unreadCount }
    projects: {},
    initialized: false,
  });

  const courseNotificationSnapshotRef = useRef({
    // key: `${courseId}:${createdAt}:${message}`
    items: {},
    initialized: false,
  });

  const createId = () => {
    if (typeof crypto !== 'undefined' && crypto.randomUUID) {
      return crypto.randomUUID();
    }
    return `${Date.now()}-${Math.random().toString(16).slice(2)}`;
  };

  // Listen for custom notification events
  useEffect(() => {
    const handleNotification = (event) => {
      const notification = event.detail;
      console.log('Notification event received:', notification);
      const id = createId();

      const entry = {
        ...notification,
        id,
        createdAt: new Date().toISOString(),
        read: false,
      };

      setHistory((prev) => [entry, ...prev].slice(0, 50));
    };

    window.addEventListener('showNotification', handleNotification);
    return () => window.removeEventListener('showNotification', handleNotification);
  }, []);

  const removeFromHistory = (id) => {
    setHistory((prev) => prev.filter((n) => n.id !== id));
  };

  const markAllRead = () => {
    setHistory((prev) => prev.map((n) => ({ ...n, read: true })));
  };

  const markRead = (id) => {
    setHistory((prev) => prev.map((n) => (n.id === id ? { ...n, read: true } : n)));
  };

  const unreadCount = useMemo(() => history.filter((n) => !n.read).length, [history]);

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

  const getCategoryLabel = (category) => {
    const normalized = (category || '').toString().trim().toLowerCase();
    if (!normalized) return '';
    if (normalized === 'message' || normalized === 'messages') return 'Message';
    if (normalized === 'project' || normalized === 'projects') return 'Project';
    if (normalized === 'payment' || normalized === 'payments') return 'Payment';
    return normalized.charAt(0).toUpperCase() + normalized.slice(1);
  };

  // Poll private-message inbox and surface new unread messages into the notification center.
  useEffect(() => {
    const token = localStorage.getItem('token');
    if (!token) return;

    let intervalId;
    let cancelled = false;

    const buildChatLink = (projectId, otherId, otherName) => {
      const name = otherName ? encodeURIComponent(otherName) : '';
      return `/projects/${projectId}?chatWith=${encodeURIComponent(otherId)}${name ? `&chatName=${name}` : ''}`;
    };

    const fetchInbox = async () => {
      try {
        const res = await api.get('/api/messages/inbox', {
          headers: { Authorization: `Bearer ${token}` },
        });

        if (cancelled) return;

        const list = Array.isArray(res.data) ? res.data : [];
        const snapshot = inboxSnapshotRef.current;

        // First run: establish baseline to avoid retroactive spam.
        if (!snapshot.initialized) {
          snapshot.initialized = true;
          snapshot.chats = list.reduce((acc, item) => {
            const key = `${item.projectId}:${item.otherId}`;
            acc[key] = {
              lastMessageAt: item.lastMessageAt || null,
              unreadCount: item.unreadCount || 0,
            };
            return acc;
          }, {});
          return;
        }

        list.forEach((item) => {
          const key = `${item.projectId}:${item.otherId}`;
          const prev = snapshot.chats[key] || { lastMessageAt: null, unreadCount: 0 };
          const currentLastAt = item.lastMessageAt || null;
          const currentUnread = item.unreadCount || 0;

          const lastAtChanged = Boolean(currentLastAt) && currentLastAt !== prev.lastMessageAt;
          const hasNewUnread = currentUnread > 0 && (currentUnread > prev.unreadCount || lastAtChanged);

          if (hasNewUnread) {
            showNotification({
              type: 'info',
              category: 'message',
              title: `New message from ${item.otherName || 'User'}`,
              message: item.lastMessage || 'You received a new message.',
              link: buildChatLink(item.projectId, item.otherId, item.otherName),
              meta: {
                projectId: item.projectId,
                otherId: item.otherId,
                chatId: item.chatId,
              },
            });
          }

          snapshot.chats[key] = {
            lastMessageAt: currentLastAt,
            unreadCount: currentUnread,
          };
        });
      } catch (err) {
        // silent
      }
    };

    fetchInbox();
    intervalId = setInterval(fetchInbox, 30000);
    return () => {
      cancelled = true;
      if (intervalId) clearInterval(intervalId);
    };
  }, []);

  // Poll project discussion inbox and surface new unread messages into the notification center.
  useEffect(() => {
    const token = localStorage.getItem('token');
    if (!token) return;

    let intervalId;
    let cancelled = false;

    const getRoleLabel = (role) => {
      const normalized = (role || '').toString().trim().toLowerCase();
      if (normalized === 'client') return 'Client';
      if (normalized === 'mentor') return 'Mentor';
      if (normalized === 'student') return 'Student';
      return 'User';
    };

    const fetchProjectInbox = async () => {
      try {
        const res = await api.get('/api/messages/project-inbox', {
          headers: { Authorization: `Bearer ${token}` },
        });

        if (cancelled) return;

        const list = Array.isArray(res.data) ? res.data : [];
        const snapshot = projectInboxSnapshotRef.current;

        if (!snapshot.initialized) {
          snapshot.initialized = true;
          snapshot.projects = list.reduce((acc, item) => {
            const key = `${item.projectId}`;
            acc[key] = {
              lastMessageAt: item.lastMessageAt || null,
              unreadCount: item.unreadCount || 0,
            };
            return acc;
          }, {});
          return;
        }

        list.forEach((item) => {
          const key = `${item.projectId}`;
          const prev = snapshot.projects[key] || { lastMessageAt: null, unreadCount: 0 };
          const currentLastAt = item.lastMessageAt || null;
          const currentUnread = item.unreadCount || 0;

          const lastAtChanged = Boolean(currentLastAt) && currentLastAt !== prev.lastMessageAt;
          const hasNewUnread = currentUnread > 0 && (currentUnread > prev.unreadCount || lastAtChanged);

          if (hasNewUnread) {
            showNotification({
              type: 'info',
              category: 'message',
              title: `New project message in ${item.projectTitle || 'a project'}`,
              message: item.lastMessage
                ? `${getRoleLabel(item.lastSenderRole)}: ${item.lastMessage}`
                : 'You received a new project message.',
              link: `/projects/${item.projectId}`,
              meta: { projectId: item.projectId },
            });
          }

          snapshot.projects[key] = {
            lastMessageAt: currentLastAt,
            unreadCount: currentUnread,
          };
        });
      } catch (err) {
        // silent
      }
    };

    fetchProjectInbox();
    intervalId = setInterval(fetchProjectInbox, 30000);

    return () => {
      cancelled = true;
      if (intervalId) clearInterval(intervalId);
    };
  }, []);

  useEffect(() => {
    const token = localStorage.getItem('token');
    if (!token) return;

    let intervalId;
    let cancelled = false;

    const fetchCourseNotifications = async () => {
      try {
        const res = await api.get('/api/courses/notifications', {
          headers: { Authorization: `Bearer ${token}` },
        });

        if (cancelled) return;

        const list = Array.isArray(res.data) ? res.data : [];
        const snapshot = courseNotificationSnapshotRef.current;

        if (!snapshot.initialized) {
          snapshot.initialized = true;
          snapshot.items = list.reduce((acc, item) => {
            const key = `${item.courseId}:${item.createdAt}:${item.message}`;
            acc[key] = true;
            return acc;
          }, {});
          return;
        }

        list.forEach((item) => {
          const key = `${item.courseId}:${item.createdAt}:${item.message}`;
          if (snapshot.items[key]) return;

          showNotification({
            type: item.type === 'payment' ? 'info' : item.type || 'info',
            category: item.type || 'course',
            title: item.title || item.courseTitle || 'Course Update',
            message: item.message || 'You have a new course notification.',
            link: item.link || `/courses/${item.courseId}`,
            meta: { courseId: item.courseId },
          });

          snapshot.items[key] = true;
        });
      } catch (_err) {
        // silent
      }
    };

    fetchCourseNotifications();
    intervalId = setInterval(fetchCourseNotifications, 30000);

    return () => {
      cancelled = true;
      if (intervalId) clearInterval(intervalId);
    };
  }, []);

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
              <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
                {history.length > 0 && unreadCount > 0 && (
                  <button
                    type="button"
                    className="panel-action"
                    onClick={markAllRead}
                    aria-label="Mark all notifications as read"
                    title="Mark all as read"
                  >
                    Mark read
                  </button>
                )}
                <button
                  type="button"
                  className="panel-close"
                  onClick={() => setPanelOpen(false)}
                  aria-label="Close notifications"
                  title="Close"
                >
                  ✕
                </button>
              </div>
            </div>

            {history.length === 0 ? (
              <div className="notifications-empty">
                <div className="empty-title">No notifications</div>
                <div className="empty-subtitle">You’re all caught up.</div>
              </div>
            ) : (
              <div className="notifications-list">
                {history.map((notification) => (
                  <div key={notification.id} className="notifications-row" role="menuitem">
                    <button
                      type="button"
                      className={`notifications-item ${notification.read ? 'is-read' : 'is-unread'}`}
                      onClick={() => {
                        markRead(notification.id);
                        if (notification.link) {
                          setPanelOpen(false);
                          navigate(notification.link);
                        }
                      }}
                      title={notification.link ? 'Open' : 'Mark as read'}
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
                        {notification.category ? (
                          <div className="item-message item-category">
                            {getCategoryLabel(notification.category)}
                          </div>
                        ) : null}
                        <div className="item-message">{notification.message}</div>
                      </div>
                    </button>

                    <button
                      type="button"
                      className="notifications-dismiss"
                      onClick={() => removeFromHistory(notification.id)}
                      aria-label="Dismiss notification"
                      title="Dismiss"
                    >
                      ✕
                    </button>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}
      </div>
    </>
  );
};

export default Notifications;

