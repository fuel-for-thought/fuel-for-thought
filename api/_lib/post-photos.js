import { MAX_PHOTO_DATA_LENGTH, MAX_POST_PHOTOS } from '../../public/post-photo-rules.js';
import { httpError } from './auth.js';

export function readPostPhotos(value) {
  if (value === undefined) return [];
  if (!Array.isArray(value) || value.length > MAX_POST_PHOTOS) {
    throw httpError(400, `Choose up to ${MAX_POST_PHOTOS} photos.`);
  }
  for (const photo of value) {
    if (typeof photo !== 'string' || photo.length > MAX_PHOTO_DATA_LENGTH
        || !/^data:image\/jpeg;base64,\/9j\/[A-Za-z0-9+/]*={0,2}$/.test(photo)) {
      throw httpError(400, 'One of the photos could not be saved. Remove it and try uploading it again.');
    }
    const image = Buffer.from(photo.slice('data:image/jpeg;base64,'.length), 'base64');
    if (image.length < 5 || image[image.length - 2] !== 0xff || image.at(-1) !== 0xd9) {
      throw httpError(400, 'One of the photos could not be opened.');
    }
  }
  return value;
}
