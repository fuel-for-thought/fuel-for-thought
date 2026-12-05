import { db } from './_lib/db.js';
import { currentUser, handle, httpError, readJson, send } from './_lib/auth.js';

export default handle(async (request, response) => {
  const input = await readJson(request);
  const user = await currentUser(request);
  if (!user) throw httpError(401, 'Sign in to save posts.');

  const { postId, saved } = input ?? {};
  if (!Number.isInteger(postId) || postId < 1 || postId > 2147483647 || typeof saved !== 'boolean') {
    throw httpError(400, 'Choose a valid post.');
  }

  if (saved) {
    const { rowCount } = await db().query(`SELECT 1 FROM posts WHERE id = $1 AND status = 'approved'`, [postId]);
    if (!rowCount) throw httpError(404, 'This post is no longer available.');
    try {
      await db().query(
        'INSERT INTO saved_posts (user_id, post_id) VALUES ($1, $2) ON CONFLICT DO NOTHING',
        [user.id, postId],
      );
    } catch (error) {
      if (error.code === '23503') throw httpError(404, 'This post is no longer available.');
      throw error;
    }
  } else {
    await db().query('DELETE FROM saved_posts WHERE user_id = $1 AND post_id = $2', [user.id, postId]);
  }

  send(response, 200, { saved });
});
