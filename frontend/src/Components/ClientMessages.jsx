import { useEffect, useMemo, useState } from 'react';
import api from '../lib/api';
import PrivateChat from './PrivateChat';
import './ClientMessages.css';

const ClientMessages = () => {
  const [conversations, setConversations] = useState([]);
  const [loading, setLoading] = useState(true);
  const [activeConversation, setActiveConversation] = useState(null);
  const [showChat, setShowChat] = useState(false);
  const token = localStorage.getItem('token');

  const fetchInbox = async () => {
    try {
      const res = await api.get('/api/messages/inbox', {
        headers: { Authorization: `Bearer ${token}` },
      });
      const list = res.data || [];
      setConversations(list);

      if (!activeConversation && list.length > 0) {
        setActiveConversation(list[0]);
      } else if (activeConversation) {
        const stillExists = list.find(
          (item) => item.projectId === activeConversation.projectId && item.otherId === activeConversation.otherId
        );
        if (stillExists) {
          setActiveConversation(stillExists);
        }
      }
    } catch (err) {
      console.error(err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (!token) {
      return;
    }

    fetchInbox();
    const interval = setInterval(fetchInbox, 8000);
    return () => clearInterval(interval);
  }, [token]);

  const totalUnread = useMemo(
    () => conversations.reduce((sum, item) => sum + (item.unreadCount || 0), 0),
    [conversations]
  );

  return (
    <div className="client-messages">
      <div className="messages-header">
        <div>
          <h2>Private Messages</h2>
          <p>Stay on top of mentor and student updates</p>
        </div>
        <div className="unread-pill">
          <span className="unread-count">{totalUnread}</span>
          <span>Unread</span>
        </div>
      </div>

      {loading ? (
        <div className="messages-loading">
          <div className="spinner"></div>
          <p>Loading conversations...</p>
        </div>
      ) : conversations.length === 0 ? (
        <div className="messages-empty">
          <span className="empty-icon">Chat</span>
          <p>No private conversations yet. Open any project and message a mentor.</p>
        </div>
      ) : (
        <div className="messages-list">
          {conversations.map((conv) => (
            <button
              key={`${conv.projectId}-${conv.otherId}`}
              className={`message-row ${conv.unreadCount > 0 ? 'has-unread' : ''}`}
              onClick={() => {
                setActiveConversation(conv);
                setShowChat(true);
              }}
            >
              <div className="message-main">
                <div className="message-title">
                  <strong>{conv.otherName}</strong>
                  <span className="message-project">on {conv.projectTitle}</span>
                </div>
                <div className="message-preview">{conv.lastMessage || 'No messages yet'}</div>
              </div>
              <div className="message-meta">
                {conv.unreadCount > 0 ? (
                  <span className="unread-badge">{conv.unreadCount} new</span>
                ) : (
                  <span className="open-badge">Open</span>
                )}
              </div>
            </button>
          ))}
        </div>
      )}

      {showChat && activeConversation && (
        <PrivateChat
          projectId={activeConversation.projectId}
          otherId={activeConversation.otherId}
          otherName={activeConversation.otherName}
          userRole="client"
          token={token}
          onClose={() => {
            setShowChat(false);
            fetchInbox();
          }}
        />
      )}
    </div>
  );
};

export default ClientMessages;

