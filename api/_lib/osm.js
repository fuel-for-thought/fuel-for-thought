// OpenStreetMap data through the free Overpass API. No key needed.
// Map data © OpenStreetMap contributors, available under the Open Database License (ODbL).
// Usage policy: https://wiki.openstreetmap.org/wiki/Overpass_API#Public_Overpass_API_instances

const ENDPOINTS = [
  'https://overpass-api.de/api/interpreter',
  'https://overpass.private.coffee/api/interpreter',
];
const USER_AGENT = 'FuelForThought/1.0 (UH Manoa ICS 314 student project; https://github.com/fuel-for-thought/fuel-for-thought)';
const FOOD_AMENITIES = 'restaurant|cafe|fast_food|food_court|ice_cream';
const FOOD_SHOPS = 'bakery|deli|supermarket|convenience|seafood|health_food';

export const OSM_ATTRIBUTION = 'Places © OpenStreetMap contributors';

// Runs an Overpass QL query, trying the next public server if one is busy or down.
export async function overpass(query, { timeoutMs = 12000 } = {}) {
  let lastError;
  for (const endpoint of ENDPOINTS) {
    try {
      const response = await fetch(endpoint, {
        method: 'POST',
        headers: { 'Content-Type': 'application/x-www-form-urlencoded', 'User-Agent': USER_AGENT, Accept: 'application/json' },
        body: 'data=' + encodeURIComponent(query),
        signal: AbortSignal.timeout(timeoutMs),
      });
      if (!response.ok) throw new Error(`Overpass returned ${response.status}`);
      const data = await response.json();
      return data.elements || [];
    } catch (error) {
      lastError = error;
    }
  }
  throw lastError;
}

// Overpass regexes are POSIX ERE. Escape anything that could change the pattern.
const ereEscape = text => String(text).replace(/[\\^$.|?*+()[\]{}"]/g, '\\$&');
const bboxText = ([south, west, north, east]) => `${south},${west},${north},${east}`;

// One query that returns every element the seed's `locate` hints could match inside the area.
export function locateQuery(hints, bbox) {
  const box = bboxText(bbox);
  const buildings = [...new Set(hints.map(hint => hint.building).filter(Boolean))];
  const addresses = hints.filter(hint => hint.housenumber && hint.street);
  const lines = [
    `nwr["amenity"~"^(${FOOD_AMENITIES})$"]["name"](${box});`,
    `nwr["shop"~"^(${FOOD_SHOPS})$"]["name"](${box});`,
  ];
  if (buildings.length) lines.push(`nwr["name"~"^(${buildings.map(ereEscape).join('|')})",i](${box});`);
  for (const { housenumber, street } of addresses) {
    lines.push(`nwr["addr:housenumber"="${ereEscape(housenumber)}"]["addr:street"~"${ereEscape(street)}",i](${box});`);
  }
  return `[out:json][timeout:25];\n(\n  ${lines.join('\n  ')}\n);\nout tags center;`;
}

export function aroundQuery(lat, lng, radius, limit = 150) {
  return `[out:json][timeout:15];
(
  nwr["amenity"~"^(${FOOD_AMENITIES})$"]["name"](around:${radius},${lat},${lng});
  nwr["shop"~"^(bakery|deli)$"]["name"](around:${radius},${lat},${lng});
);
out tags center ${limit};`;
}

export function normalizeName(name) {
  return String(name || '')
    .normalize('NFD').replace(/[̀-ͯ]/g, '')
    .toLowerCase()
    .replace(/[ʻ’'`]/g, '')
    .replace(/&/g, ' and ')
    .replace(/[^a-z0-9]+/g, ' ')
    .trim()
    .replace(/^the /, '');
}

const point = element => {
  const lat = element.lat ?? element.center?.lat;
  const lng = element.lon ?? element.center?.lon;
  return Number.isFinite(lat) && Number.isFinite(lng) ? { lat, lng } : null;
};
const isFood = element => Boolean(element.tags?.amenity || element.tags?.shop);
const osmRef = element => `${element.type}/${element.id}`;
const centroid = points => ({
  lat: points.reduce((sum, p) => sum + p.lat, 0) / points.length,
  lng: points.reduce((sum, p) => sum + p.lng, 0) / points.length,
});

// Finds the best OpenStreetMap match for one `locate` hint, or null.
// Order: exact name, then street address, then building name (several towers → their middle).
export function matchLocation(hint, elements) {
  const located = elements.map(element => ({ element, at: point(element), name: normalizeName(element.tags?.name) }))
    .filter(item => item.at);

  const names = (hint.names || []).map(normalizeName).filter(Boolean);
  const byName = located.filter(item => names.includes(item.name));
  if (byName.length) {
    const best = byName.find(item => isFood(item.element)) || byName[0];
    return { ...best.at, osm: osmRef(best.element) };
  }

  if (hint.housenumber && hint.street) {
    const street = normalizeName(hint.street);
    const byAddress = located.filter(({ element }) => element.tags?.['addr:housenumber'] === String(hint.housenumber)
      && normalizeName(element.tags?.['addr:street']).includes(street));
    if (byAddress.length) {
      const best = byAddress.find(item => isFood(item.element)) || byAddress[0];
      return { ...best.at, osm: osmRef(best.element) };
    }
  }

  if (hint.building) {
    const building = normalizeName(hint.building);
    const byBuilding = located.filter(item => item.name === building || item.name.startsWith(building + ' '));
    if (byBuilding.length === 1 || byBuilding.some(item => item.name === building)) {
      const best = byBuilding.find(item => item.name === building) || byBuilding[0];
      return { ...best.at, osm: osmRef(best.element) };
    }
    if (byBuilding.length > 1) {
      const food = byBuilding.filter(item => isFood(item.element));
      const chosen = food.length ? food : byBuilding;
      return { ...centroid(chosen.map(item => item.at)), osm: osmRef(chosen[0].element) };
    }
  }
  return null;
}

const titleCase = text => String(text).replace(/_/g, ' ').replace(/\b\w/g, letter => letter.toUpperCase());

export function osmCategory(tags = {}) {
  const cuisine = tags.cuisine ? titleCase(tags.cuisine.split(';')[0]) : null;
  switch (tags.amenity || tags.shop) {
    case 'restaurant': return cuisine ? `${cuisine} restaurant` : 'Restaurant';
    case 'cafe': return 'Café';
    case 'fast_food': return cuisine ? `${cuisine} (counter service)` : 'Counter service';
    case 'food_court': return 'Food court';
    case 'ice_cream': return 'Dessert';
    case 'bakery': return 'Bakery';
    case 'deli': return 'Deli';
    case 'supermarket': return 'Grocery store';
    case 'convenience': return 'Convenience store';
    case 'seafood': return 'Seafood market';
    case 'health_food': return 'Health food store';
    default: return 'Food';
  }
}

export function osmPlace(element) {
  const at = point(element);
  const tags = element.tags || {};
  if (!at || !tags.name) return null;
  const street = [tags['addr:housenumber'], tags['addr:street']].filter(Boolean).join(' ');
  return {
    id: `osm-${element.type}-${element.id}`,
    name: tags.name,
    lat: at.lat,
    lng: at.lng,
    category: osmCategory(tags),
    address: street || null,
    url: `https://www.openstreetmap.org/${element.type}/${element.id}`,
  };
}
