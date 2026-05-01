const express = require('express');
const router = express.Router();
const path = require('path');
const fs = require('fs');
const Project = require('../models/Project');
const { protect } = require('../middleware/authMiddleware');
const {
  allowRoles,
  isProjectMember,
  isProjectOwner,
  loadProject,
  requirePaidAccess
} = require('../middleware/projectAccessMiddleware');
const { requireEarningEligibility } = require('../middleware/testingPhaseMiddleware');
const upload = require('../config/multer');
const {
  confirmProjectPayment,
  handleJazzCashReturn,
  initiateJazzCashCheckout,
  payProjectManually
} = require('../controllers/paymentController');
const {
  PAYMENT_STATUS,
  finalizeProjectCompletion,
  markProjectAwaitingPayment,
  syncPaymentSnapshot
} = require('../services/paymentService');
const {
  authorizeProjectFileAccess,
  findProjectFileByName
} = require('../services/fileAccessService');

const addTimelineEntry = (project, event, updatedBy) => {
  if (!project.timeline) {
    project.timeline = [];
  }

  project.timeline.push({
    event,
    date: new Date(),
    updatedBy
  });
};

const addActivityLog = (project, action, description, user) => {
  if (!project.activityLog) {
    project.activityLog = [];
  }

  project.activityLog.push({
    action,
    description,
    user,
    timestamp: new Date()
  });
};

const addNotifications = (project, notifications) => {
  if (!project.notifications) {
    project.notifications = [];
  }

  notifications.forEach((notification) => {
    project.notifications.push({
      role: notification.role || 'all',
      title: notification.title,
      message: notification.message,
      createdAt: new Date()
    });
  });
};

const fetchPopulatedProjectById = (projectId) =>
  Project.findById(projectId)
    .populate('createdBy', 'name email')
    .populate('assignedMentors', 'name email expertise')
    .populate('assignedStudents', 'name email');

// -------------------
// Helper function to check and update project status based on deadline
// -------------------
const updateProjectStatusByDeadline = async () => {
  try {
    const now = new Date();
    
    // Find all non-expired projects with deadlines in the past
    const projectsToExpire = await Project.find({
      status: { $nin: ['Expired', 'Archived', 'Completed'] },
      deadline: { $lt: now }
    });

    // Update their status to Expired and add to timeline
    for (const project of projectsToExpire) {
      project.status = 'Expired';
      
      // Add to timeline
      if (!project.timeline) project.timeline = [];
      project.timeline.push({
        event: 'Deadline Passed',
        date: now,
        updatedBy: 'System'
      });
      
      // Add to activity log
      if (!project.activityLog) project.activityLog = [];
      project.activityLog.push({
        action: 'Status Changed',
        description: 'Project marked as Expired - deadline has passed',
        user: 'System',
        timestamp: now
      });
      
      await project.save();
    }
  } catch (err) {
    console.error('Error updating project status by deadline:', err);
  }
};

// -------------------
// GET available projects for mentors
// -------------------
router.get('/available', protect, async (req, res) => {
  try {
    if (req.user.role !== 'mentor') {
      return res.status(403).json({ message: 'Access denied' });
    }
    
    // Update statuses based on deadline before returning
    await updateProjectStatusByDeadline();
    
    // Projects with no assigned mentor yet
    const projects = await Project.find({ assignedMentors: { $size: 0 } });
    res.json(projects);
  } catch (err) {
    res.status(500).json({ message: 'Server error' });
  }
});

// -------------------
// POST create project by client
// -------------------
router.post('/', protect, async (req, res) => {
  try {
    if (req.user.role !== 'client') {
      return res.status(403).json({ message: 'Access denied' });
    }

    const { title, description, skills, deadline, budget, companyName } = req.body;

    const project = await Project.create({
      title,
      description,
      skills: Array.isArray(skills) ? skills : [],
      deadline,
      budget,
      companyName,
      createdBy: req.user.id,
      assignedMentors: [],
      assignedStudents: [],
      status: 'Open',
      timeline: [
        {
          event: 'Project Uploaded',
          date: new Date(),
          updatedBy: req.user.id
        }
      ],
      activityLog: [
        {
          action: 'Project Created',
          description: 'Client uploaded a new project and opened the workflow',
          user: req.user.id,
          timestamp: new Date()
        }
      ]
    });

    res.status(201).json(project);
  } catch (err) {
    res.status(500).json({ message: 'Server error' });
  }
});

