import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readNearbyParams } from '../api/nearby.js';
import { yelpNearby, yelpPlace } from '../api/_lib/yelp.js';
import { geoapifyNearby, geoapifyPlace } from '../api/_lib/geoapify.js';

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

test('geoapifyNearby sends the key and maps features to places', async t => {
  const calls = [];
  t.mock.method(globalThis, 'fetch', async url => {
    calls.push(String(url));
    return new Response(JSON.stringify({ features: [
      { geometry: { type: 'Point', coordinates: [-157.82, 21.29] }, properties: {
        name: 'Poke Place', place_id: 'p1', housenumber: '1', street: 'King St', categories: ['catering.restaurant'],
        datasource: { raw: { amenity: 'restaurant', cuisine: 'hawaiian', osm_type: 'n', osm_id: 42 } } } },
      { geometry: { type: 'Point', coordinates: [-157.81, 21.3] }, properties: {
        name: 'Corner Bakery', place_id: 'p2', categories: ['commercial', 'commercial.food_and_drink.bakery'] } },
      { geometry: { type: 'Point', coordinates: [-157.81, 21.3] }, properties: { place_id: 'unnamed' } },
    ] }));
  });
  const places = await geoapifyNearby({ lat: 21.298, lng: -157.819, radius: 800 }, 'test-key');
  const sent = new URL(calls[0]);
  assert.equal(sent.searchParams.get('apiKey'), 'test-key');
  assert.equal(sent.searchParams.get('filter'), 'circle:-157.819,21.298,800');
  assert.deepEqual(places, [
    { id: 'geoapify-p1', name: 'Poke Place', lat: 21.29, lng: -157.82, category: 'Hawaiian restaurant', address: '1 King St', url: 'https://www.openstreetmap.org/node/42' },
    { id: 'geoapify-p2', name: 'Corner Bakery', lat: 21.3, lng: -157.81, category: 'Bakery', address: null, url: null },
  ]);
  assert.equal(geoapifyPlace(null), null);
});

test('/api/nearby uses Geoapify when its key is set and falls back to OpenStreetMap if it fails', async t => {
  const { default: nearby } = await import('../api/nearby.js');
  const run = async () => {
    let status; let body;
    await nearby({ method: 'GET', url: '/api/nearby?lat=21.3&lng=-157.82&radius=400' },
      { setHeader() {}, set statusCode(code) { status = code; }, get statusCode() { return status; }, end(text) { body = JSON.parse(text); } });
    return { status, body };
  };
  const saved = { ...process.env };
  t.after(() => { process.env = saved; });
  delete process.env.YELP_API_KEY;
  process.env.GEOAPIFY_API_KEY = 'test-key';

  t.mock.method(globalThis, 'fetch', async () => new Response(JSON.stringify({ features: [
    { geometry: { coordinates: [-157.82, 21.3] }, properties: { name: 'Spot', place_id: 'x', categories: ['catering.cafe'] } },
  ] })));
  let result = await run();
  assert.equal(result.status, 200);
  assert.equal(result.body.source, 'geoapify');
  assert.equal(result.body.places[0].category, 'Café');

  t.mock.restoreAll();
  t.mock.method(console, 'error', () => {});
  t.mock.method(globalThis, 'fetch', async url => (String(url).includes('geoapify')
    ? new Response('{}', { status: 401 })
    : new Response(JSON.stringify({ elements: [{ type: 'node', id: 7, lat: 21.3, lon: -157.82, tags: { name: 'Backup Cafe', amenity: 'cafe' } }] }))));
  result = await run();
  assert.equal(result.body.source, 'openstreetmap');
  assert.equal(result.body.places[0].name, 'Backup Cafe');
});

test('/api/tiles checks the tile, proxies Geoapify with the key, and falls back to OpenStreetMap', async t => {
  const { default: tiles, readTileParams } = await import('../api/tiles.js');
  const tileUrl = query => new URL('http://localhost/api/tiles?' + query);
  assert.deepEqual(readTileParams(tileUrl('z=16&x=64544&y=28880&r=@2x')), { z: 16, x: 64544, y: 28880, retina: true });
  assert.equal(readTileParams(tileUrl('z=2&x=4&y=0')), null);
  assert.equal(readTileParams(tileUrl('z=21&x=0&y=0')), null);
  assert.equal(readTileParams(tileUrl('z=1&x=a&y=0')), null);

  const run = async query => {
    const headers = {}; let status; let body;
    await tiles({ method: 'GET', url: '/api/tiles?' + query }, { set statusCode(code) { status = code; }, setHeader(name, value) { headers[name] = value; }, end(data) { body = data; } });
    return { status, headers, body };
  };
  const saved = { ...process.env };
  t.after(() => { process.env = saved; });

  delete process.env.GEOAPIFY_API_KEY;
  let result = await run('z=3&x=1&y=2');
  assert.equal(result.status, 302);
  assert.equal(result.headers.Location, 'https://tile.openstreetmap.org/3/1/2.png');

  process.env.GEOAPIFY_API_KEY = 'test-key';
  const calls = [];
  t.mock.method(globalThis, 'fetch', async url => { calls.push(String(url)); return new Response(new Uint8Array([137, 80]), { headers: { 'content-type': 'image/png' } }); });
  result = await run('z=3&x=1&y=2&r=@2x');
  assert.equal(calls[0], 'https://maps.geoapify.com/v1/tile/osm-bright/3/1/2@2x.png?apiKey=test-key');
  assert.equal(result.status, 200);
  assert.equal(result.headers['Content-Type'], 'image/png');
  assert.match(result.headers['Cache-Control'], /s-maxage=2592000/);
  assert.equal(result.body.length, 2);

  t.mock.restoreAll();
  t.mock.method(console, 'error', () => {});
  t.mock.method(globalThis, 'fetch', async () => new Response('', { status: 401 }));
  result = await run('z=3&x=1&y=2');
  assert.equal(result.status, 302);
});
