import { test } from 'node:test';
import assert from 'node:assert/strict';
import { goalFilters } from '../public/goal-filters.js';
import { mealPool, pickKey, pickMeal, pickReasons } from '../public/meal-generator.js';

const place = (slug, meals, extra = {}) => ({ place: { slug, name: slug, tags: [], walkMinutes: 5, ...extra }, meals, hours: { open: true, label: 'Open' } });
const meal = (name, extra = {}) => ({ id: name, name, tags: [], price: 10, nutrition: { calories: 600, protein: 30, carbs: 60, fat: 20 }, ...extra });

test('the pool only holds real meals from the cards on screen', () => {
  const pool = mealPool([place('a', [meal('Plate lunch'), meal('Latte', { tags: ['Coffee and tea'] })]), place('b', [meal('Musubi', { tags: ['Snack or drink'] })])]);
  assert.deepEqual(pool.map(entry => entry.meal.name), ['Plate lunch']);
  assert.equal(pickMeal([]), null);
  const side = meal('Spam musubi', { nutrition: { calories: 280, protein: 9, carbs: 40, fat: 9 } });
  assert.deepEqual(mealPool([place('a', [side, meal('Plate lunch')])]).map(entry => entry.meal.name), ['Plate lunch'], 'sides are left out');
  assert.deepEqual(mealPool([place('a', [side])]).map(entry => entry.meal.name), ['Spam musubi'], 'unless that is all there is');
});

test('no repeats while there is something else, and never the same meal twice in a row', () => {
  const pool = mealPool([place('a', [meal('One'), meal('Two'), meal('Three')])]);
  const recent = [];
  for (let round = 0; round < 3; round += 1) recent.push(pickKey(pickMeal(pool, { recent, random: () => 0 })));
  assert.equal(new Set(recent).size, 3, 'three different meals in three tries');
  const next = pickMeal(pool, { recent, random: () => 0 });
  assert.notEqual(pickKey(next), recent.at(-1));
  const single = mealPool([place('a', [meal('Only')])]);
  assert.equal(pickMeal(single, { recent: [pickKey(single[0])] }).meal.name, 'Only');
});

test('meals that fit the nutrition goal come up more often', () => {
  const goals = goalFilters({ nutrition: 'High protein' });
  const pool = mealPool([place('a', [meal('Salad', { nutrition: { calories: 400, protein: 8, carbs: 50, fat: 15 } }), meal('Chicken plate')])]);
  let seed = 1;
  const random = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
  const counts = { Salad: 0, 'Chicken plate': 0 };
  for (let round = 0; round < 2000; round += 1) counts[pickMeal(pool, { goals, random }).meal.name] += 1;
  assert.ok(counts['Chicken plate'] > counts.Salad * 1.5, JSON.stringify(counts));
  assert.ok(counts.Salad > 0, 'every meal can still come up');
});

test('reasons only say what the data shows', () => {
  const goals = goalFilters({ budget: 210, nutrition: 'High protein' });
  const [entry] = mealPool([place('a', [meal('Chicken plate', { price: 12 })])]);
  assert.deepEqual(pickReasons(entry, { goals }), ['Open now', 'Within your budget', 'Fits your high protein goal', '~5 min walk']);
  const [unknown] = mealPool([place('b', [meal('Mystery bowl', { price: null, nutrition: null })], { walkMinutes: null })]);
  assert.deepEqual(pickReasons({ ...unknown, hours: { open: false } }, { goals }), []);
});
