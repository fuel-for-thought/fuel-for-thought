import { handle, httpError } from './_lib/auth.js';
import { aroundQuery, OSM_ATTRIBUTION, osmPlace, overpass } from './_lib/osm.js';
import { yelpNearby } from './_lib/yelp.js';
import { GEOAPIFY_ATTRIBUTION, geoapifyNearby } from './_lib/geoapify.js';

// Around Oʻahu and the other main islands. Keeps the endpoint from being used as a free worldwide proxy.
const HAWAII = { south: 18.5, north: 22.5, west: -160.6, east: -154.5 };
const RADII = [400, 800, 1200, 2000];

export function readNearbyParams(url) {
  const lat = Number(url.searchParams.get('lat'));
  const lng = Number(url.searchParams.get('lng'));
  if (!url.searchParams.has('lat') || !url.searchParams.has('lng') || !Number.isFinite(lat) || !Number.isFinite(lng)) {
    throw httpError(400, 'Send lat and lng.');
  }
  if (lat < HAWAII.south || lat > HAWAII.north || lng < HAWAII.west || lng > HAWAII.east) {
    throw httpError(400, 'Nearby search only covers Hawaiʻi.');
  }
  const asked = Number(url.searchParams.get('radius')) || 800;
  // Snap to a few sizes and round the point (about 100 m), so the CDN can reuse answers.
  const radius = RADII.find(size => size >= asked) ?? RADII.at(-1);
  return { lat: Math.round(lat * 1000) / 1000, lng: Math.round(lng * 1000) / 1000, radius };
}

async function overpassNearby(point) {
  const elements = await overpass(aroundQuery(point.lat, point.lng, point.radius));
  return { source: 'openstreetmap', attribution: OSM_ATTRIBUTION, places: elements.map(osmPlace).filter(Boolean) };
}

// GET /api/nearby?lat=21.2985&lng=-157.8190&radius=800
// Places to eat around a point: Yelp when YELP_API_KEY is set, Geoapify when GEOAPIFY_API_KEY is set,
// otherwise OpenStreetMap's Overpass servers. If Geoapify fails, the search falls back to Overpass.
export default handle(async (request, response) => {
  if (request.method !== 'GET') {
    response.setHeader('Allow', 'GET');
    throw httpError(405, 'Use GET.');
  }
  const point = readNearbyParams(new URL(request.url, 'http://localhost'));
  const yelpKey = process.env.YELP_API_KEY;
  const geoapifyKey = process.env.GEOAPIFY_API_KEY;

  let body;
  let cacheSeconds;
  try {
    if (yelpKey) {
      body = { source: 'yelp', attribution: 'Results from Yelp', places: await yelpNearby(point, yelpKey) };
      cacheSeconds = 3600; // Yelp doesn't allow keeping its data for long.
    } else {
      if (geoapifyKey) {
        try {
          body = { source: 'geoapify', attribution: GEOAPIFY_ATTRIBUTION, places: await geoapifyNearby(point, geoapifyKey) };
        } catch (error) {
          console.error('Geoapify search failed, using Overpass:', error.message);
        }
      }
      body ??= await overpassNearby(point);
      cacheSeconds = 86400;
    }
  } catch (error) {
    console.error('Nearby search failed:', error.message);
    throw httpError(502, 'Nearby places are unavailable right now. Try again in a minute.');
  }

  response.statusCode = 200;
  response.setHeader('Content-Type', 'application/json; charset=utf-8');
  response.setHeader('Cache-Control', `public, max-age=600, s-maxage=${cacheSeconds}, stale-while-revalidate=${cacheSeconds}`);
  response.end(JSON.stringify({ ...body, center: point }));
});
