import { test } from 'node:test';
import assert from 'node:assert/strict';
import { RESTAURANTS } from '../api/_lib/places-data.js';
import { ESTIMATES, OFFICIAL, nutritionFor } from '../api/_lib/nutrition.js';
import { DISH_PHOTOS, photoFor } from '../api/_lib/dish-photos.js';
import { byNutritionGoal, fitsNutrition, goalFilters } from '../public/goal-filters.js';

const items = RESTAURANTS.flatMap(place => place.meals.map(meal => ({ place, meal })));

test('every menu item has nutrition (or is marked as depending on what you pick)', () => {
  for (const { place, meal } of items) {
    const listed = meal.name in (OFFICIAL[place.slug] ?? {}) || meal.name in (ESTIMATES[place.slug] ?? {});
    assert.ok(listed, `${place.slug}: ${meal.name} has no nutrition entry`);
  }
  const extra = Object.entries(ESTIMATES).flatMap(([slug, names]) => Object.keys(names)
    .filter(name => !RESTAURANTS.find(place => place.slug === slug)?.meals.some(meal => meal.name === name)).map(name => `${slug}: ${name}`));
  assert.deepEqual(extra, [], 'nutrition for items that are no longer on a menu');
});

test('calories roughly match protein, carbs and fat (4/4/9 cal per gram)', () => {
  for (const { place, meal } of items) {
    const n = nutritionFor(place.slug, meal.name);
    if (!n || n.calories < 40) continue;
    const fromMacros = 4 * n.protein + 4 * n.carbs + 9 * n.fat;
    assert.ok(Math.abs(fromMacros - n.calories) / n.calories <= 0.2, `${place.slug}: ${meal.name} says ${n.calories} cal but its macros add to ${fromMacros}`);
  }
});

test('official numbers say where they come from; estimates are marked', () => {
  const official = nutritionFor('ll-hawaiian-barbecue-paradise-palms', 'Spam musubi');
  assert.equal(official.basis, 'official');
  assert.match(official.sourceUrl, /^https:\/\/www\.hawaiianbarbecue\.com\/food\//);
  assert.deepEqual(nutritionFor('panda-express-paradise-palms', 'Orange chicken'), { calories: 490, protein: 25, carbs: 51, fat: 23, basis: 'estimate', source: null, sourceUrl: null });
  assert.equal(nutritionFor('gateway-cafe', 'All you care to eat lunch'), null);
  assert.equal(nutritionFor('nowhere', 'Nothing'), null);
});

test('menu photos are credited, unique and assigned only to a specific menu item', () => {
  const used = new Set();
  for (const { slug, name, author, license } of DISH_PHOTOS) {
    assert.ok(RESTAURANTS.find(place => place.slug === slug)?.meals.some(meal => meal.name === name), name);
    const photo = photoFor({ name }, slug);
    assert.match(photo.src, /^https:\/\/commons\.wikimedia\.org\//);
    assert.equal(photo.credit.author, author);
    assert.ok(author && license);
    assert.equal(used.has(photo.src), false, name);
    used.add(photo.src);
  }
  assert.equal(photoFor({ name: 'Broccoli beef', image: 'orange-chicken' }, 'panda-express-paradise-palms'), null);
  assert.equal(photoFor({ name: 'Spam musubi' }, 'fukuya-deli'), null);
});

test('nutrition goals filter and rank meals', () => {
  const musubi = { calories: 283, protein: 8, carbs: 41, fat: 10 };
  const poke = { calories: 600, protein: 35, carbs: 75, fat: 15 };
  const katsu = { calories: 1811, protein: 76, carbs: 153, fat: 98 };
  const protein = goalFilters({ nutrition: 'High protein' });
  assert.equal(fitsNutrition(protein, musubi), false);
  assert.equal(fitsNutrition(protein, poke), true);
  assert.equal(fitsNutrition(protein, null), true, 'unknown nutrition stays in');
  const low = goalFilters({ nutrition: 'Low calorie' });
  assert.equal(fitsNutrition(low, katsu), false);
  assert.equal(fitsNutrition(low, poke), true);
  assert.equal(fitsNutrition(goalFilters({ nutrition: 'Balanced' }), poke), true);
  assert.equal(fitsNutrition(goalFilters({ nutrition: 'Bulking' }), katsu), true);
  assert.equal(fitsNutrition(goalFilters({ calories: 1500 }), poke), false, '1,500 a day is about 500 a meal');

  const meals = [{ nutrition: musubi }, { nutrition: null }, { nutrition: katsu }, { nutrition: poke }];
  assert.deepEqual([...meals].sort(byNutritionGoal(protein)).map(meal => meal.nutrition?.protein ?? null), [76, 35, 8, null]);
  assert.deepEqual([...meals].sort(byNutritionGoal(low)).map(meal => meal.nutrition?.calories ?? null), [283, 600, 1811, null]);
});
