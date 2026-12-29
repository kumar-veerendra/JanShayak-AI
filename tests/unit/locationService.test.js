const assert = require('assert');
const { reverseGeocode } = require('../../server/src/services/location.service');

async function testReverseGeocodeFallback() {
  // Test fallback with invalid coordinates
  const result = await reverseGeocode(null, null);
  assert(result.city === 'Kolkata', 'Fallback city should default to Kolkata');
  assert(result.country === 'India', 'Fallback country should default to India');
  assert(typeof result.formattedAddress === 'string', 'Formatted address must be a string');
}

async function testReverseGeocodeKolkata() {
  // Coordinates for Kolkata center (22.5726, 88.3639)
  const result = await reverseGeocode(22.5726, 88.3639);
  assert(result, 'Reverse geocode result must not be null');
  assert(typeof result.formattedAddress === 'string', 'Formatted address must be returned');
  assert(result.country === 'India', 'Country should be India');
}

async function run() {
  await testReverseGeocodeFallback();
  await testReverseGeocodeKolkata();
  console.log('  ✔ locationService reverse geocoding & fallback tests passed');
}

module.exports = { run };
