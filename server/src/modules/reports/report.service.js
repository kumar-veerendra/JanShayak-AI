const Report = require('./report.model');
const { uploadImage } = require('../../services/image.service');
const { reverseGeocode } = require('../../services/location.service');
const { identifyDepartmentAsync } = require('../../services/departmentRouter.service');
const { classifySeverity } = require('../../services/severityScorer.service');
const { findNearbyDuplicate } = require('../../services/duplicateDetector.service');
const { analyzeWithAI } = require('../../services/aiClient.service');
const generateTrackingId = require('../../utils/generateTrackingId');
const ApiError = require('../../utils/ApiError');
const { REPORT_STATUS } = require('../../constants/reportStatus');

/**
 * Creates a new report with image storage, reverse geocoding,
 * Gap 4 (Automatic Department Identification), and Gap 5 (Rule-Based Severity Classification).
 */
const createReport = async (reportData, file) => {
  const preUploadedUrl =
    typeof reportData.preUploadedImageUrl === 'string' && reportData.preUploadedImageUrl.startsWith('https://')
      ? reportData.preUploadedImageUrl.trim()
      : '';

  if (!file && !preUploadedUrl) {
    throw new ApiError(400, 'A photo proof of the civic issue is required');
  }

  // 1. Reuse pre-uploaded Cloudinary URL if provided (avoids duplicate cloud storage), else upload
  const uploadResult = preUploadedUrl
    ? {
        url: preUploadedUrl,
        publicId: (reportData.preUploadedPublicId || '').trim()
      }
    : await uploadImage(file.buffer, {
        mimetype: file.mimetype,
        folder: 'janshayak/reports'
      });

  // 2. Perform reverse geocoding to obtain human-readable address
  const addressInfo = await reverseGeocode(reportData.latitude, reportData.longitude);

  const combinedContext = [reportData.description || '', reportData.voiceTranscript || ''].filter(Boolean).join(' ');

  // 3. Gap 2, 3, 4, 5, 8: Run Multimodal AI (YOLOv8n + CLIP + Multilingual MiniLM with rule fallback)
  const aiResult = await analyzeWithAI({
    text: reportData.description || '',
    voiceTranscript: reportData.voiceTranscript || '',
    imageBuffer: file?.buffer || null,
    mimetype: file?.mimetype || 'image/jpeg',
    filename: file?.originalname || 'issue.jpg',
    categoryHint: reportData.category,
    addressInfo
  });

  // Use pretrained ML severity when online; blend/fallback safely to rule-based classifier
  const ruleSeverity = classifySeverity({
    category: reportData.category,
    description: combinedContext
  });
  const severityInfo = aiResult.aiServiceOnline && aiResult.severity
    ? {
        level: aiResult.severity.score >= ruleSeverity.score ? aiResult.severity.level : ruleSeverity.level,
        score: Math.max(aiResult.severity.score || 0, ruleSeverity.score || 0),
        method: 'pretrained_ml',
        reasons: Array.from(new Set([...(aiResult.severity.reasons || []), ...(ruleSeverity.reasons || [])]))
      }
    : ruleSeverity;

  const departmentInfo = await identifyDepartmentAsync({
    category: reportData.category,
    description: combinedContext,
    addressInfo,
    severityLevel: severityInfo.level,
    roadTier: reportData.roadTier || '',
    roadName: reportData.roadName || ''
  });

  const aiAnalysisPayload = {
    predictedCategory: aiResult.predictedCategory || reportData.category,
    confidence: aiResult.confidence || 0,
    topCategories: aiResult.topCategories || [],
    detectedLanguage: aiResult.detectedLanguage || 'unknown',
    modalitiesUsed: aiResult.modalitiesUsed || [],
    detectedObjects: aiResult.detectedObjects || [],
    reasons: aiResult.reasons || severityInfo.reasons || [],
    modelInfo: aiResult.modelInfo || { vision: null, detector: null, text: null },
    adminDecision: 'pending',
    finalCategory: reportData.category,
    latencyMs: aiResult.latencyMs || 0
  };

  // 4. Gap 6: Check for nearby duplicate open complaints (within 100m in last 14 days)
  const duplicateMatch = await findNearbyDuplicate(Report, {
    latitude: reportData.latitude,
    longitude: reportData.longitude,
    category: reportData.category,
    description: reportData.description || ''
  });

  let duplicateOf = null;
  if (duplicateMatch?.masterReport) {
    duplicateOf = duplicateMatch.masterReport.trackingId;
    const masterDoc = await Report.findOne({ trackingId: duplicateOf });
    if (masterDoc) {
      masterDoc.duplicateCount = (masterDoc.duplicateCount || 0) + 1;
      const currentScore = masterDoc.severity?.score ?? 50;
      const boostedScore = Math.min(100, currentScore + 10);
      masterDoc.severity = masterDoc.severity || { level: 'Medium', score: 50, method: 'rule_based', reasons: [] };
      masterDoc.severity.score = boostedScore;
      if (boostedScore >= 75 || masterDoc.duplicateCount >= 2) {
        masterDoc.severity.level = 'High';
      }
      const dupNote = `Confirmed by ${masterDoc.duplicateCount} nearby duplicate report(s)`;
      const existingReasons = (masterDoc.severity.reasons || []).filter(
        (r) => !r.startsWith('Confirmed by ')
      );
      masterDoc.severity.reasons = [...existingReasons, dupNote];
      await masterDoc.save();
    }
  }

  // 5. Generate unique tracking identifier (JS-YYYY-XXXXXX)
  let trackingId = generateTrackingId();
  let exists = await Report.findOne({ trackingId });
  while (exists) {
    trackingId = generateTrackingId();
    exists = await Report.findOne({ trackingId });
  }

  // 6. Determine anonymity status
  const isAnon =
    reportData.isAnonymous === 'true' ||
    reportData.isAnonymous === true ||
    (reportData.isAnonymous === undefined && !reportData.reporterName && !reportData.reporterEmail);

  // 7. Construct and save report document
  const report = await Report.create({
    trackingId,
    category: reportData.category,
    description: reportData.description || '',
    voiceTranscript: reportData.voiceTranscript || '',
    image: {
      url: uploadResult.url,
      publicId: uploadResult.publicId
    },
    location: {
      latitude: Number(reportData.latitude),
      longitude: Number(reportData.longitude),
      address: addressInfo,
      road: {
        name: reportData.roadName?.trim() || '',
        roadTier: reportData.roadTier?.trim() || '',
        tierLabel: reportData.roadTierLabel?.trim() || '',
        highwayType: reportData.highwayType?.trim() || ''
      }
    },
    reporter: {
      name: isAnon ? null : (reportData.reporterName?.trim() || null),
      email: isAnon ? null : (reportData.reporterEmail?.trim() || null),
      phone: reportData.reporterPhone?.trim() || null,
      isAnonymous: isAnon
    },
    status: REPORT_STATUS.SUBMITTED,
    department: departmentInfo,
    severity: severityInfo,
    duplicateOf,
    aiAnalysis: aiAnalysisPayload
  });

  return report;
};

