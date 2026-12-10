import { MAX_PHOTO_BYTES, MAX_PHOTO_DATA_LENGTH, MAX_POST_PHOTOS } from './post-photo-rules.js';

const formats = new Set(['image/jpeg', 'image/png', 'image/webp']);

async function preparePhoto(file) {
  if (!formats.has(file.type)) throw new Error('Choose a JPG, PNG, or WebP photo.');
  if (file.size > MAX_PHOTO_BYTES) throw new Error('Choose a photo under 10 MB.');

  let bitmap;
  try {
    bitmap = await createImageBitmap(file);
    const canvas = document.createElement('canvas');
    const context = canvas.getContext('2d');
    let maxSide = 1100;
    for (const quality of [0.85, 0.76, 0.65, 0.55]) {
      const scale = Math.min(1, maxSide / Math.max(bitmap.width, bitmap.height));
      canvas.width = Math.max(1, Math.round(bitmap.width * scale));
      canvas.height = Math.max(1, Math.round(bitmap.height * scale));
      context.fillStyle = '#fff';
      context.fillRect(0, 0, canvas.width, canvas.height);
      context.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
      const data = canvas.toDataURL('image/jpeg', quality);
      if (data.length <= MAX_PHOTO_DATA_LENGTH && data.startsWith('data:image/jpeg;')) return data;
      maxSide = Math.round(maxSide * 0.8);
    }
  } catch {
    throw new Error('This photo couldn’t be opened.');
  } finally {
    bitmap?.close();
  }
  throw new Error('This photo is too large after resizing. Choose a smaller photo.');
}

export function setupPostPhotos(form) {
  const field = form.querySelector('.post-photo-field');
  const input = field.querySelector('input');
  const status = field.querySelector('.post-photo-status');
  const previews = field.querySelector('.post-photo-previews');
  let photos = [];
  let selecting = false;
  let version = 0;

  function render() {
    previews.replaceChildren(...photos.map((src, index) => {
      const item = document.createElement('div');
      const image = document.createElement('img');
      image.src = src;
      image.alt = `Photo ${index + 1} preview`;
      const remove = document.createElement('button');
      remove.type = 'button';
      remove.textContent = 'Remove';
      remove.setAttribute('aria-label', `Remove photo ${index + 1}`);
      remove.addEventListener('click', () => {
        photos.splice(index, 1);
        status.textContent = 'Photo removed.';
        render();
        input.focus();
      });
      item.append(image, remove);
      return item;
    }));
  }

  input.addEventListener('change', async () => {
    const files = [...input.files];
    input.value = '';
    if (!files.length) return;
    if (photos.length + files.length > MAX_POST_PHOTOS) {
      status.textContent = `You can attach up to ${MAX_POST_PHOTOS} photos. Remove a photo to add another.`;
      return;
    }

    selecting = true;
    input.disabled = true;
    status.textContent = 'Preparing photos…';
    const current = ++version;
    const results = await Promise.allSettled(files.map(preparePhoto));
    if (current !== version) return;
    const errors = new Set();
    for (const result of results) {
      if (result.status === 'fulfilled') photos.push(result.value);
      else errors.add(result.reason.message);
    }
    status.textContent = errors.size ? [...errors].join(' ') : '';
    selecting = false;
    input.disabled = false;
    render();
  });

  return {
    read: () => [...photos],
    checkReady() {
      if (!selecting) return true;
      status.textContent = 'Wait for the photos to finish preparing.';
      return false;
    },
    load(values = []) {
      version += 1;
      selecting = false;
      input.disabled = false;
      input.value = '';
      photos = [...values];
      status.textContent = '';
      render();
    },
  };
}
