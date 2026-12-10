import { currentUser, handle, httpError, readJson, send } from '../../api/_lib/auth.js';
import { db, ensureSchema } from '../../api/_lib/db.js';

export default handle(async (request, response) => {
  if (request.method !== 'POST') throw httpError(405, 'Use POST.');
  const user = await currentUser(request);
  if (!user) throw httpError(401, 'Sign in to vote on posts.');

  const { postId, helpful } = (await readJson(request)) ?? {};
  if (!Number.isInteger(postId) || postId < 1 || postId > 2147483647 || typeof helpful !== 'boolean') {
    throw httpError(400, 'Choose a valid post and vote.');
  }

  await ensureSchema();
  try {
    if (helpful) {
      await db().query(
        'INSERT INTO post_helpful_votes (post_id, user_id) VALUES ($1, $2) ON CONFLICT DO NOTHING',
        [postId, user.id],
      );
    } else {
      await db().query('DELETE FROM post_helpful_votes WHERE post_id = $1 AND user_id = $2', [postId, user.id]);
    }
  } catch (error) {
    if (error.code === '23503') throw httpError(404, 'This post is unavailable.');
    throw error;
  }

  const { rows: [result] } = await db().query(
    `SELECT count(votes.user_id)::integer AS helpful_count,
            COALESCE(bool_or(votes.user_id = $2), false) AS helpful_voted
     FROM posts LEFT JOIN post_helpful_votes AS votes ON votes.post_id = posts.id
     WHERE posts.id = $1 GROUP BY posts.id`,
    [postId, user.id],
  );
  if (!result) throw httpError(404, 'This post is unavailable.');
  return send(response, 200, result);
});
