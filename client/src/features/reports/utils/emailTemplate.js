import { ISSUE_CATEGORIES } from '../../../constants/issueCategories';

/**
 * Municipal authority & department email directory for automatic preselection.
 */
export const DEPARTMENT_PRESETS = [
  {
    id: 'roads_dept',
    name: 'Roads & Asphalt Department',
    email: 'roads.kmc@kmcgov.in',
    categories: ['pothole', 'construction_debris']
  },
  {
    id: 'swm_dept',
    name: 'Solid Waste Management (Garbage)',
    email: 'swm@kmcgov.in',
    categories: ['garbage']
  },
  {
    id: 'lighting_dept',
    name: 'Street Lighting & Electrical Wing',
    email: 'lighting@kmcgov.in',
    categories: ['street_light']
  },
  {
    id: 'drainage_dept',
    name: 'Drainage, Sewerage & Water Supply',
    email: 'drainage@kmcgov.in',
    categories: ['water_drainage', 'stagnant_water']
  },
  {
    id: 'electric_emergency',
    name: 'Electricity Hazard Emergency Desk',
    email: 'emergency@cesc.co.in',
    categories: ['electric_hazard']
  },
  {
    id: 'bidhannagar_civic',
    name: 'Bidhannagar Municipal Corporation',
    email: 'commissioner@bmcwbgov.in',
    categories: []
  },
  {
    id: 'civic_control',
    name: 'Municipal Central Control Room',
    email: 'controlroom@kmcgov.in',
    categories: ['other']
  },
  {
    id: 'custom',
    name: 'Custom Officer / Ward Email',
    email: '',
    categories: []
  }
];

/**
 * Automatically selects the best municipal recipient preset based on issue category and address.
 */
export function resolveRecipientForIssue(category, address = '') {
  const lowerAddress = (address || '').toLowerCase();

  // Check for Bidhannagar / Salt Lake / Keshtopur local municipal jurisdiction when category is general
  if (
    (!category || category === 'other') &&
    (lowerAddress.includes('bidhannagar') || lowerAddress.includes('salt lake') || lowerAddress.includes('keshtopur'))
  ) {
    return DEPARTMENT_PRESETS.find((p) => p.id === 'bidhannagar_civic');
  }

  const matched = DEPARTMENT_PRESETS.find(
    (preset) => Array.isArray(preset.categories) && preset.categories.includes(category)
  );

  if (matched) return matched;

  if (lowerAddress.includes('bidhannagar') || lowerAddress.includes('salt lake') || lowerAddress.includes('keshtopur')) {
    return DEPARTMENT_PRESETS.find((p) => p.id === 'bidhannagar_civic');
  }

  return DEPARTMENT_PRESETS.find((p) => p.id === 'civic_control');
}

/**
 * Builds a properly encoded mailto: URI with recipient, optional CC, subject, and body pre-filled.
 */
export function buildMailtoUrl({ to = '', cc = '', subject = '', body = '' }) {
  const recipient = (to || '').trim();
  const ccStr = Array.isArray(cc) ? cc.filter(Boolean).join(',') : String(cc || '').trim();
  const params = [
    `subject=${encodeURIComponent(subject)}`,
    ...(ccStr ? [`cc=${encodeURIComponent(ccStr)}`] : []),
    `body=${encodeURIComponent(body)}`
  ];
  return `mailto:${encodeURIComponent(recipient)}?${params.join('&')}`;
}

/**
 * Builds a Gmail Web Compose URI so browser users can send immediately with all fields pre-filled.
 */
export function buildGmailComposeUrl({ to = '', cc = '', subject = '', body = '' }) {
  const ccStr = Array.isArray(cc) ? cc.filter(Boolean).join(',') : String(cc || '').trim();
  const params = new URLSearchParams({
    view: 'cm',
    fs: '1',
    to: (to || '').trim(),
    ...(ccStr ? { cc: ccStr } : {}),
    su: subject,
    body
  });
  return `https://mail.google.com/mail/?${params.toString()}`;
}

/**
 * Stage 1 Email Draft Generator:
 * Generates an official civic complaint email draft.
 * Uses DB-resolved department & prioritized emails when provided, or falls back to local presets.
 */
