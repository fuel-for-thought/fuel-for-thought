import { avatarFiles, avatarPhotoUrl, replacedAvatarFiles } from './community-avatar-photos.mjs';
import { randomBytes } from 'node:crypto';
import { hashPassword } from '../api/_lib/auth.js';
import { db, ensureSchema } from '../api/_lib/db.js';
import { posts, reviews, users } from './community-demo-data.mjs';

const connection = new URL(process.env.DATABASE_URL ?? process.env.POSTGRES_URL);
if (!['localhost', '127.0.0.1', '[::1]'].includes(connection.hostname)) {
  throw new Error('Community demo data can only be seeded into a local database.');
}

const seedKey = 'community_demo_issue_26_v1';
try {
  await ensureSchema();
  const client = await db().connect();
  try {
    await client.query('BEGIN');
    const seed = await client.query('INSERT INTO app_meta (key) VALUES ($1) ON CONFLICT DO NOTHING', [seedKey]);
    if (seed.rowCount) {
      const ids = [];
      for (const [name, handle] of users) {
        const passwordHash = await hashPassword(randomBytes(32).toString('hex'));
        const { rows: [user] } = await client.query(
          'INSERT INTO users (name, email, password_hash) VALUES ($1, $2, $3) RETURNING id',
          [name, `${handle}@hawaii.edu`, passwordHash],
        );
        ids.push(user.id);
      }

      for (const [index, [title, body, comments]] of posts.entries()) {
        const { rows: [post] } = await client.query(
          "INSERT INTO posts (author_id, title, body, created_at) VALUES ($1, $2, $3, now() - $4 * interval '1 hour') RETURNING id, created_at",
          [ids[index], title, body, 4 + index * 7],
        );
        for (const [position, [author, comment]] of comments.entries()) {
          await client.query(
            "INSERT INTO post_comments (post_id, author_id, body, created_at) VALUES ($1, $2, $3, $4::timestamptz + $5 * interval '20 minutes')",
            [post.id, ids[author], comment, post.created_at, position + 1],
          );
        }
      }
      console.log(`Added ${users.length} fictional users, ${posts.length} posts, and ${posts.reduce((count, post) => count + post[2].length, 0)} comments.`);
    } else {
      console.log('Community demo data has already been seeded.');
    }
    let updated = 0;
    for (const { index, walk, ...details } of reviews) {
      const review = { ...details, times: { walk: { minutes: walk, source: 'reported' } } };
      const result = await client.query(
        `UPDATE posts SET review = $1 FROM users
         WHERE posts.author_id = users.id AND users.email = $2
           AND posts.title = $3 AND posts.body = $4 AND posts.review IS NULL`,
        [review, `${users[index][1]}@hawaii.edu`, posts[index][0], posts[index][1]],
      );
      updated += result.rowCount;
    }
    for (const [index, [, handle]] of users.entries()) {
      const file = avatarFiles[index];
      const previousFile = replacedAvatarFiles.get(file);
      const previousUrls = [`https://api.dicebear.com/9.x/adventurer/png?seed=fft-demo-${index + 1}&size=96`];
      if (previousFile) previousUrls.push(avatarPhotoUrl(previousFile));
      await client.query(
        'UPDATE users SET avatar = $1 WHERE email = $2 AND (avatar IS NULL OR avatar = ANY($3::text[]))',
        [avatarPhotoUrl(file), `${handle}@hawaii.edu`, previousUrls],
      );
    }
    const helpfulCounts = [5, 8, 4, 3, 6, 2, 7, 5, 1, 4, 3, 2, 6, 4, 9];
    let votesAdded = 0;
    for (const [index, [title, body]] of posts.entries()) {
      const voterEmails = users.filter((_, voter) => voter !== index)
        .slice(0, helpfulCounts[index]).map(([, handle]) => `${handle}@hawaii.edu`);
      const votes = await client.query(
        `INSERT INTO post_helpful_votes (post_id, user_id)
         SELECT posts.id, voter.id
         FROM posts JOIN users AS author ON posts.author_id = author.id
         CROSS JOIN users AS voter
         WHERE author.email = $1 AND posts.title = $2 AND posts.body = $3
           AND voter.email = ANY($4::text[])
         ON CONFLICT DO NOTHING`,
        [`${users[index][1]}@hawaii.edu`, title, body, voterEmails],
      );
      votesAdded += votes.rowCount;
    }
    await client.query('COMMIT');
    console.log(`Added ${votesAdded} sample Helpful votes.`);
    console.log(`Added structured reviews to ${updated} Community demo posts.`);
  } catch (error) {
    await client.query('ROLLBACK');
    throw error;
  } finally {
    client.release();
  }
} finally {
  await db().end();
}
