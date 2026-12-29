const assert = require('assert');
const http = require('http');

function makeRequest(options, postData = null) {
  return new Promise((resolve, reject) => {
    const req = http.request(options, (res) => {
      let data = '';
      res.on('data', (c) => { data += c; });
      res.on('end', () => {
        try {
          const json = data ? JSON.parse(data) : {};
          resolve({ status: res.statusCode, data: json });
        } catch (err) {
          resolve({ status: res.statusCode, raw: data });
        }
      });
    });

    req.on('error', (err) => reject(err));
    if (postData) {
      req.write(postData);
    }
    req.end();
  });
}

const samplePngBuffer = Buffer.from(
  'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==',
  'base64'
);

function buildMultipartPayload(fields, fileBuffer, fieldName = 'image', filename = 'pothole.png') {
  const boundary = '----WebKitFormBoundaryJanShayakTest' + Date.now();
  const chunks = [];

  for (const [key, val] of Object.entries(fields)) {
    chunks.push(Buffer.from(`--${boundary}\r\nContent-Disposition: form-data; name="${key}"\r\n\r\n${val}\r\n`));
  }

  chunks.push(
    Buffer.from(
      `--${boundary}\r\nContent-Disposition: form-data; name="${fieldName}"; filename="${filename}"\r\nContent-Type: image/png\r\n\r\n`
    )
  );
  chunks.push(fileBuffer);
  chunks.push(Buffer.from(`\r\n--${boundary}--\r\n`));

  const body = Buffer.concat(chunks);
  return { boundary, body };
}

async function getAdminToken() {
  const payload = JSON.stringify({
    email: 'admin@janshayak.gov.in',
    password: 'Admin@123'
  });

  const res = await makeRequest(
    {
      hostname: 'localhost',
      port: 5000,
      path: '/api/v1/auth/login',
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Content-Length': Buffer.byteLength(payload)
      }
    },
    payload
  );

  assert.strictEqual(res.status, 200, 'Admin login must succeed for test');
  return res.data.data.token;
}

async function getCitizenToken() {
  const payload = JSON.stringify({
    name: 'RBAC Citizen',
    email: `rbac.citizen.${Date.now()}@example.com`,
    password: 'Password123'
  });

  const res = await makeRequest(
    {
      hostname: 'localhost',
      port: 5000,
      path: '/api/v1/auth/register',
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Content-Length': Buffer.byteLength(payload)
      }
    },
    payload
  );

  assert.strictEqual(res.status, 201);
  return res.data.data.token;
}

async function testRbacProtection(citizenToken) {
  // Unauthenticated access to admin list must return 401
  const unauthRes = await makeRequest({
    hostname: 'localhost',
    port: 5000,
    path: '/api/v1/reports',
    method: 'GET'
  });
  assert.strictEqual(unauthRes.status, 401, 'Unauthenticated admin list must return 401');

  // Citizen role access to admin list must return 403
  const citizenRes = await makeRequest({
    hostname: 'localhost',
    port: 5000,
    path: '/api/v1/reports',
    method: 'GET',
    headers: { Authorization: `Bearer ${citizenToken}` }
  });
  assert.strictEqual(citizenRes.status, 403, 'Citizen token accessing admin list must return 403 Forbidden');
}

async function testSubmitAndDuplicateDetection(lat, lng) {
  const fields = {
    category: 'pothole',
    latitude: String(lat),
    longitude: String(lng),
    description: 'Large pothole causing accidents near main crossing',
    reporterName: 'Test Citizen',
    reporterPhone: '9876543210',
    isAnonymous: 'false'
  };

  const { boundary, body } = buildMultipartPayload(fields, samplePngBuffer);

  const res = await makeRequest(
    {
      hostname: 'localhost',
      port: 5000,
      path: '/api/v1/reports',
      method: 'POST',
      headers: {
        'Content-Type': `multipart/form-data; boundary=${boundary}`,
        'Content-Length': body.length
      }
    },
    body
  );

  assert.strictEqual(res.status, 201, `Expected 201 Created, got ${res.status}: ${JSON.stringify(res.data)}`);
  assert(res.data.success, 'Response must be success');
  assert(res.data.data.trackingId, 'Tracking ID must be returned');
  assert.strictEqual(res.data.data.category, 'pothole');
  assert.strictEqual(res.data.data.status, 'submitted');

  // Verify Gap 4 & Gap 5 auto-assignment
  assert.strictEqual(res.data.data.department.id, 'roads_dept');
  assert.strictEqual(res.data.data.severity.level, 'High');
  assert.strictEqual(res.data.data.duplicateOf, null);

  const masterId = res.data.data.trackingId;

  // Verify Gap 6 nearby endpoint finds master
  const nearbyRes = await makeRequest({
    hostname: 'localhost',
    port: 5000,
    path: `/api/v1/reports/nearby?lat=${lat}&lng=${lng}&category=pothole`,
    method: 'GET'
  });
  assert.strictEqual(nearbyRes.status, 200);
  assert.strictEqual(nearbyRes.data.data.hasDuplicate, true);
  assert.strictEqual(nearbyRes.data.data.match.trackingId, masterId);

  // Submit duplicate report at identical coordinate -> links duplicateOf
  const dupPayload = buildMultipartPayload(
    {
      category: 'pothole',
      latitude: String(lat),
      longitude: String(lng),
      description: 'Same large pothole near main crossing'
    },
    samplePngBuffer
  );

  const dupRes = await makeRequest(
    {
      hostname: 'localhost',
      port: 5000,
      path: '/api/v1/reports',
      method: 'POST',
      headers: {
        'Content-Type': `multipart/form-data; boundary=${dupPayload.boundary}`,
        'Content-Length': dupPayload.body.length
      }
    },
    dupPayload.body
  );
  assert.strictEqual(dupRes.status, 201);
  assert.strictEqual(dupRes.data.data.duplicateOf, masterId, 'Second nearby report must link duplicateOf to master');

  return masterId;
}

