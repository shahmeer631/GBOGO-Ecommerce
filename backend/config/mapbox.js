const MAPBOX_TOKEN = process.env.MAPBOX_TOKEN;

function isValidLngLat(lng, lat) {
  return (
    typeof lng === 'number' &&
    typeof lat === 'number' &&
    !Number.isNaN(lng) &&
    !Number.isNaN(lat) &&
    lng >= -180 &&
    lng <= 180 &&
    lat >= -90 &&
    lat <= 90
  );
}

/** Great-circle distance in km (fallback when driving directions unavailable). */
export function haversineDistanceKm(origin, destination) {
  const [lng1, lat1] = origin;
  const [lng2, lat2] = destination;
  const R = 6371;
  const toRad = (d) => (d * Math.PI) / 180;
  const dLat = toRad(lat2 - lat1);
  const dLng = toRad(lng2 - lng1);
  const a =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(dLng / 2) ** 2;
  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
  return R * c;
}

/**
 * Driving distance via Mapbox when possible; falls back to straight-line distance on 422/no route/errors.
 * origin, destination: [lng, lat]
 */
export async function getDrivingDistanceKm(origin, destination) {
  const [oLng, oLat] = origin;
  const [dLng, dLat] = destination;

  if (!isValidLngLat(oLng, oLat) || !isValidLngLat(dLng, dLat)) {
    throw new Error('Invalid pickup or delivery coordinates');
  }

  const fallback = () => haversineDistanceKm(origin, destination);

  if (!MAPBOX_TOKEN) {
    return fallback();
  }

  // Path: {lng},{lat};{lng},{lat} — do not encode ; and , (Mapbox expects this shape)
  const coordPath = `${oLng},${oLat};${dLng},${dLat}`;
  const url = new URL(
    `https://api.mapbox.com/directions/v5/mapbox/driving/${coordPath}`
  );
  url.searchParams.set('access_token', MAPBOX_TOKEN);

  try {
    const res = await fetch(url);
    const data = await res.json();

    if (!res.ok) {
      console.warn(
        '[mapbox] directions failed',
        res.status,
        data?.message || data?.code || ''
      );
      return fallback();
    }

    const routes = data.routes;
    if (!routes || routes.length === 0) {
      console.warn('[mapbox] no routes, using straight-line distance');
      return fallback();
    }

    const meters = routes[0].distance;
    if (typeof meters !== 'number' || meters < 0) {
      return fallback();
    }
    return meters / 1000;
  } catch (err) {
    console.warn('[mapbox] directions request error, using straight-line distance:', err.message);
    return fallback();
  }
}
