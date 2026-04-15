import { useState, useEffect, useRef } from 'react';
import api from '../lib/api';
import { showSuccess, showError } from '../utils/notificationService';
import './ProjectMessaging.css';

const ProjectMessaging = ({ project, userRole, token, userId }) => {
  const [messages, setMessages] = useState(project.messages || []);
  const [messageText, setMessageText] = useState('');
  const [isSending, setIsSending] = useState(false);
  const messagesEndRef = useRef(null);

  const scrollToBottom = () => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  };

  useEffect(() => {
    scrollToBottom();
  }, [messages]);

  const handleSendMessage = async (e) => {
    e.preventDefault();

    if (!messageText.trim()) {
      showError('Message cannot be empty', 'Empty Message');
      return;
    }

    setIsSending(true);

    try {
      const res = await api.post(
        `/api/projects/${project._id}/messages`,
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

  const getRoleTitle = (role) => {
    switch (role) {
      case 'client':
        return 'Client';
      case 'mentor':
        return 'Mentor';
      case 'student':
        return 'Student';
      default:
        return 'User';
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

  const isCurrentUserMessage = (senderId) => {
    return senderId === userId;
  };

  return (
    <div className="project-messaging">
      <div className="messaging-container">
        <div className="messages-header">
          <h3>Project Discussion</h3>
          <span className="message-count">{messages.length} messages</span>
        </div>

        {messages.length === 0 ? (
          <div className="no-messages">
            <span className="no-messages-icon">💬</span>
            <p>No messages yet. Start the conversation!</p>
          </div>
        ) : (
          <div className="messages-list">
            {messages.map((msg, idx) => (
              <div
                key={idx}
                className={`message-bubble ${isCurrentUserMessage(msg.sender) ? 'sent' : 'received'}`}
              >
                <div className="message-header-bubble">
                  <span className={`sender-role ${getRoleColor(msg.senderRole)}`}>
                    {getRoleTitle(msg.senderRole)}
                  </span>
                  <span className="message-time">
                    {new Date(msg.timestamp).toLocaleTimeString()}
                  </span>
                </div>
                <div className="message-content">
                  {msg.message}
                </div>
                {msg.attachment && (
                  <div className="message-attachment">
                    <span className="attachment-icon">📎</span>
                    {msg.attachment.fileName}
                  </div>
                )}
              </div>
            ))}
            <div ref={messagesEndRef} />
          </div>
        )}

        {/* Message Input */}
        <form onSubmit={handleSendMessage} className="message-input-form">
          <div className="input-wrapper">
            <textarea
              className="message-input"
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
            <button
              type="submit"
              className="btn-send-message"
              disabled={isSending || !messageText.trim()}
              title="Send message (Ctrl+Enter)"
            >
              {isSending ? '...' : '➤'}
            </button>
          </div>
          <div className="input-hint">
            Press Ctrl+Enter to send
          </div>
        </form>
      </div>
    </div>
  );
};

export default ProjectMessaging;