/**
 * Retrieves reports with filtering (category, status, department, severity), searching, sorting, and pagination
 */
const getAllReports = async (query = {}) => {
  const { category, status, department, severity, sort = 'newest', search, limit = 50, page = 1 } = query;
  const filter = {};

  if (category && category !== 'all') {
    filter.category = category;
  }

  if (status && status !== 'all') {
    filter.status = status;
  }

  if (department && department !== 'all') {
    filter['department.id'] = department;
  }

  if (severity && severity !== 'all') {
    filter['severity.level'] = severity;
  }

  if (search) {
    filter.$or = [
      { trackingId: { $regex: search, $options: 'i' } },
      { description: { $regex: search, $options: 'i' } },
      { 'location.address.formattedAddress': { $regex: search, $options: 'i' } },
      { 'department.name': { $regex: search, $options: 'i' } },
      { 'reporter.name': { $regex: search, $options: 'i' } }
    ];
  }

  const sortOrder = sort === 'priority' ? { 'severity.score': -1, createdAt: -1 } : { createdAt: -1 };

  const skip = (Math.max(1, parseInt(page, 10)) - 1) * parseInt(limit, 10);
  const parsedLimit = Math.min(100, Math.max(1, parseInt(limit, 10)));

  const [reports, total] = await Promise.all([
    Report.find(filter)
      .sort(sortOrder)
      .skip(skip)
      .limit(parsedLimit)
      .lean(),
    Report.countDocuments(filter)
  ]);

  return {
    reports,
    total,
    page: parseInt(page, 10),
    totalPages: Math.ceil(total / parsedLimit) || 1
  };
};

