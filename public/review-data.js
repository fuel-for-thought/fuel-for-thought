import { estimateTripMinutes, walkMinutes } from './geo.js';

export const REVIEW_TAGS = ['Budget', 'High protein', 'Low calorie', 'Vegan', 'Vegetarian'];

export const TRAVEL_MODES = [
  { key: 'walk', label: 'Walk' },
  { key: 'drive', label: 'Drive', metersPerMinute: 500 },
  { key: 'bike', label: 'Bike', metersPerMinute: 240 },
];

export const placeName = value => value.trim().replace(/^@\s*/, '');

export function travelEstimates(place) {
  if (!Number.isFinite(place?.distanceM)) return {};
  // These are distance-based estimates, without live traffic or turn-by-turn routing.
  return Object.fromEntries(TRAVEL_MODES.map(({ key, metersPerMinute }) => [
    key, key === 'walk'
      ? (place.walkMinutes ?? walkMinutes(place.distanceM))
      : estimateTripMinutes(place.distanceM, metersPerMinute),
  ]));
}
