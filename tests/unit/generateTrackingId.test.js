const assert = require('assert');
const generateTrackingId = require('../../server/src/utils/generateTrackingId');

function testTrackingIdFormat() {
  const currentYear = new Date().getFullYear();
  const id = generateTrackingId();

  assert(typeof id === 'string', 'Tracking ID must be a string');
  assert(id.startsWith(`JS-${currentYear}-`), `Tracking ID must start with JS-${currentYear}-`);
  assert(id.length === 14, `Tracking ID length must be 14 chars (e.g. JS-2026-A8K2F9), received: ${id.length}`);
}

function testTrackingIdUniqueness() {
  const set = new Set();
  for (let i = 0; i < 500; i++) {
    const id = generateTrackingId();
    assert(!set.has(id), `Duplicate tracking ID detected: ${id}`);
    set.add(id);
  }
}

function run() {
  testTrackingIdFormat();
  testTrackingIdUniqueness();
  console.log('  ✔ generateTrackingId format & uniqueness tests passed');
}

module.exports = { run };
