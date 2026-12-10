import { requireCleanLanguage } from './language.js';
import { REVIEW_TAGS, TRAVEL_MODES, placeName, travelEstimates } from '../../public/review-data.js';
import { httpError } from './auth.js';
import { loadPlaces } from './restaurants.js';

function text(value) {
  return typeof value === 'string' ? value.trim() : '';
}

function readNumber(value, label, min, max, decimals = 0) {
  if (value === '' || value == null) return null;
  const factor = 10 ** decimals;
  if (typeof value !== 'number' || !Number.isFinite(value) || value < min || value > max
      || Math.abs(value * factor - Math.round(value * factor)) > 1e-7) {
    throw httpError(400, `Enter a valid ${label} between ${min} and ${max}.`);
  }
  return value;
}

function nutritionEntry(reported, menu, field) {
  if (reported != null) return { value: reported, source: 'reported' };
  if (!Number.isFinite(menu?.[field])) return null;
  return { value: menu[field], source: menu.basis === 'official' ? 'menu' : 'estimate' };
}

export async function prepareReview(input) {
  const placeText = placeName(text(input?.place));
  const meal = text(input?.meal);
  const body = text(input?.body);
  if (!placeText || placeText.length > 120) throw httpError(400, 'Enter a place (120 characters or fewer).');
  if (!meal || meal.length > 120) throw httpError(400, 'Enter what you ordered (120 characters or fewer).');
  if (body.length > 2000) throw httpError(400, 'Keep your review to 2,000 characters or fewer.');

  requireCleanLanguage(placeText, 'the place name');
  requireCleanLanguage(meal, 'the meal name');
  requireCleanLanguage(body, 'your review');

  const rating = readNumber(input.rating, 'rating', 1, 5);
  if (rating == null) throw httpError(400, 'Choose a star rating.');
  const price = readNumber(input.price, 'price', 0, 10000, 2);
  const calories = readNumber(input.calories, 'calorie count', 0, 10000);
  const protein = readNumber(input.protein, 'protein amount', 0, 1000, 1);
  const distance = readNumber(input.distanceMiles, 'distance in miles', 0, 100, 1);
  const tags = input.tags ?? [];
  if (!Array.isArray(tags) || tags.length > REVIEW_TAGS.length || tags.some(tag => !REVIEW_TAGS.includes(tag))) {
    throw httpError(400, 'Choose tags from the available options.');
  }

  const enteredTimes = new Map(TRAVEL_MODES.map(({ key, label }) => [
    key, readNumber(input[key], `${label.toLowerCase()} time`, 1, 600),
  ]));
  const slug = text(input.placeSlug);
  let place = null;
  if (slug) {
    const { restaurants } = await loadPlaces();
    place = restaurants.find(candidate => candidate.slug === slug);
    if (!place) throw httpError(400, 'That place is no longer listed. Remove the @ mention to enter it manually.');
  }
  const menu = place?.meals.find(item => item.name.toLowerCase() === meal.toLowerCase());
  const estimates = travelEstimates(place);
  const times = {};
  for (const [key, minutes] of enteredTimes) {
    if (minutes != null) times[key] = { minutes, source: 'reported' };
    else if (estimates[key] != null) times[key] = { minutes: estimates[key], source: 'estimate' };
  }

  const name = place?.name ?? placeText;
  return {
    title: `${meal} at ${name}`,
    body,
    review: {
      place: name,
      placeSlug: place?.slug ?? null,
      meal,
      rating,
      priceCents: price == null ? null : Math.round(price * 100),
      calories: nutritionEntry(calories, menu?.nutrition, 'calories'),
      protein: nutritionEntry(protein, menu?.nutrition, 'protein'),
      distanceM: distance == null ? (place?.distanceM ?? null) : Math.round(distance * 1609.344),
      distanceReported: distance != null,
      times,
      tags: [...new Set(tags)],
    },
  };
}
