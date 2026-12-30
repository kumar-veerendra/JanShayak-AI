/**
 * Gap 2, 3, 5, 8: Pretrained Multimodal AI Client Service
 * Connects to the local Python FastAPI microservice (YOLOv8n + CLIP + Multilingual MiniLM).
 * Falls back gracefully to deterministic multilingual rules when the AI microservice is offline.
 */
const config = require('../config/env');
const { identifyDepartment, identifyDepartmentAsync } = require('./departmentRouter.service');
const { classifySeverity } = require('./severityScorer.service');

const CONTEXT_CATEGORY_HINTS = [
  { category: 'electric_hazard', keywords: ['wire', 'cable', 'spark', 'electric', 'bijli', 'current', 'transformer', 'shock'] },
  { category: 'pothole', keywords: ['pothole', 'crater', 'gadda', 'sadak', 'road', 'asphalt', 'rasta'] },
  { category: 'garbage', keywords: ['garbage', 'trash', 'waste', 'dump', 'kachra', 'moyla', 'smell', 'bin'] },
  { category: 'water_drainage', keywords: ['drain', 'sewer', 'pipe', 'leak', 'nala', 'paani', 'jal', 'clogged'] },
  { category: 'street_light', keywords: ['street light', 'streetlight', 'lamp', 'dark', 'bulb', 'batti', 'light'] },
  { category: 'construction_debris', keywords: ['debris', 'rubble', 'malba', 'bricks', 'sand', 'cement'] },
  { category: 'stagnant_water', keywords: ['stagnant', 'puddle', 'waterlogging', 'mosquito', 'machhar'] }
];

function inferCategoryFromMultilingualText(text, fallbackCategory = 'other') {
  if (!text || !text.trim()) {
    return { category: fallbackCategory || 'other', confidence: 0.55 };
  }
  const lower = text.toLowerCase();
  let bestCat = fallbackCategory || 'other';
  let bestHits = 0;

  for (const group of CONTEXT_CATEGORY_HINTS) {
    const hits = group.keywords.filter((kw) => lower.includes(kw)).length;
    if (hits > bestHits) {
      bestHits = hits;
      bestCat = group.category;
    }
  }

  return {
    category: bestCat,
    confidence: bestHits > 0 ? Math.min(0.88, 0.62 + bestHits * 0.1) : 0.52
  };
}

function detectLanguageFallback(text) {
  if (!text || !text.trim()) return 'none';
  if (/[\u0900-\u097F]/.test(text)) return 'hindi';
  if (/[\u0980-\u09FF]/.test(text)) return 'bengali';
  if (/(gadda|kachra|bijli|nala|paani|sadak|khatra|rasta)/i.test(text)) return 'hinglish_or_banglish';
  return 'english';
}

function buildFallbackAnalysis({ text = '', voiceTranscript = '', hasImage = false, categoryHint = '', addressInfo = {} }) {
  const combinedText = `${text} ${voiceTranscript}`.trim();
  const inferred = inferCategoryFromMultilingualText(combinedText, categoryHint || 'other');
  const predictedCategory = categoryHint || inferred.category;
  const severity = classifySeverity({ category: predictedCategory, description: combinedText });
  const department = identifyDepartment({
    category: predictedCategory,
    description: combinedText,
    addressInfo
  });

  const modalitiesUsed = [];
  if (text && text.trim()) modalitiesUsed.push('text');
  if (voiceTranscript && voiceTranscript.trim()) modalitiesUsed.push('voice');
  if (hasImage) modalitiesUsed.push('image');

  return {
    predictedCategory,
    confidence: inferred.confidence,
    topCategories: [{ category: predictedCategory, confidence: inferred.confidence }],
    severity: {
      level: severity.level,
      score: severity.score,
      method: 'rule_based_fallback',
      reasons: severity.reasons
    },
    department,
    detectedLanguage: detectLanguageFallback(combinedText),
    modalitiesUsed,
    detectedObjects: [],
    reasons: [
      ...severity.reasons,
      `Department routed to ${department.name} (${department.reason})`,
      'Python AI microservice offline — served via resilient rule-based fallback'
    ],
    modelInfo: {
      vision: null,
      detector: null,
      text: 'rule-based-multilingual-fallback'
    },
    aiServiceOnline: false,
    latencyMs: 2
  };
}

async function getAiServiceHealth() {
  if (!config.aiServiceUrl) {
    return { online: false, disabled: true };
  }
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 1500);
  try {
    const res = await fetch(`${config.aiServiceUrl}/health`, { signal: controller.signal });
    clearTimeout(timeout);
    if (!res.ok) return { online: false };
    const data = await res.json();
    return { online: true, ...data };
  } catch {
    clearTimeout(timeout);
    return { online: false };
  }
}

/**
 * Calls the local Python FastAPI service (YOLOv8n + CLIP + Multilingual MiniLM),
 * automatically enriching with department routing and falling back cleanly if offline.
 */
async function analyzeWithAI({
  text = '',
  voiceTranscript = '',
  imageBuffer = null,
  mimetype = 'image/jpeg',
  filename = 'issue.jpg',
  categoryHint = '',
  addressInfo = {}
} = {}) {
  if (!config.aiServiceUrl) {
    const fallback = buildFallbackAnalysis({
      text,
      voiceTranscript,
      hasImage: Boolean(imageBuffer),
      categoryHint,
      addressInfo
    });
    const dbDept = await identifyDepartmentAsync({
      category: categoryHint || fallback.predictedCategory,
      description: `${text} ${voiceTranscript}`.trim(),
      addressInfo,
      severityLevel: fallback.severity?.level || 'Medium'
    });
    return { ...fallback, department: dbDept };
  }

  const controller = new AbortController();
  const timeoutMs = parseInt(process.env.AI_TIMEOUT_MS, 10) || 15000;
  const timeout = setTimeout(() => controller.abort(), timeoutMs);

  try {
    const form = new FormData();
    form.append('text', text || '');
    form.append('voice_transcript', voiceTranscript || '');

    if (imageBuffer) {
      const blob = new Blob([imageBuffer], { type: mimetype || 'image/jpeg' });
      form.append('image', blob, filename || 'issue.jpg');
    }

    const res = await fetch(`${config.aiServiceUrl}/analyze`, {
      method: 'POST',
      body: form,
      signal: controller.signal
    });
    clearTimeout(timeout);

    if (!res.ok) {
      throw new Error(`AI microservice returned HTTP ${res.status}`);
    }

    const payload = await res.json();
    if (!payload?.success || !payload?.data) {
      throw new Error('Malformed AI microservice response');
    }

    const ai = payload.data;
    const effectiveCategory = categoryHint || ai.predictedCategory || 'other';
    const department = await identifyDepartmentAsync({
      category: effectiveCategory,
      description: `${text} ${voiceTranscript}`.trim(),
      addressInfo,
      severityLevel: ai.severity?.level || 'Medium'
    });

    return {
      ...ai,
      department,
      aiServiceOnline: true
    };
  } catch (err) {
    clearTimeout(timeout);
    const fallback = buildFallbackAnalysis({
      text,
      voiceTranscript,
      hasImage: Boolean(imageBuffer),
      categoryHint,
      addressInfo
    });
    const dbDept = await identifyDepartmentAsync({
      category: categoryHint || fallback.predictedCategory,
      description: `${text} ${voiceTranscript}`.trim(),
      addressInfo,
      severityLevel: fallback.severity?.level || 'Medium'
    });
    return {
      ...fallback,
      department: dbDept
    };
  }
}

module.exports = {
  analyzeWithAI,
  getAiServiceHealth,
  buildFallbackAnalysis
};
