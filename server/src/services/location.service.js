const https = require('https');

/**
 * Reverse geocodes latitude & longitude into a human-readable address.
 * Uses OpenStreetMap Nominatim API with resilient fallback.
 * @param {number} latitude
 * @param {number} longitude
 * @returns {Promise<{ formattedAddress: string, city: string, state: string, country: string, postcode: string }>}
 */
const reverseGeocode = async (latitude, longitude) => {
  const fallback = {
    formattedAddress: `Coordinates: ${Number(latitude).toFixed(4)}, ${Number(longitude).toFixed(4)}`,
    city: 'Kolkata',
    state: 'West Bengal',
    country: 'India',
    postcode: ''
  };

  if (!latitude || !longitude || isNaN(latitude) || isNaN(longitude)) {
    return fallback;
  }

  const url = `https://nominatim.openstreetmap.org/reverse?format=json&lat=${latitude}&lon=${longitude}&zoom=18&addressdetails=1`;

  return new Promise((resolve) => {
    const req = https.get(
      url,
      {
        headers: {
          'User-Agent': 'JanShayakAI/1.0 (civic-issue-reporter; contact@janshayak.org)',
          'Accept': 'application/json'
        },
        timeout: 4000
      },
      (res) => {
        let data = '';
        res.on('data', (chunk) => { data += chunk; });
        res.on('end', () => {
          try {
            if (res.statusCode === 200) {
              const parsed = JSON.parse(data);
              const addr = parsed.address || {};
              resolve({
                formattedAddress: parsed.display_name || fallback.formattedAddress,
                city: addr.city || addr.town || addr.municipality || addr.suburb || 'Kolkata',
                state: addr.state || 'West Bengal',
                country: addr.country || 'India',
                postcode: addr.postcode || ''
              });
            } else {
              resolve(fallback);
            }
          } catch {
            resolve(fallback);
          }
        });
      }
    );

    req.on('error', () => resolve(fallback));
    req.on('timeout', () => {
      req.destroy();
      resolve(fallback);
    });
  });
};

module.exports = { reverseGeocode };