/**
 * Finds a single report by its tracking ID (with Gap 9 public phone masking)
 */
const getReportByTrackingId = async (trackingId) => {
  if (!trackingId) {
    throw new ApiError(400, 'Tracking ID is required');
  }

  const report = await Report.findOne({
    trackingId: trackingId.trim().toUpperCase()
  }).lean();

  if (!report) {
    throw new ApiError(404, `No civic report found for Tracking ID: ${trackingId}`);
  }

  // Gap 9: Never expose citizen phone numbers on public tracking lookups
  if (report.reporter) {
    report.reporter.phone = null;
  }

  return report;
};

/**
 * Gap 6: Checks if there is an existing open report near the given coordinates
 */
const checkNearbyDuplicates = async ({ latitude, longitude, category, description = '' }) => {
  const match = await findNearbyDuplicate(Report, { latitude, longitude, category, description });
  if (!match) return { hasDuplicate: false, match: null };

  return {
    hasDuplicate: true,
    match: {
      trackingId: match.masterReport.trackingId,
      category: match.masterReport.category,
      status: match.masterReport.status,
      distanceMeters: match.distanceMeters,
      duplicateCount: match.masterReport.duplicateCount || 0,
      address: match.masterReport.location?.address?.formattedAddress || ''
    }
  };
};

/**
 * Updates report status, escalation metadata, and optional Gap 7 after-repair proof photo
 */
const updateReportStatus = async (trackingId, statusPayload, afterImageFile = null) => {
  let status;
  let forwardedTo;
  let officialRefNumber;
  let officialRemarks;
  let afterImageUrl;

  if (typeof statusPayload === 'string') {
    status = statusPayload;
  } else {
    status = statusPayload.status;
    forwardedTo = statusPayload.forwardedTo;
    officialRefNumber = statusPayload.officialRefNumber;
    officialRemarks = statusPayload.officialRemarks;
    afterImageUrl = statusPayload.afterImageUrl;
  }

  if (!Object.values(REPORT_STATUS).includes(status)) {
    throw new ApiError(400, `Invalid status. Must be one of: ${Object.values(REPORT_STATUS).join(', ')}`);
  }

  const existingReport = await Report.findOne({ trackingId: trackingId.trim().toUpperCase() });
  if (!existingReport) {
    throw new ApiError(404, `No civic report found for Tracking ID: ${trackingId}`);
  }

  existingReport.status = status;

  if (!existingReport.escalation) {
    existingReport.escalation = {};
  }

  if (forwardedTo !== undefined && forwardedTo !== null) {
    existingReport.escalation.forwardedTo = forwardedTo;
  }

  if (officialRefNumber !== undefined && officialRefNumber !== null) {
    existingReport.escalation.officialRefNumber = officialRefNumber;
  }

  if (officialRemarks !== undefined && officialRemarks !== null) {
    existingReport.escalation.officialRemarks = officialRemarks;
  }

  if (status === REPORT_STATUS.FORWARDED && !existingReport.escalation.forwardedAt) {
    existingReport.escalation.forwardedAt = new Date();
  }

  if (status === REPORT_STATUS.RESOLVED) {
    if (!existingReport.escalation.resolvedAt) {
      existingReport.escalation.resolvedAt = new Date();
    }
    if (!existingReport.resolutionVerification) {
      existingReport.resolutionVerification = {};
    }
    if (afterImageFile) {
      const uploadedAfter = await uploadImage(afterImageFile.buffer, {
        mimetype: afterImageFile.mimetype,
        folder: 'janshayak/resolutions'
      });
      existingReport.resolutionVerification.afterImageUrl = uploadedAfter.url;
    } else if (afterImageUrl) {
      existingReport.resolutionVerification.afterImageUrl = afterImageUrl;
    }
    existingReport.resolutionVerification.citizenStatus = 'pending';
  }

  await existingReport.save();
  return existingReport;
};