async function testTrackReport(trackingId) {
  const res = await makeRequest({
    hostname: 'localhost',
    port: 5000,
    path: `/api/v1/reports/track/${trackingId}`,
    method: 'GET'
  });

  assert.strictEqual(res.status, 200, `Expected 200 OK for track endpoint, got ${res.status}`);
  assert(res.data.success);
  assert.strictEqual(res.data.data.trackingId, trackingId);
  assert.strictEqual(res.data.data.category, 'pothole');
  assert.strictEqual(res.data.data.department.id, 'roads_dept');
  assert.strictEqual(res.data.data.severity.level, 'High');
  assert.strictEqual(res.data.data.duplicateCount, 1, 'Master report duplicateCount must increment');
  assert.strictEqual(res.data.data.reporter.phone, null, 'Public track endpoint must mask reporter phone (Gap 9)');
}

async function testAdminListAndFilter(trackingId, adminToken) {
  const res = await makeRequest({
    hostname: 'localhost',
    port: 5000,
    path: `/api/v1/reports?category=pothole&department=roads_dept&severity=High&sort=priority`,
    method: 'GET',
    headers: { Authorization: `Bearer ${adminToken}` }
  });

  assert.strictEqual(res.status, 200);
  assert(res.data.success);
  assert(Array.isArray(res.data.data.reports), 'reports must be an array');
  const found = res.data.data.reports.some((r) => r.trackingId === trackingId);
  assert(found, `Newly created report ${trackingId} must be present in filtered admin list`);
}

async function testUpdateStatusAndVerifyResolution(trackingId, adminToken) {
  // Forward
  const forwardPayload = JSON.stringify({
    status: 'forwarded',
    forwardedTo: 'Roads & Asphalt Department',
    officialRefNumber: 'KMC-2026-TEST123',
    officialRemarks: 'Forwarded by JanSahayak team via official email.'
  });

  const forwardRes = await makeRequest(
    {
      hostname: 'localhost',
      port: 5000,
      path: `/api/v1/reports/${trackingId}/status`,
      method: 'PATCH',
      headers: {
        'Content-Type': 'application/json',
        'Content-Length': Buffer.byteLength(forwardPayload),
        Authorization: `Bearer ${adminToken}`
      }
    },
    forwardPayload
  );
  assert.strictEqual(forwardRes.status, 200);
  assert.strictEqual(forwardRes.data.data.status, 'forwarded');

  // Resolve with afterImageUrl (Gap 7)
  const resolvePayload = JSON.stringify({
    status: 'resolved',
    officialRemarks: 'Cold mix asphalt applied.',
    afterImageUrl: 'https://example.com/after-repair.jpg'
  });

  const resolveRes = await makeRequest(
    {
      hostname: 'localhost',
      port: 5000,
      path: `/api/v1/reports/${trackingId}/status`,
      method: 'PATCH',
      headers: {
        'Content-Type': 'application/json',
        'Content-Length': Buffer.byteLength(resolvePayload),
        Authorization: `Bearer ${adminToken}`
      }
    },
    resolvePayload
  );
  assert.strictEqual(resolveRes.status, 200);
  assert.strictEqual(resolveRes.data.data.status, 'resolved');
  assert.strictEqual(resolveRes.data.data.resolutionVerification.afterImageUrl, 'https://example.com/after-repair.jpg');

  // Citizen confirms resolution (Gap 7)
  const verifyPayload = JSON.stringify({
    action: 'confirmed',
    comment: 'Road looks smooth and fixed now.'
  });
  const verifyRes = await makeRequest(
    {
      hostname: 'localhost',
      port: 5000,
      path: `/api/v1/reports/track/${trackingId}/verify`,
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Content-Length': Buffer.byteLength(verifyPayload)
      }
    },
    verifyPayload
  );
  assert.strictEqual(verifyRes.status, 200);
  assert.strictEqual(verifyRes.data.data.resolutionVerification.citizenStatus, 'confirmed');
}

async function testStats(adminToken) {
  const res = await makeRequest({
    hostname: 'localhost',
    port: 5000,
    path: '/api/v1/reports/stats',
    method: 'GET',
    headers: { Authorization: `Bearer ${adminToken}` }
  });

  assert.strictEqual(res.status, 200);
  assert(res.data.success);
  assert(typeof res.data.data.total === 'number');
  assert(res.data.data.bySeverity && typeof res.data.data.bySeverity.High === 'number');
  assert(res.data.data.byDepartment && typeof res.data.data.byDepartment === 'object');
}

async function run() {
  const adminToken = await getAdminToken();
  const citizenToken = await getCitizenToken();
  await testRbacProtection(citizenToken);

  // Unique coordinates for deterministic duplicate test across repeated runs
  const randLat = Number((21.1 + Math.random() * 4).toFixed(5));
  const randLng = Number((73.1 + Math.random() * 14).toFixed(5));

  const trackingId = await testSubmitAndDuplicateDetection(randLat, randLng);
  await testTrackReport(trackingId);
  await testAdminListAndFilter(trackingId, adminToken);
  await testUpdateStatusAndVerifyResolution(trackingId, adminToken);
  await testStats(adminToken);
  console.log('  ✔ Reports API End-to-End, RBAC, Duplicate Detection & Resolution Verification passed');
}

module.exports = { run };
