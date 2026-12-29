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

function buildMultipartPayload(fields, fileBuffer, fieldName = 'image', filename = 'escalation.png') {
  const boundary = '----WebKitFormBoundaryJanShayakLifecycle' + Date.now();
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

  assert.strictEqual(res.status, 200);
  return res.data.data.token;
}

async function createTestReport(category = 'garbage') {
  const fields = {
    category,
    latitude: (22.0 + Math.random() * 2).toFixed(5),
    longitude: (87.0 + Math.random() * 2).toFixed(5),
    description: 'Lifecycle escalation automated test'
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

  assert.strictEqual(res.status, 201);
  return res.data.data.trackingId;
}

async function testFullResolutionLifecycle(adminToken) {
  const trackingId = await createTestReport('pothole');

  // Stage 1: Check initial status is 'submitted'
  let trackRes = await makeRequest({
    hostname: 'localhost',
    port: 5000,
    path: `/api/v1/reports/track/${trackingId}`,
    method: 'GET'
  });
  assert.strictEqual(trackRes.data.data.status, 'submitted');

  // Stage 2: Escalate / Forward to Department
  const forwardPayload = JSON.stringify({
    status: 'forwarded',
    forwardedTo: 'KMC Roads & Asphalt Department',
    officialRefNumber: 'KMC-RD-2026-9081',
    officialRemarks: 'Forwarded by JanSahayak operations team via official dispatch email.'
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
  assert.strictEqual(forwardRes.data.data.escalation.forwardedTo, 'KMC Roads & Asphalt Department');
  assert(forwardRes.data.data.escalation.forwardedAt, 'forwardedAt timestamp must be set');

  // Stage 3: Department begins investigation (under_review)
  const reviewPayload = JSON.stringify({
    status: 'under_review',
    officialRemarks: 'Field inspector dispatched to survey road damage.'
  });

  const reviewRes = await makeRequest(
    {
      hostname: 'localhost',
      port: 5000,
      path: `/api/v1/reports/${trackingId}/status`,
      method: 'PATCH',
      headers: {
        'Content-Type': 'application/json',
        'Content-Length': Buffer.byteLength(reviewPayload),
        Authorization: `Bearer ${adminToken}`
      }
    },
    reviewPayload
  );

  assert.strictEqual(reviewRes.status, 200);
  assert.strictEqual(reviewRes.data.data.status, 'under_review');

  // Stage 4: Resolution complete
  const resolvePayload = JSON.stringify({
    status: 'resolved',
    officialRemarks: 'Pothole filled with cold asphalt mix. Road restored for safe traffic.'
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
  assert(resolveRes.data.data.escalation.resolvedAt, 'resolvedAt timestamp must be set');

  // Stage 5: Citizen reopens unresolved issue -> transitions back to under_review
  const reopenPayload = JSON.stringify({
    action: 'reopened',
    comment: 'Surface broke again after rain.'
  });
  const reopenRes = await makeRequest(
    {
      hostname: 'localhost',
      port: 5000,
      path: `/api/v1/reports/track/${trackingId}/verify`,
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Content-Length': Buffer.byteLength(reopenPayload)
      }
    },
    reopenPayload
  );
  assert.strictEqual(reopenRes.status, 200);
  assert.strictEqual(reopenRes.data.data.status, 'under_review');
  assert.strictEqual(reopenRes.data.data.resolutionVerification.citizenStatus, 'reopened');
  assert.strictEqual(reopenRes.data.data.resolutionVerification.reopenedCount, 1);
}

async function testRejectionLifecycle(adminToken) {
  const trackingId = await createTestReport('garbage');

  const rejectPayload = JSON.stringify({
    status: 'rejected',
    officialRemarks: 'Duplicate report. Issue already being cleared under ticket #KMC-441.'
  });

  const res = await makeRequest(
    {
      hostname: 'localhost',
      port: 5000,
      path: `/api/v1/reports/${trackingId}/status`,
      method: 'PATCH',
      headers: {
        'Content-Type': 'application/json',
        'Content-Length': Buffer.byteLength(rejectPayload),
        Authorization: `Bearer ${adminToken}`
      }
    },
    rejectPayload
  );

  assert.strictEqual(res.status, 200);
  assert.strictEqual(res.data.data.status, 'rejected');
}

async function testStatsCounters(adminToken) {
  const res = await makeRequest({
    hostname: 'localhost',
    port: 5000,
    path: '/api/v1/reports/stats',
    method: 'GET',
    headers: { Authorization: `Bearer ${adminToken}` }
  });

  assert.strictEqual(res.status, 200);
  assert(res.data.success);
  const { total, submitted, forwarded, underReview, resolved, rejected, byCategory, bySeverity, byDepartment } =
    res.data.data;

  assert(typeof total === 'number', 'total must be number');
  assert(typeof submitted === 'number', 'submitted must be number');
  assert(typeof forwarded === 'number', 'forwarded must be number');
  assert(typeof underReview === 'number', 'underReview must be number');
  assert(typeof resolved === 'number', 'resolved must be number');
  assert(typeof rejected === 'number', 'rejected must be number');
  assert(byCategory && typeof byCategory === 'object', 'byCategory breakdown must exist');
  assert(bySeverity && typeof bySeverity === 'object', 'bySeverity breakdown must exist');
  assert(byDepartment && typeof byDepartment === 'object', 'byDepartment breakdown must exist');
}

async function run() {
  const adminToken = await getAdminToken();
  await testFullResolutionLifecycle(adminToken);
  await testRejectionLifecycle(adminToken);
  await testStatsCounters(adminToken);
  console.log('  ✔ Complete 5-Stage Escalation, Reopen Verification & Statistics Lifecycle Tests passed');
}

module.exports = { run };