// -------------------
// GET projects assigned to logged-in mentor
// -------------------
router.get('/my', protect, async (req, res) => {
  try {
    if (req.user.role !== 'mentor') {
      return res.status(403).json({ message: 'Access denied' });
    }

    // Update statuses based on deadline before returning
    await updateProjectStatusByDeadline();

    const projects = await Project.find({ assignedMentors: req.user.id });
    res.json(projects);
  } catch (err) {
    res.status(500).json({ message: 'Server error' });
  }
});

// -------------------
// POST assign project to students
// -------------------
router.post('/:id/assign', protect, async (req, res) => {
  try {
    if (req.user.role !== 'mentor') {
      return res.status(403).json({ message: 'Access denied' });
    }

    const { students } = req.body; // array of student IDs
    const project = await Project.findById(req.params.id);
    if (!project) return res.status(404).json({ message: 'Project not found' });

    // Add assigned students and set status
    project.assignedStudents = students;
    project.status = 'In Progress';
    if (!project.assignedMentors.some(id => id.toString() === req.user.id)) {
      project.assignedMentors.push(req.user.id);
    }

    addTimelineEntry(project, 'Mentor Assigned Student', req.user.id);
    addActivityLog(project, 'Assignment', 'Mentor assigned the project to student collaborators', req.user.id);

    await project.save();
    res.json(project);
  } catch (err) {
    res.status(500).json({ message: 'Server error' });
  }
});

// -------------------
// GET projects assigned to logged-in student
// -------------------
router.get('/student', protect, async (req, res) => {
  try {
    if (req.user.role !== 'student') {
      return res.status(403).json({ message: 'Access denied' });
    }

    // Earning phase gate: student must complete a course and pass its mentor test.
    // This keeps earning-projects locked until the testing phase is cleared.
    return requireEarningEligibility()(req, res, async () => {

    // Update statuses based on deadline before returning
    await updateProjectStatusByDeadline();

    const projects = await Project.find({ assignedStudents: req.user.id })
      .populate('assignedMentors', 'name email');

    res.json(projects);
    });
  } catch (err) {
    res.status(500).json({ message: 'Server error' });
  }
});

// -------------------
// GET projects created by logged-in client
// -------------------
router.get('/client', protect, async (req, res) => {
  try {
    if (req.user.role !== 'client') {
      return res.status(403).json({ message: 'Access denied' });
    }

    // Update statuses based on deadline before returning
    await updateProjectStatusByDeadline();

    const projects = await Project.find({ createdBy: req.user.id })
      .populate('assignedMentors', 'name email')
      .populate('assignedStudents', 'name email');
    res.json(projects);
  } catch (err) {
    res.status(500).json({ message: 'Server error' });
  }
});

// -------------------
// GET single project by ID (any role can view)
// -------------------
router.get('/:id', protect, async (req, res) => {
  try {
    // Update statuses based on deadline before returning
    await updateProjectStatusByDeadline();

    const project = await Project.findById(req.params.id)
      .populate('createdBy', 'name email')
      .populate('assignedMentors', 'name email expertise')
      .populate('assignedStudents', 'name email');

    if (!project) {
      return res.status(404).json({ message: 'Project not found' });
    }

    // Check access: only creator (client), assigned mentor, or assigned student can view
    const isCreator = project.createdBy._id.toString() === req.user.id;
    const isMentor = project.assignedMentors.some(m => m._id.toString() === req.user.id);
    const isStudent = project.assignedStudents.some(s => s._id.toString() === req.user.id);

    if (!isCreator && !isMentor && !isStudent) {
      return res.status(403).json({ message: 'Access denied' });
    }

    syncPaymentSnapshot(project);
    res.json(project);
  } catch (err) {
    res.status(500).json({ message: 'Server error' });
  }
});

