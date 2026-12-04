import { test } from 'node:test';
import assert from 'node:assert/strict';
import { aroundQuery, locateQuery, matchLocation, normalizeName, osmCategory, osmPlace } from '../api/_lib/osm.js';
import { AREA_BBOX, ORIGIN, RESTAURANTS } from '../api/_lib/places-data.js';
import { locateElements } from './support/overpass-fixture.mjs';

test('normalizeName folds accents, okina, apostrophes and ampersands', () => {
  assert.equal(normalizeName('Yama’s Fish Market'), 'yamas fish market');
  assert.equal(normalizeName('Paradise Palms Café'), 'paradise palms cafe');
  assert.equal(normalizeName('Down To Earth Organic & Natural'), 'down to earth organic and natural');
  assert.equal(normalizeName('Mōʻiliʻili'), 'moiliili');
  assert.equal(normalizeName('The Bean Counter'), 'bean counter');
});

test('every seeded place has a usable locate hint and a unique slug', () => {
  const slugs = new Set();
  for (const place of RESTAURANTS) {
    assert.ok(!slugs.has(place.slug), `duplicate slug ${place.slug}`);
    slugs.add(place.slug);
    const { names, building, housenumber, street } = place.locate;
    assert.ok(names?.length || building || (housenumber && street), `${place.slug} needs a locate hint`);
    for (const meal of place.meals) {
      if (meal.price !== null) assert.ok(meal.priceSource && meal.priceSourceUrl && meal.priceChecked, `${meal.name} needs a price source`);
    }
  }
});

test('locateQuery asks for food places, named buildings and street addresses inside the area', () => {
  const query = locateQuery(RESTAURANTS.map(place => place.locate), AREA_BBOX);
  assert.match(query, /\[out:json\]/);
  assert.match(query, /nwr\["name"~"\^\(Paradise Palms\|Campus Center\|Hemenway Hall/);
  assert.match(query, /nwr\["addr:housenumber"="2332"\]\["addr:street"~"Young",i\]/);
  assert.match(query, /21\.278,-157\.84,21\.315,-157\.8/);
  assert.match(query, /out tags center;$/);
});

test('matchLocation finds places by name, address, building, and several towers', () => {
  const find = slug => matchLocation(RESTAURANTS.find(place => place.slug === slug).locate, locateElements);
  assert.deepEqual(find('waiola-shave-ice'), { lat: 21.29274, lng: -157.8286, osm: 'node/203' });
  assert.deepEqual(find('down-to-earth-honolulu'), { lat: 21.2905, lng: -157.8215, osm: 'node/201' });
  assert.deepEqual(find('yamas-fish-market'), { lat: 21.2927, lng: -157.8263, osm: 'way/202' });
  assert.deepEqual(find('ll-hawaiian-barbecue-paradise-palms'), { lat: 21.30005, lng: -157.81625, osm: 'way/101' });
  assert.deepEqual(find('starbucks-campus-center'), { lat: 21.2984, lng: -157.8191, osm: 'way/102' });
  const haleAloha = find('hale-aloha-cafe');
  assert.ok(Math.abs(haleAloha.lat - 21.29545) < 1e-9 && Math.abs(haleAloha.lng + 157.81745) < 1e-9, 'uses the middle of the towers');
  assert.equal(find('bean-counter-shidler'), null);
  assert.deepEqual(matchLocation(ORIGIN.locate, locateElements), { lat: 21.2984, lng: -157.8191, osm: 'way/102' });
});

test('osmPlace keeps named places and describes them', () => {
  assert.deepEqual(osmPlace({ type: 'node', id: 7, lat: 21.3, lon: -157.8, tags: { name: 'Noodle Bar', amenity: 'restaurant', cuisine: 'ramen;japanese', 'addr:housenumber': '1', 'addr:street': 'King St' } }), {
    id: 'osm-node-7', name: 'Noodle Bar', lat: 21.3, lng: -157.8, category: 'Ramen restaurant', address: '1 King St', url: 'https://www.openstreetmap.org/node/7',
  });
  assert.equal(osmPlace({ type: 'node', id: 8, lat: 21.3, lon: -157.8, tags: { amenity: 'cafe' } }), null);
  assert.equal(osmCategory({ amenity: 'fast_food' }), 'Counter service');
  assert.equal(osmCategory({ shop: 'bakery' }), 'Bakery');
  assert.match(aroundQuery(21.298, -157.819, 800), /around:800,21\.298,-157\.819/);
});

test('every seeded place except the Shidler coffee counter finds a pin in the test map data', () => {
  const unmapped = RESTAURANTS.filter(place => !matchLocation(place.locate, locateElements)).map(place => place.slug);
  assert.deepEqual(unmapped, ['bean-counter-shidler']);
});

test('menus merge without repeating a meal name inside a place', () => {
  for (const place of RESTAURANTS) {
    const names = place.meals.map(meal => meal.name);
    assert.equal(new Set(names).size, names.length, `${place.slug} repeats a meal name`);
    for (const meal of place.meals) assert.ok(meal.name && Array.isArray(meal.tags), `${place.slug} has a malformed meal`);
  }
});