/**
 * Gap 7: Citizen Resolution Verification (Confirm Fixed or Reopen)
 */
const verifyResolution = async (trackingId, { action, comment = '' }) => {
  const report = await Report.findOne({ trackingId: trackingId.trim().toUpperCase() });
  if (!report) {
    throw new ApiError(404, `No civic report found for Tracking ID: ${trackingId}`);
  }

  if (report.status !== REPORT_STATUS.RESOLVED) {
    throw new ApiError(400, 'Resolution verification is only available once the report is marked as resolved.');
  }

  if (!report.resolutionVerification) {
    report.resolutionVerification = {};
  }

  report.resolutionVerification.citizenStatus = action;
  report.resolutionVerification.citizenComment = comment ? comment.trim() : null;
  report.resolutionVerification.verifiedAt = new Date();

  if (action === 'reopened') {
    report.status = REPORT_STATUS.UNDER_REVIEW;
    report.resolutionVerification.reopenedCount = (report.resolutionVerification.reopenedCount || 0) + 1;
    report.severity = report.severity || { level: 'Medium', score: 50, method: 'rule_based', reasons: [] };
    report.severity.score = Math.min(100, (report.severity.score || 50) + 15);
    if (report.severity.score >= 75) {
      report.severity.level = 'High';
    }
    report.severity.reasons = [
      ...(report.severity.reasons || []).filter((r) => !r.startsWith('Citizen reopened')),
      `Citizen reopened unresolved complaint (${report.resolutionVerification.reopenedCount}x)`
    ];
  }

  await report.save();
  return getReportByTrackingId(report.trackingId);
};

/**
 * Computes dashboard overview statistics with 7-day trend
 */
