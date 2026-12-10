// "Generate a meal": picks one real menu item from the places Find food is showing, so the pick follows
// the search, the filter chips and the student's saved goals. No browser APIs here, so tests can run it.
import { NUTRITION_GOALS, fitsNutrition } from './goal-filters.js';
import { isMealItem } from './prices.js';

const RECENT = 6; // don't repeat any of the last few picks while there are others to choose from
export const MIN_MEAL_CALORIES = 350; // a side like a musubi or a small roll isn't a whole meal

// Every real meal on the visible cards, as { meal, place, hours }: no snacks or drinks, and no sides
// that are too small to be a meal (unless that's all there is).
export function mealPool(cards) {
  const meals = cards.flatMap(({ place, meals: items, hours }) => items.filter(isMealItem).map(meal => ({ meal, place, hours })));
  const filling = meals.filter(({ meal }) => !meal.nutrition || meal.nutrition.calories >= MIN_MEAL_CALORIES);
  return filling.length ? filling : meals;
}

// Better-known, better-fitting meals are more likely, but every meal in the pool can come up.
export function weight({ meal, hours }, goals) {
  let score = 1;
  if (meal.price !== null && meal.price !== undefined) score += 2;
  if (meal.nutrition) score += 1;
  if (hours?.open) score += 2;
  if (goals?.nutrition && meal.nutrition && NUTRITION_GOALS[goals.nutrition]?.fits(meal.nutrition)) score += 3;
  if (goals && meal.nutrition && !fitsNutrition(goals, meal.nutrition)) score = Math.max(1, score - 2);
  return score;
}

export const pickKey = ({ meal, place }) => `${place.slug}:${meal.id ?? meal.name}`;

// One weighted random pick, or null when nothing is left. `recent` is a list of pickKey()s.
export function pickMeal(pool, { goals = null, recent = [], random = Math.random } = {}) {
  if (!pool.length) return null;
  const skip = new Set(recent.slice(-RECENT));
  const fresh = pool.filter(entry => !skip.has(pickKey(entry)));
  // Don't hand back the meal that's already on screen if there's anything else.
  const last = recent.at(-1);
  const choices = fresh.length ? fresh : pool.length > 1 ? pool.filter(entry => pickKey(entry) !== last) : pool;
  const weights = choices.map(entry => weight(entry, goals));
  let roll = random() * weights.reduce((sum, value) => sum + value, 0);
  for (let index = 0; index < choices.length; index += 1) {
    roll -= weights[index];
    if (roll < 0) return choices[index];
  }
  return choices.at(-1);
}

// Short reasons this pick fits, from facts we actually have.
export function pickReasons({ meal, place, hours }, { goals = null, filters = [] } = {}) {
  const reasons = [];
  if (hours?.open) reasons.push('Open now');
  if (goals?.perMeal !== null && goals?.perMeal !== undefined && meal.price !== null && meal.price <= goals.perMeal) reasons.push('Within your budget');
  if (goals?.nutrition && meal.nutrition && NUTRITION_GOALS[goals.nutrition].fits(meal.nutrition)) reasons.push(`Fits your ${goals.nutrition.toLowerCase()} goal`);
  if (goals?.mealCalories && meal.nutrition && meal.nutrition.calories <= goals.mealCalories) reasons.push('Within your calories for a meal');
  if ((goals?.vegetarian || filters.includes('vegetarian')) && (meal.tags.includes('Vegetarian') || place.tags.includes('Vegetarian'))) reasons.push('Vegetarian');
  if (filters.includes('protein') && meal.nutrition?.protein >= 25) reasons.push('25 g+ protein');
  if (filters.includes('lowcal') && meal.nutrition?.calories <= 600) reasons.push('Under 600 cal');
  if (filters.includes('under10') && meal.price !== null && meal.price < 10) reasons.push('Under $10');
  if (place.walkMinutes !== null && place.walkMinutes !== undefined) reasons.push(`~${place.walkMinutes} min walk`);
  return reasons;
}
