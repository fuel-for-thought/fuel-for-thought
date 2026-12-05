import { db, ensureSchema } from './_lib/db.js';
import { currentUser, handle, httpError, readJson, send } from './_lib/auth.js';
import { isModerator } from './_lib/moderation.js';

// GET  /api/moderation                       posts waiting for review (moderators only)
// POST /api/moderation { postId, decision }  decision is 'approve' or 'reject'; an optional note goes to the author
export default handle(async (request, response) => {
  response.setHeader('Cache-Control', 'no-store');
  const user = await currentUser(request);
  if (!user) throw httpError(401, 'Sign in with a moderator account.');
  if (!isModerator(user)) throw httpError(403, 'Only moderators can review posts.');
  await ensureSchema();

  if (request.method === 'GET') {
    const { rows } = await db().query(`
      SELECT posts.id, posts.title, posts.body, posts.created_at, posts.review_note,
             users.name AS author_name, users.email AS author_email
      FROM posts JOIN users ON users.id = posts.author_id
      WHERE posts.status = 'pending'
      ORDER BY posts.created_at ASC, posts.id ASC
      LIMIT 200
    `);
    return send(response, 200, { posts: rows });
  }

  if (request.method !== 'POST') {
    response.setHeader('Allow', 'GET, POST');
    throw httpError(405, 'Use GET or POST.');
  }

  const { postId, decision, note } = (await readJson(request)) ?? {};
  if (!Number.isInteger(postId) || postId < 1 || postId > 2147483647) throw httpError(400, 'Choose a valid post.');
  if (decision !== 'approve' && decision !== 'reject') throw httpError(400, 'Choose approve or reject.');
  const cleanNote = typeof note === 'string' ? note.trim().slice(0, 300) : '';

  const { rows } = await db().query(
    `UPDATE posts
     SET status = $2, reviewed_by = $3, reviewed_at = now(),
         review_note = CASE WHEN $4 <> '' THEN $4 WHEN $2 = 'approved' THEN NULL ELSE 'Not approved by a moderator.' END
     WHERE id = $1 AND status = 'pending'
     RETURNING id, status`,
    [postId, decision === 'approve' ? 'approved' : 'rejected', user.email, cleanNote],
  );
  if (!rows.length) throw httpError(409, 'Another moderator already reviewed this post.');
  return send(response, 200, rows[0]);
});