const getReportStats = async () => {
  const sevenDaysAgo = new Date();
  sevenDaysAgo.setDate(sevenDaysAgo.getDate() - 6);
  sevenDaysAgo.setHours(0, 0, 0, 0);

  const [
    total,
    submitted,
    forwarded,
    underReview,
    resolved,
    rejected,
    categoryCounts,
    severityCounts,
    departmentCounts,
    trendAgg
  ] = await Promise.all([
    Report.countDocuments(),
    Report.countDocuments({ status: REPORT_STATUS.SUBMITTED }),
    Report.countDocuments({ status: REPORT_STATUS.FORWARDED }),
    Report.countDocuments({ status: REPORT_STATUS.UNDER_REVIEW }),
    Report.countDocuments({ status: REPORT_STATUS.RESOLVED }),
    Report.countDocuments({ status: REPORT_STATUS.REJECTED }),
    Report.aggregate([
      { $group: { _id: '$category', count: { $sum: 1 } } }
    ]),
    Report.aggregate([
      { $group: { _id: '$severity.level', count: { $sum: 1 } } }
    ]),
    Report.aggregate([
      { $group: { _id: '$department.id', name: { $first: '$department.name' }, count: { $sum: 1 } } }
    ]),
    Report.aggregate([
      { $match: { createdAt: { $gte: sevenDaysAgo } } },
      {
        $group: {
          _id: {
            $dateToString: { format: '%Y-%m-%d', date: '$createdAt' }
          },
          count: { $sum: 1 }
        }
      },
      { $sort: { _id: 1 } }
    ])
  ]);

  const categories = {};
  categoryCounts.forEach((c) => {
    categories[c._id] = c.count;
  });

  const bySeverity = { High: 0, Medium: 0, Low: 0 };
  severityCounts.forEach((s) => {
    if (s._id && Object.prototype.hasOwnProperty.call(bySeverity, s._id)) {
      bySeverity[s._id] = s.count;
    }
  });

  const byDepartment = {};
  departmentCounts.forEach((d) => {
    if (d._id) {
      byDepartment[d._id] = { name: d.name || d._id, count: d.count };
    }
  });

  // Build continuous 7-day trend array
  const trendMap = {};
  trendAgg.forEach((t) => {
    trendMap[t._id] = t.count;
  });

  const trend = [];
  for (let i = 6; i >= 0; i--) {
    const d = new Date();
    d.setDate(d.getDate() - i);
    const dateStr = d.toISOString().split('T')[0];
    const monthDay = d.toLocaleDateString(undefined, { month: 'short', day: 'numeric' });
    trend.push({
      date: dateStr,
      label: monthDay,
      count: trendMap[dateStr] || 0
    });
  }

  return {
    total,
    submitted,
    forwarded,
    underReview,
    resolved,
    rejected,
    byCategory: categories,
    bySeverity,
    byDepartment,
    trend
  };
};

/**
 * Gap 2, 3, 8: Pre-submit Multimodal AI analysis endpoint helper
 */
const analyzeDraftReport = async ({ text = '', voiceTranscript = '', latitude, longitude, file = null }) => {
  let addressInfo = {};
  if (latitude && longitude && !Number.isNaN(Number(latitude)) && !Number.isNaN(Number(longitude))) {
    addressInfo = await reverseGeocode(Number(latitude), Number(longitude));
  }

  return analyzeWithAI({
    text,
    voiceTranscript,
    imageBuffer: file?.buffer || null,
    mimetype: file?.mimetype || 'image/jpeg',
    filename: file?.originalname || 'issue.jpg',
    addressInfo
  });
};

/**
 * Gap 8: Admin Explainable AI Review (Accept or Override prediction)
 */
const reviewAiPrediction = async (trackingId, { decision, finalCategory, overrideReason = '' }) => {
  const report = await Report.findOne({ trackingId: trackingId.trim().toUpperCase() });
  if (!report) {
    throw new ApiError(404, `No civic report found for Tracking ID: ${trackingId}`);
  }

  if (!report.aiAnalysis) {
    report.aiAnalysis = {};
  }

  report.aiAnalysis.adminDecision = decision;
  report.aiAnalysis.overrideReason = overrideReason ? overrideReason.trim() : null;

  if (decision === 'overridden' && finalCategory) {
    report.aiAnalysis.finalCategory = finalCategory;
    report.category = finalCategory;
    // Automatically re-route department when admin overrides category
    report.department = await identifyDepartmentAsync({
      category: finalCategory,
      description: `${report.description || ''} ${report.voiceTranscript || ''}`.trim(),
      addressInfo: report.location?.address || {},
      severityLevel: report.severity?.level || 'Medium'
    });
  } else {
    report.aiAnalysis.finalCategory = report.aiAnalysis.predictedCategory || report.category;
  }

  await report.save();
  return report;
};

module.exports = {
  createReport,
  getAllReports,
  getReportByTrackingId,
  checkNearbyDuplicates,
  updateReportStatus,
  verifyResolution,
  getReportStats,
  analyzeDraftReport,
  reviewAiPrediction
};
