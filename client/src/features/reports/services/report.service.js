import api from '../../../services/api';

/**
 * Submits a new report as multipart/form-data
 */
export const submitReport = async (formData) => {
  return api.post('/reports', formData, {
    headers: {
      'Content-Type': 'multipart/form-data'
    }
  });
};

/**
 * Pre-uploads evidence photo to Cloudinary so complaint emails include a hosted HTTPS link
 */
export const uploadReportEvidence = async (imageFile) => {
  const formData = new FormData();
  formData.append('image', imageFile);
  return api.post('/reports/upload-evidence', formData, {
    headers: {
      'Content-Type': 'multipart/form-data'
    },
    timeout: 15000
  });
};

/**
 * Checks for nearby duplicate open complaints (Gap 6)
 */
export const checkNearbyReports = async ({ lat, lng, category, description = '' }) => {
  return api.get('/reports/nearby', {
    params: { lat, lng, category, description }
  });
};

/**
 * Tracks a report by its unique tracking ID
 */
export const trackReport = async (trackingId) => {
  return api.get(`/reports/track/${encodeURIComponent(trackingId)}`);
};

/**
 * Citizen verifies or reopens a resolved report (Gap 7)
 */
export const verifyReportResolution = async (trackingId, { action, comment = '' }) => {
  return api.post(`/reports/track/${encodeURIComponent(trackingId)}/verify`, {
    action,
    comment
  });
};

/**
 * Pre-submit Multimodal AI analysis (YOLOv8n + CLIP + Multilingual MiniLM)
 */
export const analyzeReportWithAI = async (formData, signal) => {
  return api.post('/reports/analyze', formData, {
    headers: {
      'Content-Type': 'multipart/form-data'
    },
    timeout: 25000,
    signal
  });
};

/**
 * Fetches Python AI service health status
 */
export const fetchAiStatus = async () => {
  return api.get('/reports/ai-status');
};

/**
 * Admin Explainable AI Review (Accept or Override - Gap 8)
 */
export const reviewAiPrediction = async (trackingId, { decision, finalCategory, overrideReason = '' }) => {
  return api.patch(`/reports/${encodeURIComponent(trackingId)}/ai-review`, {
    decision,
    finalCategory,
    overrideReason
  });
};

/**
 * Retrieves reports list with filters for Admin
 */
export const fetchReports = async (params = {}) => {
  return api.get('/reports', { params });
};

/**
 * Fetches dashboard statistics
 */
export const fetchReportStats = async () => {
  return api.get('/reports/stats');
};

/**
 * Updates status, escalation metadata, and optional after-repair photo (Admin)
 */
export const updateReportStatus = async (trackingId, statusOrPayload) => {
  if (statusOrPayload instanceof FormData) {
    return api.patch(`/reports/${encodeURIComponent(trackingId)}/status`, statusOrPayload, {
      headers: {
        'Content-Type': 'multipart/form-data'
      }
    });
  }

  const payload =
    typeof statusOrPayload === 'string'
      ? { status: statusOrPayload }
      : statusOrPayload;
  return api.patch(`/reports/${encodeURIComponent(trackingId)}/status`, payload);
};
