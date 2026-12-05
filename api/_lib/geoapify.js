// Optional: Geoapify Places API. Used by /api/nearby when GEOAPIFY_API_KEY is set (and Yelp isn't).
// Geoapify serves OpenStreetMap data from its own servers, so it's faster and steadier than the public
// Overpass servers. The free plan allows 3,000 credits a day and asks for "Powered by Geoapify" plus the
// OpenStreetMap credit wherever results are shown. The key stays on the server.
import { osmCategory } from './osm.js';

const CATEGORIES = [
  'catering.restaurant',
  'catering.fast_food',
  'catering.cafe',
  'catering.food_court',
  'catering.ice_cream',
  'commercial.food_and_drink.bakery',
  'commercial.food_and_drink.deli',
].join(',');

export const GEOAPIFY_ATTRIBUTION = 'Places powered by Geoapify, © OpenStreetMap contributors';

const OSM_TYPES = { n: 'node', w: 'way', r: 'relation', node: 'node', way: 'way', relation: 'relation' };

// Geoapify keeps the original OpenStreetMap tags in datasource.raw; fall back to its own categories.
function category(properties) {
  const raw = properties.datasource?.raw || {};
  if (raw.amenity || raw.shop) return osmCategory(raw);
  const known = (properties.categories || []).find(name => /^(catering|commercial\.food_and_drink)\./.test(name));
  return known ? osmCategory({ amenity: known.split('.').pop() }) : 'Food';
}

export function geoapifyPlace(feature) {
  const p = feature?.properties || {};
  const [lng, lat] = feature?.geometry?.coordinates || [p.lon, p.lat];
  if (!p.name || !Number.isFinite(lat) || !Number.isFinite(lng)) return null;
  const raw = p.datasource?.raw || {};
  const osmType = OSM_TYPES[raw.osm_type];
  const osmId = Math.abs(Number(raw.osm_id));
  const street = [p.housenumber, p.street].filter(Boolean).join(' ');
  return {
    id: `geoapify-${p.place_id}`,
    name: p.name,
    lat,
    lng,
    category: category(p),
    address: street || null,
    url: osmType && osmId ? `https://www.openstreetmap.org/${osmType}/${osmId}` : null,
  };
}

export async function geoapifyNearby({ lat, lng, radius }, apiKey) {
  const url = new URL('https://api.geoapify.com/v2/places');
  url.search = new URLSearchParams({
    categories: CATEGORIES,
    filter: `circle:${lng},${lat},${radius}`,
    bias: `proximity:${lng},${lat}`,
    conditions: 'named',
    limit: '150',
    apiKey,
  });
  const response = await fetch(url, { headers: { Accept: 'application/json' }, signal: AbortSignal.timeout(8000) });
  if (!response.ok) throw new Error(`Geoapify returned ${response.status}`);
  const data = await response.json();
  return (data.features || []).map(geoapifyPlace).filter(Boolean);
}