export function generateComplaintEmail({
  category,
  description,
  address,
  coordinates,
  photoFile,
  photoUrl = '',
  reporterName,
  resolvedDepartment = null,
  selectedRoad = null
}) {
  const matchedCategory = ISSUE_CATEGORIES.find((c) => c.id === category);
  const categoryLabel = matchedCategory ? matchedCategory.label : (category || 'Civic Issue');

  const preset = resolvedDepartment || resolveRecipientForIssue(category, address);
  const toEmail = preset?.email || 'controlroom@kmcgov.in';
  const ccEmails = Array.isArray(preset?.ccEmails) ? preset.ccEmails : [];
  const departmentName = preset?.name || 'Municipal Central Control Room';
  const presetId = preset?.id || 'civic_control';
  const departmentReason = preset?.reason || '';
  const contacts = Array.isArray(preset?.contacts) ? preset.contacts : [];

  // Format Map Link (Google Maps works universally across mobile and desktop email clients)
  const mapLink = coordinates
    ? `https://www.google.com/maps?q=${coordinates.latitude},${coordinates.longitude}`
    : 'Not provided';

  // Photo Reference (use hosted Cloudinary HTTPS URL when available; never embed base64 in mailto/Gmail URLs)
  const safeCloudPhotoUrl = typeof photoUrl === 'string' && photoUrl.startsWith('https://') ? photoUrl.trim() : '';
  const photoName = photoFile?.name || 'Photo captured via device camera';
  const photoRef = safeCloudPhotoUrl
    ? safeCloudPhotoUrl
    : photoFile
    ? `${photoName} (${Math.round((photoFile.size || 0) / 1024)} KB) - Attached to this complaint`
    : 'No photo attached';

  // Subject
  const subject = `Complaint Regarding ${categoryLabel} on Public Road`;

  // Description cleanup
  const cleanDescription = description && description.trim()
    ? description.trim()
    : 'Immediate municipal inspection requested.';

  // Location address & optional snapped intersection road
  const cleanAddress = address && address.trim()
    ? address.trim()
    : (coordinates ? `Coordinates: ${coordinates.latitude.toFixed(5)}° N, ${coordinates.longitude.toFixed(5)}° E` : 'Location not provided');
  const roadLine = selectedRoad?.name
    ? `\nSnapped Road / Crossing: ${selectedRoad.name}${selectedRoad.tierLabel ? ` (${selectedRoad.tierLabel})` : ''}`
    : '';

  // Citizen Sign-off
  const signOff = reporterName && reporterName.trim()
    ? reporterName.trim()
    : 'A Concerned Citizen';

  // Body template matching Stage 1 specification
  const body = `Dear Sir/Madam,

I would like to report a ${categoryLabel.toLowerCase()} on a public road that may create inconvenience and a safety risk for commuters.

Issue Category: ${categoryLabel}

Description: ${cleanDescription}

Location: ${cleanAddress}${roadLine}

Map: ${mapLink}

Photo Evidence: ${photoRef}

I kindly request that the concerned authority inspect the location and take appropriate action.

Thank you.

Regards,
${signOff}`;

  // Complete formatted text for clipboard copying
  const ccLine = ccEmails.length > 0 ? `CC: ${ccEmails.join(', ')}\n` : '';
  const fullEmailText = `To: ${toEmail}\n${ccLine}Subject: ${subject}\n\n${body}`;

  // Pre-filled mailto & Gmail compose URLs for 1-click launching
  const mailtoUrl = buildMailtoUrl({ to: toEmail, cc: ccEmails, subject, body });
  const gmailUrl = buildGmailComposeUrl({ to: toEmail, cc: ccEmails, subject, body });

  return {
    toEmail,
    ccEmails,
    departmentName,
    presetId,
    departmentReason,
    contacts,
    subject,
    body,
    fullEmailText,
    mailtoUrl,
    gmailUrl,
    categoryLabel,
    mapLink,
    cleanAddress,
    photoFile,
    photoUrl: safeCloudPhotoUrl
  };
}
