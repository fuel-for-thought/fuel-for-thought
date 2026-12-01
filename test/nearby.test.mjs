import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readNearbyParams } from '../api/nearby.js';
import { yelpNearby, yelpPlace } from '../api/_lib/yelp.js';

const params = query => readNearbyParams(new URL('http://localhost/api/nearby?' + query));

test('readNearbyParams rounds the point and snaps the radius', () => {
  assert.deepEqual(params('lat=21.29849&lng=-157.81912&radius=700'), { lat: 21.298, lng: -157.819, radius: 800 });
  assert.equal(params('lat=21.3&lng=-157.8').radius, 800);
  assert.equal(params('lat=21.3&lng=-157.8&radius=99999').radius, 2000);
});

test('readNearbyParams rejects missing points and places outside Hawaiʻi', () => {
  assert.throws(() => params('lat=21.3'), { status: 400 });
  assert.throws(() => params('lat=abc&lng=-157.8'), { status: 400 });
  assert.throws(() => params('lat=40.7&lng=-74'), { status: 400, message: /Hawaiʻi/ });
});

test('yelpNearby sends the key and maps businesses', async t => {
  const calls = [];
  t.mock.method(globalThis, 'fetch', async (url, init) => {
    calls.push({ url: String(url), init });
    return new Response(JSON.stringify({ businesses: [
      { id: 'abc', name: 'Poke Place', url: 'https://www.yelp.com/biz/abc', rating: 4.5, price: '$$', coordinates: { latitude: 21.29, longitude: -157.82 }, categories: [{ title: 'Poke' }], location: { address1: '1 King St' } },
      { id: 'no-coords', name: 'Ghost Kitchen', coordinates: {} },
    ] }));
  });
  const places = await yelpNearby({ lat: 21.298, lng: -157.819, radius: 800 }, 'test-key');
  assert.equal(calls[0].init.headers.Authorization, 'Bearer test-key');
  assert.match(calls[0].url, /latitude=21\.298&longitude=-157\.819&radius=800/);
  assert.deepEqual(places, [{ id: 'yelp-abc', name: 'Poke Place', lat: 21.29, lng: -157.82, category: 'Poke', address: '1 King St', url: 'https://www.yelp.com/biz/abc', rating: 4.5, price: '$$' }]);
  assert.equal(yelpPlace(null), null);
});
