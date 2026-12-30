const assert = require('assert');
const fs = require('fs');
const http = require('http');
const path = require('path');

function requestJson(method, urlPath, body = null, token = null) {
  return new Promise((resolve, reject) => {
    const payload = body ? JSON.stringify(body) : null;
    const headers = { 'Content-Type': 'application/json' };
    if (payload) headers['Content-Length'] = Buffer.byteLength(payload);
    if (token) headers.Authorization = `Bearer ${token}`;

    const req = http.request(
      { hostname: 'localhost', port: 5000, path: urlPath, method, headers },
      (res) => {
        let data = '';
        res.on('data', (c) => { data += c; });
        res.on('end', () => {
          try {
            resolve({ status: res.statusCode, data: data ? JSON.parse(data) : {} });
          } catch {
            resolve({ status: res.statusCode, raw: data });
          }
        });
      }
    );
    req.on('error', reject);
    if (payload) req.write(payload);
    req.end();
  });
}

async function run() {
  // 1. Public list of seeded MongoDB departments (KMC + BMC + NKDA New Town + WBSEDCL + CESC)
  const listRes = await requestJson('GET', '/api/v1/departments');
  assert.strictEqual(listRes.status, 200, 'GET /departments must return 200');
  assert(Array.isArray(listRes.data.data) && listRes.data.data.length >= 15, 'Must return seeded DB departments incl. NKDA & BMC');

  // 2. Verify all 15 user-specified Salt Lake / Sector V (NDITA) / BMC / NKDA pincodes & aliases
  const expectedPincodeEmails = {
    '700064': 'bidhannagar.corporation@gmail.com',
    '700091': 'info@ndita.org',
    '700097': 'bidhannagar.corporation@gmail.com',
    '700098': 'bidhannagar.corporation@gmail.com',
    '700102': 'bidhannagar.corporation@gmail.com',
    '700105': 'bidhannagar.corporation@gmail.com',
    '700106': 'bidhannagar.corporation@gmail.com',
    '700135': 'helpdesk@nkda.in',
    '700136': 'bidhannagar.corporation@gmail.com',
    '700156': 'helpdesk@nkda.in',
    '700157': 'bidhannagar.corporation@gmail.com',
    '700159': 'bidhannagar.corporation@gmail.com',
    '700160': 'helpdesk@nkda.in',
    '700161': 'helpdesk@nkda.in',
    '700162': 'bidhannagar.corporation@gmail.com'
  };

  for (const [pin, expectedEmail] of Object.entries(expectedPincodeEmails)) {
    for (const cat of ['garbage', 'pothole', 'street_light', 'drainage', 'water_logging']) {
      const res = await requestJson('POST', '/api/v1/departments/lookup', {
        category: cat,
        postcode: pin,
        severity: 'Medium'
      });
      assert.strictEqual(res.status, 200);
      assert.strictEqual(
        res.data.data.email,
        expectedEmail,
        `Pincode ${pin} + ${cat} must resolve to ${expectedEmail}, got ${res.data.data.email}`
      );
    }
  }

  // 3. New Town Action Area I/III (700156 / 700160) pothole High severity -> NKDA official ladder
  const nkdaLookup = await requestJson('POST', '/api/v1/departments/lookup', {
    category: 'pothole',
    postcode: '700156',
    address: 'Action Area I, New Town, Kolkata, 700156',
    severity: 'High'
  });
  assert.strictEqual(nkdaLookup.status, 200);
  assert.strictEqual(nkdaLookup.data.data.id, 'nkda_roads');
  assert.strictEqual(nkdaLookup.data.data.email, 'helpdesk@nkda.in');
  assert(nkdaLookup.data.data.ccEmails.includes('ms@nkda.in'), 'High severity must CC Member Secretary');
  assert(nkdaLookup.data.data.ccEmails.includes('ceo@nkda.in'), 'High severity must CC CEO NKDA');

  // 4. New Town electric hazard (700160) -> WBSEDCL CRM + NKDA escalation
  const wbsedclLookup = await requestJson('POST', '/api/v1/departments/lookup', {
    category: 'electric_hazard',
    postcode: '700160',
    address: 'Action Area III, New Town, Kolkata, 700160',
    severity: 'High'
  });
  assert.strictEqual(wbsedclLookup.status, 200);
  assert.strictEqual(wbsedclLookup.data.data.id, 'wbsedcl_newtown');
  assert.strictEqual(wbsedclLookup.data.data.email, 'crmcell@wbsedcl.in');
  assert(wbsedclLookup.data.data.ccEmails.includes('ceo@nkda.in'), 'High hazard must CC CEO NKDA');

  // 5. KMC Boroughs I-XV specialized MMIC + Commissioner escalation & Greater Kolkata municipalities
  const kmcGarbage = await requestJson('POST', '/api/v1/departments/lookup', {
    category: 'garbage',
    postcode: '700009',
    address: 'Baithakkhana, Kolkata, 700009',
    severity: 'High'
  });
  assert.strictEqual(kmcGarbage.status, 200);
  assert.strictEqual(kmcGarbage.data.data.id, 'swm_dept');
  assert.strictEqual(kmcGarbage.data.data.email, 'mmic_swm@kmcgov.in');
  assert(kmcGarbage.data.data.ccEmails.includes('mc@kmcgov.in'));

  const greaterKolkataChecks = [
    { pin: '700019', cat: 'street_light', email: 'mmic_ltg@kmcgov.in' },
    { pin: '700034', cat: 'water_drainage', email: 'mmic_sd@kmcgov.in' },
    { pin: '700104', cat: 'pothole', email: 'mc@kmcgov.in' },
    { pin: '700074', cat: 'pothole', email: 'sddm10@gmail.com' },
    { pin: '700028', cat: 'garbage', email: 'chairmanddm@yahoo.com' },
    { pin: '700035', cat: 'pothole', email: 'purosabha_baranagar@yahoo.co.in' },
    { pin: '711101', cat: 'garbage', email: 'citizen.care@myhmc.in' },
    { pin: '700148', cat: 'pothole', email: 'rajpursonarpurmunicipality@gmail.com' },
    { pin: '700141', cat: 'drainage', email: 'maheshtalamunicipality@gmail.com' }
  ];

  for (const check of greaterKolkataChecks) {
    const res = await requestJson('POST', '/api/v1/departments/lookup', {
      category: check.cat,
      postcode: check.pin,
      severity: 'Medium'
    });
    assert.strictEqual(res.status, 200);
    assert.strictEqual(
      res.data.data.email,
      check.email,
      `Greater Kolkata ${check.pin} + ${check.cat} must resolve to ${check.email}, got ${res.data.data.email}`
    );
  }

  // 6. Road Hierarchy Routing: NH pothole -> NHAI, SH pothole -> WB PWD, Gully pothole -> Area MC, Garbage on SH -> Area MC
  const nhLookup = await requestJson('POST', '/api/v1/departments/lookup', {
    category: 'pothole',
    postcode: '700102',
    roadTier: 'national_highway',
    roadName: 'NH-12 (Belghoria Expressway)',
    severity: 'Medium'
  });
  assert.strictEqual(nhLookup.status, 200);
  assert.strictEqual(nhLookup.data.data.id, 'nhai_highways');
  assert.strictEqual(nhLookup.data.data.email, 'rokolkatta@nhai.org');

  const shLookup = await requestJson('POST', '/api/v1/departments/lookup', {
    category: 'pothole',
    postcode: '700102',
    roadTier: 'state_highway',
    roadName: 'VIP Road',
    severity: 'Medium'
  });
  assert.strictEqual(shLookup.status, 200);
  assert.strictEqual(shLookup.data.data.id, 'wbpwd_state_highways');
  assert.strictEqual(shLookup.data.data.email, 'secpwd@wb.gov.in');

  const gullyLookup = await requestJson('POST', '/api/v1/departments/lookup', {
    category: 'pothole',
    postcode: '700102',
    roadTier: 'local_gully',
    roadName: 'Prafulla Kanan Bye Lane',
    severity: 'Medium'
  });
  assert.strictEqual(gullyLookup.status, 200);
  assert.strictEqual(gullyLookup.data.data.id, 'bmc_roads', 'Local gully pothole must route area-wise to Bidhannagar MC');

  const shGarbageLookup = await requestJson('POST', '/api/v1/departments/lookup', {
    category: 'garbage',
    postcode: '700102',
    roadTier: 'state_highway',
    roadName: 'VIP Road',
    severity: 'Medium'
  });
  assert.strictEqual(shGarbageLookup.status, 200);
  assert.strictEqual(shGarbageLookup.data.data.id, 'bmc_swm', 'Solid waste on state highway must still go area-wise to local MC');

  // 4. Unauthenticated POST must be blocked
  const unauthRes = await requestJson('POST', '/api/v1/departments', {
    code: 'unauth_dept',
    name: 'Unauthorized',
    email: 'x@example.com'
  });
  assert.strictEqual(unauthRes.status, 401, 'Creating department without auth must return 401');

  // 5. Admin CRUD + Live Lookup Verification + Cleanup
  const loginRes = await requestJson('POST', '/api/v1/auth/login', {
    email: process.env.ADMIN_EMAIL || 'admin@janshayak.gov.in',
    password: process.env.ADMIN_PASSWORD || 'Admin@123'
  });
  assert.strictEqual(loginRes.status, 200, 'Admin login must succeed');
  const token = loginRes.data.data.token;

  const testCode = `test_ward_${Date.now()}`;
  const createRes = await requestJson(
    'POST',
    '/api/v1/departments',
    {
      code: testCode,
      name: 'Pilot Ward 99 Test Desk',
      authority: 'Test Municipality',
      email: 'ward99.primary@example.gov.in',
      pincodes: ['799999'],
      categories: ['pothole'],
      contacts: [
        { priority: 1, role: 'Ward Officer', email: 'ward99.primary@example.gov.in', minSeverity: 'Low' },
        { priority: 2, role: 'Chief Engineer', email: 'ward99.boss@example.gov.in', minSeverity: 'High' }
      ]
    },
    token
  );
  assert.strictEqual(createRes.status, 201, 'Admin POST /departments must return 201');

  const customLookup = await requestJson('POST', '/api/v1/departments/lookup', {
    category: 'pothole',
    postcode: '799999',
    severity: 'High'
  });
  assert.strictEqual(customLookup.status, 200);
  assert.strictEqual(customLookup.data.data.id, testCode);
  assert.strictEqual(customLookup.data.data.email, 'ward99.primary@example.gov.in');
  assert(customLookup.data.data.ccEmails.includes('ward99.boss@example.gov.in'));

  const updateRes = await requestJson(
    'PATCH',
    `/api/v1/departments/${testCode}`,
    {
      email: 'ward99.updated@example.gov.in',
      contacts: [
        { priority: 1, role: 'Ward Officer', email: 'ward99.updated@example.gov.in', minSeverity: 'Low' }
      ]
    },
    token
  );
  assert.strictEqual(updateRes.status, 200);
  assert.strictEqual(updateRes.data.data.email, 'ward99.updated@example.gov.in');

  const deleteRes = await requestJson('DELETE', `/api/v1/departments/${testCode}`, null, token);
  assert.strictEqual(deleteRes.status, 200);

  // 6. Verify local gitignored JSON snapshot stays synced with Department DB
  const jsonSnapshotPath = path.resolve(__dirname, '../../server/data/departments.local.json');
  assert(fs.existsSync(jsonSnapshotPath), 'server/data/departments.local.json snapshot must exist');
  const snapshot = JSON.parse(fs.readFileSync(jsonSnapshotPath, 'utf8'));
  assert(Array.isArray(snapshot.departments) && snapshot.departments.length >= 25, 'Snapshot must contain Greater Kolkata departments');
  assert(!snapshot.departments.some((d) => d.code === testCode), 'Deleted test department must be removed from local JSON snapshot');

  console.log('  ✔ Departments DB CRUD, Pincode Lookup & RBAC Integration tests passed');
}

module.exports = { run };
