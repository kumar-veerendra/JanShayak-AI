const assert = require('assert');
const fs = require('fs');
const path = require('path');
const { resolveContactsForSeverity, DEFAULT_DEPARTMENT_SEEDS } = require('../../server/src/modules/departments/department.service');

async function testPriorityEscalationContacts() {
  const nkdaSwm = DEFAULT_DEPARTMENT_SEEDS.find((d) => d.code === 'nkda_swm');
  assert(nkdaSwm, 'nkda_swm seed must exist');

  const lowRes = resolveContactsForSeverity(nkdaSwm, 'Low');
  assert.strictEqual(lowRes.primaryEmail, 'helpdesk@nkda.in');
  assert.strictEqual(lowRes.ccEmails.length, 0, 'Low severity should not escalate to Medium/High CCs');

  const medRes = resolveContactsForSeverity(nkdaSwm, 'Medium');
  assert.strictEqual(medRes.primaryEmail, 'helpdesk@nkda.in');
  assert.deepStrictEqual(medRes.ccEmails, ['ms@nkda.in'], 'Medium severity should CC Member Secretary');

  const highRes = resolveContactsForSeverity(nkdaSwm, 'High');
  assert.strictEqual(highRes.primaryEmail, 'helpdesk@nkda.in');
  assert(highRes.ccEmails.includes('ms@nkda.in'), 'High severity must include Medium+ CC');
  assert(highRes.ccEmails.includes('ceo@nkda.in'), 'High severity must include CEO CC');
}

async function testEmailTemplateWithDbDepartmentAndCc() {
  const filePath = path.join(__dirname, '../../client/src/features/reports/utils/emailTemplate.js');
  const fileContent = fs.readFileSync(filePath, 'utf8');
  const categoriesPath = path.join(__dirname, '../../client/src/constants/issueCategories.js');
  const catContent =
    fs
      .readFileSync(categoriesPath, 'utf8')
      .replace('export const ISSUE_CATEGORIES =', 'const ISSUE_CATEGORIES =') +
    '\nmodule.exports = { ISSUE_CATEGORIES };';

  const catMod = { exports: {} };
  new Function('module', 'exports', catContent)(catMod, catMod.exports);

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
    '\nmodule.exports = { generateComplaintEmail };';

  const mod = { exports: {} };
  new Function('module', 'exports', sanitized)(mod, mod.exports);

  const draft = mod.exports.generateComplaintEmail({
    category: 'garbage',
    description: 'Waste pile in Keshtopur',
    address: 'Keshtopur, Bidhannagar - 700102',
    coordinates: { latitude: 22.5947, longitude: 88.4362 },
    photoUrl: 'https://res.cloudinary.com/djdgzoqh4/image/upload/v1/sample.jpg',
    resolvedDepartment: {
      id: 'bmc_swm',
      name: 'Bidhannagar Municipal Corp - Solid Waste',
      email: 'swm@bmcwbgov.in',
      ccEmails: ['health@bmcwbgov.in', 'commissioner@bmcwbgov.in'],
      reason: 'Matched DB department by pincode (700102) and category (garbage)'
    }
  });

  assert.strictEqual(draft.toEmail, 'swm@bmcwbgov.in');
  assert.strictEqual(draft.presetId, 'bmc_swm');
  assert.deepStrictEqual(draft.ccEmails, ['health@bmcwbgov.in', 'commissioner@bmcwbgov.in']);
  assert.strictEqual(draft.photoUrl, 'https://res.cloudinary.com/djdgzoqh4/image/upload/v1/sample.jpg');
  assert(draft.body.includes('Photo Evidence: https://res.cloudinary.com/djdgzoqh4/image/upload/v1/sample.jpg'));
  assert(draft.mailtoUrl.includes('cc='), 'mailtoUrl must encode CC escalation emails');
  assert(draft.gmailUrl.includes('cc='), 'gmailUrl must include CC escalation emails');
  assert(draft.fullEmailText.includes('CC: health@bmcwbgov.in, commissioner@bmcwbgov.in'));

  // Never inject data:image base64 URIs into email draft URL/body
  const base64Draft = mod.exports.generateComplaintEmail({
    category: 'pothole',
    photoFile: { name: 'local.jpg', size: 2048 },
    photoUrl: 'data:image/jpeg;base64,/9j/4AAQSkZJRg=='
  });
  assert.strictEqual(base64Draft.photoUrl, '');
  assert(!base64Draft.body.includes('data:image/'), 'Must never embed base64 URI inside email body');
}

async function run() {
  await testPriorityEscalationContacts();
  await testEmailTemplateWithDbDepartmentAndCc();
  console.log('  ✔ Department DB Priority & Email Template CC tests passed');
}

module.exports = { run };
