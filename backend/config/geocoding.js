const MAPBOX_TOKEN = process.env.MAPBOX_TOKEN;

/**
 * Resolve a free-text address to coordinates.
 * Prefers Mapbox (same token as driving directions). Falls back to Nominatim when MAPBOX_TOKEN is unset.
 * @param {string} query
 * @returns {Promise<{ lat: number, lng: number, label: string }>}
 */
export async function geocodeAddressQuery(query) {
  const q = String(query || '').trim();
  if (!q) {
    const err = new Error('Address is required');
    err.statusCode = 400;
    throw err;
  }

  if (MAPBOX_TOKEN) {
    const url = new URL(`https://api.mapbox.com/geocoding/v5/mapbox.places/${encodeURIComponent(q)}.json`);
    url.searchParams.set('access_token', MAPBOX_TOKEN);
    url.searchParams.set('limit', '1');
    const res = await fetch(url);
    if (!res.ok) {
      const err = new Error('Geocoding service error');
      err.statusCode = 502;
      throw err;
    }
    const data = await res.json();
    const f = data.features?.[0];
    if (!f) {
      const err = new Error('Could not find that location. Try a fuller address.');
      err.statusCode = 404;
      throw err;
    }
    const [lng, lat] = f.center;
    return { lat, lng, label: f.place_name || q };
  }

  const nominatimUrl = new URL('https://nominatim.openstreetmap.org/search');
  nominatimUrl.searchParams.set('q', q);
  nominatimUrl.searchParams.set('format', 'json');
  nominatimUrl.searchParams.set('limit', '1');
  const res = await fetch(nominatimUrl, {
    headers: {
      'User-Agent': process.env.NOMINATIM_USER_AGENT || 'TwoBrokes/1.0 (ecommerce; contact: app@localhost)'
    }
  });
  if (!res.ok) {
    const err = new Error('Geocoding service error');
    err.statusCode = 502;
    throw err;
  }
  const data = await res.json();
  const hit = Array.isArray(data) && data[0];
  if (!hit) {
    const err = new Error('Could not find that location. Try a fuller address.');
    err.statusCode = 404;
    throw err;
  }
  const lat = parseFloat(hit.lat, 10);
  const lng = parseFloat(hit.lon, 10);
  if (Number.isNaN(lat) || Number.isNaN(lng)) {
    const err = new Error('Invalid coordinates from geocoder');
    err.statusCode = 502;
    throw err;
  }
  return { lat, lng, label: hit.display_name || q };
}
