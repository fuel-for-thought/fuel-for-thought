import { test } from 'node:test';
import assert from 'node:assert/strict';
import { AREA_BBOX, FALLBACK_LOCATIONS, RESTAURANTS } from '../api/_lib/places-data.js';
import { withFallbackLocation } from '../api/_lib/restaurants.js';

test('every place has a saved location inside the map area', () => {
  const [south, west, north, east] = AREA_BBOX;
  for (const place of RESTAURANTS) {
    const saved = FALLBACK_LOCATIONS[place.slug];
    assert.ok(saved, `${place.slug} has no saved location`);
    assert.ok(saved.lat >= south && saved.lat <= north && saved.lng >= west && saved.lng <= east, `${place.slug} is outside the map area`);
  }
  assert.deepEqual(Object.keys(FALLBACK_LOCATIONS).sort(), RESTAURANTS.map(place => place.slug).sort());
});

test('a saved location fills in only when OpenStreetMap has none', () => {
  const found = { slug: 'leonards-bakery', lat: 21.1, lng: -157.1 };
  assert.deepEqual(withFallbackLocation(found), found);
  assert.deepEqual(withFallbackLocation({ slug: 'leonards-bakery', lat: null, lng: null }), { slug: 'leonards-bakery', ...FALLBACK_LOCATIONS['leonards-bakery'] });
  assert.equal(withFallbackLocation({ slug: 'not-a-place', lat: null }).lat, null);
});
