import { db, ensureSchema } from '../api/_lib/db.js';

import { authors, posts, replies, sampleEmail } from '../public/community-samples.js';

try {
  await ensureSchema();
  const client = await db().connect();
  try {
    await client.query('BEGIN');
    await client.query('SELECT pg_advisory_xact_lock(11771120)');
    const authorIds = [];
    for (const [index, author] of authors.entries()) {
      const { rows } = await client.query(
        `INSERT INTO users (name, email, password_hash)
         VALUES ($1, $2, 'demo-login-disabled')
         ON CONFLICT (email) DO UPDATE SET name = EXCLUDED.name
         RETURNING id`,
        [author, sampleEmail(index)],
      );
      authorIds.push(rows[0].id);
    }
    let inserted = 0;
    for (const [index, [title, body]] of posts.entries()) {
      const { rowCount } = await client.query(
        `INSERT INTO posts (author_id, title, body, created_at)
         SELECT $1, $2, $3, now() - $4::int * interval '6 hours'
         WHERE NOT EXISTS (SELECT 1 FROM posts WHERE author_id = $1 AND title = $2)`,
        [authorIds[index % authorIds.length], title, body, index],
      );
      inserted += rowCount;
    }
    let insertedReplies = 0;
    for (const [postIndex, authorIndex, body] of replies) {
      const { rowCount } = await client.query(
        `INSERT INTO post_replies (post_id, author_id, body)
         SELECT posts.id, $1, $2
         FROM posts
         WHERE posts.author_id = $3 AND posts.title = $4
           AND NOT EXISTS (
             SELECT 1 FROM post_replies
             WHERE post_id = posts.id AND author_id = $1 AND body = $2
           )`,
        [authorIds[authorIndex], body, authorIds[postIndex % authorIds.length], posts[postIndex][0]],
      );
      insertedReplies += rowCount;
    }
    await client.query('COMMIT');
    console.log(`Added ${inserted} demo posts. Added ${insertedReplies} demo replies.`);
  } catch (error) {
    await client.query('ROLLBACK');
    throw error;
  } finally {
    client.release();
  }
} finally {
  await db().end();
}
