import { db, ensureSchema } from './_lib/db.js';
import { currentUser, handle, httpError, readJson, send } from './_lib/auth.js';
import { reviewPost } from './_lib/moderation.js';

export default handle(async (request, response) => {
  response.setHeader('Cache-Control', 'no-store');

  if (request.method === 'GET') {
    await ensureSchema();

    // Everyone sees approved posts. Authors also see their own posts that are waiting or were not approved.
    const user = await currentUser(request);
    const { rows } = await db().query(`
      SELECT posts.id, posts.title, posts.body, posts.created_at, posts.status,
             CASE WHEN posts.status <> 'approved' THEN posts.review_note END AS review_note,
             users.name AS author_name, saved_posts.post_id IS NOT NULL AS saved
      FROM posts
      JOIN users ON users.id = posts.author_id
      LEFT JOIN saved_posts ON saved_posts.post_id = posts.id AND saved_posts.user_id = $1
      WHERE posts.status = 'approved' OR posts.author_id = $1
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

  const input = await readJson(request);
  const title = typeof input?.title === 'string' ? input.title.trim() : '';
  const body = typeof input?.body === 'string' ? input.body.trim() : '';

  if (!title || title.length > 120) {
    throw httpError(400, 'Enter a title between 1 and 120 characters.');
  }

  if (!body || body.length > 2000) {
    throw httpError(400, 'Enter a message between 1 and 2,000 characters.');
  }

  await ensureSchema();

  // Claude approves posts that clearly follow the guidelines; the rest wait for a moderator.
  const review = await reviewPost({ title, body });
  const { rows } = await db().query(
    `INSERT INTO posts (author_id, title, body, status, review_note, reviewed_by, reviewed_at)
     VALUES ($1, $2, $3, $4, $5, $6, CASE WHEN $6::text IS NULL THEN NULL ELSE now() END)
     RETURNING id, title, body, created_at, status`,
    [user.id, title, body, review.status, review.note, review.by],
  );

  return send(response, 201, {
    post: { ...rows[0], author_name: user.name, review_note: review.status === 'approved' ? null : review.note },
  });
});