// -------------------
// PUT update project status
// -------------------
router.put('/:id/status', protect, async (req, res) => {
  try {
    const { status } = req.body;
    const project = await Project.findById(req.params.id);

    if (!project) {
      return res.status(404).json({ message: 'Project not found' });
    }

    // Only mentor or client can update status
    const isMentor = project.assignedMentors.some(m => m.toString() === req.user.id);
    const isClient = project.createdBy.toString() === req.user.id;

    if (!isMentor && !isClient) {
      return res.status(403).json({ message: 'Access denied' });
    }

    syncPaymentSnapshot(project);

    if (status === 'Completed' && project.paymentStatus !== PAYMENT_STATUS.CONFIRMED) {
      return res.status(400).json({ message: 'paymentStatus must be confirmed before marking the project as completed' });
    }

    if (status === 'Completed') {
      if (project.status === 'Completed') {
        syncPaymentSnapshot(project);
        return res.json(project);
      }

      const completedProject = await finalizeProjectCompletion({
        projectId: project._id,
        updatedBy: req.user.id
      });
      return res.json(completedProject);
    } else {
      project.status = status;
      syncPaymentSnapshot(project);
    }

    await project.save();
    res.json(project);
  } catch (err) {
    res.status(500).json({ message: 'Server error' });
  }
});

// -------------------
// PUT pin/unpin project
// -------------------
router.put('/:id/pin', protect, async (req, res) => {
  try {
    const { pinned } = req.body;
    const project = await Project.findById(req.params.id);

    if (!project) {
      return res.status(404).json({ message: 'Project not found' });
    }

    // Only mentor can pin/unpin
    if (req.user.role !== 'mentor') {
      return res.status(403).json({ message: 'Access denied' });
    }

    project.pinned = pinned;
    await project.save();

    const populatedProject = await fetchPopulatedProjectById(project._id);
    syncPaymentSnapshot(populatedProject);
    res.json(populatedProject);
  } catch (err) {
    res.status(500).json({ message: 'Server error' });
  }
});

// -------------------
// PUT archive project
// -------------------
router.put('/:id/archive', protect, async (req, res) => {
  try {
    const project = await Project.findById(req.params.id);

    if (!project) {
      return res.status(404).json({ message: 'Project not found' });
    }

    // Only mentor can archive
    if (req.user.role !== 'mentor') {
      return res.status(403).json({ message: 'Access denied' });
    }

    project.archived = true;
    project.archivedAt = new Date();
    await project.save();

    const populatedProject = await fetchPopulatedProjectById(project._id);
    syncPaymentSnapshot(populatedProject);
    res.json(populatedProject);
  } catch (err) {
    res.status(500).json({ message: 'Server error' });
  }
});

// -------------------
// DELETE project
// -------------------
router.delete('/:id', protect, async (req, res) => {
  try {
    const project = await Project.findById(req.params.id);

    if (!project) {
      return res.status(404).json({ message: 'Project not found' });
    }

    // Only mentor can delete, and only if NOT assigned
    if (req.user.role !== 'mentor') {
      return res.status(403).json({ message: 'Access denied' });
    }

    if (project.assignedStudents.length > 0) {
      return res.status(400).json({ message: 'Cannot delete project that has assigned students' });
    }

    await Project.findByIdAndDelete(req.params.id);
    res.json({ message: 'Project deleted successfully' });
  } catch (err) {
    res.status(500).json({ message: 'Server error' });
  }
});

