const assert = require('assert');

// Logic mirrors client GrievanceDispatchModal mailto & body formatting
function buildDispatchDossier(report, targetDept, targetEmail) {
  const isAnon = Boolean(report.reporter?.isAnonymous);
  const citizenEmail = !isAnon && report.reporter?.email ? report.reporter.email : null;
  const citizenName = !isAnon && report.reporter?.name ? report.reporter.name : 'Anonymous Citizen';
  const citizenPhone = !isAnon && report.reporter?.phone ? report.reporter.phone : 'Not provided';
  const categoryName = report.category || 'Civic Issue';
  const locationAddress = report.address || `${report.latitude}, ${report.longitude}`;
  const mapLink = `https://www.openstreetmap.org/?mlat=${report.latitude}&mlon=${report.longitude}`;

  const emailSubject = `[JanSahayak Grievance #${report.trackingId}] Urgent: ${categoryName} at ${locationAddress.slice(0, 50)}`;

  const letterBodyText = `TO: ${targetDept}
ATTENTION: Grievance Redressal Officer / Ward Engineer

SUBJECT: Civic Grievance Escalation #${report.trackingId} - ${categoryName}

Respected Sir/Madam,

This is an official civic grievance escalation registered on the JanSahayak AI civic platform for your administrative jurisdiction. The Platform Operations Desk has verified the photo evidence and location GPS tag. Please review the details below for prompt field inspection and resolution:

--------------------------------------------------
GRIEVANCE DETAILS:
- Tracking ID: ${report.trackingId}
- Issue Category: ${categoryName}
- Citizen Remarks: ${report.description || 'None'}

EXACT LOCATION & GPS TAG:
- Address: ${locationAddress}
- Coordinates: ${report.latitude}, ${report.longitude}
- Interactive Map View: ${mapLink}

VERIFIED PHOTO EVIDENCE:
- Evidence Image: ${report.imageUrl}

CITIZEN CONTACT & DISCLOSURE:
- Reporting Mode: ${isAnon ? 'Anonymous Citizen (Identity Protected by JanSahayak)' : 'Verified Citizen (Public Mode)'}
- Citizen Name: ${citizenName}
- Citizen Email: ${citizenEmail ? `${citizenEmail} (CC'd on this notice)` : 'Protected / Not Disclosed'}
- Contact Phone: ${citizenPhone}
--------------------------------------------------`;

  let mailtoUrl = `mailto:${encodeURIComponent(targetEmail)}?subject=${encodeURIComponent(
    emailSubject
  )}`;
  if (citizenEmail) {
    mailtoUrl += `&cc=${encodeURIComponent(citizenEmail)}`;
  }
  mailtoUrl += `&body=${encodeURIComponent(letterBodyText)}`;

  return {
    isAnon,
    citizenEmail,
    citizenName,
    emailSubject,
    letterBodyText,
    mailtoUrl
  };
}

async function testVerifiedCitizenDispatch() {
  const report = {
    trackingId: 'JS-2026-PUB001',
    category: 'pothole',
    description: 'Crater on EM Bypass near Ruby',
    latitude: 22.5123,
    longitude: 88.3987,
    address: 'EM Bypass, Sector 1, Kolkata',
    imageUrl: 'https://res.cloudinary.com/test/image/upload/sample.jpg',
    reporter: {
      name: 'Anirban Sen',
      email: 'anirban.sen@gmail.com',
      phone: '9830011223',
      isAnonymous: false
    }
  };

  const dossier = buildDispatchDossier(report, 'KMC Roads Department', 'roads@kmcgov.in');

  assert.strictEqual(dossier.isAnon, false);
  assert.strictEqual(dossier.citizenEmail, 'anirban.sen@gmail.com');
  assert.strictEqual(dossier.citizenName, 'Anirban Sen');
  assert(dossier.mailtoUrl.includes('&cc=anirban.sen%40gmail.com'), 'mailtoUrl must include CC for verified citizen');
  assert(dossier.letterBodyText.includes('Verified Citizen (Public Mode)'));
  assert(dossier.letterBodyText.includes('anirban.sen@gmail.com (CC\'d on this notice)'));
  assert(dossier.letterBodyText.includes('JS-2026-PUB001'));
}

async function testAnonymousCitizenDispatch() {
  const report = {
    trackingId: 'JS-2026-PRV002',
    category: 'garbage',
    description: 'Illegal dumping',
    latitude: 22.5726,
    longitude: 88.3639,
    address: 'Park Circus 7 Point, Kolkata',
    imageUrl: 'https://res.cloudinary.com/test/image/upload/sample2.jpg',
    reporter: {
      name: 'Hidden User',
      email: 'hidden@gmail.com',
      phone: '9830000000',
      isAnonymous: true
    }
  };

  const dossier = buildDispatchDossier(report, 'KMC Solid Waste Dept', 'swm@kmcgov.in');

  assert.strictEqual(dossier.isAnon, true);
  assert.strictEqual(dossier.citizenEmail, null, 'Citizen email must be null for anonymous dispatch');
  assert.strictEqual(dossier.citizenName, 'Anonymous Citizen');
  assert(!dossier.mailtoUrl.includes('&cc='), 'mailtoUrl must NOT include CC for anonymous citizen');
  assert(dossier.letterBodyText.includes('Anonymous Citizen (Identity Protected by JanSahayak)'));
  assert(dossier.letterBodyText.includes('Protected / Not Disclosed'));
  assert(!dossier.letterBodyText.includes('hidden@gmail.com'));
}

async function run() {
  await testVerifiedCitizenDispatch();
  await testAnonymousCitizenDispatch();
  console.log('  ✔ Grievance Dispatch Dossier & Mailto/CC Generator Tests passed');
}

module.exports = { run };
