/**
 * Client-Side Intersection Road-Snapping ("Chauraha Accuracy") via OpenStreetMap Overpass API.
 * Queries nearby road geometries within radiusMeters (100% free, zero API key required),
 * snaps coordinates to the nearest point on each road segment, and classifies NH / SH / Municipal / Gully.
 */

const OVERPASS_URL = 'https://overpass-api.de/api/interpreter';
const ROAD_CACHE = new Map();

export const ROAD_TIER_META = {
  national_highway: { label: 'NH (Highway)', shortLabel: 'NH' },
  state_highway: { label: 'SH / Major Arterial', shortLabel: 'SH' },
  municipal_road: { label: 'Municipal Road', shortLabel: 'City Road' },
  local_gully: { label: 'Ward Lane / Gully', shortLabel: 'Gully' }
};

const HIGHWAY_RANK = {
  motorway: 'national_highway',
  motorway_link: 'national_highway',
  trunk: 'national_highway',
  trunk_link: 'national_highway',
  primary: 'state_highway',
  primary_link: 'state_highway',
  secondary: 'municipal_road',
  secondary_link: 'municipal_road',
  tertiary: 'municipal_road',
  tertiary_link: 'municipal_road',
  residential: 'local_gully',
  living_street: 'local_gully',
  unclassified: 'local_gully',
  service: 'local_gully',
  pedestrian: 'local_gully',
  footway: 'local_gully',
  track: 'local_gully'
};

/**
 * Classifies an OSM road's administrative hierarchy:
 * National Highway (NHAI) -> State Highway / Arterial (WB PWD) -> Municipal Road -> Ward Gully.
 */
export function classifyRoadTier({ highway = '', ref = '', name = '' } = {}) {
  const cleanHw = String(highway || '').toLowerCase().trim();
  const cleanRef = String(ref || '').toUpperCase().trim();
  const cleanName = String(name || '').toLowerCase().trim();

  if (
    /^NH[\s-]?\d+/i.test(cleanRef) ||
    /\b(national highway|nh[\s-]?\d+|expressway)\b/i.test(cleanName) ||
    ['motorway', 'motorway_link', 'trunk', 'trunk_link'].includes(cleanHw)
  ) {
    return 'national_highway';
  }

  if (
    /^SH[\s-]?\d+/i.test(cleanRef) ||
    /\b(state highway|sh[\s-]?\d+|vip road|e\.?m\.?\s*bypass|eastern metropolitan|biswa bangla|major arterial)\b/i.test(
      cleanName
    ) ||
    ['primary', 'primary_link'].includes(cleanHw)
  ) {
    return 'state_highway';
  }

  if (HIGHWAY_RANK[cleanHw]) {
    return HIGHWAY_RANK[cleanHw];
  }

  return 'municipal_road';
}

function toRad(deg) {
  return (deg * Math.PI) / 180;
}

/**
 * Computes approximate distance (meters) and closest projected point from P(lat, lng)
 * onto segment A(aLat, aLng) -> B(bLat, bLng) using equirectangular local projection.
 */
export function snapPointToSegment(lat, lng, aLat, aLng, bLat, bLng) {
  const cosLat = Math.cos(toRad(lat));
  const mPerDegLat = 111132.92;
  const mPerDegLng = 111412.84 * cosLat;

  const ax = (aLng - lng) * mPerDegLng;
  const ay = (aLat - lat) * mPerDegLat;
  const bx = (bLng - lng) * mPerDegLng;
  const by = (bLat - lat) * mPerDegLat;

  const dx = bx - ax;
  const dy = by - ay;
  const lenSq = dx * dx + dy * dy;

  let t = 0;
  if (lenSq > 0) {
    t = Math.max(0, Math.min(1, -(ax * dx + ay * dy) / lenSq));
  }

  const projX = ax + t * dx;
  const projY = ay + t * dy;
  const distMeters = Math.sqrt(projX * projX + projY * projY);

  return {
    distanceMeters: Math.round(distMeters),
    snappedLat: aLat + t * (bLat - aLat),
    snappedLng: aLng + t * (bLng - aLng)
  };
}