// -------------------
// POST submit project work (student) - with file upload
// -------------------
router.post('/:id/submit', protect, upload.array('files', 10), async (req, res) => {
  try {
    if (req.user.role !== 'student') {
      return res.status(403).json({ message: 'Access denied' });
    }

    // Earning phase gate: only eligible students can submit earning work.
    await new Promise((resolve, reject) =>
      requireEarningEligibility()(req, res, (err) => (err ? reject(err) : resolve()))
    );

    console.log('[submit] content-type:', req.headers['content-type']);
    console.log('[submit] body keys:', Object.keys(req.body || {}));
    console.log('[submit] files:', Array.isArray(req.files) ? req.files.length : 0);

    const { submissionText } = req.body;
    const project = await Project.findById(req.params.id);

    if (!project) {
      return res.status(404).json({ message: 'Project not found' });
    }

    // Block submissions once work is approved / payment flow is active.
    const lockedStatuses = [
      'Approved',
      'Awaiting Payment',
      'Approved - Awaiting Payment',
      'Payment Confirmed',
      'Completed'
    ];

    if (project.mentorReview?.status === 'Approved' || lockedStatuses.includes(project.status)) {
      return res.status(400).json({
        message: 'This project is already approved and can no longer accept submissions.'
      });
    }

    // Only allow submissions when actively working or when revisions are requested.
    const allowedSubmitStatuses = ['Assigned', 'In Progress', 'Revision Requested'];
    if (!allowedSubmitStatuses.includes(project.status)) {
      return res.status(400).json({
        message: `Submissions are not allowed while project status is "${project.status}".`
      });
    }

    // Check if student is assigned to this project
    if (!project.assignedStudents.some(id => id.toString() === req.user.id)) {
      return res.status(403).json({ message: 'Not assigned to this project' });
    }

    // Check if files were uploaded
    if (!req.files || req.files.length === 0) {
      return res.status(400).json({
        message: "No files uploaded. Ensure the request uses multipart/form-data and files are sent with field name 'files'."
      });
    }

    console.log(`Student submitted ${req.files.length} file(s) for project ${req.params.id}`);

    const isResubmission =
      project.status === 'Revision Requested' || project.mentorReview?.status === 'Revision Requested';

    // Process uploaded files
    const submissionFiles = req.files.map(file => {
      const resolvedPath = path.resolve(file.path);
      console.log(`Processing file: ${file.originalname} (${file.filename}) -> ${resolvedPath}`);
      return {
        fileName: file.originalname,
        storedFileName: file.filename,
        fileSize: file.size,
        fileType: file.mimetype,
        filePath: resolvedPath,
        fileUrl: '',
        uploadedAt: new Date()
      };
    });

    // Add submission
    if (!project.submissions) project.submissions = [];
    project.submissions.push({
      submittedBy: req.user.id,
      submissionText,
      submissionFiles: submissionFiles,
      status: 'Pending Review'
    });

    const latestSubmission = project.submissions[project.submissions.length - 1];
    (latestSubmission.submissionFiles || []).forEach((file) => {
      file.fileUrl = `/api/files/${file._id}`;
    });

    // Reset mentor review so mentor can review this fresh submission.
    project.mentorReview = {
      reviewedBy: null,
      feedback: '',
      status: 'Pending',
      reviewedAt: null
    };

    // Update project status
    project.status = isResubmission ? 'Resubmitted' : 'Submitted';

    // Add to timeline
    if (!project.timeline) project.timeline = [];
    project.timeline.push({
      event: isResubmission ? 'Student Resubmitted Work' : 'Student Submitted Work',
      date: new Date(),
      updatedBy: req.user.id
    });

    // Add to activity log
    if (!project.activityLog) project.activityLog = [];
    project.activityLog.push({
      action: 'Submission',
      description: isResubmission
        ? 'Student resubmitted the project work for mentor review'
        : 'Student submitted project work for review',
      user: req.user.id,
      timestamp: new Date()
    });

    // Notify mentor(s) so they can review the (re)submission.
    addNotifications(project, [
      {
        role: 'mentor',
        title: isResubmission ? 'Work Resubmitted' : 'New Submission',
        message: isResubmission
          ? 'The student resubmitted work for your review.'
          : 'The student submitted work for your review.'
      }
    ]);

    await project.save();
    console.log(`Submission saved successfully for project ${req.params.id}`);

    const populatedProject = await fetchPopulatedProjectById(project._id);
    syncPaymentSnapshot(populatedProject);
    res.json(populatedProject);
  } catch (err) {
    console.error('Submission error:', err);
    // Clean up uploaded files on error
    if (req.files) {
      req.files.forEach(file => {
        fs.unlink(file.path, err => {
          if (err) console.error('Error deleting file:', err);
        });
      });
    }
    res.status(500).json({ message: err.message || 'Failed to submit work' });
  }
});

