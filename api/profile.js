import { db } from './_lib/db.js';
import { clearSessionCookie, currentUser, handle, httpError, readJson, send, verifyPassword } from './_lib/auth.js';

import { communityDefaultPhoto, communitySamples, samplePostIndex } from '../public/community-samples.js';

const MAX_AVATAR_LENGTH = 180_000;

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
    const { rows } = await db().query(
      `SELECT posts.id, posts.title, posts.body, users.name AS author_name, users.email AS author_email
       FROM saved_posts
       JOIN posts ON posts.id = saved_posts.post_id
       JOIN users ON users.id = posts.author_id
       WHERE saved_posts.user_id = $1
       ORDER BY saved_posts.saved_at DESC, posts.id DESC`,
      [user.id],
    );
    const posts = rows.map(({ author_email, ...post }) => ({
      ...post,
      photo: communitySamples[samplePostIndex(author_email, post.title)]?.photo ?? communityDefaultPhoto,
    }));
    return send(response, 200, { posts });
  }

  const input = await readJson(request, MAX_AVATAR_LENGTH + 1024);
  if (input?.action === 'delete') {
    await deleteAccount(user.id, input.password);
    clearSessionCookie(request, response);
    return send(response, 200, { deleted: true });
  }

  if (input?.action !== 'update') throw httpError(400, 'Choose a profile action.');
  const name = typeof input.name === 'string' ? input.name.trim() : '';
  if (!name || name.length > 80) throw httpError(400, 'Enter a username of 1 to 80 characters.');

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
