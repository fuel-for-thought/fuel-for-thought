import { db, ensureSchema } from './_lib/db.js';
import { currentUser, handle, httpError, readJson, send } from './_lib/auth.js';
import { authors, communityDefaultPhoto, communitySamples, sampleEmail, samplePostIndex } from '../public/community-samples.js';

export default handle(async (request, response) => {
  response.setHeader('Cache-Control', 'no-store');

  if (request.method === 'GET') {
    await ensureSchema();

    const user = await currentUser(request);
    const { rows } = await db().query(`
      SELECT posts.id, posts.title, posts.body, posts.created_at,
             users.name AS author_name, users.email AS author_email, saved_posts.post_id IS NOT NULL AS saved,
             COALESCE((
               SELECT json_agg(
                 json_build_object('author_name', authors.name, 'body', post_replies.body)
                 ORDER BY post_replies.created_at, post_replies.id
               )
               FROM post_replies
               JOIN users authors ON authors.id = post_replies.author_id
               WHERE post_replies.post_id = posts.id
             ), '[]'::json) AS replies
      FROM posts
      JOIN users ON users.id = posts.author_id
      LEFT JOIN saved_posts ON saved_posts.post_id = posts.id AND saved_posts.user_id = $1
      WHERE users.email <> ALL($2::text[]) OR EXISTS (
        SELECT 1 FROM unnest($3::text[], $4::text[]) AS sample(email, title)
        WHERE sample.email = users.email AND sample.title = posts.title
      )
      ORDER BY posts.created_at DESC, posts.id DESC
    `, [
      user?.id ?? null,
      authors.map((_, index) => sampleEmail(index)),
      communitySamples.map((_, index) => sampleEmail(index % authors.length)),
      communitySamples.map(post => post.title),
    ]);

    const posts = rows.map(({ author_email, ...post }) => {
      const index = samplePostIndex(author_email, post.title);
      const sample = communitySamples[index];
      return {
        ...post,
        photo: sample?.photo ?? communityDefaultPhoto,
        sample_id: sample?.id,
        replies: post.replies.length ? post.replies : sample?.replies ?? [],
      };
    });
    return send(response, 200, { posts });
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

  const { rows } = await db().query(
    `INSERT INTO posts (author_id, title, body)
     VALUES ($1, $2, $3)
     RETURNING id, title, body, created_at`,
    [user.id, title, body],
  );

  return send(response, 201, {
    post: { ...rows[0], author_name: user.name, photo: communityDefaultPhoto },
  });
});