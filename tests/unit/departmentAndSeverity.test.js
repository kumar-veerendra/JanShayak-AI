const assert = require('assert');
const { identifyDepartment } = require('../../server/src/services/departmentRouter.service');
const { classifySeverity } = require('../../server/src/services/severityScorer.service');
const { haversineDistanceMeters, computeTextSimilarity } = require('../../server/src/services/duplicateDetector.service');

async function testDepartmentIdentification() {
  // Direct category mappings
  assert.strictEqual(identifyDepartment({ category: 'pothole' }).id, 'roads_dept');
  assert.strictEqual(identifyDepartment({ category: 'garbage' }).id, 'swm_dept');
  assert.strictEqual(identifyDepartment({ category: 'street_light' }).id, 'lighting_dept');
  assert.strictEqual(identifyDepartment({ category: 'water_drainage' }).id, 'drainage_dept');
  assert.strictEqual(identifyDepartment({ category: 'electric_hazard' }).id, 'electric_emergency');

  // Context fallback when category is 'other'
  const wireDept = identifyDepartment({
    category: 'other',
    description: 'Broken bijli ka tar hanging dangerously'
  });
  assert.strictEqual(wireDept.id, 'electric_emergency');
  assert(wireDept.reason.includes('electrical'), 'Reason must explain keyword context match');

  const drainDept = identifyDepartment({
    category: 'other',
    description: 'Roadside nala overflowing since morning'
  });
  assert.strictEqual(drainDept.id, 'drainage_dept');

  // Jurisdiction fallback for Bidhannagar / Keshtopur
  const localDept = identifyDepartment({
    category: 'other',
    description: 'Park bench damaged',
    addressInfo: { formattedAddress: 'Keshtopur, Bidhannagar, West Bengal', city: 'Bidhannagar' }
  });
  assert.strictEqual(localDept.id, 'bidhannagar_civic');

  // General fallback
  const fallbackDept = identifyDepartment({ category: 'other', description: 'General issue' });
  assert.strictEqual(fallbackDept.id, 'civic_control');
}

async function testRuleBasedSeverityClassification() {
  const high1 = classifySeverity({
    category: 'electric_hazard',
    description: 'Exposed electric wire near a school'
  });
  assert.strictEqual(high1.level, 'High');
  assert.strictEqual(high1.method, 'rule_based');
  assert(high1.score >= 75 && high1.score <= 100);
  assert(high1.reasons.length > 0);

  const high2 = classifySeverity({
    category: 'pothole',
    description: 'Large pothole causing accidents'
  });
  assert.strictEqual(high2.level, 'High');

  const med1 = classifySeverity({
    category: 'garbage',
    description: 'Garbage accumulating near a market'
  });
  assert.strictEqual(med1.level, 'Medium');

  const med2 = classifySeverity({
    category: 'street_light',
    description: 'Streetlight not working'
  });
  assert.strictEqual(med2.level, 'Medium');

  const low1 = classifySeverity({
    category: 'pothole',
    description: 'Minor crack on footpath'
  });
  assert.strictEqual(low1.level, 'Low');
  assert(low1.score <= 38);
}

async function testDuplicateDetectorHelpers() {
  const zeroDist = haversineDistanceMeters(22.5726, 88.3639, 22.5726, 88.3639);
  assert.strictEqual(zeroDist, 0, 'Identical coordinates must have 0m distance');

  // ~55m north
  const closeDist = haversineDistanceMeters(22.5726, 88.3639, 22.5731, 88.3639);
  assert(closeDist > 40 && closeDist < 70, `Expected ~55m distance, got ${closeDist}`);

  const sim = computeTextSimilarity(
    'Huge pothole near Metro gate 2 blocking traffic',
    'Large pothole near Metro gate 2 causing traffic jam'
  );
  assert(sim >= 0.3, `Expected strong token overlap, got ${sim}`);
}

async function run() {
  await testDepartmentIdentification();
  await testRuleBasedSeverityClassification();
  await testDuplicateDetectorHelpers();
  console.log('  ✔ Department Identification, Rule-Based Severity & Duplicate Helpers tests passed');
}

module.exports = { run };
