import { useState, useEffect, useRef } from 'react';
import api from '../lib/api';
import { showError } from '../utils/notificationService';
import './PrivateChat.css';

const PrivateChat = ({ projectId, otherId, otherName, token, onClose }) => {
  const [messages, setMessages] = useState([]);
  const [messageText, setMessageText] = useState('');
  const [isSending, setIsSending] = useState(false);
  const [isLoading, setIsLoading] = useState(true);
  const messagesEndRef = useRef(null);

  const currentUser = JSON.parse(localStorage.getItem('user') || '{}');
  const currentUserId = currentUser._id || currentUser.id;

  const scrollToBottom = () => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  };

  useEffect(() => {
    scrollToBottom();
  }, [messages]);

  const loadChat = async () => {
    try {
      const res = await api.get(`/api/messages/${projectId}/${otherId}`, {
        headers: { Authorization: `Bearer ${token}` },
      });

      setMessages(res.data.messages || []);
    } catch (err) {
      showError(err.response?.data?.message || 'Failed to load chat', 'Load Error');
      return;
    } finally {
      setIsLoading(false);
    }

    // Non-blocking: marking messages as seen should not surface an error if chat loaded successfully.
    try {
      await api.put(
        `/api/messages/${projectId}/${otherId}/mark-seen`,
        {},
        { headers: { Authorization: `Bearer ${token}` } }
      );
    } catch (err) {
      console.warn('Failed to mark messages as seen', err);
    }
  };

  useEffect(() => {
    setIsLoading(true);
    loadChat();

    const interval = setInterval(loadChat, 5000);
    return () => clearInterval(interval);
  }, [projectId, otherId, token]);

  const handleSendMessage = async (e) => {
    e.preventDefault();

    if (!messageText.trim()) {
      showError('Message cannot be empty', 'Empty Message');
      return;
    }

    setIsSending(true);

    try {
      const res = await api.post(
        `/api/messages/${projectId}/${otherId}/send`,
        { message: messageText },
        { headers: { Authorization: `Bearer ${token}` } }
      );

      setMessages(res.data.messages || []);
      setMessageText('');
    } catch (err) {
      showError(err.response?.data?.message || 'Failed to send message', 'Send Failed');
    } finally {
      setIsSending(false);
    }
  };

  const getRoleColor = (role) => {
    switch (role) {
      case 'client':
        return 'role-client';
      case 'mentor':
        return 'role-mentor';
      case 'student':
        return 'role-student';
      default:
        return 'role-default';
    }
  };

  const normalizeId = (value) => {
    if (!value) return '';
    if (typeof value === 'string') return value;
    if (typeof value === 'object' && value._id) return value._id;
    return String(value);
  };

  return (
    <div className="private-chat-overlay">
      <div className="private-chat-container">
        <div className="chat-header">
          <div className="chat-title">
            <h3>Private Conversation with {otherName}</h3>
            <span className="chat-subtitle">Private - Only you two can see this</span>
          </div>
          <button className="btn-close-chat" onClick={onClose}>
            X
          </button>
        </div>

        {isLoading ? (
          <div className="chat-loading">
            <div className="spinner"></div>
            <p>Loading conversation...</p>
          </div>
        ) : (
          <>
            {messages.length === 0 ? (
              <div className="chat-empty">
                <span className="empty-icon">Chat</span>
                <p>Start the conversation</p>
              </div>
            ) : (
              <div className="messages-list-private">
                {messages.map((msg, idx) => {
                  const senderId = normalizeId(msg.sender);
                  const isSentByCurrentUser = senderId === normalizeId(currentUserId);

                  return (
                    <div key={idx} className={`message-bubble-private ${isSentByCurrentUser ? 'sent' : 'received'}`}>
                      <div className="message-header-private">
                        <span className={`sender-role-private ${getRoleColor(msg.senderRole)}`}>
                          {msg.senderRole === 'client' ? 'Client' : msg.senderRole === 'mentor' ? 'Mentor' : 'Student'}
                        </span>
                        <span className="message-time-private">{new Date(msg.timestamp).toLocaleTimeString()}</span>
                      </div>
                      <div className="message-content-private">{msg.message}</div>
                    </div>
                  );
                })}
                <div ref={messagesEndRef} />
              </div>
            )}

            <form onSubmit={handleSendMessage} className="chat-input-form">
              <div className="input-wrapper-private">
                <textarea
                  className="chat-input-private"
                  placeholder="Type your message..."
                  value={messageText}
                  onChange={(e) => setMessageText(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' && e.ctrlKey) {
                      handleSendMessage(e);
                    }
                  }}
                  rows="3"
                  disabled={isSending}
                />
                <button type="submit" className="btn-send-private" disabled={isSending || !messageText.trim()} title="Send message (Ctrl+Enter)">
                  {isSending ? '...' : 'Send'}
                </button>
              </div>
              <div className="input-hint-private">Ctrl+Enter to send - Private conversation</div>
            </form>
          </>
        )}
      </div>
    </div>
  );
};

export default PrivateChat;

