const reportService = require('./report.service');
const { uploadImage } = require('../../services/image.service');
const { getAiServiceHealth } = require('../../services/aiClient.service');
const asyncHandler = require('../../utils/asyncHandler');
const ApiError = require('../../utils/ApiError');
const {
  createReportSchema,
  updateStatusSchema,
  verifyResolutionSchema,
  aiReviewSchema
} = require('./report.validation');

/**
 * Controller: Submit new civic report
 */
const createReport = asyncHandler(async (req, res) => {
  const { error, value } = createReportSchema.validate(req.body, { abortEarly: false });
  if (error) {
    const errorDetails = error.details.map((d) => d.message).join(', ');
    throw new ApiError(400, `Validation Error: ${errorDetails}`);
  }

  const report = await reportService.createReport(value, req.file);

  res.status(201).json({
    success: true,
    message: 'Report submitted successfully',
    data: {
      trackingId: report.trackingId,
      category: report.category,
      status: report.status,
      department: report.department,
      severity: report.severity,
      duplicateOf: report.duplicateOf || null,
      aiAnalysis: report.aiAnalysis,
      location: report.location,
      imageUrl: report.image.url,
      reporter: report.reporter,
      createdAt: report.createdAt
    }
  });
});

/**
 * Controller: Pre-upload photo proof to Cloudinary so Citizen Email Draft embeds a hosted URL
 */
const uploadEvidence = asyncHandler(async (req, res) => {
  if (!req.file) {
    throw new ApiError(400, 'Image file is required for upload');
  }

  const uploaded = await uploadImage(req.file.buffer, {
    mimetype: req.file.mimetype,
    folder: 'janshayak/reports'
  });

  res.status(200).json({
    success: true,
    data: {
      url: uploaded.url,
      publicId: uploaded.publicId,
      isCloudUrl: typeof uploaded.url === 'string' && uploaded.url.startsWith('https://'),
      originalBytes: uploaded.originalBytes,
      optimizedBytes: uploaded.optimizedBytes,
      savedPercent: uploaded.savedPercent
    }
  });
});

/**
 * Controller: Pre-submit Multimodal AI analysis (YOLOv8n + CLIP + Multilingual MiniLM)
 */
const analyzeDraft = asyncHandler(async (req, res) => {
  const { text, voiceTranscript, latitude, longitude } = req.body || {};
  if (!req.file && (!text || !text.trim()) && (!voiceTranscript || !voiceTranscript.trim())) {
    throw new ApiError(400, 'Provide a photo, description, or voice transcript for AI analysis.');
  }

  const analysis = await reportService.analyzeDraftReport({
    text: text || '',
    voiceTranscript: voiceTranscript || '',
    latitude,
    longitude,
    file: req.file || null
  });

  res.status(200).json({
    success: true,
    data: analysis
  });
});

/**
 * Controller: AI Microservice health status
 */
const getAiStatus = asyncHandler(async (req, res) => {
  const status = await getAiServiceHealth();
  res.status(200).json({
    success: true,
    data: status
  });
});

/**
 * Controller: Check nearby open duplicate reports (Gap 6)
 */
const checkNearbyReport = asyncHandler(async (req, res) => {
  const { lat, lng, category, description } = req.query;
  if (!lat || !lng || !category) {
    throw new ApiError(400, 'lat, lng, and category query parameters are required');
  }

  const result = await reportService.checkNearbyDuplicates({
    latitude: Number(lat),
    longitude: Number(lng),
    category,
    description: description || ''
  });

  res.status(200).json({
    success: true,
    data: result
  });
});

/**
 * Controller: Get all reports with filtering and search (Admin)
 */
const getAllReports = asyncHandler(async (req, res) => {
  const result = await reportService.getAllReports(req.query);

  res.status(200).json({
    success: true,
    message: 'Reports retrieved successfully',
    data: result
  });
});

/**
 * Controller: Track single report by tracking ID
 */
const getReportByTrackingId = asyncHandler(async (req, res) => {
  const { trackingId } = req.params;
  const report = await reportService.getReportByTrackingId(trackingId);

  res.status(200).json({
    success: true,
    message: 'Report tracking details found',
    data: report
  });
});

/**
 * Controller: Update report status, escalation & optional after-repair proof (Admin)
 */
const updateReportStatus = asyncHandler(async (req, res) => {
  const { trackingId } = req.params;
  const { error, value } = updateStatusSchema.validate(req.body);
  if (error) {
    throw new ApiError(400, error.details[0].message);
  }

  const updatedReport = await reportService.updateReportStatus(trackingId, value, req.file || null);

  res.status(200).json({
    success: true,
    message: `Report status updated to ${value.status}`,
    data: updatedReport
  });
});

/**
 * Controller: Admin Explainable AI Review (Accept or Override - Gap 8)
 */
const reviewAiPrediction = asyncHandler(async (req, res) => {
  const { trackingId } = req.params;
  const { error, value } = aiReviewSchema.validate(req.body);
  if (error) {
    throw new ApiError(400, error.details[0].message);
  }

  const updatedReport = await reportService.reviewAiPrediction(trackingId, value);

  res.status(200).json({
    success: true,
    message: `AI prediction marked as ${value.decision}`,
    data: updatedReport
  });
});

/**
 * Controller: Citizen Resolution Verification (Confirm Fixed or Reopen - Gap 7)
 */
const verifyResolution = asyncHandler(async (req, res) => {
  const { trackingId } = req.params;
  const { error, value } = verifyResolutionSchema.validate(req.body);
  if (error) {
    throw new ApiError(400, error.details[0].message);
  }

  const updatedReport = await reportService.verifyResolution(trackingId, value);

  res.status(200).json({
    success: true,
    message:
      value.action === 'confirmed'
        ? 'Thank you! Resolution confirmed.'
        : 'Complaint reopened for official re-inspection.',
    data: updatedReport
  });
});

/**
 * Controller: Get statistics for admin overview
 */
const getReportStats = asyncHandler(async (req, res) => {
  const stats = await reportService.getReportStats();

  res.status(200).json({
    success: true,
    message: 'Dashboard statistics calculated',
    data: stats
  });
});

module.exports = {
  createReport,
  uploadEvidence,
  analyzeDraft,
  getAiStatus,
  checkNearbyReport,
  getAllReports,
  getReportByTrackingId,
  updateReportStatus,
  reviewAiPrediction,
  verifyResolution,
  getReportStats
};
