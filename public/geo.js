// Distance and walk-time helpers shared by the browser pages and the API.

const EARTH_RADIUS_M = 6371000;
// Streets are not straight lines, so the straight-line distance is stretched by this factor.
const ROUTE_FACTOR = 1.3;
// About 3 mph.
const WALK_METERS_PER_MINUTE = 80;
export const WALKABLE_MINUTES = 15;

const radians = degrees => (degrees * Math.PI) / 180;

export function distanceMeters(a, b) {
  const dLat = radians(b.lat - a.lat);
  const dLng = radians(b.lng - a.lng);
  const h = Math.sin(dLat / 2) ** 2 + Math.cos(radians(a.lat)) * Math.cos(radians(b.lat)) * Math.sin(dLng / 2) ** 2;
  return 2 * EARTH_RADIUS_M * Math.asin(Math.min(1, Math.sqrt(h)));
}

export function estimateTripMinutes(meters, metersPerMinute) {
  return Math.max(1, Math.round((meters * ROUTE_FACTOR) / metersPerMinute));
}

export function walkMinutes(meters) {
  return estimateTripMinutes(meters, WALK_METERS_PER_MINUTE);
}

export const hasPoint = place => Number.isFinite(place?.lat) && Number.isFinite(place?.lng);

// Adds distance and walk time from `origin` to every place that has coordinates.
export function withWalkTimes(places, origin) {
  return places.map(place => {
    if (!hasPoint(place) || !hasPoint(origin)) return { ...place, distanceM: null, walkMinutes: null };
    const meters = distanceMeters(origin, place);
    return { ...place, distanceM: Math.round(meters), walkMinutes: walkMinutes(meters) };
  });
}

// Distance-based estimates using typical speeds and a bus wait allowance.
export function transportEstimates(distanceM) {
  if (!Number.isFinite(distanceM)) return [];
  return [
    ['Bike', estimateTripMinutes(distanceM, 240)],
    ['Drive', estimateTripMinutes(distanceM, 500)],
    ['Bus', estimateTripMinutes(distanceM, 300) + 5],
  ];
}

export function formatMiles(meters) {
  const miles = meters / 1609.344;
  return miles < 0.1 ? 'Under 0.1 mi' : `${miles.toFixed(1)} mi`;
}
