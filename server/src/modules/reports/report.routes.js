const express = require('express');
const router = express.Router();
const reportController = require('./report.controller');
const upload = require('../../middleware/uploadMiddleware');
const { protect, requireRole } = require('../../middleware/authMiddleware');

// Public Citizen & Multimodal AI Endpoints
router.get('/ai-status', reportController.getAiStatus);
router.post('/upload-evidence', upload.single('image'), reportController.uploadEvidence);
router.post('/analyze', upload.single('image'), reportController.analyzeDraft);
router.get('/nearby', reportController.checkNearbyReport);
router.post('/', upload.single('image'), reportController.createReport);
router.get('/track/:trackingId', reportController.getReportByTrackingId);
router.post('/track/:trackingId/verify', reportController.verifyResolution);

// Protected Admin Endpoints (Gap 9: Strict JWT + Admin RBAC)
router.get('/stats', protect, requireRole('admin'), reportController.getReportStats);
router.get('/', protect, requireRole('admin'), reportController.getAllReports);
router.patch(
  '/:trackingId/status',
  protect,
  requireRole('admin'),
  upload.single('afterImage'),
  reportController.updateReportStatus
);
router.patch(
  '/:trackingId/ai-review',
  protect,
  requireRole('admin'),
  reportController.reviewAiPrediction
);

module.exports = router;
