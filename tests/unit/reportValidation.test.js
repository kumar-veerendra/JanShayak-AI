const assert = require('assert');
const { createReportSchema, updateStatusSchema } = require('../../server/src/modules/reports/report.validation');
const { ISSUE_CATEGORIES } = require('../../server/src/constants/issueCategories');
const { REPORT_STATUS } = require('../../server/src/constants/reportStatus');

async function testCategoryValidation() {
  // Valid category test
  for (const cat of ISSUE_CATEGORIES) {
    const { error } = createReportSchema.validate({
      category: cat,
      latitude: 22.5726,
      longitude: 88.3639
    });
    assert.strictEqual(error, undefined, `Category "${cat}" should be valid`);
  }

  // Invalid category test
  const { error: invalidError } = createReportSchema.validate({
    category: 'non_existent_category_xyz',
    latitude: 22.5726,
    longitude: 88.3639
  });
  assert(invalidError, 'Invalid category should trigger validation error');
}

async function testCoordinatesValidation() {
  // Valid Kolkata coordinates
  const { error: validCoord } = createReportSchema.validate({
    category: 'pothole',
    latitude: 22.57264,
    longitude: 88.36389
  });
  assert.strictEqual(validCoord, undefined);

  // Latitude out of bounds (> 90)
  const { error: latError } = createReportSchema.validate({
    category: 'pothole',
    latitude: 95.0,
    longitude: 88.36389
  });
  assert(latError, 'Latitude > 90 must fail validation');

  // Longitude out of bounds (< -180)
  const { error: lonError } = createReportSchema.validate({
    category: 'pothole',
    latitude: 22.5726,
    longitude: -185.0
  });
  assert(lonError, 'Longitude < -180 must fail validation');
}

async function testEmailAndAnonymityValidation() {
  // Valid email with isAnonymous = false (Verified Citizen)
  const { error: validEmailError, value: verifiedVal } = createReportSchema.validate({
    category: 'garbage',
    latitude: 22.5726,
    longitude: 88.3639,
    reporterName: 'Priya Mukherjee',
    reporterEmail: 'priya.mukherjee@example.com',
    reporterPhone: '9830123456',
    isAnonymous: false
  });
  assert.strictEqual(validEmailError, undefined);
  assert.strictEqual(verifiedVal.isAnonymous, false);
  assert.strictEqual(verifiedVal.reporterEmail, 'priya.mukherjee@example.com');

  // Invalid email format
  const { error: invalidEmailError } = createReportSchema.validate({
    category: 'garbage',
    latitude: 22.5726,
    longitude: 88.3639,
    reporterEmail: 'not-an-email-address'
  });
  assert(invalidEmailError, 'Malformed email address must fail validation');

  // Anonymous mode with isAnonymous = true
  const { error: anonError, value: anonVal } = createReportSchema.validate({
    category: 'street_light',
    latitude: 22.5726,
    longitude: 88.3639,
    isAnonymous: true
  });
  assert.strictEqual(anonError, undefined);
  assert.strictEqual(anonVal.isAnonymous, true);
}

async function testStatusAndEscalationValidation() {
  // All valid statuses
  for (const status of Object.values(REPORT_STATUS)) {
    const { error } = updateStatusSchema.validate({
      status,
      forwardedTo: 'KMC Ward 84 Office',
      officialRefNumber: 'KMC-REF-2026',
      officialRemarks: 'Assigned for inspection.'
    });
    assert.strictEqual(error, undefined, `Status "${status}" should be valid with escalation fields`);
  }

  // Invalid status
  const { error: invalidStatusError } = updateStatusSchema.validate({
    status: 'pending_invalid_status'
  });
  assert(invalidStatusError, 'Unknown status must fail validation');
}

async function run() {
  await testCategoryValidation();
  await testCoordinatesValidation();
  await testEmailAndAnonymityValidation();
  await testStatusAndEscalationValidation();
  console.log('  ✔ Report & Escalation Validation Unit Tests passed');
}

module.exports = { run };
