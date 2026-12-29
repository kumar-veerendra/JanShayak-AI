/**
 * Gap 6: Duplicate Complaint Detection Service (MERN Geospatial + Token Similarity)
 * Detects open civic reports near the same coordinates within a lookback window.
 */

const EARTH_RADIUS_METERS = 6371000;
const DEFAULT_RADIUS_METERS = 100;
const LOOKBACK_DAYS = 14;

function toRadians(deg) {
  return (deg * Math.PI) / 180;
}

/**
 * Computes great-circle Haversine distance in meters between two lat/lng points.
 */
function haversineDistanceMeters(lat1, lon1, lat2, lon2) {
  const dLat = toRadians(lat2 - lat1);
  const dLon = toRadians(lon2 - lon1);
  const a =
    Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.cos(toRadians(lat1)) * Math.cos(toRadians(lat2)) * Math.sin(dLon / 2) * Math.sin(dLon / 2);
  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
  return EARTH_RADIUS_METERS * c;
}

function tokenize(text) {
  if (!text) return new Set();
  const stopWords = new Set(['the', 'is', 'at', 'near', 'and', 'in', 'on', 'of', 'to', 'a', 'an', 'for', 'this', 'that', 'road']);
  return new Set(
    String(text)
      .toLowerCase()
      .replace(/[^a-z0-9\u0900-\u09ff\s]/g, ' ')
      .split(/\s+/)
      .filter((w) => w.length > 2 && !stopWords.has(w))
  );
}

/**
 * Computes Jaccard similarity (0 - 1) between two descriptions.
 */
function computeTextSimilarity(textA, textB) {
  const setA = tokenize(textA);
  const setB = tokenize(textB);
  if (setA.size === 0 || setB.size === 0) return 0;

  let intersection = 0;
  for (const token of setA) {
    if (setB.has(token)) intersection++;
  }
  const union = setA.size + setB.size - intersection;
  return union === 0 ? 0 : intersection / union;
}

/**
 * Finds candidate open reports in the same category within proximity radius.
 */
async function findNearbyDuplicate(ReportModel, { latitude, longitude, category, description = '' }, options = {}) {
  const radiusMeters = options.radiusMeters || DEFAULT_RADIUS_METERS;
  const lat = Number(latitude);
  const lng = Number(longitude);
  if (Number.isNaN(lat) || Number.isNaN(lng)) return null;

  const sinceDate = new Date();
  sinceDate.setDate(sinceDate.getDate() - LOOKBACK_DAYS);

  // Coarse bounding box (~0.002 deg ~= 220m) to avoid full collection scan
  const latDelta = 0.002;
  const lngDelta = 0.0025;

  const candidates = await ReportModel.find({
    category,
    status: { $in: ['submitted', 'forwarded', 'under_review'] },
    duplicateOf: null,
    createdAt: { $gte: sinceDate },
    'location.latitude': { $gte: lat - latDelta, $lte: lat + latDelta },
    'location.longitude': { $gte: lng - lngDelta, $lte: lng + lngDelta }
  })
    .sort({ createdAt: 1 })
    .limit(20)
    .lean();

  let bestMatch = null;
  let bestScore = -1;

  for (const candidate of candidates) {
    const dist = haversineDistanceMeters(
      lat,
      lng,
      candidate.location?.latitude,
      candidate.location?.longitude
    );

    if (dist <= radiusMeters) {
      const textSim = computeTextSimilarity(description, candidate.description);
      // Proximity score dominates within 100m; text similarity breaks ties
      const combinedScore = (1 - dist / radiusMeters) * 0.7 + textSim * 0.3;
      if (combinedScore > bestScore) {
        bestScore = combinedScore;
        bestMatch = {
          masterReport: candidate,
          distanceMeters: Math.round(dist),
          textSimilarity: Number(textSim.toFixed(2))
        };
      }
    }
  }

  return bestMatch;
}

module.exports = {
  haversineDistanceMeters,
  computeTextSimilarity,
  findNearbyDuplicate
};
