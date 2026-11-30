import { httpError } from './auth.js';
import { DIETS, NOTES_MAX, NUTRITION, TRAVEL, TRIP } from './goal-options.js';

const list = (value, allowed, label) => {
  const values = Array.isArray(value) ? value.map(String) : [];
  const unknown = values.find(item => !allowed.includes(item));
  if (unknown) throw httpError(400, `“${unknown}” isn’t a ${label} option.`);
  return allowed.filter(item => values.includes(item));
};

const number = (value, { min, max, integer = false, optional = false }, message) => {
  if (optional && (value === null || value === undefined || value === '')) return null;
  const n = Number(value);
  if (value === '' || value === null || !Number.isFinite(n) || n < min || n > max || (integer && !Number.isInteger(n))) {
    throw httpError(400, message);
  }
  return n;
};

// Returns a clean goals record, or throws a 400 with a message the form can show.
export function cleanGoals(body) {
  const nutrition = String(body.nutrition ?? '');
  if (!NUTRITION.includes(nutrition)) throw httpError(400, 'Choose a nutrition goal.');
  const notes = String(body.notes ?? '').trim();
  if (notes.length > NOTES_MAX) throw httpError(400, `Keep the filter note to ${NOTES_MAX} characters or fewer.`);
  return {
    budget: Math.round(number(body.budget, { min: 0, max: 1000 }, 'Enter a weekly budget from $0 to $1,000.') * 100) / 100,
    nutrition,
    calories: number(body.calories, { min: 500, max: 10000, integer: true, optional: true }, 'Enter a daily calorie target from 500 to 10,000, or leave it blank.'),
    diet: list(body.diet, DIETS, 'dietary'),
    notes,
    travel: list(body.travel, TRAVEL, 'travel'),
    trip: number(body.trip, { ...TRIP, integer: true }, `Choose a trip length from ${TRIP.min} to ${TRIP.max} minutes.`),
  };
}
