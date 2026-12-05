// Runs against a real, throwaway Postgres database. It ERASES that database first.
//   TEST_DATABASE_URL=postgres://user@localhost:5432/fft_test npm test
import { after, before, test } from 'node:test';
import assert from 'node:assert/strict';
import { locateElements, nearbyElements } from './support/overpass-fixture.mjs';
import { RESTAURANTS } from '../api/_lib/places-data.js';
import { call } from './support/http.mjs';

const url = process.env.TEST_DATABASE_URL;
const options = { skip: url ? false : 'set TEST_DATABASE_URL to run the database tests' };
let lookups = 0;
let db, restaurants, mealPrices, signup, posts, moderation, me;

before(async () => {
  if (!url) return;
  process.env.DATABASE_URL = url;
  globalThis.fetch = async (_input, init = {}) => {
    lookups += 1;
    const query = decodeURIComponent(String(init.body || ''));
    return new Response(JSON.stringify({ elements: query.includes('around:') ? nearbyElements : locateElements }));
  };
  ({ db } = await import('../api/_lib/db.js'));
  await db().query('DROP SCHEMA public CASCADE; CREATE SCHEMA public;');
  restaurants = (await import('../api/restaurants.js')).default;
  mealPrices = (await import('../api/meal-prices.js')).default;
  signup = (await import('../api/auth/signup.js')).default;
  posts = (await import('../api/posts.js')).default;
  savedPosts = (await import('../api/saved-posts.js')).default;
  moderation = (await import('../api/moderation.js')).default;
  me = (await import('../api/auth/me.js')).default;
});

after(async () => {
  if (url) await db().end();
});

const saved = () => savedPosts;
let savedPosts;
const list = async () => (await call(restaurants, { url: '/api/restaurants' })).json;

test('the first request seeds the places and finds them on the map', options, async () => {
  const data = await list();
  assert.equal(data.source, 'database');
  assert.equal(data.restaurants.length, RESTAURANTS.length);
  assert.deepEqual({ name: data.origin.name, lat: data.origin.lat, lng: data.origin.lng }, { name: 'Campus Center', lat: 21.2984, lng: -157.8191 });
  const unmapped = data.restaurants.filter(place => place.lat === null).map(place => place.slug);
  assert.deepEqual(unmapped, ['bean-counter-shidler']);
  const haleAloha = data.restaurants.find(place => place.slug === 'hale-aloha-cafe');
  assert.deepEqual(haleAloha.meals.map(meal => meal.price), [14, 17]);
  assert.equal(haleAloha.fromPrice, 14);
  const dte = data.restaurants.find(place => place.slug === 'down-to-earth-honolulu');
  assert.equal(dte.fromPrice, 2.99);
  assert.ok(dte.walkMinutes > 5 && dte.walkMinutes < 20, `walk time ${dte.walkMinutes}`);
  assert.equal(lookups, 1);
});

test('later requests reuse saved coordinates instead of asking OpenStreetMap again', options, async () => {
  await list();
  await list();
  assert.equal(lookups, 1);
});

test('one place by slug, and a clear 404 for unknown places', options, async () => {
  const found = await call(restaurants, { url: '/api/restaurants?slug=yamas-fish-market' });
  assert.equal(found.status, 200);
  assert.equal(found.json.restaurant.meals[0].price, 15.9);
  const missing = await call(restaurants, { url: '/api/restaurants?slug=nope' });
  assert.equal(missing.status, 404);
  assert.match(missing.json.error, /couldn’t find/);
  assert.equal((await call(restaurants, { method: 'POST', url: '/api/restaurants' })).status, 405);
});

test('editing or deleting rows in Postgres changes the pages, and seeding never undoes it', options, async () => {
  await db().query(`UPDATE meals SET price_cents = 1299 WHERE name = 'Regular poke bowl'`);
  await db().query(`DELETE FROM restaurants WHERE slug = 'jamba-campus-center'`);
  const fresh = (await import('../api/_lib/restaurants.js?fresh')).loadPlaces;
  const data = await fresh();
  assert.equal(data.restaurants.find(place => place.slug === 'yamas-fish-market').meals[0].price, 12.99);
  assert.equal(data.restaurants.some(place => place.slug === 'jamba-campus-center'), false);
});

