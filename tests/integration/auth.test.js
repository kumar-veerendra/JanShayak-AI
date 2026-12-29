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

const testCitizenEmail = `citizen.${Date.now()}@example.com`;
const testCitizenPassword = 'CitizenPass123';

async function testCitizenRegistration() {
  const payload = JSON.stringify({
    name: 'Suman Roy',
    email: testCitizenEmail,
    password: testCitizenPassword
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

  assert.strictEqual(res.status, 201, `Expected 201 Created, got ${res.status}: ${JSON.stringify(res.data)}`);
  assert(res.data.success);
  assert(res.data.data.token, 'Must return JWT token on registration');
  assert.strictEqual(res.data.data.user.email, testCitizenEmail);
  assert.strictEqual(res.data.data.user.name, 'Suman Roy');
  assert.strictEqual(res.data.data.user.role, 'citizen');

  return res.data.data.token;
}

async function testDuplicateRegistrationRejection() {
  const payload = JSON.stringify({
    name: 'Duplicate User',
    email: testCitizenEmail,
    password: 'SomeOtherPassword123'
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

  assert.strictEqual(res.status, 400, 'Duplicate email registration must fail with 400');
  assert.strictEqual(res.data.success, false);
}

async function testShortPasswordRejection() {
  const payload = JSON.stringify({
    name: 'Short Pass User',
    email: `shortpass.${Date.now()}@example.com`,
    password: '123'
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

  assert.strictEqual(res.status, 400, 'Password < 6 chars must fail with 400');
  assert.strictEqual(res.data.success, false);
}

async function testCitizenLogin() {
  const payload = JSON.stringify({
    email: testCitizenEmail,
    password: testCitizenPassword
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

  assert.strictEqual(res.status, 200, `Expected 200 OK for citizen login, got: ${res.status}`);
  assert(res.data.success);
  assert(res.data.data.token, 'Must return JWT token');
  assert.strictEqual(res.data.data.user.email, testCitizenEmail);
  assert.strictEqual(res.data.data.user.role, 'citizen');

  return res.data.data.token;
}

async function testInvalidLogin() {
  const payload = JSON.stringify({ email: 'admin@janshayak.gov.in', password: 'WrongPassword999' });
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

  assert.strictEqual(res.status, 401, 'Should reject invalid credentials with 401');
  assert.strictEqual(res.data.success, false);
}

async function testValidAdminLogin() {
  const payload = JSON.stringify({ email: 'admin@janshayak.gov.in', password: 'Admin@123' });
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

  assert.strictEqual(res.status, 200, `Expected 200 OK for valid admin login, got: ${res.status}`);
  assert(res.data.success);
  assert(res.data.data.token, 'Must return JWT token');
  assert.strictEqual(res.data.data.user.email, 'admin@janshayak.gov.in');
  assert.strictEqual(res.data.data.user.role, 'admin');

  return res.data.data.token;
}

async function testGetMe(token, expectedEmail) {
  const res = await makeRequest({
    hostname: 'localhost',
    port: 5000,
    path: '/api/v1/auth/me',
    method: 'GET',
    headers: {
      Authorization: `Bearer ${token}`
    }
  });

  assert.strictEqual(res.status, 200);
  assert(res.data.success);
  assert.strictEqual(res.data.data.email, expectedEmail);
}

async function testGoogleAuth() {
  const payload = JSON.stringify({
    email: 'google.citizen@janshayak.org',
    name: 'Google Verified Citizen',
    avatarUrl: 'https://example.com/avatar.png'
  });

  const res = await makeRequest(
    {
      hostname: 'localhost',
      port: 5000,
      path: '/api/v1/auth/google',
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Content-Length': Buffer.byteLength(payload)
      }
    },
    payload
  );

  assert.strictEqual(res.status, 200);
  assert(res.data.success);
  assert(res.data.data.token);
  assert.strictEqual(res.data.data.user.email, 'google.citizen@janshayak.org');
}

async function run() {
  const citizenRegToken = await testCitizenRegistration();
  await testDuplicateRegistrationRejection();
  await testShortPasswordRejection();
  const citizenLoginToken = await testCitizenLogin();
  await testGetMe(citizenLoginToken, testCitizenEmail);
  await testInvalidLogin();
  const adminToken = await testValidAdminLogin();
  await testGetMe(adminToken, 'admin@janshayak.gov.in');
  await testGoogleAuth();
  console.log('  ✔ Universal Auth API (Citizen Register, Validation, Login, Token Verify, Admin & Google) passed');
}

module.exports = { run };
