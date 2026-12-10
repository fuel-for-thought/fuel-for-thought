// Contact us messages and the admin Messages tab. Runs against a real, throwaway Postgres database
// (it ERASES that database first):   TEST_DATABASE_URL=postgres://user@localhost:5432/fft_test npm test
import { after, before, test } from 'node:test';
import assert from 'node:assert/strict';
import { call } from './support/http.mjs';

const url = process.env.TEST_DATABASE_URL;
const options = { skip: url ? false : 'set TEST_DATABASE_URL to run the database tests' };
let db, community, restaurants, mealPrices, signup;
let studentCookie, adminCookie;

before(async () => {
  if (!url) return;
  process.env.DATABASE_URL = url;
  globalThis.fetch = async () => new Response(JSON.stringify({ elements: [] }));
  ({ db } = await import('../api/_lib/db.js'));
  await db().query('DROP SCHEMA public CASCADE; CREATE SCHEMA public;');
  community = (await import('../server/community/router.js')).dispatchCommunity;
  restaurants = (await import('../api/restaurants.js')).default;
  mealPrices = (await import('../api/meal-prices.js')).default;
  signup = (await import('../api/auth/signup.js')).default;
  await call(restaurants, { url: '/api/restaurants' });
  const join = async (name, email) => {
    const account = await call(signup, { method: 'POST', url: '/api/auth/signup', body: { name, email, password: 'correct horse' } });
    return account.headers['set-cookie'].split(';')[0];
  };
  studentCookie = await join('Kai Student', 'kai@hawaii.edu');
  adminCookie = await join('Lei Admin', 'lei@hawaii.edu');
  await db().query(`UPDATE users SET is_admin = true WHERE email = 'lei@hawaii.edu'`);
});

after(async () => {
  if (url) await db().end();
});

const admin = (body, cookie = adminCookie) => call(community, { method: body ? 'POST' : 'GET', url: body ? '/api/admin' : '/api/admin?view=messages', body, cookie });
const yamaPoke = async () => (await call(restaurants, { url: '/api/restaurants?slug=yamas-fish-market' })).json.restaurant.meals.find(meal => meal.name === 'Regular poke bowl');
const contact = (body, cookie) => call(community, { method: 'POST', url: '/api/contact', body, cookie });

test('anyone can send a message; bad input gets a clear error', options, async () => {
  assert.equal((await contact({ kind: 'nope' })).status, 400);
  assert.match((await contact({ kind: 'price', placeSlug: 'yamas-fish-market', itemName: 'Regular poke bowl' })).json.error, /price/);
  assert.match((await contact({ kind: 'new-item', itemName: 'Spicy ahi poke bowl' })).json.error, /place/);
  assert.match((await contact({ kind: 'other', message: '' })).json.error, /message/);
  assert.match((await contact({ kind: 'other', message: 'hi', email: 'not an email' })).json.error, /email/);
  assert.match((await contact({ kind: 'new-item', placeSlug: 'nowhere', itemName: 'Bowl' })).json.error, /isn’t listed/);

  const price = await contact({ kind: 'price', placeSlug: 'yamas-fish-market', itemName: 'Regular poke bowl', price: '16.50', message: 'Paid this today' });
  assert.equal(price.status, 201);
  const item = await contact({ kind: 'new-item', placeSlug: 'yamas-fish-market', itemName: 'Spicy ahi poke bowl', price: 14 }, studentCookie);
  assert.equal(item.status, 201);
  const other = await contact({ kind: 'new-item', placeName: 'Brand new truck', itemName: 'Garlic shrimp', email: 'Fan@Example.com' });
  assert.equal(other.status, 201);
  const bot = await contact({ kind: 'other', message: 'buy now', website: 'spam.example' });
  assert.equal(bot.status, 201, 'bots are told it worked');
  const { rows } = await db().query('SELECT count(*)::int AS n FROM contact_messages');
  assert.equal(rows[0].n, 3, 'but nothing is saved for them');
});

test('only admins see the Messages tab', options, async () => {
  assert.equal((await call(community, { url: '/api/admin?view=messages' })).status, 401);
  assert.equal((await admin(undefined, studentCookie)).status, 403);
  const inbox = await admin();
  assert.equal(inbox.status, 200);
  assert.equal(inbox.json.open, 3);
  assert.ok(inbox.json.places.some(place => place.slug === 'yamas-fish-market'));
  const [newest] = inbox.json.items;
  assert.equal(newest.place_name, 'Brand new truck');
  assert.equal(newest.email, 'fan@example.com');
  const fromStudent = inbox.json.items.find(item => item.item_name === 'Spicy ahi poke bowl');
  assert.equal(fromStudent.sender, 'Kai Student');
  const priceMessage = inbox.json.items.find(item => item.kind === 'price');
  assert.equal(priceMessage.listed_cents, 1590, 'shows the price the menu lists now');
});

test('an admin adds a new item or updates a price in one click, and it shows on the place page', options, async () => {
  const { json: { items } } = await admin();
  const priceMessage = items.find(item => item.kind === 'price');
  const newItem = items.find(item => item.item_name === 'Spicy ahi poke bowl');
  const unlisted = items.find(item => item.place_name === 'Brand new truck');

  // A student report from before the admin's update no longer wins.
  const before = await yamaPoke();
  await call(mealPrices, { method: 'POST', url: '/api/meal-prices', cookie: studentCookie, body: { mealId: before.id, price: 15 } });
  assert.equal((await yamaPoke()).price, 15);

  const updated = await admin({ action: 'apply', id: priceMessage.id, placeSlug: 'yamas-fish-market', itemName: 'regular poke bowl', price: 16.5 });
  assert.equal(updated.status, 200);
  assert.match(updated.json.outcome, /Updated Regular poke bowl at Yama’s Fish Market to \$16\.50/);
  const poke = await yamaPoke();
  assert.equal(poke.price, 16.5);
  assert.equal(poke.priceSource, 'Reported through Contact us');

  const added = await admin({ action: 'apply', id: newItem.id, placeSlug: 'yamas-fish-market', itemName: 'Spicy ahi poke bowl', price: 14 });
  assert.match(added.json.outcome, /Added Spicy ahi poke bowl/);
  const yama = (await call(restaurants, { url: '/api/restaurants?slug=yamas-fish-market' })).json.restaurant;
  const ahi = yama.meals.at(-1);
  assert.deepEqual([ahi.name, ahi.price], ['Spicy ahi poke bowl', 14]);
  assert.ok(ahi.photo, 'new items get a dish photo from their name');

  assert.match((await admin({ action: 'apply', id: unlisted.id, placeSlug: 'not-a-place', itemName: 'Garlic shrimp', price: 13 })).json.error, /listed place/);
  assert.equal((await admin({ action: 'close', id: unlisted.id })).status, 200);

  const done = await call(community, { url: '/api/admin?view=messages&status=done', cookie: adminCookie });
  assert.equal(done.json.items.length, 3);
  assert.equal(done.json.open, 0);
  assert.equal((await admin({ action: 'reopen', id: unlisted.id })).status, 200);
  assert.equal((await admin()).json.open, 1);
});

test('one sender can send 8 messages an hour', options, async () => {
  for (let index = 0; index < 7; index += 1) {
    assert.equal((await contact({ kind: 'other', message: `Note ${index}` }, studentCookie)).status, 201);
  }
  const limited = await contact({ kind: 'other', message: 'One more' }, studentCookie);
  assert.equal(limited.status, 429);
});
