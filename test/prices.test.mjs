import { test } from 'node:test';
import assert from 'node:assert/strict';
import { fromPrice, isMealItem, SNACK_TAG } from '../public/prices.js';
import { RESTAURANTS } from '../api/_lib/places-data.js';

const item = (price, tags = []) => ({ name: 'x', price, tags });

test('a place starts at its cheapest meal, not its cheapest side or drink', () => {
  assert.equal(fromPrice([item(1.99, [SNACK_TAG]), item(4.5, ['Coffee and tea']), item(9.5), item(12)]), 9.5);
  assert.equal(isMealItem(item(3, [SNACK_TAG])), false);
  assert.equal(isMealItem(item(3, ['Vegetarian'])), true);
});

test('a place that only sells snacks or drinks starts at its cheapest item', () => {
  assert.equal(fromPrice([item(5, [SNACK_TAG]), item(4, ['Coffee and tea']), item(null)]), 4);
  assert.equal(fromPrice([item(null), item(null, [SNACK_TAG])]), null);
});

test('seeded starting prices are real meals', () => {
  const from = slug => fromPrice(RESTAURANTS.find(place => place.slug === slug).meals);
  assert.equal(from('down-to-earth-honolulu'), 2.99);
  assert.equal(from('peace-cafe'), 6);
  assert.equal(from('waiola-shave-ice'), 4);
  assert.equal(from('gateway-cafe'), 12);
});
