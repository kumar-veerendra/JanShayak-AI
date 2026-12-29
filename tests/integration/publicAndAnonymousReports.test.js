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

function buildMultipartPayload(fields, fileBuffer, fieldName = 'image', filename = 'evidence.png') {
  const boundary = '----WebKitFormBoundaryJanShayakPrivacy' + Date.now();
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

async function testVerifiedCitizenPublicSubmission() {
  const fields = {
    category: 'street_light',
    latitude: '22.5890',
    longitude: '88.4010',
    description: 'Street light broken near Salt Lake Sector V bridge',
    reporterName: 'Subhashish Das',
    reporterEmail: 'subhashish@kolkata.gov.in',
    reporterPhone: '9830554433',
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

  assert.strictEqual(res.status, 201);
  assert(res.data.success);
  const data = res.data.data;
  assert.strictEqual(data.category, 'street_light');
  assert.strictEqual(data.reporter.isAnonymous, false);
  assert.strictEqual(data.reporter.name, 'Subhashish Das');
  assert.strictEqual(data.reporter.email, 'subhashish@kolkata.gov.in');
  assert.strictEqual(data.reporter.phone, '9830554433');

  // Verify retrieval via track endpoint
  const trackRes = await makeRequest({
    hostname: 'localhost',
    port: 5000,
    path: `/api/v1/reports/track/${data.trackingId}`,
    method: 'GET'
  });

  assert.strictEqual(trackRes.status, 200);
  assert.strictEqual(trackRes.data.data.reporter.isAnonymous, false);
  assert.strictEqual(trackRes.data.data.reporter.name, 'Subhashish Das');
  assert.strictEqual(trackRes.data.data.reporter.email, 'subhashish@kolkata.gov.in');

  return data.trackingId;
}

async function testAnonymousCitizenPrivateSubmission() {
  const fields = {
    category: 'electric_hazard',
    latitude: '22.5650',
    longitude: '88.3550',
    description: 'Hanging live cable near market pole',
    isAnonymous: 'true'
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
  assert(res.data.success);
  const data = res.data.data;
  assert.strictEqual(data.category, 'electric_hazard');
  assert.strictEqual(data.reporter.isAnonymous, true);
  assert.strictEqual(data.reporter.name, null, 'Reporter name must be sanitized/null in DB for anonymous submission');
  assert.strictEqual(data.reporter.email, null, 'Reporter email must be sanitized/null in DB for anonymous submission');

  // Verify retrieval via track endpoint
  const trackRes = await makeRequest({
    hostname: 'localhost',
    port: 5000,
    path: `/api/v1/reports/track/${data.trackingId}`,
    method: 'GET'
  });

  assert.strictEqual(trackRes.status, 200);
  assert.strictEqual(trackRes.data.data.reporter.isAnonymous, true);
  assert.strictEqual(trackRes.data.data.reporter.name, null);

  return data.trackingId;
}

async function testGuestDefaultAnonymousSubmission() {
  const fields = {
    category: 'water_drainage',
    latitude: '22.5350',
    longitude: '88.3450',
    description: 'High pressure municipal water pipe burst'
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
  assert(res.data.success);
  assert.strictEqual(res.data.data.reporter.isAnonymous, true);

  return res.data.data.trackingId;
}

async function run() {
  await testVerifiedCitizenPublicSubmission();
  await testAnonymousCitizenPrivateSubmission();
  await testGuestDefaultAnonymousSubmission();
  console.log('  ✔ Public vs Anonymous Privacy Mode Integration Tests passed');
}

module.exports = { run };