function buildReadableRoadLabel(tags = {}) {
  const name = (tags.name || tags['name:en'] || '').trim();
  const ref = (tags.ref || '').trim();
  if (name && ref && !name.toUpperCase().includes(ref.toUpperCase())) {
    return `${name} (${ref})`;
  }
  if (name) return name;
  if (ref) return `Highway ${ref}`;
  const hw = String(tags.highway || 'road').replace(/_/g, ' ');
  return `Unnamed ${hw.charAt(0).toUpperCase()}${hw.slice(1)}`;
}

/**
 * Extracts deduplicated nearby road candidates from Overpass API `out geom` elements,
 * sorted nearest-first with exact snap coordinates on each road.
 */
export function extractRoadsFromOverpassElements(elements = [], originLat, originLng) {
  if (!Array.isArray(elements)) return [];

  const byKey = new Map();

  for (const el of elements) {
    if (el?.type !== 'way' || !el.tags?.highway) continue;
    const geom = Array.isArray(el.geometry) ? el.geometry : [];
    if (geom.length < 2) continue;

    // Ignore non-drivable pedestrian footways unless no other named road exists nearby
    const hw = String(el.tags.highway).toLowerCase();
    const roadTier = classifyRoadTier({
      highway: hw,
      ref: el.tags.ref,
      name: el.tags.name || el.tags['name:en']
    });
    const label = buildReadableRoadLabel(el.tags);

    let bestSnap = null;
    for (let i = 0; i < geom.length - 1; i++) {
      const a = geom[i];
      const b = geom[i + 1];
      if (a?.lat == null || b?.lat == null) continue;
      const snap = snapPointToSegment(originLat, originLng, a.lat, a.lon, b.lat, b.lon);
      if (!bestSnap || snap.distanceMeters < bestSnap.distanceMeters) {
        bestSnap = snap;
      }
    }

    if (!bestSnap) continue;

    const dedupeKey = `${label.toLowerCase()}::${roadTier}`;
    const meta = ROAD_TIER_META[roadTier] || ROAD_TIER_META.municipal_road;
    const candidate = {
      id: `way_${el.id}`,
      name: label,
      rawName: (el.tags.name || el.tags['name:en'] || '').trim(),
      ref: (el.tags.ref || '').trim(),
      highwayType: hw,
      roadTier,
      tierLabel: meta.label,
      tierShort: meta.shortLabel,
      distanceMeters: bestSnap.distanceMeters,
      snappedLat: Number(bestSnap.snappedLat.toFixed(6)),
      snappedLng: Number(bestSnap.snappedLng.toFixed(6))
    };

    const existing = byKey.get(dedupeKey);
    if (!existing || candidate.distanceMeters < existing.distanceMeters) {
      byKey.set(dedupeKey, candidate);
    }
  }

  const all = Array.from(byKey.values());
  const namedOrMain = all.filter((r) => r.rawName || r.ref || !['footway', 'path', 'steps'].includes(r.highwayType));
  const pool = namedOrMain.length > 0 ? namedOrMain : all;

  return pool
    .sort((a, b) => a.distanceMeters - b.distanceMeters)
    .slice(0, 6);
}

/**
 * Queries OpenStreetMap Overpass API for roads meeting near (latitude, longitude).
 * Resilient to offline/rate-limit: always resolves [] instead of throwing.
 */
export async function fetchNearbyRoads(latitude, longitude, radiusMeters = 75) {
  const lat = Number(latitude);
  const lng = Number(longitude);
  if (Number.isNaN(lat) || Number.isNaN(lng)) return [];

  const cacheKey = `${lat.toFixed(4)},${lng.toFixed(4)},${radiusMeters}`;
  if (ROAD_CACHE.has(cacheKey)) {
    return ROAD_CACHE.get(cacheKey);
  }

  const query = `[out:json][timeout:4];way(around:${radiusMeters},${lat},${lng})["highway"];out geom;`;

  try {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 4500);

    const res = await fetch(OVERPASS_URL, {
      method: 'POST',
      signal: controller.signal,
      headers: {
        'Content-Type': 'application/x-www-form-urlencoded;charset=UTF-8'
      },
      body: `data=${encodeURIComponent(query)}`
    });

    clearTimeout(timer);
    if (!res.ok) {
      throw new Error(`Overpass HTTP ${res.status}`);
    }

    const json = await res.json();
    const roads = extractRoadsFromOverpassElements(json?.elements || [], lat, lng);
    ROAD_CACHE.set(cacheKey, roads);
    return roads;
  } catch {
    ROAD_CACHE.set(cacheKey, []);
    return [];
  }
}