// -------------------
// PUT approve/request revisions (mentor)
// -------------------
router.put('/:id/review', protect, async (req, res) => {
  try {
    if (req.user.role !== 'mentor') {
      return res.status(403).json({ message: 'Access denied' });
    }

    const { status, feedback } = req.body;
    const project = await Project.findById(req.params.id);

    if (!project) {
      return res.status(404).json({ message: 'Project not found' });
    }

    // Check if mentor is assigned to this project
    if (!project.assignedMentors.some(m => m.toString() === req.user.id)) {
      return res.status(403).json({ message: 'Not assigned to this project' });
    }

    if (!project.submissions || project.submissions.length === 0) {
      return res.status(400).json({ message: 'No submissions are available for review' });
    }

    // Update mentor review
    if (!project.mentorReview) project.mentorReview = {};
    project.mentorReview.reviewedBy = req.user.id;
    project.mentorReview.feedback = feedback;
    project.mentorReview.status = status; // 'Approved' or 'Revision Requested'
    project.mentorReview.reviewedAt = new Date();

    // Apply review status to latest submission so re-submissions remain reviewable.
    if (project.submissions && project.submissions.length > 0) {
      const latestSubmission = project.submissions[project.submissions.length - 1];
      latestSubmission.status = status === 'Approved' ? 'Approved' : 'Revisions Required';
    }

    // Update project status based on review
    if (status === 'Approved') {
      markProjectAwaitingPayment(project, req.user.id);
      addTimelineEntry(project, 'Mentor Approved Work', req.user.id);
      addActivityLog(project, 'Review', 'Mentor approved the latest submission and opened payment', req.user.id);
      addNotifications(project, [
        {
          role: 'client',
          title: 'Work Approved',
          message: 'The mentor approved the latest submission. Payment is now available.'
        },
        {
          role: 'student',
          title: 'Work Approved',
          message: 'The mentor approved your latest submission.'
        }
      ]);
    } else if (status === 'Revision Requested') {
      project.status = 'Revision Requested';
      project.revisionCount = (project.revisionCount || 0) + 1;
      addNotifications(project, [
        {
          role: 'student',
          title: 'Revisions Requested',
          message: 'The mentor requested changes on your latest submission.'
        }
      ]);
    }

    if (status !== 'Approved') {
      addTimelineEntry(project, 'Revisions Requested', req.user.id);
      addActivityLog(project, 'Review', 'Mentor requested revisions on the work', req.user.id);
    }

    await project.save();

    const populatedProject = await fetchPopulatedProjectById(project._id);
    syncPaymentSnapshot(populatedProject);
    res.json(populatedProject);
  } catch (err) {
    res.status(500).json({ message: 'Server error' });
  }
});

// -------------------
// PUT record client payment (client)
// -------------------
router.put(
  '/:id/pay',
  protect,
  allowRoles('client'),
  loadProject({ paramName: 'id' }),
  isProjectOwner(),
  payProjectManually
);

// -------------------
// POST initiate JazzCash payment (client)
// -------------------
router.post(
  '/:id/pay/jazzcash/initiate',
  protect,
  allowRoles('client'),
  loadProject({ paramName: 'id' }),
  isProjectOwner(),
  initiateJazzCashCheckout
);

// -------------------
// POST JazzCash return/callback (gateway)
// -------------------
router.post('/payments/jazzcash/return', handleJazzCashReturn);

// -------------------
// PUT confirm payment received (mentor)
// -------------------
router.put(
  '/:id/confirm-payment',
  protect,
  allowRoles('mentor'),
  loadProject({ paramName: 'id' }),
  confirmProjectPayment
);

// -------------------
// POST send message (any role)
// -------------------
router.post('/:id/messages', protect, async (req, res) => {
  try {
    const { message, attachment } = req.body;
    const project = await Project.findById(req.params.id);

    if (!project) {
      return res.status(404).json({ message: 'Project not found' });
    }

    // Verify user is part of this project
    const isClient = project.createdBy.toString() === req.user.id;
    const isMentor = project.assignedMentors.some(m => m.toString() === req.user.id);
    const isStudent = project.assignedStudents.some(s => s.toString() === req.user.id);

    if (!isClient && !isMentor && !isStudent) {
      return res.status(403).json({ message: 'Access denied' });
    }

    // Add message
    if (!project.messages) project.messages = [];
    project.messages.push({
      sender: req.user.id,
      senderRole: req.user.role,
      message,
      attachment: attachment || null,
      seenBy: [req.user.id],
      timestamp: new Date()
    });

    await project.save();
    res.json(project);
  } catch (err) {
    res.status(500).json({ message: 'Server error' });
  }
});

// -------------------
// PUT mark message as seen
// -------------------
router.put('/:id/messages/:messageId/seen', protect, async (req, res) => {
  try {
    const project = await Project.findById(req.params.id);

    if (!project) {
      return res.status(404).json({ message: 'Project not found' });
    }

    const message = project.messages.id(req.params.messageId);
    if (!message) {
      return res.status(404).json({ message: 'Message not found' });
    }

    // Add user to seenBy if not already there
    if (!message.seenBy.some(id => id.toString() === req.user.id)) {
      message.seenBy.push(req.user.id);
    }

    await project.save();
    res.json(project);
  } catch (err) {
    res.status(500).json({ message: 'Server error' });
  }
});

