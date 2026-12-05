import { test } from 'node:test';
import assert from 'node:assert/strict';
import { cleanGoals } from '../api/_lib/goals.js';
import { goalFilters } from '../public/goal-filters.js';

test('every goal is optional now', () => {
  assert.deepEqual(cleanGoals({}), { budget: null, nutrition: null, calories: null, diet: [], notes: '', travel: [], trip: null });
  assert.deepEqual(cleanGoals({ budget: '70', nutrition: 'High protein', trip: '15', diet: ['Vegan'], travel: ['Walk'] }),
    { budget: 70, nutrition: 'High protein', calories: null, diet: ['Vegan'], notes: '', travel: ['Walk'], trip: 15 });
  assert.throws(() => cleanGoals({ budget: '-5' }), { status: 400 });
  assert.throws(() => cleanGoals({ trip: '90' }), { status: 400 });
  assert.throws(() => cleanGoals({ nutrition: 'Keto' }), { status: 400 });
});

test('goals turn into filters Find food can check, and name the ones it cannot', () => {
  const filters = goalFilters({ budget: 70, nutrition: 'High protein', calories: 2000, diet: ['Vegan', 'Halal'], travel: ['Walk'], trip: 15 });
  assert.equal(filters.perMeal, 5);
  assert.equal(filters.vegetarian, true);
  assert.equal(filters.protein, true);
  assert.equal(filters.nutrition, 'High protein');
  assert.equal(filters.mealCalories, 670, 'a third of 2,000, rounded to 10');
  assert.equal(filters.maxWalk, 15);
  assert.deepEqual(filters.used, ['$5.00 or less a meal', 'vegetarian', 'high protein (25 g or more)', 'about 670 calories or less a meal', '15 min walk or less']);
  assert.deepEqual(filters.unchecked, ['vegan', 'halal']);
  assert.equal(goalFilters({ trip: 15, travel: ['Walk', 'Bus'] }).maxWalk, null, 'a bus rider can go farther');
  assert.equal(goalFilters({ budget: null, diet: [], travel: [] }).active, false);
  assert.equal(goalFilters(null), null);
});
