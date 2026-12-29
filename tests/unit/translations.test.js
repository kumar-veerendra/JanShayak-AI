const assert = require('assert');
const fs = require('fs');
const path = require('path');

async function testTrilingualCompleteness() {
  const filePath = path.join(__dirname, '../../client/src/constants/translations.js');
  const fileContent = fs.readFileSync(filePath, 'utf8');

  // Strip "export const TRANSLATIONS = " to evaluate dictionary
  const sanitized = fileContent.replace('export const TRANSLATIONS =', 'const TRANSLATIONS =') + '\nmodule.exports = { TRANSLATIONS };';
  const tempModule = new Function('module', 'exports', sanitized);
  const localModule = { exports: {} };
  tempModule(localModule, localModule.exports);

  const { TRANSLATIONS } = localModule.exports;

  assert(TRANSLATIONS, 'TRANSLATIONS dictionary must exist');
  assert(TRANSLATIONS.en, 'English translations must exist');
  assert(TRANSLATIONS.hi, 'Hindi translations must exist');
  assert(TRANSLATIONS.bn, 'Bengali translations must exist');

  const enKeys = Object.keys(TRANSLATIONS.en);
  const hiKeys = Object.keys(TRANSLATIONS.hi);
  const bnKeys = Object.keys(TRANSLATIONS.bn);

  // Check key count parity
  assert(enKeys.length > 50, `Expected at least 50 English keys, got ${enKeys.length}`);
  assert.strictEqual(enKeys.length, hiKeys.length, `Hindi key count (${hiKeys.length}) must match English (${enKeys.length})`);
  assert.strictEqual(enKeys.length, bnKeys.length, `Bengali key count (${bnKeys.length}) must match English (${enKeys.length})`);

  // Verify that every single key in English exists in Hindi and Bengali without empty values
  for (const key of enKeys) {
    assert(
      Object.prototype.hasOwnProperty.call(TRANSLATIONS.hi, key),
      `Hindi is missing translation key: "${key}"`
    );
    assert(
      Object.prototype.hasOwnProperty.call(TRANSLATIONS.bn, key),
      `Bengali is missing translation key: "${key}"`
    );

    assert(TRANSLATIONS.en[key].length > 0, `English key "${key}" must not be empty`);
    assert(TRANSLATIONS.hi[key].length > 0, `Hindi key "${key}" must not be empty`);
    assert(TRANSLATIONS.bn[key].length > 0, `Bengali key "${key}" must not be empty`);
  }

  // Specifically verify newly added features keys
  const criticalKeys = [
    'identityPublic',
    'identityPublicDesc',
    'identityAnonymous',
    'identityAnonymousDesc',
    'loggedInAsPrompt',
    'registerTitle',
    'registerSubtitle',
    'registerBtn',
    'fullName',
    'confirmPassword',
    'signUpLink',
    'signInLink',
    'passwordMismatchError',
    'tabEmail',
    'tabWhatsapp',
    'tabPrint',
    'tabCopy',
    'deptPreset',
    'markAsForwardedBtn',
    'statusForwarded',
    'statusRejected',
    'timelineForwarded',
    'citizenReassurance'
  ];

  for (const key of criticalKeys) {
    assert(TRANSLATIONS.en[key], `English must define critical key "${key}"`);
    assert(TRANSLATIONS.hi[key], `Hindi must define critical key "${key}"`);
    assert(TRANSLATIONS.bn[key], `Bengali must define critical key "${key}"`);
  }
}

async function run() {
  await testTrilingualCompleteness();
  console.log('  ✔ Trilingual Completeness & Parity Tests (EN/HI/BN) passed');
}

module.exports = { run };
