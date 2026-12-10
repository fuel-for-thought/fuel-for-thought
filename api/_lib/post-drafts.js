import { readPostPhotos } from './post-photos.js';
import { REVIEW_TAGS, TRAVEL_MODES } from '../../public/review-data.js';
import { httpError } from './auth.js';

const fieldLengths = {
  place: 121,
  meal: 120,
  body: 2000,
  rating: 8,
  price: 24,
  calories: 24,
  protein: 24,
  distanceMiles: 24,
  ...Object.fromEntries(TRAVEL_MODES.map(({ key }) => [key, 24])),
};

export function readDraftId(value) {
  if (value == null) return null;
  if (!Number.isInteger(value) || value < 1 || value > 2147483647) {
    throw httpError(400, 'Choose a valid draft.');
  }
  return value;
}

export function readDraftFields(input) {
  if (!input || typeof input !== 'object' || Array.isArray(input)) {
    throw httpError(400, 'Enter something before saving a draft.');
  }

  const fields = {};
  for (const [name, maxLength] of Object.entries(fieldLengths)) {
    const value = input[name] ?? '';
    if (typeof value !== 'string' || value.length > maxLength || value.includes('\0')) {
      throw httpError(400, 'One of the draft fields has an invalid value.');
    }
    if (value.trim()) fields[name] = value;
  }

  const tags = input.tags ?? [];
  if (!Array.isArray(tags) || tags.length > REVIEW_TAGS.length || tags.some(tag => !REVIEW_TAGS.includes(tag))) {
    throw httpError(400, 'Choose tags from the available options.');
  }
  const photos = readPostPhotos(input.photos);
  if (!Object.keys(fields).length && !tags.length && !photos.length) {
    throw httpError(400, 'Enter something before saving a draft.');
  }
  fields.tags = [...new Set(tags)];
  if (photos.length) fields.photos = photos;
  return fields;
}
