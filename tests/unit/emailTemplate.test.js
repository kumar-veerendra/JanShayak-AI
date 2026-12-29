const assert = require('assert');
const path = require('path');
const fs = require('fs');

async function testEmailDraftGeneration() {
  const filePath = path.join(__dirname, '../../client/src/features/reports/utils/emailTemplate.js');
  const fileContent = fs.readFileSync(filePath, 'utf8');

  // Transpile ES modules export/import for standalone node execution
  const categoriesPath = path.join(__dirname, '../../client/src/constants/issueCategories.js');
  const catContent =
    fs
      .readFileSync(categoriesPath, 'utf8')
      .replace('export const ISSUE_CATEGORIES =', 'const ISSUE_CATEGORIES =') +
    '\nmodule.exports = { ISSUE_CATEGORIES };';

  const tempCat = new Function('module', 'exports', catContent);
  const catMod = { exports: {} };
  tempCat(catMod, catMod.exports);

  const sanitized =
    fileContent
      .replace(
        "import { ISSUE_CATEGORIES } from '../../../constants/issueCategories';",
        `const { ISSUE_CATEGORIES } = ${JSON.stringify(catMod.exports)};`
      )
      .replace('export const DEPARTMENT_PRESETS =', 'const DEPARTMENT_PRESETS =')
      .replace('export function resolveRecipientForIssue', 'function resolveRecipientForIssue')
      .replace('export function buildMailtoUrl', 'function buildMailtoUrl')
      .replace('export function buildGmailComposeUrl', 'function buildGmailComposeUrl')
      .replace('export function generateComplaintEmail', 'function generateComplaintEmail') +
    '\nmodule.exports = { DEPARTMENT_PRESETS, resolveRecipientForIssue, buildMailtoUrl, buildGmailComposeUrl, generateComplaintEmail };';

  const tempModule = new Function('module', 'exports', sanitized);
  const localModule = { exports: {} };
  tempModule(localModule, localModule.exports);

  const {
    DEPARTMENT_PRESETS,
    resolveRecipientForIssue,
    buildMailtoUrl,
    buildGmailComposeUrl,
    generateComplaintEmail
  } = localModule.exports;

  assert(Array.isArray(DEPARTMENT_PRESETS) && DEPARTMENT_PRESETS.length >= 6, 'DEPARTMENT_PRESETS must exist');
  assert(typeof generateComplaintEmail === 'function', 'generateComplaintEmail must be a function');

  // Test 1: Pothole report with anonymous signoff & auto-selected department email
  const draft1 = generateComplaintEmail({
    category: 'pothole',
    description: 'Deep crater near metro pillar 45',
    address: 'Park Street, Kolkata, West Bengal - 700016',
    coordinates: { latitude: 22.5512, longitude: 88.3524 },
    photoFile: { name: 'pothole_evidence.jpg', size: 1024 * 500 },
    reporterName: ''
  });

  assert.strictEqual(draft1.toEmail, 'roads.kmc@kmcgov.in', 'Pothole must preselect Roads department email');
  assert.strictEqual(draft1.presetId, 'roads_dept');
  assert.strictEqual(draft1.subject, 'Complaint Regarding Pothole on Public Road');
  assert(draft1.body.includes('Issue Category: Pothole'), 'Body must mention Issue Category');
  assert(draft1.body.includes('Description: Deep crater near metro pillar 45'), 'Body must include description');
  assert(draft1.body.includes('Location: Park Street, Kolkata, West Bengal - 700016'), 'Body must include readable address');
  assert(draft1.body.includes('Map: https://www.google.com/maps?q=22.5512,88.3524'), 'Body must include map link');
  assert(draft1.body.includes('pothole_evidence.jpg'), 'Body must reference attached photo');
  assert(draft1.body.includes('A Concerned Citizen'), 'Body must sign off as A Concerned Citizen when anonymous');
  assert(draft1.mailtoUrl.startsWith('mailto:roads.kmc%40kmcgov.in?subject='), 'Mailto URL must include preselected recipient & subject');
  assert(draft1.gmailUrl.startsWith('https://mail.google.com/mail/?view=cm&fs=1&to=roads.kmc%40kmcgov.in'), 'Gmail compose URL must prefill To, Subject, and Body');

  // Test 2: Garbage report & custom reporter name
  const draft2 = generateComplaintEmail({
    category: 'garbage',
    description: 'Overflowing dump near school gate',
    address: 'MG Road, Bengaluru',
    coordinates: { latitude: 12.9716, longitude: 77.5946 },
    photoFile: null,
    reporterName: 'Veeru Sharma'
  });

  assert.strictEqual(draft2.toEmail, 'swm@kmcgov.in', 'Garbage must preselect Solid Waste Management email');
  assert.strictEqual(draft2.subject, 'Complaint Regarding Garbage Dump on Public Road');
  assert(draft2.body.includes('Regards,\nVeeru Sharma'), 'Body must sign off with citizen name when provided');
  assert(draft2.body.includes('No photo attached'), 'Body handles missing photo gracefully');

  // Test 3: Street Light & Bidhannagar locality fallback for 'other'
  const streetPreset = resolveRecipientForIssue('street_light', 'Keshtopur, Bidhannagar');
  assert.strictEqual(streetPreset.email, 'lighting@kmcgov.in');

  const bidhannagarPreset = resolveRecipientForIssue('other', 'Keshtopur, Bidhannagar, West Bengal');
  assert.strictEqual(bidhannagarPreset.email, 'commissioner@bmcwbgov.in');

  // Test 4: Direct mailto & gmail builders
  const customMailto = buildMailtoUrl({ to: 'test@gov.in', subject: 'Hello', body: 'World' });
  assert.strictEqual(customMailto, 'mailto:test%40gov.in?subject=Hello&body=World');

  const customGmail = buildGmailComposeUrl({ to: 'test@gov.in', subject: 'Hello', body: 'World' });
  assert(customGmail.includes('to=test%40gov.in'));
  assert(customGmail.includes('su=Hello'));
  assert(customGmail.includes('body=World'));
}

async function run() {
  await testEmailDraftGeneration();
  console.log('  ✔ Stage 1 Complaint Email Draft & Preselected Recipient tests passed');
}

module.exports = { run };