// GET client dashboard statistics
router.get('/stats/client', protect, async (req, res) => {
  try {
    if (req.user.role !== 'client') {
      return res.status(403).json({ message: 'Not authorized' });
    }

    const projects = await Project.find({ createdBy: req.user.id });

    const stats = {
      totalProjects: projects.length,
      openProjects: projects.filter(p => p.status === 'Open').length,
      inProgressProjects: projects.filter(p => p.status === 'In Progress' || p.status === 'Assigned' || p.status === 'Submitted').length,
      awaitingPayment: projects.filter(p => ['Awaiting Payment', 'Approved - Awaiting Payment'].includes(p.status)).length,
      completedProjects: projects.filter(p => p.status === 'Completed').length,
      archivedProjects: projects.filter(p => p.status === 'Archived').length
    };

    res.json(stats);
  } catch (err) {
    res.status(500).json({ message: 'Server error' });
  }
});

// GET mentor dashboard statistics
router.get('/stats/mentor', protect, async (req, res) => {
  try {
    if (req.user.role !== 'mentor') {
      return res.status(403).json({ message: 'Not authorized' });
    }

    const projects = await Project.find({ assignedMentors: req.user.id });

    const stats = {
      assignedProjects: projects.length,
      inProgressProjects: projects.filter(p => p.status === 'Assigned' || p.status === 'In Progress' || p.status === 'Submitted').length,
      pendingReview: projects.filter(p => p.status === 'Submitted' && (!p.mentorReview || p.mentorReview.status === 'Pending')).length,
      requestedRevisions: projects.filter(p => p.mentorReview && p.mentorReview.status === 'Revision Requested').length,
      approvedProjects: projects.filter(p => p.mentorReview && p.mentorReview.status === 'Approved').length,
      awaitingPayment: projects.filter(p => ['Awaiting Payment', 'Approved - Awaiting Payment'].includes(p.status)).length,
      completedProjects: projects.filter(p => p.status === 'Completed').length
    };

    res.json(stats);
  } catch (err) {
    res.status(500).json({ message: 'Server error' });
  }
});

// GET student dashboard statistics
router.get('/stats/student', protect, async (req, res) => {
  try {
    if (req.user.role !== 'student') {
      return res.status(403).json({ message: 'Not authorized' });
    }

    const projects = await Project.find({ assignedStudents: req.user.id });

    const stats = {
      assignedProjects: projects.length,
      inProgressProjects: projects.filter(p => p.status === 'Assigned' || p.status === 'In Progress').length,
      submittedProjects: projects.filter(p => p.status === 'Submitted').length,
      revisionRequested: projects.filter(p => p.mentorReview && p.mentorReview.status === 'Revision Requested').length,
      approvedProjects: projects.filter(p => p.mentorReview && p.mentorReview.status === 'Approved').length,
      completedProjects: projects.filter(p => p.status === 'Completed').length
    };

    res.json(stats);
  } catch (err) {
    res.status(500).json({ message: 'Server error' });
  }
});

// -------------------
// GET download file from submission
// -------------------
router.get(
  '/:projectId/download/:filename',
  protect,
  loadProject({ paramName: 'projectId' }),
  isProjectMember(),
  requirePaidAccess({ clientOnly: true }),
  async (req, res) => {
  try {
    const requestedFilename = decodeURIComponent(req.params.filename);
    const project = req.project;

    // Validate filename to prevent directory traversal attacks
    if (requestedFilename.includes('..') || requestedFilename.includes('/') || requestedFilename.includes('\\')) {
      console.log(`Invalid filename attempt: ${requestedFilename}`);
      return res.status(400).json({ message: 'Invalid filename' });
    }

    authorizeProjectFileAccess(project, req.user);

    const { file, absolutePath } = findProjectFileByName(project, requestedFilename);
    console.log('[files] legacy download request', {
      requestedFilename,
      projectId: project._id.toString(),
      userId: req.user.id,
      absolutePath
    });

    const inline = req.query.mode === 'inline';
    const mimeType = file.fileType || 'application/octet-stream';

    res.setHeader(
      'Content-Disposition',
      `${inline ? 'inline' : 'attachment'}; filename="${file.fileName || requestedFilename}"`
    );
    res.setHeader('Content-Type', mimeType);
    res.setHeader('Access-Control-Allow-Origin', '*');
    return res.sendFile(absolutePath);
  } catch (err) {
    console.error('Download endpoint error:', err);
    if (!res.headersSent) {
      res.status(err.status || 500).json({ message: err.status ? err.message : 'Server error' });
    }
  }
});

module.exports = router;
