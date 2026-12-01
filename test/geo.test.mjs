import { test } from 'node:test';
import assert from 'node:assert/strict';
import { distanceMeters, formatMiles, walkMinutes, withWalkTimes } from '../public/geo.js';

test('distanceMeters matches a known distance', () => {
  // One thousandth of a degree of latitude is about 111 m.
  assert.ok(Math.abs(distanceMeters({ lat: 21.298, lng: -157.819 }, { lat: 21.299, lng: -157.819 }) - 111.2) < 0.5);
});

test('walkMinutes stretches straight lines for streets and never says zero', () => {
  assert.equal(walkMinutes(0), 1);
  assert.equal(walkMinutes(400), 7);
  assert.equal(walkMinutes(1000), 16);
});

test('withWalkTimes skips places without coordinates', () => {
  const [mapped, unmapped] = withWalkTimes([{ lat: 21.299, lng: -157.819 }, { lat: null, lng: null }], { lat: 21.298, lng: -157.819 });
  assert.equal(mapped.walkMinutes, 2);
  assert.equal(mapped.distanceM, 111);
  assert.equal(unmapped.walkMinutes, null);
  assert.equal(formatMiles(50), 'Under 0.1 mi');
  assert.equal(formatMiles(1609.344), '1.0 mi');
});
