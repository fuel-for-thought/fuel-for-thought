import { handle, httpError } from '../../api/_lib/auth.js';
import { db, ensureSchema } from '../../api/_lib/db.js';
import { MAX_POST_PHOTOS } from '../../public/post-photo-rules.js';

export default handle(async (request, response) => {
  if (request.method !== 'GET') throw httpError(405, 'Use GET.');
  const params = new URL(request.url, 'http://localhost').searchParams;
  const id = Number(params.get('id'));
  const index = Number(params.get('index') ?? '0');
  if (!Number.isInteger(id) || id < 1 || id > 2147483647
      || !Number.isInteger(index) || index < 0 || index >= MAX_POST_PHOTOS) {
    throw httpError(404, 'Photo not found.');
  }
  await ensureSchema();
  const { rows: [row] } = await db().query('SELECT photos->>$2::integer AS image FROM posts WHERE id = $1', [id, index]);
  if (!row?.image) throw httpError(404, 'Photo not found.');

  response.setHeader('Content-Type', 'image/jpeg');
  response.setHeader('X-Content-Type-Options', 'nosniff');
  response.setHeader('Cache-Control', 'no-store');
  response.end(Buffer.from(row.image.slice('data:image/jpeg;base64,'.length), 'base64'));
});
