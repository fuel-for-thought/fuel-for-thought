import { requireCleanLanguage } from './_lib/language.js';
import { db, ensureSchema } from './_lib/db.js';
import { clearSessionCookie, currentUser, handle, hashPassword, httpError, readJson, send, verifyPassword } from './_lib/auth.js';

const MAX_AVATAR_LENGTH = 180_000;

async function changePassword(userId, currentPassword, newPassword) {
  if (typeof currentPassword !== 'string' || !currentPassword || currentPassword.length > 128) {
    throw httpError(400, 'Enter your current password.');
  }
  if (typeof newPassword !== 'string' || newPassword.length < 8 || newPassword.length > 128) {
    throw httpError(400, 'Use a new password between 8 and 128 characters.');
  }
  if (newPassword === currentPassword) throw httpError(400, 'Choose a different password.');

  const { rows: [user] } = await db().query('SELECT password_hash FROM users WHERE id = $1', [userId]);
  if (!user || !await verifyPassword(currentPassword, user.password_hash)) {
    throw httpError(403, 'That password does not match your account.');
  }
  const updated = await db().query(
    'UPDATE users SET password_hash = $1 WHERE id = $2 AND password_hash = $3',
    [await hashPassword(newPassword), userId, user.password_hash],
  );
  if (!updated.rowCount) throw httpError(409, 'Your password changed. Try again with your current password.');
}

async function deleteAccount(userId, password) {
  if (typeof password !== 'string' || !password || password.length > 128) {
    throw httpError(400, 'Enter your current password.');
  }

  const client = await db().connect();
  try {
    await client.query('BEGIN');
    const { rows } = await client.query('SELECT password_hash FROM users WHERE id = $1 FOR UPDATE', [userId]);
    if (!rows[0] || !await verifyPassword(password, rows[0].password_hash)) {
      throw httpError(403, 'That password does not match your account.');
    }
    await client.query('DELETE FROM posts WHERE author_id = $1', [userId]);
    await client.query('DELETE FROM users WHERE id = $1', [userId]);
    await client.query('COMMIT');
  } catch (error) {
    await client.query('ROLLBACK');
    throw error;
  } finally {
    client.release();
  }
}

export default handle(async (request, response) => {
  const user = await currentUser(request);
  if (!user) throw httpError(401, 'Sign in to manage your profile.');

  if (request.method === 'GET') {
    await ensureSchema();
    const { rows } = await db().query(
      `SELECT posts.id, posts.title, posts.body, posts.review, posts.created_at, jsonb_array_length(posts.photos) AS photo_count, users.name AS author_name
       FROM saved_posts
       JOIN posts ON posts.id = saved_posts.post_id
       JOIN users ON users.id = posts.author_id
       WHERE saved_posts.user_id = $1
       ORDER BY saved_posts.saved_at DESC, posts.id DESC`,
      [user.id],
    );
    const { rows: ownPosts } = await db().query(
      `SELECT id, title, body, review, created_at, jsonb_array_length(photos) AS photo_count, $2::text AS author_name
       FROM posts
       WHERE author_id = $1
       ORDER BY created_at DESC, id DESC`,
      [user.id, user.name],
    );
    const { rows: ownComments } = await db().query(
      `SELECT post_comments.id, post_id, post_comments.body, post_comments.created_at, posts.title
       FROM post_comments JOIN posts ON posts.id = post_id
       WHERE post_comments.author_id = $1
       ORDER BY post_comments.created_at DESC, post_comments.id DESC`,
      [user.id],
    );
    return send(response, 200, { posts: rows, ownPosts, ownComments });
  }

  const input = await readJson(request, MAX_AVATAR_LENGTH + 1024);
  if (input?.action === 'change-password') {
    await changePassword(user.id, input.currentPassword, input.newPassword);
    return send(response, 200, { updated: true });
  }

  if (input?.action === 'delete') {
    await deleteAccount(user.id, input.password);
    clearSessionCookie(request, response);
    return send(response, 200, { deleted: true });
  }

  if (input?.action === 'delete-post') {
    const { postId } = input;
    if (!Number.isInteger(postId) || postId < 1 || postId > 2147483647) {
      throw httpError(400, 'Choose a valid post.');
    }
    const result = await db().query('DELETE FROM posts WHERE id = $1 AND author_id = $2', [postId, user.id]);
    if (!result.rowCount) throw httpError(404, 'This post is unavailable.');
    return send(response, 200, { deleted: true });
  }

  if (input?.action !== 'update') throw httpError(400, 'Choose a profile action.');
  const name = typeof input.name === 'string' ? input.name.trim() : '';
  if (!name || name.length > 80) throw httpError(400, 'Enter a username of 1 to 80 characters.');

  requireCleanLanguage(name, 'your username', { username: true });

  const { avatar } = input;
  if (avatar !== undefined && (
    typeof avatar !== 'string' || avatar.length > MAX_AVATAR_LENGTH ||
    !/^data:image\/jpeg;base64,\/9j\/[A-Za-z0-9+/]+={0,2}$/.test(avatar) ||
    /\s/.test(avatar)
  )) throw httpError(400, 'Choose a smaller JPEG profile picture.');

  const { rows } = await db().query(
    'UPDATE users SET name = $1, avatar = COALESCE($2, avatar) WHERE id = $3 RETURNING id',
    [name, avatar ?? null, user.id],
  );
  if (!rows[0]) throw httpError(401, 'Sign in to manage your profile.');
  send(response, 200, { updated: true });
});
