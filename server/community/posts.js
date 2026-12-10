import { requireCleanLanguage } from '../../api/_lib/language.js';
import { MAX_POST_REQUEST_LENGTH } from '../../public/post-photo-rules.js';
import { readPostPhotos } from '../../api/_lib/post-photos.js';
import { readDraftId } from '../../api/_lib/post-drafts.js';
import { prepareReview } from '../../api/_lib/reviews.js';
import { db, ensureSchema } from '../../api/_lib/db.js';
import { currentUser, handle, httpError, readJson, send } from '../../api/_lib/auth.js';

export default handle(async (request, response) => {
  response.setHeader('Cache-Control', 'no-store');

  if (request.method === 'GET') {
    await ensureSchema();

    const user = await currentUser(request);
    const { rows } = await db().query(`
      SELECT posts.id, posts.title, posts.body, posts.created_at, posts.review, jsonb_array_length(posts.photos) AS photo_count,
             users.name AS author_name, users.avatar AS author_avatar, saved_posts.post_id IS NOT NULL AS saved,
             helpful.helpful_count, helpful.helpful_voted
      FROM posts
      JOIN users ON users.id = posts.author_id
      LEFT JOIN saved_posts ON saved_posts.post_id = posts.id AND saved_posts.user_id = $1
      CROSS JOIN LATERAL (
        SELECT count(*)::integer AS helpful_count,
               COALESCE(bool_or(user_id = $1), false) AS helpful_voted
        FROM post_helpful_votes WHERE post_id = posts.id
      ) AS helpful
      ORDER BY posts.created_at DESC, posts.id DESC
    `, [user?.id ?? null]);

    return send(response, 200, { posts: rows });
  }

  if (request.method !== 'POST') {
    response.setHeader('Allow', 'GET, POST');
    throw httpError(405, 'Use GET or POST.');
  }

  const user = await currentUser(request);
  if (!user) throw httpError(401, 'Sign in to create a post.');

  const input = await readJson(request, MAX_POST_REQUEST_LENGTH);
  const photos = readPostPhotos(input?.photos);
  const draftId = readDraftId(input?.draftId);
  let post;
  if (input?.review) {
    post = await prepareReview(input.review);
  } else {
    const title = typeof input?.title === 'string' ? input.title.trim() : '';
    const body = typeof input?.body === 'string' ? input.body.trim() : '';
    if (!title || title.length > 120) throw httpError(400, 'Enter a title between 1 and 120 characters.');
    if (!body || body.length > 2000) throw httpError(400, 'Enter a message between 1 and 2,000 characters.');
    requireCleanLanguage(title, 'the post title');
    requireCleanLanguage(body, 'the post message');
    post = { title, body, review: null };
  }

  await ensureSchema();

  const { rows } = await db().query(
    `WITH consumed AS (
       DELETE FROM post_drafts WHERE id = $5 AND author_id = $1 RETURNING id
     )
     INSERT INTO posts (author_id, title, body, review, photos)
     SELECT $1, $2, $3, $4, $6::jsonb
     WHERE $5::integer IS NULL OR EXISTS (SELECT 1 FROM consumed)
     RETURNING id, title, body, created_at, review, jsonb_array_length(photos) AS photo_count`,
    [user.id, post.title, post.body, post.review, draftId, JSON.stringify(photos)],
  );

  if (!rows[0]) throw httpError(404, 'This draft is no longer available.');
  return send(response, 201, {
    post: { ...rows[0], author_name: user.name, author_avatar: user.avatar },
  });
});