test('students report prices; the newest report is shown', options, async () => {
  const account = await call(signup, { method: 'POST', url: '/api/auth/signup', body: { name: 'Test Student', email: 'tester@hawaii.edu', password: 'correct horse' } });
  assert.equal(account.status, 201);
  const cookie = account.headers['set-cookie'].split(';')[0];
  const { rows: [meal] } = await db().query(`SELECT id FROM meals WHERE name = 'BBQ chicken plate'`);

  assert.equal((await call(mealPrices, { method: 'POST', url: '/api/meal-prices', body: { mealId: meal.id, price: 13.5 } })).status, 401);
  assert.equal((await call(mealPrices, { method: 'POST', url: '/api/meal-prices', cookie, body: { mealId: meal.id, price: 0.1 } })).status, 400);
  assert.equal((await call(mealPrices, { method: 'POST', url: '/api/meal-prices', cookie, body: { mealId: meal.id, price: '13' } })).status, 400);
  assert.equal((await call(mealPrices, { method: 'POST', url: '/api/meal-prices', cookie, body: { mealId: 999999, price: 13 } })).status, 404);

  const first = await call(mealPrices, { method: 'POST', url: '/api/meal-prices', cookie, body: { mealId: meal.id, price: 13.5 } });
  assert.equal(first.status, 201);
  assert.deepEqual([first.json.price, first.json.reports], [13.5, 1]);
  const fixed = await call(mealPrices, { method: 'POST', url: '/api/meal-prices', cookie, body: { mealId: meal.id, price: 12.75 } });
  assert.deepEqual([fixed.json.price, fixed.json.reports], [12.75, 1], 'a quick correction replaces the first report');

  const place = (await call(restaurants, { url: '/api/restaurants?slug=ll-hawaiian-barbecue-paradise-palms' })).json.restaurant;
  const reported = place.meals.find(item => item.id === meal.id);
  assert.equal(reported.price, 12.75);
  assert.ok(reported.reportedAt);
  assert.equal(reported.priceSource, null);
  assert.equal(place.fromPrice, 12.75);
});

test('new posts wait for review, and a moderator approves or rejects them', options, async () => {
  delete process.env.ANTHROPIC_API_KEY;
  process.env.MODERATOR_EMAILS = 'mod@hawaii.edu';
  const join = async (name, email) => (await call(signup, { method: 'POST', url: '/api/auth/signup', body: { name, email, password: 'correct horse' } })).headers['set-cookie'].split(';')[0];
  const author = await join('Poster', 'poster@hawaii.edu');
  const reader = await join('Reader', 'reader@hawaii.edu');
  const mod = await join('Mod', 'mod@hawaii.edu');

  const made = await call(posts, { method: 'POST', url: '/api/posts', cookie: author, body: { title: 'Cheap poke', body: 'Bowl for $12 near Hamilton.' } });
  assert.equal(made.status, 201);
  assert.equal(made.json.post.status, 'pending');
  const id = made.json.post.id;
  const titles = async cookie => (await call(posts, { url: '/api/posts', cookie })).json.posts.map(post => post.title);
  assert.ok((await titles(author)).includes('Cheap poke'), 'the author sees their waiting post');
  assert.ok(!(await titles(reader)).includes('Cheap poke'), 'other students do not');

  assert.equal((await call(moderation, { url: '/api/moderation', cookie: reader })).status, 403);
  assert.equal((await call(me, { url: '/api/auth/me', cookie: mod })).json.user.moderator, true);
  const queue = await call(moderation, { url: '/api/moderation', cookie: mod });
  assert.deepEqual(queue.json.posts.map(post => post.id), [id]);
  assert.equal((await call(moderation, { method: 'POST', url: '/api/moderation', cookie: mod, body: { postId: id, decision: 'approve' } })).status, 200);
  assert.equal((await call(moderation, { method: 'POST', url: '/api/moderation', cookie: mod, body: { postId: id, decision: 'reject' } })).status, 409);
  assert.ok((await titles(reader)).includes('Cheap poke'), 'approved posts are public');

  const bad = await call(posts, { method: 'POST', url: '/api/posts', cookie: author, body: { title: 'Rant', body: 'Something unkind.' } });
  await call(moderation, { method: 'POST', url: '/api/moderation', cookie: mod, body: { postId: bad.json.post.id, decision: 'reject', note: 'Please keep it kind.' } });
  const mine = (await call(posts, { url: '/api/posts', cookie: author })).json.posts.find(post => post.title === 'Rant');
  assert.deepEqual([mine.status, mine.review_note], ['rejected', 'Please keep it kind.']);
  assert.ok(!(await titles(reader)).includes('Rant'));
  assert.equal((await call(saved(), { method: 'POST', url: '/api/saved-posts', cookie: reader, body: { postId: bad.json.post.id, saved: true } })).status, 404);
});
