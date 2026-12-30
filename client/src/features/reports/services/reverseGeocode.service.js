/**
 * Client-Side Reverse Geocoding using OpenStreetMap Nominatim API.
 * Converts latitude and longitude into human-readable Indian addresses with fast fallback.
 * Requires zero backend or database.
 */

const CACHE = new Map();

export async function reverseGeocodeClient(latitude, longitude) {
  const roundedLat = Number(latitude).toFixed(4);
  const roundedLng = Number(longitude).toFixed(4);
  const cacheKey = `${roundedLat},${roundedLng}`;

  if (CACHE.has(cacheKey)) {
    return CACHE.get(cacheKey);
  }

  const fallbackAddress = `Near Coordinates ${Number(latitude).toFixed(5)}° N, ${Number(longitude).toFixed(5)}° E`;

  try {
    const controller = new AbortController();
    const timeoutId = setTimeout(() => controller.abort(), 3500);

    const url = `https://nominatim.openstreetmap.org/reverse?format=json&lat=${latitude}&lon=${longitude}&zoom=18&addressdetails=1`;
    const response = await fetch(url, {
      signal: controller.signal,
      headers: {
        'Accept': 'application/json'
      }
    });

    clearTimeout(timeoutId);

    if (!response.ok) {
      throw new Error(`Geocoding HTTP error: ${response.status}`);
    }

    const data = await response.json();
    const addr = data.address || {};

    // Build structured clean address
    const street = addr.road || addr.street || addr.pedestrian || addr.suburb || '';
    const locality = addr.neighbourhood || addr.residential || addr.suburb || addr.city_district || '';
    const city = addr.city || addr.town || addr.municipality || addr.village || '';
    const state = addr.state || '';
    const postcodeClean = addr.postcode ? String(addr.postcode).trim() : '';
    const postcode = postcodeClean ? ` - ${postcodeClean}` : '';

    const parts = [street, locality, city, state].filter(Boolean);
    const formattedAddress = parts.length > 0 
      ? parts.join(', ') + postcode 
      : data.display_name || fallbackAddress;

    const result = {
      formattedAddress,
      city: city || 'Local Area',
      state: state || 'India',
      postcode: postcodeClean,
      raw: data
    };

    CACHE.set(cacheKey, result);
    return result;
  } catch (err) {
    console.warn('Client reverse geocoding fallback used:', err.message);
    const result = {
      formattedAddress: fallbackAddress,
      city: 'Local Area',
      state: 'India',
      postcode: '',
      raw: null
    };
    CACHE.set(cacheKey, result);
    return result;
  }
}
