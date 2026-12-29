/**
 * Gap 5: Rule-Based Severity & Priority Classification Service (MERN Baseline)
 * Classifies civic complaints into 'High', 'Medium', or 'Low' with a 0-100 priority score
 * and transparent reasons. Isolated so a Python/FastAPI ML model can replace this later.
 */

const HIGH_KEYWORDS = [
  'accident',
  'dangerous',
  'exposed wire',
  'live wire',
  'live cable',
  'hanging wire',
  'hanging cable',
  'sparking',
  'spark',
  'short circuit',
  'fire',
  'electrocution',
  'shock',
  'school',
  'hospital',
  'highway',
  'main road',
  'deep crater',
  'huge pothole',
  'collapse',
  'collapsed',
  'open manhole',
  'manhole',
  'sinkhole',
  'flooded',
  'flooding',
  'emergency',
  'urgent',
  'injury',
  'injured',
  'burst pipe',
  // Hinglish / Regional safety cues
  'khatra',
  'khatarnak',
  'bada gadda',
  'current',
  'toota khamba'
];

const MEDIUM_KEYWORDS = [
  'blocked',
  'overflowing',
  'overflow',
  'not working',
  'broken',
  'leaking',
  'leakage',
  'accumulating',
  'piled up',
  'clogged',
  'stagnant',
  'mosquito',
  'dark',
  'flickering',
  'pothole',
  'garbage',
  'smell',
  'foul',
  'traffic',
  'debris',
  'rubble'
];

const LOW_KEYWORDS = [
  'minor',
  'small crack',
  'small',
  'slight',
  'cosmetic',
  'paint',
  'faded',
  'trim',
  'trimming',
  'clean',
  'routine',
  'maintenance'
];

const CATEGORY_BASE_SCORES = {
  electric_hazard: { score: 85, defaultLevel: 'High', label: 'Electrical hazard carries high public safety risk' },
  pothole: { score: 55, defaultLevel: 'Medium', label: 'Road damage impacts commuter traffic safety' },
  water_drainage: { score: 55, defaultLevel: 'Medium', label: 'Water/drainage disruption affects hygiene & transit' },
  stagnant_water: { score: 50, defaultLevel: 'Medium', label: 'Stagnant water poses vector-borne health risk' },
  street_light: { score: 50, defaultLevel: 'Medium', label: 'Broken street lighting reduces night visibility' },
  garbage: { score: 50, defaultLevel: 'Medium', label: 'Uncollected waste affects public sanitation' },
  construction_debris: { score: 45, defaultLevel: 'Medium', label: 'Road debris causes lane obstruction' },
  other: { score: 30, defaultLevel: 'Low', label: 'General civic maintenance issue' }
};

/**
 * Classifies complaint severity ('High' | 'Medium' | 'Low') and priority score (0-100).
 * @param {Object} params
 * @param {string} params.category
 * @param {string} [params.description]
 * @returns {{ level: 'High'|'Medium'|'Low', score: number, method: string, reasons: string[] }}
 */
function classifySeverity({ category, description = '' } = {}) {
  const cleanCategory = (category || 'other').toLowerCase().trim();
  const text = `${description || ''}`.toLowerCase().trim();

  const base = CATEGORY_BASE_SCORES[cleanCategory] || CATEGORY_BASE_SCORES.other;
  let score = base.score;
  const reasons = [base.label];

  const highHits = HIGH_KEYWORDS.filter((kw) => text.includes(kw));
  const mediumHits = MEDIUM_KEYWORDS.filter((kw) => text.includes(kw));
  const lowHits = LOW_KEYWORDS.filter((kw) => text.includes(kw));

  if (highHits.length > 0) {
    score = Math.max(score + 25, 80);
    reasons.push(`Critical safety keywords detected: ${highHits.slice(0, 3).join(', ')}`);
  }

  if (mediumHits.length > 0 && highHits.length === 0) {
    score = Math.max(score + 10, 55);
    reasons.push(`Active civic disruption cues: ${mediumHits.slice(0, 3).join(', ')}`);
  }

  if (lowHits.length > 0 && highHits.length === 0 && cleanCategory !== 'electric_hazard') {
    score = Math.min(score - 20, 35);
    reasons.push(`Minor maintenance indicator detected: ${lowHits.slice(0, 2).join(', ')}`);
  }

  // Clamp 0 - 100
  score = Math.max(10, Math.min(100, score));

  let level = 'Medium';
  if (score >= 75) {
    level = 'High';
  } else if (score <= 38) {
    level = 'Low';
  }

  return {
    level,
    score,
    method: 'rule_based',
    reasons
  };
}

module.exports = {
  classifySeverity,
  HIGH_KEYWORDS,
  MEDIUM_KEYWORDS,
  LOW_KEYWORDS
};
