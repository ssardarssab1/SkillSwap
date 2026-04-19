const express = require('express');
const router = express.Router();
const Message = require('../models/Message');
const Project = require('../models/Project');
const { protect } = require('../middleware/authMiddleware');

// -------------------
// GET inbox for current user (private chats)
// -------------------
router.get('/inbox', protect, async (req, res) => {
  try {
    const userId = req.user.id;
    const chats = await Message.find({
      chatType: 'private',
      participants: userId
    })
      .populate('participants', 'name role')
      .populate('projectId', 'title createdBy assignedMentors assignedStudents')
      .sort({ updatedAt: -1 });

    const inbox = chats
      .filter(chat => chat.projectId)
      .map(chat => {
        const otherParticipant = chat.participants.find(
          p => p._id.toString() !== userId
        );
        const latestMessage = chat.messages?.[chat.messages.length - 1];
        const unreadCount = (chat.messages || []).filter(
          msg =>
            msg.sender.toString() !== userId &&
            !msg.seenBy.some(id => id.toString() === userId)
        ).length;

        return {
          chatId: chat._id,
          projectId: chat.projectId._id,
          projectTitle: chat.projectId.title,
          otherId: otherParticipant?._id,
          otherName: otherParticipant?.name || 'User',
          otherRole: otherParticipant?.role || 'unknown',
          lastMessage: latestMessage?.message || '',
          lastMessageAt: latestMessage?.timestamp || chat.updatedAt,
          unreadCount
        };
      });

    res.json(inbox);
  } catch (err) {
    res.status(500).json({ message: 'Server error' });
  }
});

// -------------------
// GET inbox for current user (project discussion / common chat)
// Returns per-project unread counts based on Project.messages[].seenBy
// -------------------
router.get('/project-inbox', protect, async (req, res) => {
  try {
    const userId = req.user.id;

    const projects = await Project.find({
      $or: [
        { createdBy: userId },
        { assignedMentors: userId },
        { assignedStudents: userId }
      ]
    })
      .select('title messages updatedAt')
      .sort({ updatedAt: -1 });

    const inbox = projects.map((project) => {
      const messages = project.messages || [];
      const latest = messages.length ? messages[messages.length - 1] : null;

      const unreadCount = messages.filter((msg) => {
        if (!msg?.sender) return false;
        const senderId = msg.sender.toString();
        if (senderId === userId) return false;
        const seenBy = msg.seenBy || [];
        return !seenBy.some((id) => id.toString() === userId);
      }).length;

      return {
        projectId: project._id,
        projectTitle: project.title,
        lastMessage: latest?.message || '',
        lastMessageAt: latest?.timestamp || project.updatedAt,
        lastSenderRole: latest?.senderRole || 'user',
        unreadCount
      };
    });

    res.json(inbox);
  } catch (err) {
    res.status(500).json({ message: 'Server error' });
  }
});

// -------------------
// GET private chat between two users on a project
// -------------------
router.get('/:projectId/:otherId', protect, async (req, res) => {
  try {
    const { projectId, otherId } = req.params;
    const userId = req.user.id;

    // Verify project exists and user is part of it
    const project = await Project.findById(projectId);
    if (!project) {
      return res.status(404).json({ message: 'Project not found' });
    }

    // Check if user is involved in project
    const isClient = project.createdBy.toString() === userId;
    const isMentor = project.assignedMentors.some(m => m.toString() === userId);
    const isStudent = project.assignedStudents.some(s => s.toString() === userId);

    if (!isClient && !isMentor && !isStudent) {
      return res.status(403).json({ message: 'Access denied' });
    }

    // Validate private chat rules
    const userRole = req.user.role;
    const isValidPrivateChat = validatePrivateChat(userRole, req.user.id, otherId, project);

    if (!isValidPrivateChat) {
      return res.status(403).json({ message: 'Private chat not allowed between these users' });
    }

    // Find or create private chat
    let chat = await Message.findOne({
      projectId,
      chatType: 'private',
      participants: { $all: [userId, otherId] }
    }).populate('participants', 'name email role');

    if (!chat) {
      chat = await Message.create({
        chatType: 'private',
        projectId,
        participants: [userId, otherId],
        messages: []
      });
      chat = await chat.populate('participants', 'name email role');
    }

    res.json(chat);
  } catch (err) {
    res.status(500).json({ message: 'Server error' });
  }
});

// -------------------
// POST send private message
// -------------------
router.post('/:projectId/:otherId/send', protect, async (req, res) => {
  try {
    const { projectId, otherId } = req.params;
    const { message } = req.body;
    const userId = req.user.id;

    if (!message || !message.trim()) {
      return res.status(400).json({ message: 'Message cannot be empty' });
    }

    // Verify project
    const project = await Project.findById(projectId);
    if (!project) {
      return res.status(404).json({ message: 'Project not found' });
    }

    // Validate private chat permission
    const isValidPrivateChat = validatePrivateChat(req.user.role, userId, otherId, project);
    if (!isValidPrivateChat) {
      return res.status(403).json({ message: 'Private chat not allowed' });
    }

    // Find or create chat
    let chat = await Message.findOne({
      projectId,
      chatType: 'private',
      participants: { $all: [userId, otherId] }
    });

    if (!chat) {
      chat = await Message.create({
        chatType: 'private',
        projectId,
        participants: [userId, otherId],
        messages: []
      });
    }

    // Add message
    chat.messages.push({
      sender: userId,
      senderRole: req.user.role,
      message: message.trim(),
      seenBy: [userId],
      timestamp: new Date()
    });

    await chat.save();
    await chat.populate('participants', 'name email role');

    res.json(chat);
  } catch (err) {
    res.status(500).json({ message: 'Server error' });
  }
});

// -------------------
// PUT mark private message as seen
// -------------------
router.put('/:projectId/:otherId/mark-seen', protect, async (req, res) => {
  try {
    const { projectId, otherId } = req.params;
    const userId = req.user.id;

    const chat = await Message.findOne({
      projectId,
      chatType: 'private',
      participants: { $all: [userId, otherId] }
    });

    if (!chat) {
      return res.status(404).json({ message: 'Chat not found' });
    }

    // Mark all sender's messages as seen by current user
    chat.messages.forEach(msg => {
      if (
        msg.sender.toString() !== userId &&
        !msg.seenBy.some(id => id.toString() === userId)
      ) {
        msg.seenBy.push(userId);
      }
    });

    await chat.save();
    res.json(chat);
  } catch (err) {
    res.status(500).json({ message: 'Server error' });
  }
});

// -------------------
// Helper function to validate private chat permissions
// -------------------
function validatePrivateChat(userRole, userId, otherId, project) {
  // Student can message mentor
  if (userRole === 'student' && project.assignedMentors.some(m => m.toString() === otherId)) {
    return true;
  }

  // Mentor can message student
  if (userRole === 'mentor' && project.assignedStudents.some(s => s.toString() === otherId)) {
    return true;
  }

  // Client can message mentor
  if (userRole === 'client' && project.assignedMentors.some(m => m.toString() === otherId)) {
    return true;
  }

  // Mentor can message client
  if (userRole === 'mentor' && project.createdBy.toString() === otherId) {
    return true;
  }

  // All other combinations blocked (client-student, etc)
  return false;
}

module.exports = router;
