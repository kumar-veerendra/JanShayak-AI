/**
 * Gap 4: Automatic Department Identification Service (MERN Rule + Context + Location Router)
 * Cleanly modularized so an external AI/ML classifier can replace or augment it later
 * without changing controllers or database models.
 */

const DEPARTMENTS = {
  roads: {
    id: 'roads_dept',
    name: 'Roads & Asphalt Department',
    email: 'roads.kmc@kmcgov.in',
    phone: '+913322861200'
  },
  swm: {
    id: 'swm_dept',
    name: 'Solid Waste Management (Garbage)',
    email: 'swm@kmcgov.in',
    phone: '+913322861300'
  },
  lighting: {
    id: 'lighting_dept',
    name: 'Street Lighting & Electrical Wing',
    email: 'lighting@kmcgov.in',
    phone: '+913322861500'
  },
  drainage: {
    id: 'drainage_dept',
    name: 'Drainage, Sewerage & Water Supply',
    email: 'drainage@kmcgov.in',
    phone: '+913322861400'
  },
  electricity: {
    id: 'electric_emergency',
    name: 'Electricity Hazard Emergency Desk',
    email: 'emergency@cesc.co.in',
    phone: '1912'
  },
  bidhannagar: {
    id: 'bidhannagar_civic',
    name: 'Bidhannagar Municipal Corporation',
    email: 'commissioner@bmcwbgov.in',
    phone: '+913323346000'
  },
  control_room: {
    id: 'civic_control',
    name: 'Municipal Central Control Room',
    email: 'controlroom@kmcgov.in',
    phone: '+913322861000'
  }
};

const CATEGORY_TO_DEPT = {
  pothole: DEPARTMENTS.roads,
  construction_debris: DEPARTMENTS.roads,
  garbage: DEPARTMENTS.swm,
  street_light: DEPARTMENTS.lighting,
  water_drainage: DEPARTMENTS.drainage,
  stagnant_water: DEPARTMENTS.drainage,
  electric_hazard: DEPARTMENTS.electricity
};

/**
 * Context clues when category is 'other' or ambiguous (specific utilities checked before general roads)
 */
const CONTEXT_RULES = [
  { keywords: ['wire', 'cable', 'transformer', 'spark', 'shock', 'electric', 'bijli', 'current', 'pole'], dept: DEPARTMENTS.electricity, label: 'electrical hazard context' },
  { keywords: ['drain', 'sewer', 'water', 'pipe', 'leak', 'flood', 'clog', 'nala', 'paani', 'jal'], dept: DEPARTMENTS.drainage, label: 'water & drainage context' },
  { keywords: ['light', 'lamp', 'dark', 'bulb', 'batti', 'streetlight'], dept: DEPARTMENTS.lighting, label: 'street lighting context' },
  { keywords: ['garbage', 'trash', 'waste', 'dump', 'bin', 'kachra', 'smell', 'sanitation', 'moyla'], dept: DEPARTMENTS.swm, label: 'solid waste context' },
  { keywords: ['pothole', 'crater', 'footpath', 'asphalt', 'rubble', 'debris', 'gadda', 'sadak', 'rasta', 'road'], dept: DEPARTMENTS.roads, label: 'road infrastructure context' }
];

function matchesKeyword(text, keyword) {
  const escaped = keyword.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  return new RegExp(`\\b${escaped}\\b`, 'i').test(text);
}

/**
 * Automatically identifies the responsible department based on category, description, and location.
 * @param {Object} params
 * @param {string} params.category
 * @param {string} [params.description]
 * @param {Object} [params.addressInfo]
 * @returns {{ id: string, name: string, email: string, phone: string, assignedBy: string, reason: string }}
 */
function identifyDepartment({ category, description = '', addressInfo = {} } = {}) {
  const cleanCategory = (category || 'other').toLowerCase().trim();
  const text = `${description || ''}`.toLowerCase();
  const formattedAddress = `${addressInfo?.formattedAddress || ''} ${addressInfo?.city || ''}`.toLowerCase();

  let chosen = CATEGORY_TO_DEPT[cleanCategory] || null;
  let reason = chosen ? `Assigned automatically via category (${cleanCategory})` : '';
  let assignedBy = 'rule_based';

  // If category is 'other' or unknown, inspect description context using word-boundary scoring
  if (!chosen && text) {
    let bestHits = 0;
    for (const rule of CONTEXT_RULES) {
      const matchedKeywords = rule.keywords.filter((kw) => matchesKeyword(text, kw));
      if (matchedKeywords.length > bestHits) {
        bestHits = matchedKeywords.length;
        chosen = rule.dept;
        reason = `Matched ${rule.label} keyword ("${matchedKeywords[0]}")`;
      }
    }
  }

  // Regional jurisdiction check for Bidhannagar / Salt Lake / Keshtopur when general fallback applies
  if (
    !chosen &&
    (formattedAddress.includes('bidhannagar') ||
      formattedAddress.includes('salt lake') ||
      formattedAddress.includes('keshtopur'))
  ) {
    chosen = DEPARTMENTS.bidhannagar;
    reason = 'Routed via local jurisdiction match (Bidhannagar / Salt Lake)';
  }

  // Final fallback
  if (!chosen) {
    chosen = DEPARTMENTS.control_room;
    reason = 'Routed to Municipal Central Control Room for triage';
  }

  return {
    id: chosen.id,
    name: chosen.name,
    authority: '',
    email: chosen.email,
    ccEmails: [],
    phone: chosen.phone,
    assignedBy,
    reason
  };
}

const { findBestDepartmentInDB } = require('../modules/departments/department.service');

/**
 * Async DB-first department & prioritized email resolver.
 * Queries the MongoDB Department directory (matching pincode, locality, category, severity),
 * falling back cleanly to static rules when offline or in unit tests.
 */
async function identifyDepartmentAsync({
  category,
  description = '',
  addressInfo = {},
  postcode = '',
  severityLevel = 'Medium',
  roadTier = '',
  roadName = ''
} = {}) {
  try {
    const dbMatch = await findBestDepartmentInDB({
      category,
      description,
      addressInfo,
      postcode,
      formattedAddress: addressInfo?.formattedAddress || '',
      city: addressInfo?.city || '',
      severityLevel,
      roadTier,
      roadName
    });
    if (dbMatch) {
      return dbMatch;
    }
  } catch {
    // Fall back to deterministic rule router if DB lookup fails
  }

  return identifyDepartment({ category, description, addressInfo });
}

module.exports = {
  DEPARTMENTS,
  identifyDepartment,
  identifyDepartmentAsync
};
