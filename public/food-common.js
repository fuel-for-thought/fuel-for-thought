// Helpers shared by the Find food page (food.js) and the place page (place.js).
import * as L from '/vendor/leaflet/leaflet-src.esm.js';
import { icons } from './icons.js';

export { L };

// Map tiles come through /api/tiles: Geoapify's "osm-bright" style when GEOAPIFY_API_KEY is set on the
// server, otherwise OpenStreetMap's own tiles. {r} asks for sharper tiles on high-density screens.
const TILES = '/api/tiles?z={z}&x={x}&y={y}&r={r}';
const TILE_CREDIT = 'Powered by <a href="https://www.geoapify.com/">Geoapify</a> | &copy; <a href="https://openmaptiles.org/">OpenMapTiles</a> &copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors';

const ESCAPES = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' };
export const esc = value => String(value ?? '').replace(/[&<>"']/g, character => ESCAPES[character]);

export const money = price => (price === null || price === undefined ? null
  : '$' + (Number.isInteger(price) ? String(price) : price.toFixed(2)));

export const placeUrl = slug => '/place?slug=' + encodeURIComponent(slug);

// Only web links from the data become clickable, never javascript: or other schemes.
// True when the visitor asked their system for less motion.
export const reduceMotion = () => window.matchMedia('(prefers-reduced-motion: reduce)').matches;

export const safeUrl = url => (/^https?:\/\//i.test(String(url ?? '')) ? String(url) : null);

export async function getJson(url) {
  const response = await fetch(url, { cache: 'no-store' });
  const data = await response.json().catch(() => ({}));
  if (!response.ok) throw Object.assign(new Error(data.error || 'Something went wrong. Try refreshing.'), { status: response.status });
  return data;
}

// "520 cal · 32 g protein", the short form used on cards and menus.
export const nutritionShort = n => (n ? `${n.calories.toLocaleString('en-US')} cal · ${n.protein} g protein` : '');
export const nutritionLong = n => (n ? `${n.calories.toLocaleString('en-US')} cal · ${n.protein} g protein · ${n.carbs} g carbs · ${n.fat} g fat` : '');

// "Paradise Palms Café" for campus spots, the neighborhood for everything else.
export const shortWhere = place => (place.area === 'On campus' && place.locationName ? place.locationName.split(',')[0] : place.area);

export function createMap(element, center, zoom = 16) {
  const still = reduceMotion();
  const map = L.map(element, { scrollWheelZoom: false, zoomControl: true, zoomAnimation: !still, fadeAnimation: !still, markerZoomAnimation: !still })
    .setView([center.lat, center.lng], zoom);
  L.tileLayer(TILES, { attribution: TILE_CREDIT, maxZoom: 20 }).addTo(map);
  // Scrolling the page shouldn't zoom the map until someone clicks into it.
  map.once('focus click', () => map.scrollWheelZoom.enable());
  return map;
}

export const pinIcon = (label = '') => L.divIcon({
  className: 'fft-pin',
  html: `<span>${label ? `<b>${esc(label)}</b>` : icons.utensils}</span>`,
  iconSize: [36, 36],
  iconAnchor: [18, 40],
  popupAnchor: [0, -38],
});

export const originIcon = () => L.divIcon({ className: 'fft-origin', html: '<span>UH</span>', iconSize: [40, 40], iconAnchor: [20, 20] });
export const youIcon = () => L.divIcon({ className: 'fft-you', html: '<span></span>', iconSize: [20, 20], iconAnchor: [10, 10] });
