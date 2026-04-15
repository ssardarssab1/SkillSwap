const express = require('express');
const { protect } = require('../middleware/authMiddleware');
const {
  allowRoles,
  isProjectMember,
  isProjectOwner,
  loadProject
} = require('../middleware/projectAccessMiddleware');
const {
  confirmProjectPayment,
  getProjectPayment,
  payProjectManually
} = require('../controllers/paymentController');

const router = express.Router();

router.get(
  '/:projectId',
  protect,
  loadProject({ paramName: 'projectId' }),
  isProjectMember(),
  getProjectPayment
);

router.post(
  '/pay/:projectId',
  protect,
  allowRoles('client'),
  loadProject({ paramName: 'projectId' }),
  isProjectOwner(),
  payProjectManually
);

router.post(
  '/confirm/:projectId',
  protect,
  allowRoles('mentor'),
  loadProject({ paramName: 'projectId' }),
  confirmProjectPayment
);

module.exports = router;
